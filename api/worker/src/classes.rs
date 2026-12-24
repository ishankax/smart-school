//! Classes inside a school or tuition org: the class list and the daily attendance register.
//! Every route answers 404 unless lms_core::can allows ClassManage (or UserView for a child's own record).
use crate::auth::{audit, require_user};
use crate::ctx::{db, Ctx, Cx};
use crate::db::{n, now, s};
use crate::facts::{load_actor, load_facts};
use crate::family::allowed;
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::paging::{fetch, page_of, with_next, List};
use crate::tri;
use lms_core::can::{can, Action, Target};
use lms_core::ident::norm_text;
use lms_core::plan::{parse_day, today};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use worker::{Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.post_async("/api/classes", create)
        .get_async("/api/classes", list)
        .get_async("/api/classes/:id", get_class)
        .post_async("/api/classes/:id/students", add_student)
        .post_async("/api/classes/:id/students/:uid/remove", remove_student)
        .get_async("/api/classes/:id/attendance", day_marks)
        .post_async("/api/classes/:id/attendance", mark)
        .get_async("/api/classes/:id/attendance/month", month)
        .get_async("/api/users/:id/attendance", child_attendance)
}

#[derive(Deserialize, Serialize, Clone)]
pub struct ClassRow { pub id: i64, pub org_id: i64, pub grade: i64, pub name: String, pub lang: String, pub teacher_id: i64 }

const CLASS_COLS: &str = "id, org_id, grade, name, lang, teacher_id";

pub fn param(cx: &Cx, k: &str) -> Option<i64> {
    cx.param(k)?.parse().ok()
}

pub fn query(req: &Request, k: &str) -> Option<String> {
    req.url().ok()?.query_pairs().find(|(key, _)| key == k).map(|(_, v)| v.to_string())
}

/// The class, only when `me` may manage it; None means "answer 404".
pub async fn class_for(cx: &Cx, me: i64, id: Option<i64>) -> Result<Option<ClassRow>> {
    let Some(id) = id else { return Ok(None) };
    let db = db(cx)?;
    let row: Option<ClassRow> = db.prepare(&format!("SELECT {CLASS_COLS} FROM classes WHERE id = ?1")).bind(&[n(id)])?.first(None).await?;
    let Some(c) = row else { return Ok(None) };
    let a = load_actor(&db, me).await?;
    let f = load_facts(&db, &[], &[c.org_id]).await?;
    Ok(can(&a, Action::ClassManage, Target::Class { org: c.org_id, teacher: c.teacher_id }, &f).then_some(c))
}

