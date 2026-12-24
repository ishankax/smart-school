//! Sign-up, sign-in, sessions per device, and the account switcher.
use crate::ctx::{cookie, db, random, set_cookie, Cx};
use crate::db::{n, now, s};
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::tri;
use lms_core::auth::{pick_identifier, same, switch_allowed, Ident};
use crate::config;
use lms_core::ident::{hash_secret, hex32, norm_email, norm_text, normalize_phone, password_problem, sha256_hex};
use serde::{Deserialize, Serialize};
use worker::{wasm_bindgen::JsValue, Request, Response, Result, Router};

pub const USER_COLS: &str = "id, name, username, email, phone, lang, grade, secret_kind, is_platform_admin, avatar, theme";

#[derive(Serialize, Deserialize, Clone)]
pub struct User {
    pub id: i64,
    pub name: String,
    pub username: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub lang: String,
    pub grade: Option<i64>,
    pub secret_kind: String,
    pub is_platform_admin: i64,
    #[serde(default)]
    pub avatar: Option<String>,
    #[serde(default)]
    pub theme: Option<String>,
}

#[derive(Deserialize)]
pub(crate) struct Cred {
    pub(crate) id: i64,
    secret_hash: String,
    salt: String,
    failed: i64,
    locked_until: i64,
    disabled: i64,
}

