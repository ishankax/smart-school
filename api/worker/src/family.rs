//! Children's accounts, parent-child links, and per-user views guarded by lms_core::can.
use crate::auth::{audit, hit_limit, new_salt, require_user, User, USER_COLS};
use crate::ctx::{db, random, Ctx, Cx};
use crate::db::{n, now, s};
use crate::facts::{load_actor, load_facts};
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::tri;
use lms_core::can::{can, Action, Role, Target};
use lms_core::family::{validate_child, CHILDREN_PER_CREATOR_PER_DAY};
use lms_core::ident::{hash_secret, link_code, norm_text, password_problem, pin_problem, username_from};
use serde::Deserialize;
use std::collections::HashSet;
use worker::{Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.post_async("/api/children", create)
        .get_async("/api/children", list)
        .post_async("/api/children/link", link)
        .post_async("/api/children/:id/link-code/rotate", rotate_code)
        .get_async("/api/users/:id", view)
        .post_async("/api/users/:id/reset-secret", reset_secret)
}

#[derive(Deserialize)]
struct Id { id: i64 }

/// True when the signed-in actor may do `action` to user `target`.
pub(crate) async fn allowed(cx: &Cx, actor: i64, action: Action, target: i64) -> Result<bool> {
    let db = db(cx)?;
    let a = load_actor(&db, actor).await?;
    let f = load_facts(&db, &[target], &[]).await?;
    Ok(can(&a, action, Target::User(target), &f))
}

fn param_id(cx: &Cx) -> Option<i64> {
    cx.param("id")?.parse().ok()
}

async fn new_link_code(cx: &Cx) -> Result<String> {
    let db = db(cx)?;
    for _ in 0..5 {
        let c = link_code(random::<8>());
        let hit: Option<Id> = db.prepare("SELECT id FROM users WHERE link_code = ?1").bind(&[s(&c)])?.first(None).await?;
        if hit.is_none() {
            return Ok(c);
        }
    }
    Err("could not make a unique link code".into())
}

#[derive(Deserialize)]
struct NewChild { name: String, grade: u8, lang: String, pin: String }

async fn create(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let b: NewChild = tri!(read_json(&mut req, MAX_JSON).await);
    let db = db(&cx)?;
    let actor = load_actor(&db, me.id).await?;
    if !can(&actor, Action::ChildCreate, Target::None, &Default::default()) {
        return fail(403, "forbidden", "Only parents and teachers can add children.");
    }
    if let Some(m) = validate_child(&b.name, b.grade, &b.lang, &b.pin) {
        return fail(400, "bad_input", m);
    }
    if hit_limit(&cx, &format!("child:{}", me.id), CHILDREN_PER_CREATOR_PER_DAY, 86400).await? {
        return fail(429, "slow_down", "You have added many children today. Try again tomorrow.");
    }
    let name = norm_text(&b.name);
    let base = username_from(&name, &HashSet::new());
    #[derive(Deserialize)]
    struct U { username: String }
    let taken: HashSet<String> = db
        .prepare("SELECT username FROM users WHERE username LIKE ?1")
        .bind(&[s(&format!("{base}%"))])?
        .all()
        .await?
        .results::<U>()?
        .into_iter()
        .map(|u| u.username.to_lowercase())
        .collect();
    let username = username_from(&name, &taken);
    let code = new_link_code(&cx).await?;
    let salt = new_salt();
    let child: Option<Id> = db
        .prepare("INSERT INTO users (name, username, secret_hash, salt, secret_kind, lang, grade, link_code, created_by, created_at) VALUES (?1, ?2, ?3, ?4, 'pin', ?5, ?6, ?7, ?8, ?9) RETURNING id")
        .bind(&[s(&name), s(&username), s(&hash_secret(&b.pin, &salt)), s(&salt), s(&b.lang), n(b.grade as i64), s(&code), n(me.id), n(now())])?
        .first(None)
        .await?;
    let child = child.map(|c| c.id).unwrap_or_default();
    let mut orgs: Vec<i64> = actor.memberships.iter().filter(|m| m.active && matches!(m.role, Role::Parent | Role::Teacher)).map(|m| m.org_id).collect();
    orgs.sort();
    orgs.dedup();
    if orgs.is_empty() {
        orgs.push(1);
    }
    let mut stmts = Vec::new();
    for o in &orgs {
        stmts.push(
            db.prepare("INSERT OR IGNORE INTO memberships (user_id, org_id, role, scope, status, granted_by, created_at) VALUES (?1, ?2, 'student', 'own', 'active', ?3, ?4)")
                .bind(&[n(child), n(*o), n(me.id), n(now())])?,
        );
    }
    if actor.memberships.iter().any(|m| m.active && m.role == Role::Parent) {
        stmts.push(db.prepare("INSERT INTO family_links (parent_id, child_id, relation, created_at) VALUES (?1, ?2, NULL, ?3)").bind(&[n(me.id), n(child), n(now())])?);
    }
    db.batch(stmts).await?;
    audit(&cx, me.id, "child.create", &format!("user:{child}"), serde_json::json!({ "grade": b.grade })).await?;
    let c = user_row(&cx, child).await?;
    ok(&serde_json::json!({ "child": c, "username": username, "linkCode": code }))
}

async fn user_row(cx: &Cx, id: i64) -> Result<Option<User>> {
    db(cx)?.prepare(&format!("SELECT {USER_COLS} FROM users WHERE id = ?1")).bind(&[n(id)])?.first(None).await
}

