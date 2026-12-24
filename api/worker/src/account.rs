//! Account deletion (B8, Google Play requirement). What each table loses is lms_core::account::PLAN.
use crate::auth::{audit, check_secret, cred_by, require_user};
use crate::ctx::{db, random, Ctx, Cx};
use crate::db::{n, now, s};
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::tri;
use lms_core::account::{children_to_delete, statements};
use lms_core::ident::hex32;
use serde::Deserialize;
use serde_json::json;
use worker::{Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.post_async("/api/me/delete", delete_me).post_async("/api/users/:id/delete", delete_child)
}

#[derive(Deserialize)]
struct Password { password: String }
#[derive(Deserialize)]
struct Id { id: i64 }
#[derive(Deserialize)]
struct Link { child_id: i64, parent_id: i64 }

/// Runs the whole plan for one user in one D1 batch.
async fn wipe(cx: &Cx, user: i64) -> Result<()> {
    let db = db(cx)?;
    let (hash, salt) = (hex32(random::<32>()), hex32(random::<32>()));
    let mut stmts = Vec::new();
    for sql in statements() {
        let st = db.prepare(&sql);
        // Only the last statement (the users row) takes the extra values.
        stmts.push(if sql.starts_with("UPDATE users") { st.bind(&[n(user), s(&hash), s(&salt), n(now())])? } else { st.bind(&[n(user)])? });
    }
    db.batch(stmts).await?;
    Ok(())
}

/// POST /api/me/delete {password}: an adult deletes their own account, and the PIN children they created
/// that no other adult is linked to. A wrong password counts as a wrong sign-in try.
async fn delete_me(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    if me.secret_kind != "password" {
        return fail(403, "forbidden", "A child's account is deleted by their parent.");
    }
    let b: Password = tri!(read_json(&mut req, MAX_JSON).await);
    let Some(c) = cred_by(&cx, "id = ?1", n(me.id)).await? else { return fail(404, "not_found", "No such account.") };
    if let Some(r) = check_secret(&cx, &req, &c, &b.password).await? {
        return Ok(r);
    }
    let db = db(&cx)?;
    let created: Vec<Id> = db
        .prepare("SELECT id FROM users WHERE created_by = ?1 AND secret_kind = 'pin' AND deleted_at IS NULL")
        .bind(&[n(me.id)])?
        .all()
        .await?
        .results()?;
    let created: Vec<i64> = created.into_iter().map(|c| c.id).collect();
    let mut links = Vec::new();
    for c in &created {
        let l: Vec<Link> = db.prepare("SELECT child_id, parent_id FROM family_links WHERE child_id = ?1").bind(&[n(*c)])?.all().await?.results()?;
        links.extend(l.into_iter().map(|l| (l.child_id, l.parent_id)));
    }
    let kids = children_to_delete(me.id, &created, &links);
    for k in &kids {
        wipe(&cx, *k).await?;
    }
    wipe(&cx, me.id).await?;
    audit(&cx, me.id, "user.delete", &format!("user:{}", me.id), json!({ "children": kids.len() })).await?;
    // The account row no longer holds the address, so it goes by address, logged without the user.
    if let Some(email) = me.email.as_deref().filter(|e| !e.is_empty()) {
        crate::notify::address(&cx.env, "account_deleted", email, &me.lang, "", &[("name", &me.name)]).await;
    }
    ok(&json!({ "deleted": true, "children": kids }))
}

/// POST /api/users/:id/delete: a parent linked to a PIN child deletes that child's account.
async fn delete_child(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(id) = cx.param("id").and_then(|v| v.parse::<i64>().ok()) else { return fail(404, "not_found", "No such account.") };
    let db = db(&cx)?;
    #[derive(Deserialize)]
    struct Kid { secret_kind: String }
    let kid: Option<Kid> = db
        .prepare("SELECT u.secret_kind FROM users u JOIN family_links f ON f.child_id = u.id WHERE u.id = ?1 AND f.parent_id = ?2 AND u.deleted_at IS NULL")
        .bind(&[n(id), n(me.id)])?
        .first(None)
        .await?;
    match kid {
        Some(k) if k.secret_kind == "pin" && id != me.id => {}
        _ => return fail(404, "not_found", "No such account."),
    }
    wipe(&cx, id).await?;
    audit(&cx, me.id, "user.delete", &format!("user:{id}"), json!({ "children": 0 })).await?;
    ok(&json!({ "deleted": true }))
}
