//! Adult password reset by emailed code (B7). The start answer never says whether an account exists.
use crate::auth::{audit, client_ip, hit_limit, new_salt, signed_in};
use crate::ctx::{db, random, Ctx, Cx};
use crate::db::{n, now, s};
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::tri;
use lms_core::auth::{pick_identifier, same, Ident};
use lms_core::ident::{hash_secret, password_problem};
use lms_core::reset::{check_code, reset_code, Check, PER_IDENTIFIER_PER_HOUR, PER_IP_PER_HOUR, RESET_MINUTES};
use serde::Deserialize;
use serde_json::json;
use worker::{Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.post_async("/api/auth/reset/start", start).post_async("/api/auth/reset/finish", finish)
}

#[derive(Deserialize)]
struct Start { identifier: String }
#[derive(Deserialize)]
struct Finish { identifier: String, code: String, password: String }
#[derive(Deserialize)]
struct Who { id: i64 }

/// Password accounts only, found by email. Phones need SMS, which is not set up: they get no code.
async fn adult_by(cx: &Cx, identifier: &str) -> Result<Option<Who>> {
    let Ident::Email(e) = pick_identifier(identifier) else { return Ok(None) };
    db(cx)?
        .prepare("SELECT id FROM users WHERE email = ?1 AND secret_kind = 'password' AND disabled = 0 AND deleted_at IS NULL")
        .bind(&[s(&e)])?
        .first(None)
        .await
}

/// POST /api/auth/reset/start {identifier} → always {ok:true}.
async fn start(mut req: Request, cx: Cx) -> Result<Response> {
    let b: Start = tri!(read_json(&mut req, MAX_JSON).await);
    let id_key = format!("reset:{}", b.identifier.trim().to_lowercase());
    let ip_key = format!("reset-ip:{}", client_ip(&req));
    // Codes per account per hour come from the admin panel (security.reset.perHour).
    let per_id = crate::config::int(&crate::config::platform(&cx.env).await, "security.reset.perHour", PER_IDENTIFIER_PER_HOUR);
    let limited = hit_limit(&cx, &id_key, per_id, 3600).await? | hit_limit(&cx, &ip_key, PER_IP_PER_HOUR, 3600).await?;
    if !limited {
        if let Some(u) = adult_by(&cx, &b.identifier).await? {
            let code = reset_code(random::<4>());
            let salt = new_salt();
            db(&cx)?
                .prepare("INSERT OR REPLACE INTO reset_codes (user_id, code_hash, salt, channel, tries, expires_at) VALUES (?1, ?2, ?3, 'email', 0, ?4)")
                .bind(&[n(u.id), s(&hash_secret(&code, &salt)), s(&salt), n(now() + RESET_MINUTES * 60)])?
                .run()
                .await?;
            crate::notify::user(&cx.env, "reset", u.id, "", &[("code", &code)]).await;
        }
    }
    ok(&json!({ "ok": true }))
}

/// POST /api/auth/reset/finish {identifier, code, password} → the signed-in answer, all other sessions ended.
async fn finish(mut req: Request, cx: Cx) -> Result<Response> {
    let b: Finish = tri!(read_json(&mut req, MAX_JSON).await);
    if let Some(m) = password_problem(&b.password) {
        return fail(400, "bad_password", m);
    }
    if b.password.chars().count() < crate::config::int(&crate::config::platform(&cx.env).await, "security.password.minLength", 8) as usize {
        return fail(400, "bad_password", "That password is too short.");
    }
    let bad = || fail(400, "bad_code", "That code is not right or has run out. Ask for a new one.");
    let Some(u) = adult_by(&cx, &b.identifier).await? else { return bad() };
    #[derive(Deserialize)]
    struct Code { code_hash: String, salt: String, tries: i64, expires_at: i64 }
    let db = db(&cx)?;
    let Some(c): Option<Code> = db.prepare("SELECT code_hash, salt, tries, expires_at FROM reset_codes WHERE user_id = ?1").bind(&[n(u.id)])?.first(None).await? else {
        return bad();
    };
    let matches = same(&hash_secret(b.code.trim(), &c.salt), &c.code_hash);
    match check_code(now(), c.expires_at, c.tries, matches) {
        Check::Ok => {}
        Check::Wrong { remove: false } => {
            db.prepare("UPDATE reset_codes SET tries = tries + 1 WHERE user_id = ?1").bind(&[n(u.id)])?.run().await?;
            return bad();
        }
        _ => {
            db.prepare("DELETE FROM reset_codes WHERE user_id = ?1").bind(&[n(u.id)])?.run().await?;
            return bad();
        }
    }
    let salt = new_salt();
    db.batch(vec![
        db.prepare("UPDATE users SET secret_hash = ?1, salt = ?2, failed = 0, locked_until = 0 WHERE id = ?3").bind(&[s(&hash_secret(&b.password, &salt)), s(&salt), n(u.id)])?,
        db.prepare("DELETE FROM sessions WHERE user_id = ?1").bind(&[n(u.id)])?,
        db.prepare("DELETE FROM reset_codes WHERE user_id = ?1").bind(&[n(u.id)])?,
    ])
    .await?;
    audit(&cx, u.id, "user.reset_password", &format!("user:{}", u.id), json!({})).await?;
    signed_in(&cx, u.id).await
}