async fn list(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let rows = db(&cx)?
        .prepare(&format!(
            "SELECT {USER_COLS}, link_code AS linkCode FROM users WHERE secret_kind = 'pin' AND (created_by = ?1 OR id IN (SELECT child_id FROM family_links WHERE parent_id = ?1)) ORDER BY name"
        ))
        .bind(&[n(me.id)])?
        .all()
        .await?
        .results::<serde_json::Value>()?;
    ok(&serde_json::json!({ "children": rows }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Link { link_code: String, relation: Option<String> }

async fn link(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let b: Link = tri!(read_json(&mut req, MAX_JSON).await);
    if me.secret_kind == "pin" {
        return fail(403, "forbidden", "Children cannot link other children.");
    }
    if hit_limit(&cx, &format!("link:{}", me.id), 10, 3600).await? {
        return fail(429, "slow_down", "Too many tries. Try again in an hour.");
    }
    let code = b.link_code.trim().to_uppercase();
    let db = db(&cx)?;
    let child: Option<Id> = db.prepare("SELECT id FROM users WHERE link_code = ?1 AND secret_kind = 'pin'").bind(&[s(&code)])?.first(None).await?;
    let Some(child) = child else { return fail(404, "not_found", "No child has that code.") };
    if child.id == me.id {
        return fail(400, "bad_input", "You cannot link to yourself.");
    }
    let relation = b.relation.map(|r| norm_text(&r)).filter(|r| !r.is_empty() && r.chars().count() <= 30);
    db.prepare("INSERT OR IGNORE INTO family_links (parent_id, child_id, relation, created_at) VALUES (?1, ?2, ?3, ?4)")
        .bind(&[n(me.id), n(child.id), relation.as_deref().map_or(worker::wasm_bindgen::JsValue::NULL, s), n(now())])?
        .run()
        .await?;
    db.prepare("INSERT OR IGNORE INTO memberships (user_id, org_id, role, scope, status, created_at) VALUES (?1, 1, 'parent', 'own', 'active', ?2)")
        .bind(&[n(me.id), n(now())])?
        .run()
        .await?;
    audit(&cx, me.id, "child.link", &format!("user:{}", child.id), serde_json::json!({})).await?;
    // Every other adult already linked hears about it (security: a leaked link code). Once per new link.
    #[derive(Deserialize)]
    struct P { parent_id: i64, child: String }
    let others: Vec<P> = db
        .prepare("SELECT f.parent_id, u.name AS child FROM family_links f JOIN users u ON u.id = f.child_id WHERE f.child_id = ?1 AND f.parent_id != ?2")
        .bind(&[n(child.id), n(me.id)])?
        .all()
        .await?
        .results()?;
    for p in others {
        crate::notify::user(&cx.env, "child_linked", p.parent_id, &format!("link:{}:{}", child.id, me.id), &[("child", &p.child), ("who", &me.name)]).await;
    }
    ok(&serde_json::json!({ "child": user_row(&cx, child.id).await? }))
}

async fn view(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(id) = param_id(&cx) else { return fail(404, "not_found", "No such user.") };
    if !allowed(&cx, me.id, Action::UserView, id).await? {
        return fail(404, "not_found", "No such user.");
    }
    match user_row(&cx, id).await? {
        Some(u) => ok(&serde_json::json!({ "user": u })),
        None => fail(404, "not_found", "No such user."),
    }
}

#[derive(Deserialize)]
struct Secret { secret: String }

async fn reset_secret(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let b: Secret = tri!(read_json(&mut req, MAX_JSON).await);
    let Some(id) = param_id(&cx) else { return fail(404, "not_found", "No such user.") };
    if !allowed(&cx, me.id, Action::UserEdit, id).await? {
        return fail(404, "not_found", "No such user.");
    }
    let Some(u) = user_row(&cx, id).await? else { return fail(404, "not_found", "No such user.") };
    let problem = if u.secret_kind == "pin" { pin_problem(&b.secret) } else { password_problem(&b.secret) };
    if let Some(m) = problem {
        return fail(400, "bad_input", m);
    }
    let salt = new_salt();
    let db = db(&cx)?;
    db.batch(vec![
        db.prepare("UPDATE users SET secret_hash = ?1, salt = ?2, failed = 0, locked_until = 0 WHERE id = ?3").bind(&[s(&hash_secret(&b.secret, &salt)), s(&salt), n(id)])?,
        db.prepare("DELETE FROM sessions WHERE user_id = ?1").bind(&[n(id)])?,
    ])
    .await?;
    audit(&cx, me.id, "user.reset_secret", &format!("user:{id}"), serde_json::json!({})).await?;
    ok(&serde_json::json!({ "ok": true }))
}

async fn rotate_code(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(id) = param_id(&cx) else { return fail(404, "not_found", "No such user.") };
    if !allowed(&cx, me.id, Action::UserEdit, id).await? {
        return fail(404, "not_found", "No such user.");
    }
    let code = new_link_code(&cx).await?;
    db(&cx)?.prepare("UPDATE users SET link_code = ?1 WHERE id = ?2 AND secret_kind = 'pin'").bind(&[s(&code), n(id)])?.run().await?;
    audit(&cx, me.id, "child.rotate_code", &format!("user:{id}"), serde_json::json!({})).await?;
    ok(&serde_json::json!({ "linkCode": code }))
}
