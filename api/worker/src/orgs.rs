//! Organisations (platform, zones, schools, tuition classes) and who belongs to them.
use crate::auth::{audit, require_user};
use crate::ctx::{db, Ctx, Cx};
use crate::db::{n, now, s};
use crate::facts::{load_actor, load_facts};
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::paging::{fetch, page_of, with_next, List};
use crate::tri;
use lms_core::can::{can, Action, Role, Scope, Target};
use lms_core::ident::norm_text;
use lms_core::orgs::org_type_allowed;
use serde::Deserialize;
use worker::{wasm_bindgen::JsValue, D1Database, Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.post_async("/api/orgs", create)
        .get_async("/api/orgs/:id", get_org)
        .get_async("/api/orgs/:id/members", members)
        .post_async("/api/orgs/:id/join", join)
        .post_async("/api/orgs/:id/grant", grant)
        .post_async("/api/memberships/:id/approve", |req, cx| decide(req, cx, true))
        .post_async("/api/memberships/:id/reject", |req, cx| decide(req, cx, false))
        .post_async("/api/memberships/:id/scope", set_scope)
}

#[derive(Deserialize)]
struct Id { id: i64 }

/// The org and its ancestors, from itself up to the platform (id 1).
pub async fn org_chain(db: &D1Database, org_id: i64) -> Result<Vec<i64>> {
    let sql = "WITH RECURSIVE a(id, parent_id, depth) AS (SELECT id, parent_id, 0 FROM orgs WHERE id = ?1 \
               UNION ALL SELECT o.id, o.parent_id, a.depth + 1 FROM orgs o JOIN a ON o.id = a.parent_id WHERE a.depth < 16) \
               SELECT id FROM a ORDER BY depth";
    Ok(db.prepare(sql).bind(&[n(org_id)])?.all().await?.results::<Id>()?.into_iter().map(|r| r.id).collect())
}

fn param_id(cx: &Cx) -> Option<i64> {
    cx.param("id")?.parse().ok()
}

