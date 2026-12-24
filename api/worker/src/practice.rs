//! Exam practice from past-paper questions: subjects and units with question counts and my score, rounds of
//! ten random questions (answers stay on the server), checking one answer, and "missed" rounds of the
//! questions whose latest try was wrong. Children see only reviewed questions unless
//! content.childrenSeeUnapproved is on (the same rule as lessons).
use crate::auth::{audit, hit_limit, require_user, User};
use crate::classes::query;
use crate::ctx::{db, Ctx, Cx};
use crate::db::{n, now, s};
use crate::facts::load_actor;
use lms_core::ident::search_key;
use lms_core::lessons::can_approve;
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::settings::get_settings;
use crate::tri;
use lms_core::practice::{check, ROUND};
use serde::Deserialize;
use serde_json::{json, Value};
use worker::{Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.get_async("/api/practice", list).post_async("/api/practice/answer", answer).post_async("/api/practice/review", review).get_async("/api/review", queue).post_async("/api/review/lessons", approve_lessons).post_async("/api/review/pages", check_page)
}

pub(crate) async fn shown(cx: &Cx, me: &User) -> Result<&'static str> {
    let drafts = get_settings(&db(cx)?, 1).await?.get("content.childrenSeeUnapproved").and_then(Value::as_bool).unwrap_or(false);
    Ok(if me.secret_kind == "pin" && !drafts { "q.review = 'approved'" } else { "q.review <> 'hidden'" })
}

async fn list(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(grade) = query(&req, "grade").and_then(|g| g.parse::<i64>().ok()).filter(|g| (1..=13).contains(g)) else {
        return fail(400, "bad_input", "Choose a grade from 1 to 13.");
    };
    let lang = query(&req, "lang").filter(|l| matches!(l.as_str(), "si" | "en" | "ta")).unwrap_or_else(|| "si".into());
    let vis = shown(&cx, &me).await?;
    let d = db(&cx)?;
    let Some(subject) = query(&req, "subject").filter(|v| !v.is_empty()) else {
        // Subjects of this grade and language, with my tries.
        let rows = d
            .prepare(&format!(
                "SELECT q.subject, COUNT(*) AS total, COUNT(DISTINCT a.question_id) AS done, COUNT(DISTINCT CASE WHEN a.correct = 1 THEN a.question_id END) AS mastered \
                 FROM questions q LEFT JOIN question_attempts a ON a.question_id = q.id AND a.user_id = ?3 \
                 WHERE q.grade = ?1 AND q.lang = ?2 AND {vis} GROUP BY q.subject ORDER BY total DESC"
            ))
            .bind(&[n(grade), s(&lang), n(me.id)])?
            .all()
            .await?
            .results::<Value>()?;
        return ok(&json!({ "subjects": rows }));
    };
    let unit = query(&req, "unit").filter(|v| !v.is_empty());
    let missed = query(&req, "missed").as_deref() == Some("1");
    let units = d
        .prepare(&format!(
            "SELECT q.unit_id AS id, u.title, COUNT(DISTINCT q.id) AS total, COUNT(DISTINCT CASE WHEN a.correct = 1 THEN a.question_id END) AS mastered \
             FROM questions q LEFT JOIN units u ON u.id = q.unit_id LEFT JOIN question_attempts a ON a.question_id = q.id AND a.user_id = ?4 \
             WHERE q.grade = ?1 AND q.lang = ?2 AND q.subject = ?3 AND {vis} GROUP BY q.unit_id ORDER BY u.ord"
        ))
        .bind(&[n(grade), s(&lang), s(&subject), n(me.id)])?
        .all()
        .await?
        .results::<Value>()?;
    // Missed rounds carry the answers (the pupil has already seen them), so they also work as flashcards.
    // A question's latest try is MAX(created_at*2+correct): the newest wins, and its last bit is correct.
    let base = cx.env.var("PUBLIC_FILES_URL").map(|v| v.to_string()).unwrap_or_default();
    let unit = if missed { String::new() } else { unit.unwrap_or_default() };
    let qs = d
        .prepare(&format!(
            "SELECT q.id, q.n, q.kind, q.stem, q.options, CASE WHEN ?7 = 1 THEN q.answer END AS answer, CASE WHEN ?7 = 1 THEN q.explanation END AS explanation, q.needs_picture AS needsPicture, q.answer_from AS answerFrom, q.review, q.unit_id AS unit, \
             doc.title AS paper, CASE WHEN p.has_image = 1 THEN ?6 || '/pages/' || q.doc_id || '/' || q.page || '.jpg' END AS image \
             FROM questions q JOIN documents doc ON doc.id = q.doc_id LEFT JOIN doc_pages p ON p.doc_id = q.doc_id AND p.n = q.page \
             WHERE q.grade = ?1 AND q.lang = ?2 AND q.subject = ?3 AND {vis} AND (?5 = '' OR q.unit_id = ?5) \
             AND (?7 = 0 OR q.id IN (SELECT question_id FROM question_attempts WHERE user_id = ?4 GROUP BY question_id HAVING MAX(created_at * 2 + correct) % 2 = 0)) \
             ORDER BY random() LIMIT {ROUND}"
        ))
        .bind(&[n(grade), s(&lang), s(&subject), n(me.id), s(&unit), s(&base), n(missed as i64)])?
        .all()
        .await?
        .results::<Value>()?;
    let qs: Vec<Value> = qs
        .into_iter()
        .map(|mut q| {
            let opts = q["options"].as_str().and_then(|o| serde_json::from_str::<Value>(o).ok()).unwrap_or(json!([]));
            q["options"] = opts;
            q
        })
        .collect();
    let can = me.secret_kind != "pin" && can_approve(&load_actor(&d, me.id).await?);
    ok(&json!({ "units": units, "questions": qs, "canApprove": can }))
}

