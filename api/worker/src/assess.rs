//! Essential Learning Competency levels, term marks, report comments and the report card.
use crate::auth::require_user;
use crate::classes::{class_for, enrolled, param, query, ClassRow};
use crate::ctx::{db, Ctx, Cx};
use crate::db::{n, now, s};
use crate::family::allowed;
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::tri;
use lms_core::assess::{stage_of, valid_mark, LEVELS, REPORT_SUBJECTS};
use lms_core::can::Action;
use lms_core::plan::today;
use serde::Deserialize;
use serde_json::{json, Value};
use worker::{Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.get_async("/api/classes/:id/competencies", competencies)
        .post_async("/api/classes/:id/competencies", set_level)
        .get_async("/api/classes/:id/marks", marks)
        .post_async("/api/classes/:id/marks", set_mark)
        .post_async("/api/classes/:id/comments", set_comment)
        .get_async("/api/users/:id/report", report)
}

fn no_class() -> Result<Response> {
    fail(404, "not_found", "No such class.")
}

async fn competencies(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let db = db(&cx)?;
    let stage = stage_of(c.grade);
    let list = db
        .prepare("SELECT id, num, text_si AS textSi, text_en AS textEn FROM competencies WHERE stage = ?1 ORDER BY num")
        .bind(&[n(stage as i64)])?
        .all()
        .await?
        .results::<Value>()?;
    let levels = db
        .prepare(
            "SELECT l.user_id AS userId, l.competency_id AS competencyId, l.level FROM competency_levels l \
             JOIN class_students cs ON cs.user_id = l.user_id AND cs.class_id = ?1",
        )
        .bind(&[n(c.id)])?
        .all()
        .await?
        .results::<Value>()?;
    ok(&json!({ "stage": stage, "competencies": list, "levels": levels }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Level { user_id: i64, competency_id: String, level: Option<String> }

#[derive(Deserialize)]
struct Stage { stage: i64 }

async fn set_level(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let b: Level = tri!(read_json(&mut req, MAX_JSON).await);
    if b.level.as_deref().is_some_and(|l| !LEVELS.contains(&l)) {
        return fail(400, "bad_input", "Pick proficient, near proficient or far from proficient.");
    }
    if !enrolled(&cx, c.id).await?.contains(&b.user_id) {
        return fail(404, "not_found", "That child is not in this class.");
    }
    let db = db(&cx)?;
    let comp: Option<Stage> = db.prepare("SELECT stage FROM competencies WHERE id = ?1").bind(&[s(&b.competency_id)])?.first(None).await?;
    if comp.map(|x| x.stage) != Some(stage_of(c.grade) as i64) {
        return fail(400, "bad_input", "That competency is not for this grade.");
    }
    match b.level {
        Some(l) => {
            db.prepare(
                "INSERT INTO competency_levels (user_id, competency_id, level, class_id, marked_by, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6) \
                 ON CONFLICT (user_id, competency_id) DO UPDATE SET level = excluded.level, class_id = excluded.class_id, marked_by = excluded.marked_by, at = excluded.at",
            )
            .bind(&[n(b.user_id), s(&b.competency_id), s(&l), n(c.id), n(me.id), n(now())])?
            .run()
            .await?;
        }
        None => {
            db.prepare("DELETE FROM competency_levels WHERE user_id = ?1 AND competency_id = ?2").bind(&[n(b.user_id), s(&b.competency_id)])?.run().await?;
        }
    }
    ok(&json!({ "ok": true }))
}

fn term_of(req: &Request) -> Option<i64> {
    query(req, "term").and_then(|t| t.parse().ok()).filter(|t| (1..=3).contains(t))
}

async fn marks(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let Some(term) = term_of(&req) else { return fail(400, "bad_input", "Pick a term.") };
    let db = db(&cx)?;
    let marks = db
        .prepare("SELECT user_id AS userId, subject, mark FROM term_marks WHERE class_id = ?1 AND term = ?2")
        .bind(&[n(c.id), n(term)])?
        .all()
        .await?
        .results::<Value>()?;
    let comments = db
        .prepare("SELECT user_id AS userId, comment FROM report_comments WHERE class_id = ?1 AND term = ?2")
        .bind(&[n(c.id), n(term)])?
        .all()
        .await?
        .results::<Value>()?;
    ok(&json!({ "term": term, "subjects": REPORT_SUBJECTS, "marks": marks, "comments": comments }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Mark { term: i64, user_id: i64, subject: String, mark: Option<i64> }

async fn set_mark(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let b: Mark = tri!(read_json(&mut req, MAX_JSON).await);
    if !(1..=3).contains(&b.term) || !REPORT_SUBJECTS.contains(&b.subject.as_str()) || b.mark.is_some_and(|m| !valid_mark(m)) {
        return fail(400, "bad_input", "Marks are whole numbers from 0 to 100.");
    }
    if !enrolled(&cx, c.id).await?.contains(&b.user_id) {
        return fail(404, "not_found", "That child is not in this class.");
    }
    let db = db(&cx)?;
    match b.mark {
        Some(m) => db
            .prepare("INSERT INTO term_marks (class_id, user_id, term, subject, mark) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (class_id, user_id, term, subject) DO UPDATE SET mark = excluded.mark")
            .bind(&[n(c.id), n(b.user_id), n(b.term), s(&b.subject), n(m)])?,
        None => db
            .prepare("DELETE FROM term_marks WHERE class_id = ?1 AND user_id = ?2 AND term = ?3 AND subject = ?4")
            .bind(&[n(c.id), n(b.user_id), n(b.term), s(&b.subject)])?,
    }
    .run()
    .await?;
    ok(&json!({ "ok": true }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Comment { term: i64, user_id: i64, comment: String }

async fn set_comment(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let b: Comment = tri!(read_json(&mut req, MAX_JSON).await);
    let text = b.comment.trim();
    if !(1..=3).contains(&b.term) || text.chars().count() > 600 {
        return fail(400, "bad_input", "A comment can be up to 600 characters.");
    }
    if !enrolled(&cx, c.id).await?.contains(&b.user_id) {
        return fail(404, "not_found", "That child is not in this class.");
    }
    let db = db(&cx)?;
    if text.is_empty() {
        db.prepare("DELETE FROM report_comments WHERE class_id = ?1 AND user_id = ?2 AND term = ?3").bind(&[n(c.id), n(b.user_id), n(b.term)])?.run().await?;
    } else {
        db.prepare("INSERT INTO report_comments (class_id, user_id, term, comment) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (class_id, user_id, term) DO UPDATE SET comment = excluded.comment")
            .bind(&[n(c.id), n(b.user_id), n(b.term), s(text)])?
            .run()
            .await?;
    }
    ok(&json!({ "ok": true }))
}

#[derive(Deserialize)]
struct TermRow { term: i64, start_day: String, end_day: String }

/// A child's report card for one class and term. Defaults: the class they joined last, the term covering today
/// (else the latest term with dates, else term 1).
async fn report(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(id) = param(&cx, "id") else { return fail(404, "not_found", "No such user.") };
    if id != me.id && !allowed(&cx, me.id, Action::UserView, id).await? {
        return fail(404, "not_found", "No such user.");
    }
    let db = db(&cx)?;
    let want: Option<i64> = query(&req, "class").and_then(|c| c.parse().ok());
    let class: Option<ClassRow> = db
        .prepare(
            "SELECT c.id, c.org_id, c.grade, c.name, c.lang, c.teacher_id FROM classes c JOIN class_students cs ON cs.class_id = c.id \
             WHERE cs.user_id = ?1 AND (?2 IS NULL OR c.id = ?2) ORDER BY cs.added_at DESC LIMIT 1",
        )
        .bind(&[n(id), want.map_or(worker::wasm_bindgen::JsValue::NULL, n)])?
        .first(None)
        .await?;
    let Some(c) = class else { return ok(&json!({ "report": null })) };
    let terms: Vec<TermRow> = db
        .prepare("SELECT term, start_day, end_day FROM class_terms WHERE class_id = ?1 ORDER BY term")
        .bind(&[n(c.id)])?
        .all()
        .await?
        .results()?;
    let day = today(now());
    let term = term_of(&req)
        .or_else(|| terms.iter().find(|t| t.start_day <= day && day <= t.end_day).map(|t| t.term))
        .or_else(|| terms.last().map(|t| t.term))
        .unwrap_or(1);
    let span = terms.iter().find(|t| t.term == term);
    // Attendance only when the term has dates; counted up to today.
    let attendance = match span {
        Some(t) => {
            let end = if t.end_day.as_str() < day.as_str() { t.end_day.clone() } else { day.clone() };
            db.prepare(
                "SELECT SUM(status = 'present') AS present, SUM(status = 'late') AS late, SUM(status = 'absent') AS absent \
                 FROM attendance WHERE class_id = ?1 AND user_id = ?2 AND day BETWEEN ?3 AND ?4",
            )
            .bind(&[n(c.id), n(id), s(&t.start_day), s(&end)])?
            .first::<Value>(None)
            .await?
        }
        None => None,
    };
    let marks = db
        .prepare("SELECT subject, mark FROM term_marks WHERE class_id = ?1 AND user_id = ?2 AND term = ?3")
        .bind(&[n(c.id), n(id), n(term)])?
        .all()
        .await?
        .results::<Value>()?;
    let comment: Option<Value> = db
        .prepare("SELECT comment FROM report_comments WHERE class_id = ?1 AND user_id = ?2 AND term = ?3")
        .bind(&[n(c.id), n(id), n(term)])?
        .first(None)
        .await?;
    let stage = stage_of(c.grade) as i64;
    let comps = db
        .prepare(
            "SELECT k.num, k.text_si AS textSi, k.text_en AS textEn, l.level FROM competencies k \
             LEFT JOIN competency_levels l ON l.competency_id = k.id AND l.user_id = ?2 WHERE k.stage = ?1 ORDER BY k.num",
        )
        .bind(&[n(stage), n(id)])?
        .all()
        .await?
        .results::<Value>()?;
    let info: Option<Value> = db
        .prepare(
            "SELECT u.name AS child, t.name AS teacher, o.name_en AS org FROM users u, users t, orgs o \
             WHERE u.id = ?1 AND t.id = ?2 AND o.id = ?3",
        )
        .bind(&[n(id), n(c.teacher_id), n(c.org_id)])?
        .first(None)
        .await?;
    ok(&json!({ "report": {
        "class": c, "term": term, "start": span.map(|t| t.start_day.clone()), "end": span.map(|t| t.end_day.clone()),
        "info": info, "attendance": attendance, "subjects": REPORT_SUBJECTS, "marks": marks,
        "comment": comment.and_then(|c| c.get("comment").cloned()), "competencies": comps,
    }}))
}
