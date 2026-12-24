//! Class notices (teacher to class) and parent-teacher messages (one thread per class and child).
//! Teachers act through `class_for`; families through `family_links` (a parent) or as the child (notices only).
use crate::auth::{audit, require_user};
use crate::classes::{class_for, param, query};
use crate::ctx::{db, Ctx, Cx};
use crate::db::{n, now, s};
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::paging::{fetch, page_of, with_next, List};
use lms_core::page::PageReq;
use crate::tri;
use lms_core::board::{kind_ok, text, BODY_MAX, MESSAGE_MAX, TITLE_MAX};
use lms_core::plan::parse_day;
use serde::Deserialize;
use serde_json::{json, Value};
use worker::{Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.get_async("/api/classes/:id/notices", notices)
        .post_async("/api/classes/:id/notices", add_notice)
        .delete_async("/api/classes/:id/notices/:nid", del_notice)
        .get_async("/api/classes/:id/messages", threads)
        .get_async("/api/classes/:id/messages/:child", teacher_thread)
        .post_async("/api/classes/:id/messages/:child", teacher_send)
        .get_async("/api/users/:id/board", family_board)
        .get_async("/api/users/:id/messages", family_thread)
        .post_async("/api/users/:id/messages", family_send)
}

fn no_class() -> Result<Response> {
    fail(404, "not_found", "No such class.")
}
fn no_user() -> Result<Response> {
    fail(404, "not_found", "No such user.")
}

#[derive(Deserialize)]
struct One { one: i64 }

async fn exists(cx: &Cx, sql: &str, a: i64, b: i64) -> Result<bool> {
    let r: Option<One> = db(cx)?.prepare(sql).bind(&[n(a), n(b)])?.first(None).await?;
    Ok(r.is_some())
}
async fn is_parent(cx: &Cx, me: i64, child: i64) -> Result<bool> {
    exists(cx, "SELECT 1 AS one FROM family_links WHERE parent_id = ?1 AND child_id = ?2", me, child).await
}
async fn in_class(cx: &Cx, class: i64, child: i64) -> Result<bool> {
    exists(cx, "SELECT 1 AS one FROM class_students WHERE class_id = ?1 AND user_id = ?2", class, child).await
}

// ---- Notices ----

const NOTICES: List = List {
    cols: "id, title, body, day, created_at AS createdAt",
    from: "class_notices WHERE class_id = ?1",
    keys: &["-id"],
    old_limit: 50,
};

/// Newest first; `pg` is a B6 page (None: the latest 50, as before).
async fn notices_of(cx: &Cx, class: i64, pg: &Option<PageReq>) -> Result<Value> {
    let (list, next) = fetch(cx, &NOTICES, vec![n(class)], pg).await?;
    Ok(with_next(json!({ "notices": list }), pg, next))
}