#[derive(Deserialize)]
struct Given { id: i64, given: String }
#[derive(Deserialize)]
struct Q { kind: String, answer: String, explanation: String, answer_from: String, review: String }

async fn answer(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let b: Given = tri!(read_json(&mut req, MAX_JSON).await);
    if b.given.chars().count() > 300 {
        return fail(400, "bad_input", "That answer is too long.");
    }
    if hit_limit(&cx, &format!("practice:{}", me.id), 600, 3600).await? {
        return fail(429, "rate_limited", "Many answers this hour. Take a short break.");
    }
    let d = db(&cx)?;
    let q: Option<Q> = d
        .prepare("SELECT kind, answer, explanation, answer_from, review FROM questions WHERE id = ?1")
        .bind(&[n(b.id)])?
        .first(None)
        .await?;
    let Some(q) = q.filter(|q| q.review != "hidden") else { return fail(404, "not_found", "No such question.") };
    let correct = check(&q.kind, &q.answer, &b.given);
    d.prepare("INSERT INTO question_attempts (user_id, question_id, correct, created_at) VALUES (?1, ?2, ?3, ?4)")
        .bind(&[n(me.id), n(b.id), n(correct as i64), n(now())])?
        .run()
        .await?;
    ok(&json!({ "correct": correct, "answer": q.answer, "explanation": q.explanation, "answerFrom": q.answer_from }))
}