pub fn routes(r: Router<'_, crate::ctx::Ctx>) -> Router<'_, crate::ctx::Ctx> {
    r.post_async("/api/auth/register", register)
        .post_async("/api/auth/login", login)
        .post_async("/api/auth/logout", logout)
        .get_async("/api/me", me)
        .post_async("/api/me/contact", contact)
        .post_async("/api/me/look", look)
        .get_async("/api/device/accounts", device_accounts)
        .post_async("/api/device/switch", switch)
        .post_async("/api/auth/refresh", refresh)
        .get_async("/api/me/sessions", sessions)
        .post_async("/api/me/sessions/revoke-others", revoke_others)
        .post_async("/api/me/sessions/:id/revoke", revoke)
}

fn token(req: &Request) -> Option<String> {
    let bearer = req.headers().get("authorization").ok().flatten().and_then(|h| h.strip_prefix("Bearer ").map(str::to_string));
    bearer.or_else(|| cookie(req, "sid")).filter(|t| t.len() == 64 && t.bytes().all(|b| b.is_ascii_hexdigit()))
}

pub async fn current_user(req: &Request, cx: &Cx) -> Result<Option<User>> {
    let Some(t) = token(req) else { return Ok(None) };
    let db = db(cx)?;
    #[derive(Deserialize)]
    struct Row { #[serde(flatten)] user: User, last_seen: Option<i64>, session_seen: Option<i64> }
    let sql = format!(
        "SELECT u.{}, u.last_seen, s.last_seen_at AS session_seen FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?1 AND s.expires_at > ?2 AND u.disabled = 0",
        USER_COLS.replace(", ", ", u.")
    );
    let row: Option<Row> = db.prepare(&sql).bind(&[s(&sha256_hex(&t)), n(now())])?.first(None).await?;
    // Idle sign-out (admin panel: security.session.idleDays): an unused session ends even before it expires.
    let idle = config::int(&config::platform(&cx.env).await, "security.session.idleDays", 30) * 86400;
    if row.as_ref().is_some_and(|r| r.session_seen.unwrap_or(now()) < now() - idle) {
        db.prepare("DELETE FROM sessions WHERE token_hash = ?1").bind(&[s(&sha256_hex(&t))])?.run().await?;
        return Ok(None);
    }
    if let Some(r) = &row {
        if r.last_seen.unwrap_or(0) < now() - 300 {
            db.prepare("UPDATE users SET last_seen = ?1 WHERE id = ?2").bind(&[n(now()), n(r.user.id)])?.run().await?;
        }
        if r.session_seen.unwrap_or(0) < now() - 300 {
            db.prepare("UPDATE sessions SET last_seen_at = ?1 WHERE token_hash = ?2").bind(&[n(now()), s(&sha256_hex(&t))])?.run().await?;
        }
    }
    Ok(row.map(|r| r.user))
}

pub async fn require_user(req: &Request, cx: &Cx) -> Result<std::result::Result<User, Response>> {
    Ok(match current_user(req, cx).await? {
        Some(u) => Ok(u),
        None => Err(fail(401, "signed_out", "Please sign in.")?),
    })
}

pub async fn audit(cx: &Cx, actor: i64, action: &str, target: &str, detail: serde_json::Value) -> Result<()> {
    db(cx)?
        .prepare("INSERT INTO audit_log (actor_id, action, target, detail, at) VALUES (?1, ?2, ?3, ?4, ?5)")
        .bind(&[n(actor), s(action), s(target), s(&detail.to_string()), n(now())])?
        .run()
        .await?;
    Ok(())
}

/// Counts a try under `key`; true when more than `max` tries happened in the window.
pub async fn hit_limit(cx: &Cx, key: &str, max: i64, window_secs: i64) -> Result<bool> {
    #[derive(Deserialize)]
    struct C { count: i64 }
    let t = now();
    let c: Option<C> = db(cx)?
        .prepare(
            "INSERT INTO rate_limits (key, count, window_start) VALUES (?1, 1, ?2) ON CONFLICT(key) DO UPDATE SET \
             count = CASE WHEN window_start < ?3 THEN 1 ELSE count + 1 END, \
             window_start = CASE WHEN window_start < ?3 THEN ?2 ELSE window_start END RETURNING count",
        )
        .bind(&[s(key), n(t), n(t - window_secs)])?
        .first(None)
        .await?;
    Ok(c.map_or(0, |c| c.count) > max)
}

pub fn new_salt() -> String {
    hex::encode(random::<16>())
}

/// Stores session token `t` for `user_id` on this device and sets the `sid` cookie on `resp`.
async fn save_session(cx: &Cx, user_id: i64, t: &str, days: i64, resp: &mut Response) -> Result<()> {
    let db = db(cx)?;
    // Sign-ins also sweep expired sessions and old rate-limit windows (longest window is one day).
    // shortcut: full-table deletes on every sign-in; move to a cron trigger once sessions reach ~100k rows.
    db.batch(vec![
        db.prepare("DELETE FROM sessions WHERE (user_id = ?1 AND device_id = ?2) OR expires_at < ?3").bind(&[n(user_id), s(&cx.data.did), n(now())])?,
        db.prepare("DELETE FROM rate_limits WHERE window_start < ?1").bind(&[n(now() - 2 * 86400)])?,
    ])
    .await?;
    let opt = |v: &Option<String>| v.as_deref().map_or(JsValue::NULL, s);
    db.prepare("INSERT INTO sessions (token_hash, user_id, device_id, created_at, expires_at, device_name, client, last_seen_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?4)")
        .bind(&[s(&sha256_hex(t)), n(user_id), s(&cx.data.did), n(now()), n(now() + days * 86400), opt(&cx.data.device_name), opt(&cx.data.client)])?
        .run()
        .await?;
    set_cookie(resp, cx.data.https, "sid", t, days * 86400);
    Ok(())
}

async fn user_by_id(cx: &Cx, id: i64) -> Result<Option<User>> {
    db(cx)?.prepare(&format!("SELECT {USER_COLS} FROM users WHERE id = ?1")).bind(&[n(id)])?.first(None).await
}

/// Answer for a successful sign-in or switch: the user, the session token (for the apps), and the cookie.
pub(crate) async fn signed_in(cx: &Cx, user_id: i64) -> Result<Response> {
    let user = user_by_id(cx, user_id).await?;
    let t = hex32(random::<32>());
    // Session length from the admin panel: children (PIN accounts) stay signed in longer on family devices.
    let cfg = config::platform(&cx.env).await;
    let child = user.as_ref().is_some_and(|u| u.secret_kind == "pin");
    let days = if child { config::int(&cfg, "security.session.childDays", 90) } else { config::int(&cfg, "security.session.days", 60) };
    let mut resp = ok(&serde_json::json!({ "user": user, "token": t, "expiresAt": now() + days * 86400 }))?;
    save_session(cx, user_id, &t, days, &mut resp).await?;
    Ok(resp)
}

#[derive(Deserialize)]
struct Register {
    name: String,
    email: Option<String>,
    phone: Option<String>,
    password: String,
    lang: String,
    intent: String,
}

async fn register(mut req: Request, cx: Cx) -> Result<Response> {
    let b: Register = tri!(read_json(&mut req, MAX_JSON).await);
    let cfg = config::platform(&cx.env).await;
    let open = if b.intent == "teacher" { config::flag(&cfg, "signup.teacherOpen", true) } else { config::flag(&cfg, "signup.parentOpen", true) };
    if !open {
        return fail(403, "signup_closed", "New accounts are closed for now. Ask your school.");
    }
    if hit_limit(&cx, &format!("register:{}", client_ip(&req)), config::int(&cfg, "security.signup.perIpPerHour", 100), 3600).await? {
        security_event(&cx, 0, "security.signup_limited", "").await;
        return fail(429, "slow_down", "Too many new accounts from here. Try again later.");
    }
    let name = norm_text(&b.name);
    if name.is_empty() || name.chars().count() > 80 {
        return fail(400, "bad_name", "Enter your name (up to 80 characters).");
    }
    let email = b.email.as_deref().filter(|e| !e.trim().is_empty()).map(|e| norm_email(e).ok_or(()));
    let phone = b.phone.as_deref().filter(|p| !p.trim().is_empty()).map(|p| normalize_phone(p).ok_or(()));
    let (email, phone) = match (email, phone) {
        (Some(Err(())), _) => return fail(400, "bad_email", "That email address does not look right."),
        (_, Some(Err(()))) => return fail(400, "bad_phone", "Enter a Sri Lankan phone number."),
        (None, None) => return fail(400, "need_contact", "Enter an email address or a phone number."),
        (e, p) => (e.map(Result::unwrap), p.map(Result::unwrap)),
    };
    if email.is_none() && config::flag(&cfg, "signup.emailRequired", false) {
        return fail(400, "need_email", "Enter an email address.");
    }
    if let Some(m) = password_problem(&b.password) {
        return fail(400, "bad_password", m);
    }
    if b.password.chars().count() < config::int(&cfg, "security.password.minLength", 8) as usize {
        return fail(400, "bad_password", "That password is too short.");
    }
    if !matches!(b.lang.as_str(), "si" | "en" | "ta") || !matches!(b.intent.as_str(), "parent" | "teacher") {
        return fail(400, "bad_input", "Choose a language and whether you are a parent or a teacher.");
    }
    let db = db(&cx)?;
    let js = |o: &Option<String>| o.as_deref().map_or(JsValue::NULL, s);
    #[derive(Deserialize)]
    struct Id { id: i64 }
    let clash: Option<Id> = db.prepare("SELECT id FROM users WHERE email = ?1 OR phone = ?2").bind(&[js(&email), js(&phone)])?.first(None).await?;
    if clash.is_some() {
        return fail(409, "exists", "An account with that email or phone already exists. Sign in instead.");
    }
    let salt = new_salt();
    // A sign-up racing this one for the same phone or email hits the UNIQUE index: answer as for a clash.
    let Ok(id) = db
        .prepare("INSERT INTO users (name, email, phone, secret_hash, salt, secret_kind, lang, created_at) VALUES (?1, ?2, ?3, ?4, ?5, 'password', ?6, ?7) RETURNING id")
        .bind(&[s(&name), js(&email), js(&phone), s(&hash_secret(&b.password, &salt)), s(&salt), s(&b.lang), n(now())])?
        .first::<Id>(None)
        .await
    else {
        return fail(409, "exists", "An account with that email or phone already exists. Sign in instead.");
    };
    let id = id.map(|i| i.id).unwrap_or_default();
    db.prepare("INSERT INTO memberships (user_id, org_id, role, scope, status, created_at) VALUES (?1, 1, ?2, 'own', 'active', ?3)")
        .bind(&[n(id), s(&b.intent), n(now())])?
        .run()
        .await?;
    if email.is_some() {
        crate::notify::user(&cx.env, "welcome", id, "", &[]).await;
    }
    signed_in(&cx, id).await
}

pub(crate) fn client_ip(req: &Request) -> String {
    req.headers().get("cf-connecting-ip").ok().flatten().unwrap_or_default()
}

/// True when `key` already has more than `max` hits in the last `window_secs` (does not count this call).
async fn over_limit(cx: &Cx, key: &str, max: i64, window_secs: i64) -> Result<bool> {
    #[derive(Deserialize)]
    struct C { count: i64 }
    let c: Option<C> = db(cx)?.prepare("SELECT count FROM rate_limits WHERE key = ?1 AND window_start >= ?2").bind(&[s(key), n(now() - window_secs)])?.first(None).await?;
    Ok(c.is_some_and(|c| c.count >= max))
}

/// Checks `secret` against the account, counting failures and locking after `security.login.maxFails` of them.
/// Returns Ok(None) when the secret is right, or the error response to send.
/// Guessing is capped three ways (limits from the admin panel): tries per account per lock window (counted atomically before
/// hashing, so parallel bursts are refused), the account lock, and 200 wrong tries per network per hour (mobile carriers share IPs).
pub(crate) async fn check_secret(cx: &Cx, req: &Request, c: &Cred, secret: &str) -> Result<Option<Response>> {
    if c.disabled == 1 {
        return Ok(Some(fail(403, "disabled", "This account is switched off. Ask an admin.")?));
    }
    let ip_key = format!("badsecret:{}", client_ip(req));
    // Limits from the admin panel (Security): tries per account, lock time, tries per network per hour.
    let cfg = config::platform(&cx.env).await;
    let (max_fails, lock_min, per_ip) = (config::int(&cfg, "security.login.maxFails", 10), config::int(&cfg, "security.login.lockMinutes", 15), config::int(&cfg, "security.login.perIpPerHour", 200));
    if c.locked_until > now()
        || hit_limit(cx, &format!("secret:{}", c.id), max_fails, lock_min * 60).await?
        || over_limit(cx, &ip_key, per_ip, 3600).await?
    {
        security_event(cx, c.id, "security.locked_out", &format!("user:{}", c.id)).await;
        return Ok(Some(fail(429, "locked", &format!("Too many wrong tries. Wait {lock_min} minutes."))?));
    }
    let db = db(cx)?;
    if same(&hash_secret(secret, &c.salt), &c.secret_hash) {
        db.prepare("UPDATE users SET failed = 0 WHERE id = ?1").bind(&[n(c.id)])?.run().await?;
        return Ok(None);
    }
    db.prepare(
        "UPDATE users SET locked_until = CASE WHEN failed + 1 >= ?1 THEN ?2 ELSE locked_until END, \
         failed = CASE WHEN failed + 1 >= ?1 THEN 0 ELSE failed + 1 END WHERE id = ?3",
    )
    .bind(&[n(max_fails), n(now() + lock_min * 60), n(c.id)])?
    .run()
    .await?;
    hit_limit(cx, &ip_key, per_ip, 3600).await?;
    security_event(cx, c.id, "security.login_failed", &format!("user:{}", c.id)).await;
    Ok(Some(fail(401, "bad_login", "Wrong sign-in details.")?))
}

pub(crate) async fn cred_by(cx: &Cx, where_sql: &str, v: JsValue) -> Result<Option<Cred>> {
    db(cx)?
        .prepare(&format!("SELECT id, secret_hash, salt, failed, locked_until, disabled FROM users WHERE {where_sql}"))
        .bind(&[v])?
        .first(None)
        .await
}

#[derive(Deserialize)]
struct Login {
    identifier: String,
    secret: String,
}

async fn login(mut req: Request, cx: Cx) -> Result<Response> {
    let b: Login = tri!(read_json(&mut req, MAX_JSON).await);
    let (cred, who) = match pick_identifier(&b.identifier) {
        Ident::Phone(p) => (cred_by(&cx, "phone = ?1", s(&p)).await?, p),
        Ident::Email(e) => (cred_by(&cx, "email = ?1", s(&e)).await?, e),
        Ident::Username(u) => (cred_by(&cx, "username = ?1", s(&u)).await?, u),
    };
    let Some(c) = cred else {
        // Same cost, counters and answers as a real account, so sign-in does not reveal who has one.
        let _ = hash_secret(&b.secret, "0000000000000000");
        let ip_key = format!("badsecret:{}", client_ip(&req));
        let cfg = config::platform(&cx.env).await;
        let (max_fails, lock_min, per_ip) = (config::int(&cfg, "security.login.maxFails", 10), config::int(&cfg, "security.login.lockMinutes", 15), config::int(&cfg, "security.login.perIpPerHour", 200));
        if hit_limit(&cx, &format!("secret:none:{who}"), max_fails, lock_min * 60).await? || over_limit(&cx, &ip_key, per_ip, 3600).await? {
            return fail(429, "locked", &format!("Too many wrong tries. Wait {lock_min} minutes."));
        }
        hit_limit(&cx, &ip_key, per_ip, 3600).await?;
        return fail(401, "bad_login", "Wrong sign-in details.");
    };
    if let Some(r) = check_secret(&cx, &req, &c, &b.secret).await? {
        return Ok(r);
    }
    new_device_notice(&cx, c.id).await?;
    signed_in(&cx, c.id).await
}

/// Emails the account when it signs in on a device it has no session on, unless it has no sessions at all
/// (the first sign-in after sign-up, or after every session ran out).
async fn new_device_notice(cx: &Cx, user: i64) -> Result<()> {
    #[derive(Deserialize)]
    struct S { total: i64, here: Option<i64> }
    let r: Option<S> = db(cx)?
        .prepare("SELECT COUNT(*) AS total, SUM(device_id = ?2) AS here FROM sessions WHERE user_id = ?1 AND expires_at > ?3")
        .bind(&[n(user), s(&cx.data.did), n(now())])?
        .first(None)
        .await?;
    if r.is_some_and(|r| r.total > 0 && r.here.unwrap_or(0) == 0) {
        let device = cx.data.device_name.clone().or_else(|| cx.data.client.clone()).unwrap_or_else(|| "Web browser".into());
        let when = lms_core::notify::lk_time(now());
        crate::notify::user(&cx.env, "new_sign_in", user, "", &[("device", &device), ("when", &when)]).await;
    }
    Ok(())
}

async fn logout(req: Request, cx: Cx) -> Result<Response> {
    if let Some(t) = token(&req) {
        db(&cx)?.prepare("DELETE FROM sessions WHERE token_hash = ?1").bind(&[s(&sha256_hex(&t))])?.run().await?;
    }
    let mut resp = ok(&serde_json::json!({ "ok": true }))?;
    set_cookie(&mut resp, cx.data.https, "sid", "", 0);
    Ok(resp)
}

async fn me(req: Request, cx: Cx) -> Result<Response> {
    let u = tri!(require_user(&req, &cx).await?);
    let db = db(&cx)?;
    let memberships = db
        .prepare("SELECT m.id, m.org_id AS orgId, m.role, m.scope, m.status, o.name_en AS orgName, o.type AS orgType FROM memberships m JOIN orgs o ON o.id = m.org_id WHERE m.user_id = ?1")
        .bind(&[n(u.id)])?
        .all()
        .await?
        .results::<serde_json::Value>()?;
    let children = db
        .prepare(&format!(
            "SELECT {USER_COLS} FROM users WHERE id IN (SELECT child_id FROM family_links WHERE parent_id = ?1) OR (created_by = ?1 AND secret_kind = 'pin') ORDER BY name"
        ))
        .bind(&[n(u.id)])?
        .all()
        .await?
        .results::<User>()?;
    ok(&serde_json::json!({ "user": u, "memberships": memberships, "children": children }))
}

#[derive(Deserialize)]
struct Contact {
    email: String,
    phone: String,
    password: String,
}

/// Sets the signed-in account's email and phone (empty clears one; at least one must stay). Needs the password.
async fn contact(mut req: Request, cx: Cx) -> Result<Response> {
    let u = tri!(require_user(&req, &cx).await?);
    let b: Contact = tri!(read_json(&mut req, MAX_JSON).await);
    if u.secret_kind != "password" {
        return fail(403, "forbidden", "Only accounts with a password have an email or phone.");
    }
    let email = if b.email.trim().is_empty() { None } else { match norm_email(&b.email) { Some(e) => Some(e), None => return fail(400, "bad_email", "That email address does not look right.") } };
    let phone = if b.phone.trim().is_empty() { None } else { match normalize_phone(&b.phone) { Some(p) => Some(p), None => return fail(400, "bad_phone", "Enter a Sri Lankan phone number.") } };
    if email.is_none() && phone.is_none() {
        return fail(400, "need_contact", "Enter an email address or a phone number.");
    }
    let Some(c) = cred_by(&cx, "id = ?1", n(u.id)).await? else { return fail(401, "signed_out", "Please sign in.") };
    if let Some(r) = check_secret(&cx, &req, &c, &b.password).await? {
        return Ok(r);
    }
    let db = db(&cx)?;
    let js = |o: &Option<String>| o.as_deref().map_or(JsValue::NULL, s);
    #[derive(Deserialize)]
    struct Id { id: i64 }
    let clash: Option<Id> = db.prepare("SELECT id FROM users WHERE (email = ?1 OR phone = ?2) AND id != ?3").bind(&[js(&email), js(&phone), n(u.id)])?.first(None).await?;
    if clash.is_some() {
        return fail(409, "exists", "Another account already uses that email or phone.");
    }
    db.prepare("UPDATE users SET email = ?1, phone = ?2 WHERE id = ?3").bind(&[js(&email), js(&phone), n(u.id)])?.run().await?;
    audit(&cx, u.id, "contact.update", &format!("user:{}", u.id), serde_json::json!({ "email": email.is_some(), "phone": phone.is_some() })).await?;
    ok(&serde_json::json!({ "user": user_by_id(&cx, u.id).await? }))
}

async fn device_accounts(_req: Request, cx: Cx) -> Result<Response> {
    let rows = db(&cx)?
        .prepare(
            "SELECT DISTINCT u.id, u.name, CASE u.secret_kind WHEN 'pin' THEN 'child' ELSE 'adult' END AS kind \
             FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.device_id = ?1 AND s.expires_at > ?2 AND u.disabled = 0 ORDER BY u.name",
        )
        .bind(&[s(&cx.data.did), n(now())])?
        .all()
        .await?
        .results::<serde_json::Value>()?;
    ok(&serde_json::json!({ "accounts": rows }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Switch {
    user_id: i64,
    secret: Option<String>,
}

async fn switch(mut req: Request, cx: Cx) -> Result<Response> {
    let b: Switch = tri!(read_json(&mut req, MAX_JSON).await);
    let from = current_user(&req, &cx).await?.map_or(0, |u| u.id);
    if hit_limit(&cx, &format!("switch:{}", cx.data.did), 10, 3600).await? {
        return fail(429, "slow_down", "Too many switches. Try again later.");
    }
    #[derive(Deserialize)]
    struct One { x: i64 }
    let linked: Option<One> = db(&cx)?
        .prepare("SELECT 1 AS x FROM users WHERE id = ?2 AND secret_kind = 'pin' AND (created_by = ?1 OR id IN (SELECT child_id FROM family_links WHERE parent_id = ?1))")
        .bind(&[n(from), n(b.user_id)])?
        .first(None)
        .await?;
    if !switch_allowed(from, b.user_id, linked.is_some()) {
        let Some(secret) = b.secret.filter(|x| !x.is_empty()) else {
            return fail(403, "need_secret", "Enter this account's PIN or password.");
        };
        let Some(c) = cred_by(&cx, "id = ?1", n(b.user_id)).await? else { return fail(404, "not_found", "No such account.") };
        if let Some(r) = check_secret(&cx, &req, &c, &secret).await? {
            return Ok(r);
        }
    }
    signed_in(&cx, b.user_id).await
}

#[derive(Deserialize)]
struct Look { avatar: Option<String>, theme: Option<String> }

/// Set my avatar and theme ("" resets either to the default).
async fn look(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let b: Look = tri!(read_json(&mut req, MAX_JSON).await);
    use lms_core::look::{pick, AVATARS, THEMES};
    let (Ok(avatar), Ok(theme)) = (pick(b.avatar.as_deref(), AVATARS), pick(b.theme.as_deref(), THEMES)) else {
        return fail(400, "bad_input", "Pick an avatar and theme from the list.");
    };
    let v = |o: Option<String>| o.map_or(JsValue::NULL, |x| s(&x));
    db(&cx)?.prepare("UPDATE users SET avatar = ?1, theme = ?2 WHERE id = ?3").bind(&[v(avatar), v(theme), n(me.id)])?.run().await?;
    ok(&serde_json::json!({ "saved": true }))
}

/// New token for the same session (apps call this in the last week of the 60 days); the old token stops working.
async fn refresh(req: Request, cx: Cx) -> Result<Response> {
    let u = tri!(require_user(&req, &cx).await?);
    if hit_limit(&cx, &format!("refresh:{}", u.id), 20, 86400).await? {
        return fail(429, "rate_limited", "Too many refreshes today.");
    }
    if let Some(t) = token(&req) {
        db(&cx)?.prepare("DELETE FROM sessions WHERE token_hash = ?1").bind(&[s(&sha256_hex(&t))])?.run().await?;
    }
    audit(&cx, u.id, "session.refresh", &format!("user:{}", u.id), serde_json::json!({})).await?;
    signed_in(&cx, u.id).await
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct SessionRow {
    id: i64,
    device_name: Option<String>,
    client: Option<String>,
    created_at: i64,
    last_seen_at: Option<i64>,
    expires_at: i64,
    current: bool,
}

/// Every device this account is signed in on (no tokens or device ids are shown).
async fn sessions(req: Request, cx: Cx) -> Result<Response> {
    let u = tri!(require_user(&req, &cx).await?);
    let mine = token(&req).map(|t| sha256_hex(&t)).unwrap_or_default();
    let rows: Vec<SessionRow> = db(&cx)?
        .prepare("SELECT rowid AS id, device_name AS deviceName, client, created_at AS createdAt, last_seen_at AS lastSeenAt, \
                  expires_at AS expiresAt, token_hash = ?3 AS current FROM sessions WHERE user_id = ?1 AND expires_at > ?2 ORDER BY COALESCE(last_seen_at, created_at) DESC")
        .bind(&[n(u.id), n(now()), s(&mine)])?
        .all()
        .await?
        .results::<serde_json::Value>()?
        .into_iter()
        .filter_map(|mut v| {
            // SQLite gives 0/1 for the comparison.
            let cur = v["current"].as_i64() == Some(1);
            v["current"] = serde_json::Value::Bool(cur);
            serde_json::from_value(v).ok()
        })
        .collect();
    ok(&serde_json::json!({ "sessions": rows }))
}

async fn revoke(req: Request, cx: Cx) -> Result<Response> {
    let u = tri!(require_user(&req, &cx).await?);
    let Some(id) = cx.param("id").and_then(|v| v.parse::<i64>().ok()) else { return fail(404, "not_found", "No such session.") };
    let gone = db(&cx)?.prepare("DELETE FROM sessions WHERE rowid = ?1 AND user_id = ?2 RETURNING rowid").bind(&[n(id), n(u.id)])?.all().await?.results::<serde_json::Value>()?.len();
    if gone == 0 {
        return fail(404, "not_found", "No such session.");
    }
    audit(&cx, u.id, "session.revoke", &format!("user:{}", u.id), serde_json::json!({ "session": id })).await?;
    ok(&serde_json::json!({ "revoked": gone }))
}

async fn revoke_others(req: Request, cx: Cx) -> Result<Response> {
    let u = tri!(require_user(&req, &cx).await?);
    let mine = token(&req).map(|t| sha256_hex(&t)).unwrap_or_default();
    let gone = db(&cx)?.prepare("DELETE FROM sessions WHERE user_id = ?1 AND token_hash != ?2 RETURNING rowid").bind(&[n(u.id), s(&mine)])?.all().await?.results::<serde_json::Value>()?.len();
    audit(&cx, u.id, "session.revoke_others", &format!("user:{}", u.id), serde_json::json!({ "revoked": gone })).await?;
    ok(&serde_json::json!({ "revoked": gone }))
}

/// Security events go to the audit log under `security.*` (admin panel > Security). No IP address or secret is
/// stored. Never fails the request.
pub(crate) async fn security_event(cx: &Cx, actor: i64, action: &str, target: &str) {
    if let Err(e) = audit(cx, actor, action, target, serde_json::json!({})).await {
        worker::console_error!("security event {action}: {e}");
    }
}
