//! Platform admin screens: user search and switch-off, all orgs, audit log.
use crate::auth::{audit, require_user, User};
use crate::ctx::{db, Ctx, Cx};
use crate::db::{n, s};
use crate::facts::load_actor;
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::paging::{fetch, page_of, with_next, List};
use crate::tri;
use lms_core::can::Role;
use lms_core::ident::norm_text;
use serde::Deserialize;
use serde_json::{json, Value};
use worker::{D1Database, Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.get_async("/api/admin/users", users)
        .post_async("/api/admin/users/:id/disable", disable)
        .get_async("/api/admin/users/:id", user_detail)
        .post_async("/api/admin/users/:id/edit", edit_user)
        .post_async("/api/admin/users/:id/role", set_role)
        .get_async("/api/admin/orgs", orgs)
        .post_async("/api/admin/orgs/import", import_orgs)
        .get_async("/api/admin/orgs/imports", imports)
        .post_async("/api/admin/orgs/imports/:id/undo", undo_import)
        .post_async("/api/admin/orgs/:id/edit", edit_org)
        .post_async("/api/admin/orgs/:id/remove", remove_org)
        .get_async("/api/admin/audit", audit_list)
        .get_async("/api/admin/documents", documents)
}

pub async fn is_platform_admin(db: &D1Database, user: &User) -> Result<bool> {
    let actor = load_actor(db, user.id).await?;
    Ok(actor.platform_admin || actor.memberships.iter().any(|m| m.active && m.role == Role::PlatformAdmin))
}

/// The signed-in platform admin, or the 401/403 response to send.
pub(crate) async fn admin(req: &Request, cx: &Cx) -> Result<std::result::Result<User, Response>> {
    let me = match require_user(req, cx).await? {
        Ok(u) => u,
        Err(r) => return Ok(Err(r)),
    };
    if !is_platform_admin(&db(cx)?, &me).await? {
        return Ok(Err(fail(403, "forbidden", "Only platform admins can open this.")?));
    }
    Ok(Ok(me))
}

fn query(req: &Request, key: &str) -> Option<String> {
    req.url().ok()?.query_pairs().find(|(k, _)| k == key).map(|(_, v)| v.trim().to_string()).filter(|v| !v.is_empty())
}

async fn users(req: Request, cx: Cx) -> Result<Response> {
    tri!(admin(&req, &cx).await?);
    let like = format!("%{}%", query(&req, "q").unwrap_or_default().replace(['%', '_'], ""));
    let rows = db(&cx)?
        .prepare("SELECT id, name, username, email, phone, grade, secret_kind AS secretKind, disabled, is_platform_admin AS isPlatformAdmin, last_seen AS lastSeen \
                  FROM users WHERE name LIKE ?1 OR username LIKE ?1 OR email LIKE ?1 OR phone LIKE ?1 ORDER BY id DESC LIMIT 50")
        .bind(&[s(&like)])?
        .all()
        .await?
        .results::<Value>()?;
    ok(&json!({ "users": rows }))
}

#[derive(Deserialize)]
struct Disable {
    disabled: bool,
}

async fn disable(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(admin(&req, &cx).await?);
    let Some(id) = cx.param("id").and_then(|v| v.parse::<i64>().ok()) else { return fail(400, "bad_input", "Bad user id.") };
    if id == me.id {
        return fail(400, "bad_input", "You cannot switch off your own account.");
    }
    let b: Disable = tri!(read_json(&mut req, MAX_JSON).await);
    let db = db(&cx)?;
    let mut stmts = vec![db.prepare("UPDATE users SET disabled = ?1 WHERE id = ?2").bind(&[n(b.disabled as i64), n(id)])?];
    if b.disabled {
        stmts.push(db.prepare("DELETE FROM sessions WHERE user_id = ?1").bind(&[n(id)])?);
    }
    db.batch(stmts).await?;
    audit(&cx, me.id, if b.disabled { "user.disable" } else { "user.enable" }, &format!("user:{id}"), json!({})).await?;
    ok(&json!({ "ok": true }))
}