fn no_class() -> Result<Response> {
    fail(404, "not_found", "No such class.")
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct NewClass { org_id: i64, grade: i64, name: String, lang: String }

async fn create(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let b: NewClass = tri!(read_json(&mut req, MAX_JSON).await);
    let db = db(&cx)?;
    let a = load_actor(&db, me.id).await?;
    let f = load_facts(&db, &[], &[b.org_id]).await?;
    if b.org_id == 1 || !can(&a, Action::ClassCreate, Target::Org(b.org_id), &f) {
        return fail(403, "forbidden", "Join a school or tuition class as a teacher first.");
    }
    let name = norm_text(&b.name);
    if name.is_empty() || name.chars().count() > 60 || !(1..=13).contains(&b.grade) || !matches!(b.lang.as_str(), "si" | "en" | "ta") {
        return fail(400, "bad_input", "Enter a class name (up to 60 characters), a grade from 1 to 5 and a language.");
    }
    let c: Option<ClassRow> = db
        .prepare(&format!("INSERT INTO classes (org_id, grade, name, lang, teacher_id, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6) RETURNING {CLASS_COLS}"))
        .bind(&[n(b.org_id), n(b.grade), s(&name), s(&b.lang), n(me.id), n(now())])?
        .first(None)
        .await?;
    let Some(c) = c else { return fail(500, "error", "Could not create the class.") };
    audit(&cx, me.id, "class.create", &format!("class:{}", c.id), json!({ "org": b.org_id })).await?;
    ok(&json!({ "class": c }))
}

async fn list(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    // Classes I teach, and classes in orgs where I am an active school admin.
    let rows = db(&cx)?
        .prepare(
            "SELECT c.id, c.org_id AS orgId, c.grade, c.name, c.lang, c.teacher_id AS teacherId, o.name_en AS orgName, \
             (SELECT COUNT(*) FROM class_students cs WHERE cs.class_id = c.id) AS students \
             FROM classes c JOIN orgs o ON o.id = c.org_id WHERE c.teacher_id = ?1 OR c.org_id IN \
             (SELECT org_id FROM memberships WHERE user_id = ?1 AND role = 'school_admin' AND status = 'active') ORDER BY c.grade, c.name",
        )
        .bind(&[n(me.id)])?
        .all()
        .await?
        .results::<Value>()?;
    ok(&json!({ "classes": rows }))
}

async fn students(cx: &Cx, class: i64) -> Result<Vec<Value>> {
    db(cx)?
        .prepare("SELECT u.id, u.name, u.username, u.grade FROM class_students cs JOIN users u ON u.id = cs.user_id WHERE cs.class_id = ?1 ORDER BY u.name")
        .bind(&[n(class)])?
        .all()
        .await?
        .results::<Value>()
}

async fn get_class(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    ok(&json!({ "class": c, "students": students(&cx, c.id).await? }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Who { user_id: i64 }

async fn add_student(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let b: Who = tri!(read_json(&mut req, MAX_JSON).await);
    if b.user_id == me.id || !allowed(&cx, me.id, Action::UserView, b.user_id).await? {
        return fail(404, "not_found", "No such child.");
    }
    let t = now();
    let db = db(&cx)?;
    db.batch(vec![
        db.prepare("INSERT OR IGNORE INTO class_students (class_id, user_id, added_by, added_at) VALUES (?1, ?2, ?3, ?4)")
            .bind(&[n(c.id), n(b.user_id), n(me.id), n(t)])?,
        // Being in a class makes the child a student of its school, so school teachers and admins can see them.
        db.prepare(
            "INSERT INTO memberships (user_id, org_id, role, scope, status, granted_by, created_at) VALUES (?1, ?2, 'student', 'own', 'active', ?3, ?4) \
             ON CONFLICT (user_id, org_id, role) DO UPDATE SET status = 'active'",
        )
        .bind(&[n(b.user_id), n(c.org_id), n(me.id), n(t)])?,
    ])
    .await?;
    audit(&cx, me.id, "class.student.add", &format!("class:{}", c.id), json!({ "user": b.user_id })).await?;
    ok(&json!({ "students": students(&cx, c.id).await? }))
}

async fn remove_student(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let Some(uid) = param(&cx, "uid") else { return fail(404, "not_found", "No such child.") };
    db(&cx)?.prepare("DELETE FROM class_students WHERE class_id = ?1 AND user_id = ?2").bind(&[n(c.id), n(uid)])?.run().await?;
    db(&cx)?
        .prepare("DELETE FROM group_members WHERE user_id = ?2 AND group_id IN (SELECT id FROM class_groups WHERE class_id = ?1)")
        .bind(&[n(c.id), n(uid)])?
        .run()
        .await?;
    audit(&cx, me.id, "class.student.remove", &format!("class:{}", c.id), json!({ "user": uid })).await?;
    ok(&json!({ "students": students(&cx, c.id).await? }))
}

#[derive(Deserialize)]
struct Term { start_day: String, end_day: String }

/// A day attendance may be marked for: a real date, not in the future, and inside a term if the class has terms.
async fn markable(cx: &Cx, class: i64, day: &str) -> Result<bool> {
    if parse_day(day).is_none() || day > today(now()).as_str() {
        return Ok(false);
    }
    let terms = db(cx)?
        .prepare("SELECT start_day, end_day FROM class_terms WHERE class_id = ?1")
        .bind(&[n(class)])?
        .all()
        .await?
        .results::<Term>()?;
    Ok(terms.is_empty() || terms.iter().any(|t| t.start_day.as_str() <= day && day <= t.end_day.as_str()))
}

async fn day_marks(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let day = query(&req, "day").unwrap_or_else(|| today(now()));
    if parse_day(&day).is_none() {
        return fail(400, "bad_input", "Pick a date.");
    }
    let marks = db(&cx)?
        .prepare("SELECT user_id AS userId, status FROM attendance WHERE class_id = ?1 AND day = ?2")
        .bind(&[n(c.id), s(&day)])?
        .all()
        .await?
        .results::<Value>()?;
    ok(&json!({ "day": day, "today": today(now()), "markable": markable(&cx, c.id, &day).await?, "marks": marks }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Mark { user_id: i64, status: String }
#[derive(Deserialize)]
struct Marks { day: String, marks: Vec<Mark> }
#[derive(Deserialize)]
struct Uid { user_id: i64 }

async fn mark(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let b: Marks = tri!(read_json(&mut req, MAX_JSON).await);
    if !markable(&cx, c.id, &b.day).await? {
        return fail(400, "bad_day", "Attendance can be marked only for school days up to today.");
    }
    if b.marks.len() > 200 || b.marks.iter().any(|m| !matches!(m.status.as_str(), "present" | "absent" | "late")) {
        return fail(400, "bad_input", "Each mark must be present, absent or late.");
    }
    let db = db(&cx)?;
    let enrolled: Vec<i64> = db
        .prepare("SELECT user_id FROM class_students WHERE class_id = ?1")
        .bind(&[n(c.id)])?
        .all()
        .await?
        .results::<Uid>()?
        .into_iter()
        .map(|u| u.user_id)
        .collect();
    let t = now();
    let mut stmts = Vec::new();
    for m in b.marks.iter().filter(|m| enrolled.contains(&m.user_id)) {
        stmts.push(
            db.prepare(
                "INSERT INTO attendance (class_id, user_id, day, status, marked_by, marked_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6) \
                 ON CONFLICT (class_id, user_id, day) DO UPDATE SET status = excluded.status, marked_by = excluded.marked_by, marked_at = excluded.marked_at",
            )
            .bind(&[n(c.id), n(m.user_id), s(&b.day), s(&m.status), n(me.id), n(t)])?,
        );
    }
    let saved = stmts.len();
    if saved > 0 {
        db.batch(stmts).await?;
    }
    ok(&json!({ "saved": saved }))
}

async fn month(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let m = query(&req, "month").unwrap_or_else(|| today(now())[..7].to_string());
    if parse_day(&format!("{m}-01")).is_none() {
        return fail(400, "bad_input", "Pick a month.");
    }
    let db = db(&cx)?;
    let rows = db
        .prepare(
            "SELECT u.id, u.name, SUM(a.status = 'present') AS present, SUM(a.status = 'late') AS late, SUM(a.status = 'absent') AS absent \
             FROM class_students cs JOIN users u ON u.id = cs.user_id \
             LEFT JOIN attendance a ON a.class_id = cs.class_id AND a.user_id = u.id AND substr(a.day, 1, 7) = ?2 \
             WHERE cs.class_id = ?1 GROUP BY u.id ORDER BY u.name",
        )
        .bind(&[n(c.id), s(&m)])?
        .all()
        .await?
        .results::<Value>()?;
    let days = db
        .prepare("SELECT day, user_id AS userId, status FROM attendance WHERE class_id = ?1 AND substr(day, 1, 7) = ?2 ORDER BY day")
        .bind(&[n(c.id), s(&m)])?
        .all()
        .await?
        .results::<Value>()?;
    ok(&json!({ "month": m, "students": rows, "marks": days }))
}

async fn child_attendance(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(id) = param(&cx, "id") else { return fail(404, "not_found", "No such user.") };
    if id != me.id && !allowed(&cx, me.id, Action::UserView, id).await? {
        return fail(404, "not_found", "No such user.");
    }
    let since = lms_core::plan::fmt_day(parse_day(&today(now())).unwrap_or(0) - 60);
    let list = List {
        cols: "a.day, a.status, c.name AS className",
        from: "attendance a JOIN classes c ON c.id = a.class_id WHERE a.user_id = ?1 AND a.day >= ?2",
        keys: &["-julianday(a.day)", "a.class_id"],
        old_limit: 1000,
    };
    let pg = match page_of(&req, &list) { Ok(p) => p, Err(e) => return e };
    let (marks, next) = fetch(&cx, &list, vec![n(id), s(&since)], &pg).await?;
    ok(&with_next(json!({ "since": since, "marks": marks }), &pg, next))
}

/// True when `me` may manage a class the child is in now (class teacher or school admin over it).
pub async fn teaches(cx: &Cx, me: i64, child: i64) -> Result<bool> {
    let db = db(cx)?;
    let rows: Vec<ClassRow> = db
        .prepare(&format!("SELECT {CLASS_COLS} FROM classes WHERE id IN (SELECT class_id FROM class_students WHERE user_id = ?1)"))
        .bind(&[n(child)])?
        .all()
        .await?
        .results()?;
    if rows.is_empty() {
        return Ok(false);
    }
    let a = load_actor(&db, me).await?;
    let orgs: Vec<i64> = rows.iter().map(|c| c.org_id).collect();
    let f = load_facts(&db, &[], &orgs).await?;
    Ok(rows.iter().any(|c| can(&a, Action::ClassManage, Target::Class { org: c.org_id, teacher: c.teacher_id }, &f)))
}

/// Ids of the students enrolled in a class.
pub async fn enrolled(cx: &Cx, class: i64) -> Result<Vec<i64>> {
    Ok(db(cx)?
        .prepare("SELECT user_id FROM class_students WHERE class_id = ?1")
        .bind(&[n(class)])?
        .all()
        .await?
        .results::<Uid>()?
        .into_iter()
        .map(|u| u.user_id)
        .collect())
}
