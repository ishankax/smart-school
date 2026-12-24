//! Loads the Actor and the Facts that lms_core::can needs, only for the users and orgs involved.
use crate::db::{ids, n};
use lms_core::can::{Actor, Facts, Membership, Role, Scope};
use serde::Deserialize;
use std::collections::HashSet;
use worker::{D1Database, Result};

#[derive(Deserialize)]
struct MRow { org_id: i64, role: String, scope: String, status: String }
#[derive(Deserialize)]
struct Admin { is_platform_admin: i64 }
#[derive(Deserialize)]
struct Pair { a: i64, b: Option<i64> }

pub async fn load_actor(db: &D1Database, user_id: i64) -> Result<Actor> {
    let admin: Option<Admin> = db.prepare("SELECT is_platform_admin FROM users WHERE id = ?1").bind(&[n(user_id)])?.first(None).await?;
    let rows: Vec<MRow> = db
        .prepare("SELECT org_id, role, scope, status FROM memberships WHERE user_id = ?1")
        .bind(&[n(user_id)])?
        .all()
        .await?
        .results()?;
    let memberships = rows
        .into_iter()
        .filter_map(|r| {
            Some(Membership { org_id: r.org_id, role: Role::parse(&r.role)?, scope: Scope::parse(&r.scope).unwrap_or(Scope::Own), active: r.status == "active" })
        })
        .collect();
    Ok(Actor { id: user_id, platform_admin: admin.is_some_and(|a| a.is_platform_admin == 1), memberships })
}

async fn pairs(db: &D1Database, sql: &str, list: &[i64]) -> Result<Vec<Pair>> {
    db.prepare(sql).bind(&[ids(list)])?.all().await?.results()
}

pub async fn load_facts(db: &D1Database, user_ids: &[i64], org_ids: &[i64]) -> Result<Facts> {
    let mut f = Facts::default();
    for p in pairs(db, "SELECT child_id AS a, parent_id AS b FROM family_links WHERE child_id IN (SELECT value FROM json_each(?1))", user_ids).await? {
        f.parents_of.entry(p.a).or_default().extend(p.b);
    }
    for p in pairs(db, "SELECT id AS a, created_by AS b FROM users WHERE id IN (SELECT value FROM json_each(?1))", user_ids).await? {
        if let Some(b) = p.b { f.created_by.insert(p.a, b); }
    }
    for p in pairs(db, "SELECT id AS a, grade AS b FROM users WHERE id IN (SELECT value FROM json_each(?1))", user_ids).await? {
        if let Some(g) = p.b { f.grade_of.insert(p.a, g as u8); }
    }
    for p in pairs(db, "SELECT id AS a, id AS b FROM users WHERE secret_kind = 'pin' AND id IN (SELECT value FROM json_each(?1))", user_ids).await? {
        f.pin.insert(p.a);
    }
    let mut orgs: HashSet<i64> = org_ids.iter().copied().collect();
    for p in pairs(db, "SELECT user_id AS a, org_id AS b FROM memberships WHERE status = 'active' AND user_id IN (SELECT value FROM json_each(?1))", user_ids).await? {
        if let Some(o) = p.b { f.orgs_of.entry(p.a).or_default().insert(o); orgs.insert(o); }
    }
    let orgs: Vec<i64> = orgs.into_iter().collect();
    let sql = "WITH RECURSIVE a(id, parent_id) AS (SELECT id, parent_id FROM orgs WHERE id IN (SELECT value FROM json_each(?1)) \
               UNION SELECT o.id, o.parent_id FROM orgs o JOIN a ON o.id = a.parent_id) SELECT id AS a, parent_id AS b FROM a";
    for p in pairs(db, sql, &orgs).await? {
        if let Some(b) = p.b { f.org_parent.insert(p.a, b); }
    }
    Ok(f)
}