/// Schools and classes by number. `q` finds part of a name or the exact number (instr, as D1 caps LIKE patterns at
/// 50 bytes, about 16 Sinhala letters); `name` finds the exact English name.
const ORG_FROM: &str = "orgs o WHERE (?1 = '' OR CAST(o.id AS TEXT) = ?1 OR instr(lower(o.name_en), lower(?1)) OR instr(lower(COALESCE(o.name_si, '')), lower(?1))) \
    AND (?2 = '' OR lower(o.name_en) = lower(?2))";

async fn orgs(req: Request, cx: Cx) -> Result<Response> {
    tri!(admin(&req, &cx).await?);
    let list = List {
        cols: "o.id, o.type, o.parent_id AS parentId, o.name_en AS nameEn, o.name_si AS nameSi, o.funding, o.status, \
               (SELECT COUNT(*) FROM memberships m WHERE m.org_id = o.id AND m.status = 'active') AS members, \
               (SELECT COUNT(*) FROM memberships m WHERE m.org_id = o.id AND m.status = 'pending') AS pending",
        from: ORG_FROM,
        keys: &["o.id"],
        old_limit: 500,
    };
    let pg = match page_of(&req, &list) { Ok(p) => p, Err(e) => return e };
    let text = |k| s(&norm_text(&query(&req, k).unwrap_or_default()));
    let (rows, next) = fetch(&cx, &list, vec![text("q"), text("name")], &pg).await?;
    ok(&with_next(json!({ "orgs": rows }), &pg, next))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct EditOrg { name_en: String, #[serde(default)] name_si: String, funding: String }

/// Rename an organisation or correct its funding type. The platform itself (org 1) is not editable here.
async fn edit_org(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(admin(&req, &cx).await?);
    let Some(id) = user_id(&cx) else { return fail(400, "bad_input", "Bad organisation id.") };
    let b: EditOrg = tri!(read_json(&mut req, MAX_JSON).await);
    let (en, si) = (norm_text(&b.name_en), norm_text(&b.name_si));
    if en.is_empty() || en.chars().count() > 120 || si.chars().count() > 120 || !matches!(b.funding.as_str(), "government" | "private") {
        return fail(400, "bad_input", "Enter a name (up to 120 characters) and the funding type.");
    }
    let done: Option<Value> = db(&cx)?
        .prepare("UPDATE orgs SET name_en = ?1, name_si = NULLIF(?2, ''), funding = ?3 WHERE id = ?4 AND type != 'platform' RETURNING id")
        .bind(&[s(&en), s(&si), s(&b.funding), n(id)])?.first(None).await?;
    if done.is_none() {
        return fail(404, "not_found", "No such organisation.");
    }
    audit(&cx, me.id, "org.edit", &format!("org:{id}"), json!({ "nameEn": en, "nameSi": si, "funding": b.funding })).await?;
    ok(&json!({ "ok": true }))
}

#[derive(Deserialize, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct ImportRow { name_en: String, #[serde(default)] name_si: String, funding: String }

#[derive(Deserialize)]
struct Import { schools: Vec<ImportRow>, #[serde(default)] check: bool, #[serde(default)] import: Option<String> }

const IMPORT_MAX: usize = 1000;

/// The rows of a JSON list (?1) whose English name no school has yet, so sending a list twice adds nothing twice.
const IMPORT_NEW: &str = "(SELECT key AS i, json_extract(value, '$.nameEn') AS en, json_extract(value, '$.nameSi') AS si, json_extract(value, '$.funding') AS fu \
    FROM json_each(?1)) WHERE lower(en) NOT IN (SELECT lower(name_en) FROM orgs WHERE type = 'school')";

fn import_id(v: &str) -> bool {
    v.len() == 16 && v.bytes().all(|b| b.is_ascii_hexdigit())
}

/// Registers up to 1000 schools at once. With `check` nothing is saved: the answer lists the positions that are new.
/// The answer names the import; sending that name with the next part keeps a long list together as one import.
async fn import_orgs(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(admin(&req, &cx).await?);
    let mut b: Import = tri!(read_json(&mut req, 16 * MAX_JSON).await);
    for r in b.schools.iter_mut() {
        (r.name_en, r.name_si) = (norm_text(&r.name_en), norm_text(&r.name_si));
    }
    let good = |r: &ImportRow| !r.name_en.is_empty() && r.name_en.chars().count() <= 120 && r.name_si.chars().count() <= 120 && matches!(r.funding.as_str(), "government" | "private");
    if b.schools.is_empty() || b.schools.len() > IMPORT_MAX || !b.schools.iter().all(good) {
        return fail(400, "bad_input", "Send 1 to 1000 schools, each with a name (up to 120 characters) and the funding type.");
    }
    let import = b.import.take().unwrap_or_else(|| hex::encode(crate::ctx::random::<8>()));
    if !import_id(&import) {
        return fail(400, "bad_input", "Bad import id.");
    }
    let (db, rows) = (db(&cx)?, s(&serde_json::to_string(&b.schools)?));
    if b.check {
        #[derive(Deserialize)]
        struct I { i: i64 }
        let new: Vec<I> = db.prepare(format!("SELECT i FROM {IMPORT_NEW} ORDER BY i")).bind(&[rows])?.all().await?.results()?;
        return ok(&json!({ "new": new.into_iter().map(|r| r.i).collect::<Vec<_>>() }));
    }
    let added: Vec<Value> = db
        .prepare(format!("INSERT INTO orgs (type, parent_id, name_en, name_si, funding, created_by, created_at, import_id) \
                          SELECT 'school', 1, en, NULLIF(si, ''), fu, ?2, ?3, ?4 FROM {IMPORT_NEW} GROUP BY lower(en) ORDER BY i RETURNING id"))
        .bind(&[rows, n(me.id), n(crate::db::now()), s(&import)])?.all().await?.results()?;
    let ids: Vec<i64> = added.iter().filter_map(|r| r["id"].as_i64().or(r["id"].as_f64().map(|v| v as i64))).collect();
    audit(&cx, me.id, "org.import", "org:1", json!({ "import": import, "added": ids.len(), "first": ids.iter().min(), "last": ids.iter().max() })).await?;
    ok(&json!({ "added": ids.len(), "import": import }))
}

/// Only an unused organisation can go: nobody in it or waiting, no classes, documents or organisations under it.
const ORG_UNUSED: &str = "NOT EXISTS (SELECT 1 FROM memberships WHERE org_id = ?1) AND NOT EXISTS (SELECT 1 FROM classes WHERE org_id = ?1) \
    AND NOT EXISTS (SELECT 1 FROM documents WHERE org_id = ?1) AND NOT EXISTS (SELECT 1 FROM orgs WHERE parent_id = ?1)";

async fn remove_org(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(admin(&req, &cx).await?);
    let Some(id) = user_id(&cx) else { return fail(400, "bad_input", "Bad organisation id.") };
    let db = db(&cx)?;
    let org: Option<Value> = db.prepare("SELECT type, name_en AS nameEn, name_si AS nameSi, funding FROM orgs WHERE id = ?1 AND type != 'platform'").bind(&[n(id)])?.first(None).await?;
    let Some(org) = org else { return fail(404, "not_found", "No such organisation.") };
    let out = db.batch(vec![
        db.prepare(format!("DELETE FROM settings WHERE org_id = ?1 AND {ORG_UNUSED}")).bind(&[n(id)])?,
        db.prepare(format!("DELETE FROM orgs WHERE id = ?1 AND type != 'platform' AND {ORG_UNUSED} RETURNING id")).bind(&[n(id)])?,
    ]).await?;
    if out[1].results::<Value>()?.is_empty() {
        return fail(409, "org_in_use", "This school still has people, classes or documents.");
    }
    audit(&cx, me.id, "org.remove", &format!("org:{id}"), org).await?;
    ok(&json!({ "ok": true }))
}

/// ORG_UNUSED for every school `o` of a query, not one numbered school.
fn each_unused() -> String {
    ORG_UNUSED.replace("?1", "o.id")
}

/// The latest imports that still have schools; `unused` counts the schools an undo would remove.
async fn imports(req: Request, cx: Cx) -> Result<Response> {
    tri!(admin(&req, &cx).await?);
    let rows: Vec<Value> = db(&cx)?
        .prepare(format!("SELECT o.import_id AS id, MIN(o.created_at) AS at, COUNT(*) AS schools, SUM({}) AS unused FROM orgs o \
                          WHERE o.import_id IS NOT NULL GROUP BY o.import_id ORDER BY at DESC, MIN(o.id) DESC LIMIT 20", each_unused()))
        .all().await?.results()?;
    ok(&json!({ "imports": rows }))
}

/// Removes the schools of one import, all in one step, except those that are in use by now.
async fn undo_import(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(admin(&req, &cx).await?);
    let Some(id) = cx.param("id").filter(|v| import_id(v)).cloned() else { return fail(400, "bad_input", "Bad import id.") };
    let (db, rule) = (db(&cx)?, each_unused());
    let out = db.batch(vec![
        db.prepare(format!("DELETE FROM settings WHERE org_id IN (SELECT o.id FROM orgs o WHERE o.import_id = ?1 AND {rule})")).bind(&[s(&id)])?,
        db.prepare(format!("DELETE FROM orgs AS o WHERE o.import_id = ?1 AND {rule} RETURNING id")).bind(&[s(&id)])?,
        db.prepare("SELECT id FROM orgs WHERE import_id = ?1").bind(&[s(&id)])?,
    ]).await?;
    let (removed, kept) = (out[1].results::<Value>()?.len(), out[2].results::<Value>()?.len());
    if removed + kept == 0 {
        return fail(404, "not_found", "No such import.");
    }
    if removed > 0 {
        audit(&cx, me.id, "org.import.undo", "org:1", json!({ "import": id, "removed": removed, "kept": kept })).await?;
    }
    ok(&json!({ "removed": removed, "kept": kept }))
}

async fn audit_list(req: Request, cx: Cx) -> Result<Response> {
    tri!(admin(&req, &cx).await?);
    let before = query(&req, "before").and_then(|v| v.parse::<i64>().ok()).unwrap_or(i64::MAX >> 11);
    let rows = db(&cx)?
        .prepare("SELECT a.id, a.actor_id AS actorId, u.name AS actorName, a.action, a.target, a.detail, a.at FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id WHERE a.id < ?1 ORDER BY a.id DESC LIMIT 100")
        .bind(&[n(before)])?
        .all()
        .await?
        .results::<Value>()?;
    ok(&json!({ "entries": rows }))
}

/// Uploaded and unfinished documents, newest first, for the library processing list.
async fn documents(req: Request, cx: Cx) -> Result<Response> {
    tri!(admin(&req, &cx).await?);
    let rows = db(&cx)?
        .prepare("SELECT d.id, d.kind, d.grade, d.lang, d.title, d.pages, d.status, d.org_id AS orgId, u.name AS uploadedBy, d.created_at AS createdAt \
                  FROM documents d LEFT JOIN users u ON u.id = d.uploaded_by WHERE d.uploaded_by IS NOT NULL OR d.status != 'ready' ORDER BY d.created_at DESC LIMIT 100")
        .all()
        .await?
        .results::<Value>()?;
    ok(&json!({ "documents": rows }))
}

fn user_id(cx: &Cx) -> Option<i64> {
    cx.param("id").and_then(|v| v.parse::<i64>().ok())
}

/// One person with every role they hold, for the admin's edit sheet.
async fn user_detail(req: Request, cx: Cx) -> Result<Response> {
    tri!(admin(&req, &cx).await?);
    let Some(id) = user_id(&cx) else { return fail(400, "bad_input", "Bad user id.") };
    let db = db(&cx)?;
    let user: Option<Value> = db
        .prepare("SELECT id, name, username, phone, email, grade, lang, secret_kind AS secretKind, disabled, is_platform_admin AS isPlatformAdmin FROM users WHERE id = ?1")
        .bind(&[n(id)])?.first(None).await?;
    let Some(user) = user else { return fail(404, "not_found", "No such user.") };
    let roles: Vec<Value> = db
        .prepare("SELECT m.org_id AS orgId, o.name_en AS orgName, o.type AS orgType, m.role, m.status FROM memberships m JOIN orgs o ON o.id = m.org_id WHERE m.user_id = ?1 ORDER BY o.name_en, m.role")
        .bind(&[n(id)])?.all().await?.results()?;
    ok(&json!({ "user": user, "roles": roles }))
}

#[derive(Deserialize)]
struct Edit { name: String, grade: Option<i64>, lang: String }

async fn edit_user(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(admin(&req, &cx).await?);
    let Some(id) = user_id(&cx) else { return fail(400, "bad_input", "Bad user id.") };
    let b: Edit = tri!(read_json(&mut req, MAX_JSON).await);
    let name = b.name.trim();
    if name.is_empty() || name.chars().count() > 80 || !matches!(b.lang.as_str(), "si" | "en" | "ta") || b.grade.is_some_and(|g| !(1..=13).contains(&g)) {
        return fail(400, "bad_input", "Check the name, grade and language.");
    }
    let grade = b.grade.map(n).unwrap_or(worker::wasm_bindgen::JsValue::NULL);
    db(&cx)?.prepare("UPDATE users SET name = ?1, grade = ?2, lang = ?3 WHERE id = ?4").bind(&[s(name), grade, s(&b.lang), n(id)])?.run().await?;
    audit(&cx, me.id, "user.edit", &format!("user:{id}"), json!({ "name": name, "grade": b.grade, "lang": b.lang })).await?;
    ok(&json!({ "ok": true }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SetRole { org_id: i64, role: String, #[serde(default)] remove: bool }

/// Give or take away a role in any organisation. Platform admin itself stays owner-only.
async fn set_role(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(admin(&req, &cx).await?);
    let Some(id) = user_id(&cx) else { return fail(400, "bad_input", "Bad user id.") };
    let b: SetRole = tri!(read_json(&mut req, MAX_JSON).await);
    let Some(role) = Role::parse(&b.role) else { return fail(400, "bad_input", "Unknown role.") };
    if role == Role::PlatformAdmin {
        return fail(403, "forbidden", "Platform admins are set by the owner only.");
    }
    let db = db(&cx)?;
    let org: Option<Value> = db.prepare("SELECT id FROM orgs WHERE id = ?1").bind(&[n(b.org_id)])?.first(None).await?;
    if org.is_none() {
        return fail(404, "not_found", "No such organisation.");
    }
    if b.remove {
        db.prepare("DELETE FROM memberships WHERE user_id = ?1 AND org_id = ?2 AND role = ?3").bind(&[n(id), n(b.org_id), s(role.as_str())])?.run().await?;
    } else {
        let scope = if role == Role::SchoolAdmin { "school" } else { "own" };
        db.prepare("INSERT INTO memberships (user_id, org_id, role, scope, status, granted_by, created_at) VALUES (?1, ?2, ?3, ?4, 'active', ?5, ?6) \
                    ON CONFLICT(user_id, org_id, role) DO UPDATE SET status = 'active', granted_by = ?5")
            .bind(&[n(id), n(b.org_id), s(role.as_str()), s(scope), n(me.id), n(crate::db::now())])?
            .run().await?;
    }
    audit(&cx, me.id, if b.remove { "membership.remove" } else { "membership.grant" }, &format!("org:{}", b.org_id), json!({ "user": id, "role": role.as_str() })).await?;
    ok(&json!({ "ok": true }))
}
