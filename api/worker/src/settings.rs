//! Settings per org with inheritance up the org chain (registry in lms_core::settings).
use crate::auth::{audit, require_user};
use crate::ctx::{db, Ctx, Cx};
use crate::db::{ids, n, now, s};
use crate::facts::{load_actor, load_facts};
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::orgs::org_chain;
use crate::tri;
use lms_core::can::{can, Action, Role, Target};
use lms_core::settings::{find, registry, resolve, validate};
use serde::Deserialize;
use serde_json::{Map, Value};
use worker::{D1Database, Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.get_async("/api/orgs/:id/settings", read).post_async("/api/orgs/:id/settings", write).get_async("/api/public/site", public)
}

#[derive(Deserialize)]
struct Row { org_id: i64, key: String, value: String }

async fn rows(db: &D1Database, chain: &[i64]) -> Result<Vec<(i64, String, String)>> {
    let r: Vec<Row> = db.prepare("SELECT org_id, key, value FROM settings WHERE org_id IN (SELECT value FROM json_each(?1))").bind(&[ids(chain)])?.all().await?.results()?;
    Ok(r.into_iter().map(|r| (r.org_id, r.key, r.value)).collect())
}

pub async fn get_settings(db: &D1Database, org_id: i64) -> Result<Map<String, Value>> {
    let chain = org_chain(db, org_id).await?;
    Ok(resolve(&chain, &rows(db, &chain).await?))
}

fn param_id(cx: &Cx) -> Option<i64> {
    cx.param("id")?.parse().ok()
}

async fn read(req: Request, cx: Cx) -> Result<Response> {
    tri!(require_user(&req, &cx).await?);
    let Some(org) = param_id(&cx) else { return fail(404, "not_found", "No such organisation.") };
    let db = db(&cx)?;
    let chain = org_chain(&db, org).await?;
    if chain.is_empty() {
        return fail(404, "not_found", "No such organisation.");
    }
    let all = rows(&db, &chain).await?;
    let here: Vec<&String> = all.iter().filter(|(o, _, _)| *o == org).map(|(_, k, _)| k).collect();
    ok(&serde_json::json!({ "registry": registry(), "values": resolve(&chain, &all), "overriddenHere": here }))
}

#[derive(Deserialize)]
struct Set { key: String, value: Option<Value> }

async fn write(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let b: Set = tri!(read_json(&mut req, MAX_JSON).await);
    let Some(org) = param_id(&cx) else { return fail(404, "not_found", "No such organisation.") };
    let Some(def) = find(&b.key) else { return fail(400, "bad_input", "Unknown setting.") };
    let db = db(&cx)?;
    let actor = load_actor(&db, me.id).await?;
    let f = load_facts(&db, &[], &[org]).await?;
    let platform = actor.platform_admin || actor.memberships.iter().any(|m| m.active && m.role == Role::PlatformAdmin);
    let role_ok = platform || def.editors.contains(&Role::SchoolAdmin);
    if !can(&actor, Action::OrgSettingsEdit, Target::Org(org), &f) || !role_ok {
        return fail(403, "forbidden", "You cannot change this setting here.");
    }
    match &b.value {
        None | Some(Value::Null) => {
            db.prepare("DELETE FROM settings WHERE org_id = ?1 AND key = ?2").bind(&[n(org), s(&b.key)])?.run().await?;
        }
        Some(v) => {
            if let Some(m) = validate(&b.key, v) {
                return fail(400, "bad_input", &m);
            }
            db.prepare("INSERT INTO settings (org_id, key, value, updated_by, updated_at) VALUES (?1, ?2, ?3, ?4, ?5) \
                        ON CONFLICT(org_id, key) DO UPDATE SET value = ?3, updated_by = ?4, updated_at = ?5")
                .bind(&[n(org), s(&b.key), s(&v.to_string()), n(me.id), n(now())])?
                .run()
                .await?;
        }
    }
    if org == 1 {
        crate::config::bust();
    }
    audit(&cx, me.id, "setting.set", &format!("org:{org}"), serde_json::json!({ "key": b.key, "value": b.value })).await?;
    ok(&serde_json::json!({ "values": get_settings(&db, org).await? }))
}

/// GET /api/public/site: the public website's settings (analytics IDs, verification codes, banner, contacts,
/// sections). Only `site.` and `support.` keys, which hold no secrets. No sign-in; cached for a minute.
async fn public(_req: Request, cx: Cx) -> Result<Response> {
    let all = crate::config::platform(&cx.env).await;
    let mut r = ok(&lms_core::settings_more::public_site(&all))?;
    r.headers_mut().set("cache-control", "public, max-age=60")?;
    Ok(r)
}