async fn notices(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let pg = match page_of(&req, &NOTICES) { Ok(p) => p, Err(e) => return e };
    ok(&notices_of(&cx, c.id, &pg).await?)
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct NewNotice { title: String, body: String, day: Option<String> }

async fn add_notice(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let b: NewNotice = tri!(read_json(&mut req, MAX_JSON).await);
    let (Some(title), Some(body)) = (text(&b.title, TITLE_MAX), text(&b.body, BODY_MAX)) else {
        return fail(400, "bad_input", "A notice needs a title (up to 120 letters) and a message (up to 2000).");
    };
    let day = b.day.as_deref().filter(|d| !d.is_empty());
    if day.is_some_and(|d| parse_day(d).is_none()) {
        return fail(400, "bad_input", "The date must look like 2026-12-31.");
    }
    let day_v = day.map(s).unwrap_or(worker::wasm_bindgen::JsValue::NULL);
    db(&cx)?
        .prepare("INSERT INTO class_notices (class_id, title, body, day, created_by, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
        .bind(&[n(c.id), s(&title), s(&body), day_v, n(me.id), n(now())])?
        .run()
        .await?;
    audit(&cx, me.id, "class.notice.add", &format!("class:{}", c.id), json!({})).await?;
    ok(&notices_of(&cx, c.id, &None).await?)
}

async fn del_notice(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let Some(nid) = param(&cx, "nid") else { return fail(404, "not_found", "No such notice.") };
    db(&cx)?.prepare("DELETE FROM class_notices WHERE id = ?1 AND class_id = ?2").bind(&[n(nid), n(c.id)])?.run().await?;
    audit(&cx, me.id, "class.notice.delete", &format!("class:{}", c.id), json!({ "notice": nid })).await?;
    ok(&notices_of(&cx, c.id, &None).await?)
}

// ---- Messages ----

const THREAD: List = List {
    cols: "m.id, m.from_teacher AS fromTeacher, m.kind, m.body, m.at, m.read_at AS readAt, u.name AS fromName",
    from: "parent_messages m JOIN users u ON u.id = m.from_user WHERE m.class_id = ?1 AND m.child_id = ?2",
    keys: &["-m.id"],
    old_limit: 200,
};

/// The thread for a class and child, oldest first within the page; opening it marks the other side's messages read.
/// A B6 page walks back from the newest: `nextCursor` gives the older messages.
async fn thread(cx: &Cx, class: i64, child: i64, reader_is_teacher: bool, pg: &Option<PageReq>) -> Result<Value> {
    let db = db(cx)?;
    db.prepare("UPDATE parent_messages SET read_at = ?1 WHERE class_id = ?2 AND child_id = ?3 AND from_teacher = ?4 AND read_at IS NULL")
        .bind(&[n(now()), n(class), n(child), n(if reader_is_teacher { 0 } else { 1 })])?
        .run()
        .await?;
    let (list, next) = fetch(cx, &THREAD, vec![n(class), n(child)], pg).await?;
    Ok(with_next(json!({ "messages": list.into_iter().rev().collect::<Vec<_>>() }), pg, next))
}

pub(crate) async fn insert(cx: &Cx, class: i64, child: i64, me: i64, teacher: bool, kind: &str, body: &str) -> Result<()> {
    db(cx)?
        .prepare(
            "INSERT INTO parent_messages (class_id, child_id, from_user, from_teacher, kind, body, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        )
        .bind(&[n(class), n(child), n(me), n(teacher as i64), s(kind), s(body), n(now())])?
        .run()
        .await?;
    audit(cx, me, "message.send", &format!("user:{child}"), json!({ "class": class, "kind": kind })).await
}

/// Every child in the class, with message counts, unread parent messages and whether a parent is linked.
async fn threads(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let list = db(&cx)?
        .prepare(
            "SELECT u.id AS childId, u.name, COUNT(m.id) AS count, \
             SUM(CASE WHEN m.from_teacher = 0 AND m.read_at IS NULL THEN 1 ELSE 0 END) AS unread, MAX(m.at) AS lastAt, \
             (SELECT COUNT(*) FROM family_links f WHERE f.child_id = u.id) AS parents \
             FROM class_students cs JOIN users u ON u.id = cs.user_id \
             LEFT JOIN parent_messages m ON m.class_id = cs.class_id AND m.child_id = cs.user_id \
             WHERE cs.class_id = ?1 GROUP BY u.id ORDER BY unread DESC, lastAt DESC, u.name",
        )
        .bind(&[n(c.id)])?
        .all()
        .await?
        .results::<Value>()?;
    ok(&json!({ "threads": list }))
}

async fn teacher_thread(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let Some(child) = param(&cx, "child") else { return no_user() };
    if !in_class(&cx, c.id, child).await? {
        return no_user();
    }
    let pg = match page_of(&req, &THREAD) { Ok(p) => p, Err(e) => return e };
    ok(&thread(&cx, c.id, child, true, &pg).await?)
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct Send { body: String, kind: Option<String>, #[serde(rename = "classId")] class_id: Option<i64> }

async fn teacher_send(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let Some(child) = param(&cx, "child") else { return no_user() };
    if !in_class(&cx, c.id, child).await? {
        return no_user();
    }
    let b: Send = tri!(read_json(&mut req, MAX_JSON).await);
    let kind = b.kind.as_deref().unwrap_or("msg");
    let Some(body) = text(&b.body, MESSAGE_MAX).filter(|_| kind_ok(kind, true)) else {
        return fail(400, "bad_input", "Write a message of up to 1000 letters.");
    };
    insert(&cx, c.id, child, me.id, true, kind, &body).await?;
    ok(&thread(&cx, c.id, child, true, &None).await?)
}

/// The child's classes with their notices; a parent also gets the teacher, unread replies and can message.
async fn family_board(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(child) = param(&cx, "id") else { return no_user() };
    let parent = is_parent(&cx, me.id, child).await?;
    if !parent && me.id != child {
        return no_user();
    }
    let db = db(&cx)?;
    let classes = db
        .prepare(
            "SELECT c.id, c.name, c.grade, t.name AS teacher, \
             (SELECT COUNT(*) FROM parent_messages m WHERE m.class_id = c.id AND m.child_id = ?1 AND m.from_teacher = 1 AND m.read_at IS NULL) AS unread \
             FROM class_students cs JOIN classes c ON c.id = cs.class_id JOIN users t ON t.id = c.teacher_id \
             WHERE cs.user_id = ?1 ORDER BY c.id",
        )
        .bind(&[n(child)])?
        .all()
        .await?
        .results::<Value>()?;
    let mut out = Vec::new();
    for mut c in classes {
        let id = c["id"].as_i64().unwrap_or(0);
        c["notices"] = notices_of(&cx, id, &None).await?["notices"].clone();
        if !parent {
            c["unread"] = json!(0);
        }
        out.push(c);
    }
    ok(&json!({ "canMessage": parent, "classes": out }))
}

async fn family_thread(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(child) = param(&cx, "id") else { return no_user() };
    let class: i64 = query(&req, "class").and_then(|v| v.parse().ok()).unwrap_or(0);
    if !is_parent(&cx, me.id, child).await? || !in_class(&cx, class, child).await? {
        return no_user();
    }
    let pg = match page_of(&req, &THREAD) { Ok(p) => p, Err(e) => return e };
    ok(&thread(&cx, class, child, false, &pg).await?)
}

async fn family_send(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(child) = param(&cx, "id") else { return no_user() };
    let b: Send = tri!(read_json(&mut req, MAX_JSON).await);
    let class = b.class_id.unwrap_or(0);
    if !is_parent(&cx, me.id, child).await? || !in_class(&cx, class, child).await? {
        return no_user();
    }
    let Some(body) = text(&b.body, MESSAGE_MAX).filter(|_| kind_ok(b.kind.as_deref().unwrap_or("msg"), false)) else {
        return fail(400, "bad_input", "Write a message of up to 1000 letters.");
    };
    insert(&cx, class, child, me.id, false, "msg", &body).await?;
    ok(&thread(&cx, class, child, false, &None).await?)
}
