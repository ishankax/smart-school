//! Overviews built on lessons and practice: the admin's content coverage and video links, a teacher's class
//! practice report, and a pupil's own practice goal and streak.
use crate::admin::admin;
use crate::auth::{audit, require_user};
use crate::classes::{class_for, param};
use crate::ctx::{db, Ctx, Cx};
use crate::db::{n, now, s};
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::tri;
use lms_core::lessons::video_lines;
use lms_core::practice::streak;
use serde::Deserialize;
use serde_json::{json, Value};
use worker::{Request, Response, Result, Router};

/// Sri Lanka is UTC+5:30: a pupil's "day" starts at local midnight.
const LK: i64 = 19_800;
pub const GOAL: i64 = 10;

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.get_async("/api/admin/content", content)
        .post_async("/api/admin/videos", videos)
        .get_async("/api/classes/:id/practice", class_practice)
        .get_async("/api/practice/me", mine)
}

/// Per grade and language: units, lessons (draft, approved, with a video) and practice questions.
async fn content(req: Request, cx: Cx) -> Result<Response> {
    let _me = tri!(admin(&req, &cx).await?);
    let d = db(&cx)?;
    let units = d
        .prepare("SELECT y.grade, y.lang, COUNT(DISTINCT u.id) AS units, COUNT(DISTINCT l.unit_id) AS withLesson, \
                  COUNT(DISTINCT CASE WHEN l.review = 'approved' THEN l.unit_id END) AS approved, \
                  COUNT(CASE WHEN l.video IS NOT NULL AND l.video != '' THEN 1 END) AS videos \
                  FROM units u JOIN syllabi y ON y.id = u.syllabus_id LEFT JOIN unit_lessons l ON l.unit_id = u.id AND l.lang = y.lang AND l.kind IN ('intro', 'full') \
                  GROUP BY y.grade, y.lang ORDER BY y.grade, y.lang")
        .all().await?.results::<Value>()?;
    let qs = d
        .prepare("SELECT grade, lang, COUNT(*) AS questions, SUM(review = 'approved') AS approved, SUM(review = 'draft') AS drafts \
                  FROM questions GROUP BY grade, lang")
        .all().await?.results::<Value>()?;
    ok(&json!({ "units": units, "questions": qs }))
}

#[derive(Deserialize)]
struct Lines { text: String }

/// Paste the filled-in video manifest (or "unit,kind,lang,url" lines): each lesson gets its YouTube video.
async fn videos(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(admin(&req, &cx).await?);
    let b: Lines = tri!(read_json(&mut req, MAX_JSON).await);
    let (good, bad) = video_lines(&b.text);
    if good.is_empty() {
        return fail(400, "bad_input", "No lines with a lesson and a YouTube link.");
    }
    let d = db(&cx)?;
    let mut set = 0;
    for (unit, kind, lang, id) in good.iter().take(500) {
        // A lesson row may not exist yet (video before text): create it as an empty draft.
        let r = d
            .prepare("INSERT INTO unit_lessons (unit_id, kind, lang, video, review, source, updated_by, updated_at) \
                      SELECT ?1, ?2, ?3, ?4, 'draft', 'person', ?5, ?6 WHERE EXISTS (SELECT 1 FROM units WHERE id = ?1) \
                      ON CONFLICT (unit_id, kind, lang) DO UPDATE SET video = excluded.video, updated_at = excluded.updated_at")
            .bind(&[s(unit), s(kind), s(lang), s(id), n(me.id), n(now())])?
            .run().await?;
        set += r.meta()?.and_then(|m| m.changes).unwrap_or(0);
    }
    audit(&cx, me.id, "lesson.videos", &format!("videos:{set}"), json!({ "lines": good.len(), "bad": bad })).await?;
    ok(&json!({ "set": set, "lines": good.len(), "bad": bad }))
}

/// Each pupil's practice in the last 7 days: answers, share right, the subject with the lowest score.
async fn class_practice(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return fail(404, "not_found", "No such class.") };
    let since = now() - 7 * 86_400;
    let rows = db(&cx)?
        .prepare("SELECT u.id, u.name, q.subject, COUNT(a.question_id) AS answered, COALESCE(SUM(a.correct), 0) AS correct, MAX(a.created_at) AS last \
                  FROM class_students cs JOIN users u ON u.id = cs.user_id \
                  LEFT JOIN question_attempts a ON a.user_id = u.id AND a.created_at >= ?2 \
                  LEFT JOIN questions q ON q.id = a.question_id \
                  WHERE cs.class_id = ?1 GROUP BY u.id, q.subject ORDER BY u.name")
        .bind(&[n(c.id), n(since)])?
        .all().await?.results::<Value>()?;
    let mut out: Vec<Value> = vec![];
    for r in rows {
        let id = r["id"].as_i64().unwrap_or(0);
        if out.last().map(|p| p["id"].as_i64() != Some(id)).unwrap_or(true) {
            out.push(json!({ "id": id, "name": r["name"], "answered": 0, "correct": 0, "last": Value::Null, "weakest": Value::Null, "w": 2.0 }));
        }
        let p = out.last_mut().unwrap();
        let (a, k) = (r["answered"].as_i64().unwrap_or(0), r["correct"].as_i64().unwrap_or(0));
        p["answered"] = json!(p["answered"].as_i64().unwrap_or(0) + a);
        p["correct"] = json!(p["correct"].as_i64().unwrap_or(0) + k);
        if r["last"].as_i64() > p["last"].as_i64() { p["last"] = r["last"].clone(); }
        let share = if a >= 3 { k as f64 / a as f64 } else { 2.0 };
        if share < p["w"].as_f64().unwrap_or(2.0) { p["w"] = json!(share); p["weakest"] = r["subject"].clone(); }
    }
    for p in out.iter_mut() { p.as_object_mut().map(|o| o.remove("w")); }
    ok(&json!({ "students": out, "days": 7 }))
}

/// The signed-in pupil's practice: answers today against the goal, days in a row, and the subject to practise next.
async fn mine(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let d = db(&cx)?;
    let t = now();
    let today = (t + LK) / 86_400;
    let days = d
        .prepare("SELECT DISTINCT CAST((created_at + ?2) / 86400 AS INTEGER) AS day FROM question_attempts WHERE user_id = ?1 AND created_at >= ?3")
        .bind(&[n(me.id), n(LK), n(t - 90 * 86_400)])?
        .all().await?.results::<Value>()?;
    let days: Vec<i64> = days.iter().filter_map(|r| r["day"].as_i64()).collect();
    let count: Option<Value> = d
        .prepare("SELECT COUNT(*) AS n FROM question_attempts WHERE user_id = ?1 AND created_at >= ?2")
        .bind(&[n(me.id), n(today * 86_400 - LK)])?
        .first(None).await?;
    let weakest: Option<Value> = d
        .prepare("SELECT q.subject, COUNT(*) AS answered, SUM(a.correct) AS correct FROM question_attempts a JOIN questions q ON q.id = a.question_id \
                  WHERE a.user_id = ?1 AND a.created_at >= ?2 GROUP BY q.subject HAVING COUNT(*) >= 5 \
                  ORDER BY 1.0 * SUM(a.correct) / COUNT(*) LIMIT 1")
        .bind(&[n(me.id), n(t - 30 * 86_400)])?
        .first(None).await?;
    ok(&json!({
        "today": count.and_then(|c| c["n"].as_i64()).unwrap_or(0),
        "goal": GOAL,
        "streak": streak(&days, today),
        "weakest": weakest.map(|w| w["subject"].clone()),
    }))
}
