//! Native-app plumbing (backend-changes B1, B2, B4, B5): `/api/v1` alias, version gate, idempotent writes, ETags.
use crate::ctx::{cookie, Ctx};
use crate::db::{n, now, s};
use crate::http::{fail, ok};
use lms_core::client::{etag, etag_matches, parse_client, valid_idem_key};
use lms_core::ident::sha256_hex;
use serde::Deserialize;
use std::cell::RefCell;
use worker::*;

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.get_async("/api/app/config", config)
}

/// Settings `app.<platform>.*` on the platform org, cached per isolate for a minute.
#[derive(Clone)]
struct AppSettings { min: i64, latest: i64, url: String }

thread_local! {
    static CACHE: RefCell<Option<(String, i64, AppSettings)>> = const { RefCell::new(None) };
}

async fn app_settings(env: &Env, platform: &str) -> Result<AppSettings> {
    if let Some(v) = CACHE.with(|c| c.borrow().as_ref().filter(|(p, at, _)| p == platform && *at > now() - 60).map(|(_, _, v)| v.clone())) {
        return Ok(v);
    }
    let all = crate::settings::get_settings(&env.d1("DB")?, 1).await?;
    let int = |k: &str| all.get(&format!("app.{platform}.{k}")).and_then(|v| v.as_i64()).unwrap_or(0);
    let v = AppSettings {
        min: int("minVersionCode"),
        latest: int("latestVersionCode"),
        url: all.get(&format!("app.{platform}.updateUrl")).and_then(|v| v.as_str()).unwrap_or_default().to_string(),
    };
    CACHE.with(|c| *c.borrow_mut() = Some((platform.to_string(), now(), v.clone())));
    Ok(v)
}

#[derive(Deserialize)]
struct ConfigQ { platform: Option<String> }

async fn config(req: Request, cx: RouteContext<Ctx>) -> Result<Response> {
    let q: ConfigQ = req.query().unwrap_or(ConfigQ { platform: None });
    let platform = q.platform.unwrap_or_else(|| "android".into());
    if platform != "android" {
        return fail(404, "not_found", "No app for that platform.");
    }
    let a = app_settings(&cx.env, &platform).await?;
    ok(&serde_json::json!({ "platform": platform, "minVersionCode": a.min, "latestVersionCode": a.latest, "updateUrl": a.url, "serverTime": now() }))
}

/// `/api/v1/x` is the same route as `/api/x`: rebuild the request with the shorter path.
pub fn unversion(req: Request) -> Result<Request> {
    let mut url = req.url()?;
    let path = url.path().replacen("/api/v1/", "/api/", 1);
    url.set_path(&path);
    let mut init = RequestInit::new();
    init.with_method(req.method()).with_headers(req.headers().clone());
    if !matches!(req.method(), Method::Get | Method::Head) {
        init.with_body(req.inner().body().map(Into::into));
    }
    Request::new_with_init(url.as_str(), &init)
}

/// 426 for an app older than `app.<platform>.minVersionCode` (except the config and health routes it needs).
pub async fn too_old(req: &Request, env: &Env) -> Result<Option<Response>> {
    let Some(h) = req.headers().get("x-client")? else { return Ok(None) };
    let Some((platform, code)) = parse_client(&h) else { return Ok(None) };
    let path = req.path();
    if path == "/api/app/config" || path == "/api/health" || platform != "android" {
        return Ok(None);
    }
    let a = app_settings(env, platform).await?;
    Ok(if code < a.min { Some(fail(426, "upgrade_required", "Please update the app.")?) } else { None })
}

/// What to do with a write that carries `Idempotency-Key`.
pub enum Idem {
    None,
    Done(Response),
    Record { user: i64, key: String, route: String },
}

fn bearer(req: &Request) -> Option<String> {
    let h = req.headers().get("authorization").ok().flatten();
    h.and_then(|h| h.strip_prefix("Bearer ").map(str::to_string)).or_else(|| cookie(req, "sid"))
}

