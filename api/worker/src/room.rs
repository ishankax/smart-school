//! Smart board rooms: `POST /api/rooms` makes a six-digit room for the signed-in adult; the board and the
//! teacher's phone join it over a WebSocket (or poll when a school network blocks WebSockets).
//! One Durable Object per room relays messages; only the room's owner may join, so the code alone opens nothing.
use crate::auth::require_user;
use crate::ctx::{random, Ctx, Cx};
use crate::http::{fail, ok};
use crate::tri;
use lms_core::room::{code_from, target, valid_code, Log, Role, TO_PUPILS, TTL_MS};
use serde::Deserialize;
use serde_json::json;
use worker::*;

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.post_async("/api/rooms", create)
        .get_async("/api/rooms/:code/ws", relay)
        .post_async("/api/rooms/:code/send", relay)
        .get_async("/api/rooms/:code/poll", relay)
}

fn stub(cx: &Cx, code: &str) -> Result<Stub> {
    cx.env.durable_object("ROOMS")?.id_from_name(code)?.get_stub()
}

async fn create(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    if me.secret_kind == "pin" {
        return fail(403, "adults_only", "Only a teacher or parent can open a board room.");
    }
    for _ in 0..5 {
        let code = code_from(u32::from_le_bytes(random::<4>()));
        let mut init = RequestInit::new();
        init.with_method(Method::Post).with_body(Some(json!({ "owner": me.id }).to_string().into()));
        let r = stub(&cx, &code)?.fetch_with_request(Request::new_with_init("https://room/init", &init)?).await?;
        if r.status_code() == 200 {
            return ok(&json!({ "code": code }));
        }
    }
    fail(503, "busy", "Could not open a room. Please try again.")
}

/// Passes ws, send and poll to the room's object with the caller's id and role added.
async fn relay(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let code = cx.param("code").cloned().unwrap_or_default();
    let role = crate::classes::query(&req, "role").and_then(|r| Role::parse(&r));
    let (true, Some(role)) = (valid_code(&code), role) else { return fail(404, "not_found", "No such room.") };
    let mut url = req.url()?;
    url.set_host(Some("room"))?;
    let headers = Headers::new();
    for (k, v) in req.headers().entries() {
        headers.set(&k, &v)?;
    }
    headers.set("x-user", &me.id.to_string())?;
    headers.set("x-role", role.as_str())?;
    // Header values must be ASCII, and names are often Sinhala or Tamil: send the name URL-encoded.
    headers.set("x-name", &url::form_urlencoded::byte_serialize(me.name.as_bytes()).collect::<String>())?;
    let mut init = RequestInit::new();
    init.with_method(req.method()).with_headers(headers);
    if req.method() == Method::Post {
        init.with_body(req.inner().body().map(Into::into));
    }
    stub(&cx, &code)?.fetch_with_request(Request::new_with_init(url.as_str(), &init)?).await
}

#[durable_object]
pub struct Room {
    state: State,
}

#[derive(Deserialize)]
struct Init {
    owner: i64,
}

impl Room {
    async fn log(&self) -> Result<Log> {
        Ok(self.state.storage().get::<Log>("log").await?.unwrap_or_default())
    }

    /// Checks and logs one message, then sends it to every socket of the other side.
    /// A pupil's answer is stamped with the pupil's id and name here, so nobody can answer as someone else.
    async fn handle(&self, from: Role, who: (i64, &str), text: &str) -> Result<bool> {
        let Some((to, mut msg)) = target(from, text) else { return Ok(false) };
        if from == Role::Pupil {
            msg["uid"] = who.0.into();
            msg["name"] = who.1.into();
        }
        self.deliver(to, msg).await?;
        Ok(true)
    }

    async fn deliver(&self, to: Role, msg: serde_json::Value) -> Result<()> {
        let st = self.state.storage();
        let mut log = self.log().await?;
        let msg = log.push(to, msg);
        st.put("log", &log).await?;
        if msg["t"] == "state" {
            st.put("state", &msg).await?;
        }
        if TO_PUPILS.iter().any(|t| msg["t"] == *t) {
            st.put("quiz", &msg).await?;
        }
        let out = msg.to_string();
        for ws in self.state.get_websockets_with_tag(to.as_str()) {
            let _ = ws.send_with_str(&out);
        }
        Ok(())
    }