#[derive(Deserialize)]
struct Review { #[serde(default)] id: Option<i64>, #[serde(default)] ids: Vec<i64>, review: String }

async fn reviewer(req: &Request, cx: &Cx) -> Result<std::result::Result<User, Response>> {
    let me = match require_user(req, cx).await? { Ok(u) => u, Err(r) => return Ok(Err(r)) };
    if me.secret_kind == "pin" || !can_approve(&load_actor(&db(cx)?, me.id).await?) {
        return Ok(Err(fail(403, "forbidden", "Only reviewers can approve AI drafts.")?));
    }
    Ok(Ok(me))
}

/// Reviewers and platform admins approve questions (children then see them) or hide wrong ones, one or many.
async fn review(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(reviewer(&req, &cx).await?);
    let b: Review = tri!(read_json(&mut req, MAX_JSON).await);
    if !matches!(b.review.as_str(), "draft" | "approved" | "hidden") {
        return fail(400, "bad_input", "Review must be draft, approved or hidden.");
    }
    let ids: Vec<i64> = b.id.into_iter().chain(b.ids).take(100).collect();
    if ids.is_empty() { return fail(400, "bad_input", "No questions given."); }
    let d = db(&cx)?;
    let list = serde_json::to_string(&ids).unwrap_or_default();
    d.prepare("UPDATE questions SET review = ?1 WHERE id IN (SELECT value FROM json_each(?2))").bind(&[s(&b.review), s(&list)])?.run().await?;
    audit(&cx, me.id, "question.review", &format!("questions:{}", ids.len()), json!({ "review": b.review, "ids": ids })).await?;
    ok(&json!({ "review": b.review, "count": ids.len() }))
}

/// The review queue: draft questions (with answers) and draft lessons, filtered by grade, language and subject,
/// plus how many drafts each subject has.
async fn queue(req: Request, cx: Cx) -> Result<Response> {
    let _me = tri!(reviewer(&req, &cx).await?);
    let grade = query(&req, "grade").and_then(|g| g.parse::<i64>().ok()).unwrap_or(0);
    let lang = query(&req, "lang").unwrap_or_default();
    let subject = query(&req, "subject").unwrap_or_default();
    let d = db(&cx)?;
    let where_q = "q.review = 'draft' AND (?1 = 0 OR q.grade = ?1) AND (?2 = '' OR q.lang = ?2)";
    let subjects = d
        .prepare(&format!("SELECT q.subject, COUNT(*) AS drafts FROM questions q WHERE {where_q} GROUP BY q.subject ORDER BY drafts DESC"))
        .bind(&[n(grade), s(&lang)])?.all().await?.results::<Value>()?;
    let base = cx.env.var("PUBLIC_FILES_URL").map(|v| v.to_string()).unwrap_or_default();
    let qs = d
        .prepare(&format!(
            "SELECT q.id, q.grade, q.subject, q.lang, q.n, q.kind, q.stem, q.options, q.answer, q.answer_from AS answerFrom, q.explanation, \
             q.needs_picture AS needsPicture, doc.title AS paper, u.title AS unit, \
             CASE WHEN p.has_image = 1 THEN ?4 || '/pages/' || q.doc_id || '/' || q.page || '.jpg' END AS image \
             FROM questions q JOIN documents doc ON doc.id = q.doc_id LEFT JOIN units u ON u.id = q.unit_id \
             LEFT JOIN doc_pages p ON p.doc_id = q.doc_id AND p.n = q.page \
             WHERE {where_q} AND (?3 = '' OR q.subject = ?3) ORDER BY q.answer_from DESC, q.doc_id, q.id LIMIT 20"
        ))
        .bind(&[n(grade), s(&lang), s(&subject), s(&base)])?.all().await?.results::<Value>()?;
    let qs: Vec<Value> = qs.into_iter().map(|mut q| {
        q["options"] = q["options"].as_str().and_then(|o| serde_json::from_str::<Value>(o).ok()).unwrap_or(json!([]));
        q
    }).collect();
    let lessons = d
        .prepare("SELECT l.unit_id AS unit, l.kind, l.lang, u.title, y.grade, y.subject, length(l.body) AS chars FROM unit_lessons l \
                  JOIN units u ON u.id = l.unit_id JOIN syllabi y ON y.id = u.syllabus_id \
                  WHERE l.review = 'draft' AND (?1 = 0 OR y.grade = ?1) AND (?2 = '' OR l.lang = ?2) AND (?3 = '' OR y.subject = ?3) \
                  ORDER BY y.grade, y.subject, u.ord, l.kind DESC LIMIT 40")
        .bind(&[n(grade), s(&lang), s(&subject)])?.all().await?.results::<Value>()?;
    // Book pages the OCR quality pass flagged (AI reading or still uncertain), with the page image beside the text.
    let pages = d
        .prepare("SELECT p.doc_id AS doc, p.n, p.text, d.title, d.grade, d.subject, d.lang, \
                  CASE WHEN p.has_image = 1 THEN ?4 || '/pages/' || p.doc_id || '/' || p.n || '.jpg' END AS image \
                  FROM doc_pages p JOIN documents d ON d.id = p.doc_id \
                  WHERE p.review = 1 AND (?1 = 0 OR d.grade = ?1) AND (?2 = '' OR d.lang = ?2) AND (?3 = '' OR d.subject = ?3) \
                  ORDER BY d.grade, p.doc_id, p.n LIMIT 10")
        .bind(&[n(grade), s(&lang), s(&subject), s(&base)])?.all().await?.results::<Value>()?;
    ok(&json!({ "subjects": subjects, "questions": qs, "lessons": lessons, "pages": pages }))
}

#[derive(Deserialize)]
struct LessonKey { unit: String, kind: String, lang: String }
#[derive(Deserialize)]
struct Lessons { items: Vec<LessonKey> }

/// Approve AI lesson drafts as they are (the text stays; editing is on the lesson page).
async fn approve_lessons(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(reviewer(&req, &cx).await?);
    let b: Lessons = tri!(read_json(&mut req, MAX_JSON).await);
    let d = db(&cx)?;
    let items: Vec<&LessonKey> = b.items.iter().take(100).collect();
    for k in &items {
        d.prepare("UPDATE unit_lessons SET review = 'approved', updated_by = ?4, updated_at = ?5 WHERE unit_id = ?1 AND kind = ?2 AND lang = ?3")
            .bind(&[s(&k.unit), s(&k.kind), s(&k.lang), n(me.id), n(now())])?.run().await?;
    }
    audit(&cx, me.id, "lesson.approve", &format!("lessons:{}", items.len()), json!({ "units": items.iter().map(|k| &k.unit).collect::<Vec<_>>() })).await?;
    ok(&json!({ "count": items.len() }))
}

#[derive(Deserialize)]
struct PageFix { doc: String, n: i64, text: Option<String> }

/// A reviewer saves the corrected text of a flagged book page, or confirms it as it is (no text); either marks it
/// checked (review = 2), which re-imports leave alone.
async fn check_page(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(reviewer(&req, &cx).await?);
    let b: PageFix = tri!(read_json(&mut req, MAX_JSON).await);
    let d = db(&cx)?;
    let st = match &b.text {
        Some(t) => d.prepare("UPDATE doc_pages SET text = ?3, search = ?4, review = 2 WHERE doc_id = ?1 AND n = ?2")
            .bind(&[s(&b.doc), n(b.n), s(t.trim()), s(&search_key(t))])?,
        None => d.prepare("UPDATE doc_pages SET review = 2 WHERE doc_id = ?1 AND n = ?2").bind(&[s(&b.doc), n(b.n)])?,
    };
    let changed = st.run().await?.meta()?.and_then(|m| m.changes).unwrap_or(0);
    if changed == 0 { return fail(404, "no_page", "No such page."); }
    audit(&cx, me.id, "page.check", &format!("doc:{}/{}", b.doc, b.n), json!({ "edited": b.text.is_some() })).await?;
    ok(&json!({ "ok": true }))
}