async fn may(cx: &Cx, user: i64, action: Action, org: i64) -> Result<bool> {
    let db = db(cx)?;
    let a = load_actor(&db, user).await?;
    let f = load_facts(&db, &[], &[org]).await?;
    Ok(can(&a, action, Target::Org(org), &f))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct NewOrg {
    #[serde(rename = "type")]
    kind: String,
    name_en: String,
    name_si: Option<String>,
    name_ta: Option<String>,
    funding: String,
    parent_id: Option<i64>,
}

async fn create(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let b: NewOrg = tri!(read_json(&mut req, MAX_JSON).await);
    let db = db(&cx)?;
    if !org_type_allowed(&load_actor(&db, me.id).await?, &b.kind) {
        return fail(403, "forbidden", "You cannot create this kind of organisation.");
    }
    let name_en = norm_text(&b.name_en);
    if name_en.is_empty() || name_en.chars().count() > 120 || !matches!(b.funding.as_str(), "government" | "private") {
        return fail(400, "bad_input", "Enter a name (up to 120 characters) and the funding type.");
    }
    let parent = b.parent_id.unwrap_or(1);
    let exists: Option<Id> = db.prepare("SELECT id FROM orgs WHERE id = ?1").bind(&[n(parent)])?.first(None).await?;
    if exists.is_none() {
        return fail(400, "bad_input", "The parent organisation does not exist.");
    }
    let opt = |v: &Option<String>| v.as_deref().map(norm_text).filter(|t| !t.is_empty()).map_or(JsValue::NULL, |t| s(&t));
    let org: Option<Id> = db
        .prepare("INSERT INTO orgs (type, parent_id, name_en, name_si, name_ta, funding, created_by, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) RETURNING id")
        .bind(&[s(&b.kind), n(parent), s(&name_en), opt(&b.name_si), opt(&b.name_ta), s(&b.funding), n(me.id), n(now())])?
        .first(None)
        .await?;
    let org = org.map(|o| o.id).unwrap_or_default();
    if b.kind == "tuition" {
        db.prepare("INSERT INTO memberships (user_id, org_id, role, scope, status, granted_by, created_at) VALUES (?1, ?2, 'school_admin', 'school', 'active', ?1, ?3)")
            .bind(&[n(me.id), n(org), n(now())])?
            .run()
            .await?;
    }
    audit(&cx, me.id, "org.create", &format!("org:{org}"), serde_json::json!({ "type": b.kind })).await?;
    ok(&serde_json::json!({ "org": org_row(&db, org).await? }))
}

async fn org_row(db: &D1Database, id: i64) -> Result<Option<serde_json::Value>> {
    db.prepare("SELECT id, type, parent_id AS parentId, name_en AS nameEn, name_si AS nameSi, name_ta AS nameTa, funding, status FROM orgs WHERE id = ?1")
        .bind(&[n(id)])?
        .first(None)
        .await
}

async fn get_org(req: Request, cx: Cx) -> Result<Response> {
    tri!(require_user(&req, &cx).await?);
    let Some(id) = param_id(&cx) else { return fail(404, "not_found", "No such organisation.") };
    match org_row(&db(&cx)?, id).await? {
        Some(o) => ok(&serde_json::json!({ "org": o })),
        None => fail(404, "not_found", "No such organisation."),
    }
}

async fn members(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(org) = param_id(&cx) else { return fail(404, "not_found", "No such organisation.") };
    let role = req.url()?.query_pairs().find(|(k, _)| k == "role").map(|(_, v)| v.to_string());
    if role.as_deref().is_some_and(|r| Role::parse(r).is_none()) {
        return fail(400, "bad_input", "Unknown role.");
    }
    let db = db(&cx)?;
    #[derive(Deserialize, serde::Serialize)]
    #[serde(rename_all = "camelCase")]
    struct Row { id: i64, user_id: i64, name: String, role: String, scope: String, status: String }
    let list = List {
        cols: "m.id, m.user_id AS userId, u.name, m.role, m.scope, m.status",
        from: "memberships m JOIN users u ON u.id = m.user_id WHERE m.org_id = ?1 AND (?2 IS NULL OR m.role = ?2)",
        keys: &["u.name", "m.id"],
        old_limit: 500,
    };
    let pg = match page_of(&req, &list) { Ok(p) => p, Err(e) => return e };
    let actor = load_actor(&db, me.id).await?;
    let binds = || vec![n(org), role.as_deref().map_or(JsValue::NULL, s)];
    // Visibility is checked per person after the query, so a paged request keeps reading (asking only for the rows
    // still missing, at most 5 rounds) until the page is full or the list ends; the cursor stays exact.
    let mut visible: Vec<Row> = Vec::new();
    let mut ask = pg.as_ref().map(|p| lms_core::page::PageReq { limit: p.limit, after: p.after.clone() });
    let mut next = None;
    for _ in 0..5 {
        let (raw, nx) = fetch(&cx, &list, binds(), &ask).await?;
        let rows: Vec<Row> = raw.into_iter().map(serde_json::from_value).collect::<std::result::Result<_, _>>().map_err(|e| worker::Error::RustError(e.to_string()))?;
        let users: Vec<i64> = rows.iter().map(|r| r.user_id).collect();
        let f = load_facts(&db, &users, &[org]).await?;
        // Pending people are not yet in the org, so admins of the org also see them.
        let admin = can(&actor, Action::MembershipApprove, Target::Org(org), &f);
        visible.extend(rows.into_iter().filter(|r| admin || can(&actor, Action::UserView, Target::User(r.user_id), &f)));
        next = nx;
        let (Some(p), Some(c)) = (pg.as_ref(), next.as_deref()) else { break };
        let want = p.limit - visible.len() as i64;
        if want <= 0 { break; }
        ask = Some(lms_core::page::PageReq { limit: want, after: lms_core::page::decode(c, list.keys.len()) });
    }
    ok(&with_next(serde_json::json!({ "members": visible }), &pg, next))
}

/// The org's English name for emails ("" if it is gone).
async fn org_name(db: &worker::D1Database, org: i64) -> Result<String> {
    #[derive(Deserialize)]
    struct N { name_en: String }
    let r: Option<N> = db.prepare("SELECT name_en FROM orgs WHERE id = ?1").bind(&[n(org)])?.first(None).await?;
    Ok(r.map(|r| r.name_en).unwrap_or_default())
}

#[derive(Deserialize)]
struct Join { role: String }

async fn join(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let b: Join = tri!(read_json(&mut req, MAX_JSON).await);
    let Some(org) = param_id(&cx) else { return fail(404, "not_found", "No such organisation.") };
    if !matches!(b.role.as_str(), "teacher" | "parent") {
        return fail(400, "bad_input", "You can join as a teacher or a parent.");
    }
    let db = db(&cx)?;
    let o: Option<Id> = db.prepare("SELECT id FROM orgs WHERE id = ?1 AND type IN ('school','tuition')").bind(&[n(org)])?.first(None).await?;
    if o.is_none() {
        return fail(404, "not_found", "No such school or class.");
    }
    db.prepare("INSERT OR IGNORE INTO memberships (user_id, org_id, role, scope, status, created_at) VALUES (?1, ?2, ?3, 'own', 'pending', ?4)")
        .bind(&[n(me.id), n(org), s(&b.role), n(now())])?
        .run()
        .await?;
    let m: Option<serde_json::Value> = db
        .prepare("SELECT id, status FROM memberships WHERE user_id = ?1 AND org_id = ?2 AND role = ?3")
        .bind(&[n(me.id), n(org), s(&b.role)])?
        .first(None)
        .await?;
    if let Some(mid) = m.as_ref().filter(|m| m["status"] == "pending").and_then(|m| m["id"].as_i64()) {
        let name = org_name(&db, org).await?;
        let admins: Vec<Id> = db
            .prepare("SELECT user_id AS id FROM memberships WHERE org_id = ?1 AND role = 'school_admin' AND status = 'active'")
            .bind(&[n(org)])?
            .all()
            .await?
            .results()?;
        for a in admins {
            crate::notify::user(&cx.env, "join_request", a.id, &format!("membership:{mid}"), &[("who", &me.name), ("org", &name)]).await;
        }
    }
    ok(&serde_json::json!({ "membership": m }))
}

#[derive(Deserialize)]
struct MRow { org_id: i64, user_id: i64, role: String }

async fn membership(cx: &Cx, id: i64) -> Result<Option<MRow>> {
    db(cx)?.prepare("SELECT org_id, user_id, role FROM memberships WHERE id = ?1").bind(&[n(id)])?.first(None).await
}

/// Loads the membership in the URL and checks the actor may approve in its org.
async fn approvable(req: &Request, cx: &Cx) -> Result<std::result::Result<(i64, i64, MRow), Response>> {
    let me = match require_user(req, cx).await? {
        Ok(u) => u,
        Err(r) => return Ok(Err(r)),
    };
    let found = match param_id(cx) {
        Some(id) => membership(cx, id).await?.map(|m| (id, m)),
        None => None,
    };
    let Some((id, m)) = found else { return Ok(Err(fail(404, "not_found", "No such membership.")?)) };
    if !may(cx, me.id, Action::MembershipApprove, m.org_id).await? {
        return Ok(Err(fail(403, "forbidden", "Only this organisation's admins can do that.")?));
    }
    Ok(Ok((me.id, id, m)))
}

async fn decide(req: Request, cx: Cx, approve: bool) -> Result<Response> {
    let (me, id, m) = tri!(approvable(&req, &cx).await?);
    let db = db(&cx)?;
    if approve {
        db.prepare("UPDATE memberships SET status = 'active', granted_by = ?1 WHERE id = ?2").bind(&[n(me), n(id)])?.run().await?;
    } else {
        db.prepare("DELETE FROM memberships WHERE id = ?1").bind(&[n(id)])?.run().await?;
    }
    let action = if approve { "membership.approve" } else { "membership.reject" };
    audit(&cx, me, action, &format!("membership:{id}"), serde_json::json!({ "user": m.user_id, "org": m.org_id, "role": m.role })).await?;
    let kind = if approve { "join_approved" } else { "join_refused" };
    crate::notify::user(&cx.env, kind, m.user_id, &format!("membership:{id}"), &[("org", &org_name(&db, m.org_id).await?)]).await;
    ok(&serde_json::json!({ "ok": true }))
}

#[derive(Deserialize)]
struct ScopeBody { scope: String }

async fn set_scope(mut req: Request, cx: Cx) -> Result<Response> {
    let (me, id, _) = tri!(approvable(&req, &cx).await?);
    let b: ScopeBody = tri!(read_json(&mut req, MAX_JSON).await);
    let Some(sc) = Scope::parse(&b.scope) else { return fail(400, "bad_input", "Scope is own, school, or grade:1 to grade:5.") };
    db(&cx)?.prepare("UPDATE memberships SET scope = ?1 WHERE id = ?2").bind(&[s(&sc.as_string()), n(id)])?.run().await?;
    audit(&cx, me, "membership.scope", &format!("membership:{id}"), serde_json::json!({ "scope": sc.as_string() })).await?;
    ok(&serde_json::json!({ "ok": true }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Grant { user_id: i64, role: String }

async fn grant(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let b: Grant = tri!(read_json(&mut req, MAX_JSON).await);
    let Some(org) = param_id(&cx) else { return fail(404, "not_found", "No such organisation.") };
    if !may(&cx, me.id, Action::MembershipApprove, org).await? {
        return fail(403, "forbidden", "Only this organisation's admins can do that.");
    }
    let Some(role) = Role::parse(&b.role) else { return fail(400, "bad_input", "Unknown role.") };
    match role {
        Role::PlatformAdmin => return fail(403, "forbidden", "Platform admins are set by the owner only."),
        _ => {}
    }
    let db = db(&cx)?;
    let switch = match role {
        Role::Principal => Some("roles.principal.enabled"),
        Role::ZonalOfficer => Some("roles.zonal.enabled"),
        Role::Reviewer => Some("roles.reviewer.enabled"),
        _ => None,
    };
    if let Some(key) = switch {
        if crate::settings::get_settings(&db, org).await?.get(key) != Some(&serde_json::Value::Bool(true)) {
            return fail(409, "role_disabled", "This role is not switched on for this organisation.");
        }
    }
    // Only people who already asked to join (or belong) here can be given a role: no adding strangers.
    let u: Option<Id> = db.prepare("SELECT user_id AS id FROM memberships WHERE user_id = ?1 AND org_id = ?2 AND status IN ('pending','active') LIMIT 1")
        .bind(&[n(b.user_id), n(org)])?.first(None).await?;
    if u.is_none() {
        return fail(404, "not_found", "That person has not asked to join this organisation.");
    }
    let scope = if matches!(role, Role::SchoolAdmin) { "school" } else { "own" };
    db.prepare("INSERT INTO memberships (user_id, org_id, role, scope, status, granted_by, created_at) VALUES (?1, ?2, ?3, ?4, 'active', ?5, ?6) \
                ON CONFLICT(user_id, org_id, role) DO UPDATE SET status = 'active', granted_by = ?5")
        .bind(&[n(b.user_id), n(org), s(role.as_str()), s(scope), n(me.id), n(now())])?
        .run()
        .await?;
    audit(&cx, me.id, "membership.grant", &format!("org:{org}"), serde_json::json!({ "user": b.user_id, "role": role.as_str() })).await?;
    if b.user_id != me.id {
        crate::notify::user(&cx.env, "role_granted", b.user_id, "", &[("org", &org_name(&db, org).await?)]).await;
    }
    ok(&serde_json::json!({ "ok": true }))
}