pub async fn idem_begin(req: &Request, env: &Env) -> Result<Idem> {
    if matches!(req.method(), Method::Get | Method::Head | Method::Options) {
        return Ok(Idem::None);
    }
    let Some(key) = req.headers().get("idempotency-key")? else { return Ok(Idem::None) };
    if !valid_idem_key(&key) {
        return Ok(Idem::Done(fail(400, "bad_input", "Idempotency-Key must be 8 to 64 visible characters.")?));
    }
    let Some(t) = bearer(req) else { return Ok(Idem::None) };
    let db = env.d1("DB")?;
    #[derive(Deserialize)]
    struct U { user_id: i64 }
    let u: Option<U> = db.prepare("SELECT user_id FROM sessions WHERE token_hash = ?1 AND expires_at > ?2").bind(&[s(&sha256_hex(&t)), n(now())])?.first(None).await?;
    // Not signed in: the route itself answers 401.
    let Some(U { user_id }) = u else { return Ok(Idem::None) };
    let route = format!("{} {}", req.method(), req.path());
    #[derive(Deserialize)]
    struct Row { route: String, status: u16, body: String }
    let row: Option<Row> = db.prepare("SELECT route, status, body FROM idempotency WHERE user_id = ?1 AND key = ?2").bind(&[n(user_id), s(&key)])?.first(None).await?;
    Ok(match row {
        Some(r) if r.route == route => {
            let mut resp = Response::ok(r.body)?.with_status(r.status);
            resp.headers_mut().set("content-type", "application/json")?;
            resp.headers_mut().set("idempotent-replay", "true")?;
            Idem::Done(resp)
        }
        Some(_) => Idem::Done(fail(422, "key_reused", "This Idempotency-Key was used for another request.")?),
        None => Idem::Record { user: user_id, key, route },
    })
}

/// Reads a response body so it can be stored or hashed, and gives back an identical response.
async fn take_body(resp: Response) -> Result<(String, Response)> {
    let status = resp.status_code();
    let headers = resp.headers().clone();
    let mut resp = resp;
    let body = resp.text().await?;
    let again = Response::ok(body.clone())?.with_status(status).with_headers(headers);
    Ok((body, again))
}

pub async fn idem_end(env: &Env, user: i64, key: &str, route: &str, resp: Response) -> Result<Response> {
    if resp.status_code() >= 500 {
        return Ok(resp);
    }
    let (body, resp) = take_body(resp).await?;
    if body.len() <= 65_536 {
        let db = env.d1("DB")?;
        db.prepare("INSERT OR IGNORE INTO idempotency (user_id, key, route, status, body, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
            .bind(&[n(user), s(key), s(route), n(resp.status_code() as i64), s(&body), n(now())])?
            .run()
            .await?;
        // shortcut: sweep on ~1 in 32 stored writes; move to a cron trigger if the table grows past ~100k rows.
        if crate::ctx::random::<1>()[0] < 8 {
            db.prepare("DELETE FROM idempotency WHERE created_at < ?1").bind(&[n(now() - 7 * 86400)])?.run().await?;
        }
    }
    Ok(resp)
}

/// Weak ETag on every 200 JSON answer to a GET; 304 when the client already has it.
pub async fn with_etag(req_inm: Option<String>, resp: Response) -> Result<Response> {
    let json = resp.headers().get("content-type")?.is_some_and(|c| c.starts_with("application/json"));
    if resp.status_code() != 200 || !json {
        return Ok(resp);
    }
    let (body, mut resp) = take_body(resp).await?;
    let tag = etag(&body);
    resp.headers_mut().set("etag", &tag)?;
    resp.headers_mut().set("cache-control", "private, no-cache")?;
    if req_inm.is_some_and(|i| etag_matches(&i, &tag)) {
        let headers = resp.headers().clone();
        return Ok(Response::empty()?.with_status(304).with_headers(headers));
    }
    Ok(resp)
}