    /// What a client needs on joining: the latest sequence number and, for the remote, the board's last state.
    async fn hello(&self, role: Role) -> Result<serde_json::Value> {
        let state = match role {
            Role::Remote => self.state.storage().get::<serde_json::Value>("state").await?,
            Role::Pupil => self.state.storage().get::<serde_json::Value>("quiz").await?,
            Role::Board => None,
        };
        Ok(json!({ "t": "hello", "seq": self.log().await?.seq, "state": state }))
    }
}

impl DurableObject for Room {
    fn new(state: State, _env: Env) -> Self {
        Self { state }
    }

    async fn fetch(&self, mut req: Request) -> Result<Response> {
        let st = self.state.storage();
        let owner = st.get::<i64>("owner").await?;
        if req.path() == "/init" {
            let i: Init = req.json().await?;
            return match owner {
                None => {
                    st.put("owner", i.owner).await?;
                    st.set_alarm(Date::now().as_millis() as i64 + TTL_MS).await?;
                    Response::ok("")
                }
                Some(o) if o == i.owner => Response::ok(""),
                Some(_) => Response::error("taken", 409),
            };
        }
        let user: Option<i64> = req.headers().get("x-user")?.and_then(|u| u.parse().ok());
        let role = req.headers().get("x-role")?.and_then(|r| Role::parse(&r));
        let (Some(o), Some(role), Some(user)) = (owner, role, user) else { return fail(404, "not_found", "No such room. Open it again on the board.") };
        if role.owner_only() && user != o {
            return fail(403, "not_yours", "Sign in on this phone with the same account as the board.");
        }
        let name = req.headers().get("x-name")?.unwrap_or_default();
        let name: String = url::form_urlencoded::parse(format!("n={name}").as_bytes()).next().map(|(_, v)| v.into_owned()).unwrap_or_default();
        // The board lists who has joined the quiz.
        let joined = json!({ "t": "joined", "uid": user, "name": name });
        match req.path().rsplit('/').next().unwrap_or_default() {
            "ws" => {
                if req.headers().get("upgrade")?.as_deref() != Some("websocket") {
                    return fail(426, "websocket", "Expected a WebSocket.");
                }
                let pair = WebSocketPair::new()?;
                let uid = user.to_string();
                let tag: String = if name.is_empty() { "?".into() } else { name.chars().take(60).collect() };
                self.state.accept_websocket_with_tags(&pair.server, &[role.as_str(), &uid, &tag]);
                if role == Role::Pupil {
                    self.deliver(Role::Board, joined).await?;
                }
                pair.server.send_with_str(self.hello(role).await?.to_string())?;
                Response::from_websocket(pair.client)
            }
            "send" => {
                let text = req.text().await?;
                if self.handle(role, (user, &name), &text).await? { ok(&json!({ "ok": true })) } else { fail(400, "bad_message", "That message is not allowed.") }
            }
            "poll" => {
                let since: Option<u64> = req.url()?.query_pairs().find(|(k, _)| k == "since").and_then(|(_, v)| v.parse().ok());
                match since {
                    None => {
                        if role == Role::Pupil {
                            self.deliver(Role::Board, joined).await?;
                        }
                        ok(&self.hello(role).await?)
                    }
                    Some(s) => ok(&json!({ "items": self.log().await?.since(role, s) })),
                }
            }
            _ => fail(404, "not_found", "No such room route."),
        }
    }

    async fn websocket_message(&self, ws: WebSocket, message: WebSocketIncomingMessage) -> Result<()> {
        // Tags are [role, user id, name], set when the socket joined.
        let tags = self.state.get_tags(&ws);
        let role = tags.first().and_then(|r| Role::parse(r));
        let uid = tags.get(1).and_then(|u| u.parse().ok()).unwrap_or(0);
        let name = tags.get(2).cloned().unwrap_or_default();
        if let (Some(role), WebSocketIncomingMessage::String(text)) = (role, message) {
            self.handle(role, (uid, &name), &text).await?;
        }
        Ok(())
    }

    async fn websocket_close(&self, ws: WebSocket, _code: usize, _reason: String, _clean: bool) -> Result<()> {
        let _ = ws.close(Some(1000), Some("bye"));
        Ok(())
    }

    async fn websocket_error(&self, _ws: WebSocket, _error: Error) -> Result<()> {
        Ok(())
    }

    /// The room's time is up: close the sockets and forget everything.
    async fn alarm(&self) -> Result<Response> {
        for ws in self.state.get_websockets() {
            let _ = ws.close(Some(1001), Some("room closed"));
        }
        self.state.storage().delete_all().await?;
        Response::ok("")
    }
}
