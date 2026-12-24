//! Mock exams: a whole past paper (its questions in order) or a mixed paper of 30 random questions from one subject,
//! with a timer on the page. Answers are marked only when the pupil hands in; results by unit, weakest first.
//! Children see only approved questions, the same rule as practice rounds.
use crate::auth::{hit_limit, require_user};
use crate::classes::query;
use crate::ctx::{db, Ctx, Cx};
use crate::db::{n, now, s};
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::practice::shown;
use crate::tri;
use lms_core::practice::{by_unit, check, mock_minutes, MOCK_MAX, MOCK_MIXED};
use serde::Deserialize;
use serde_json::{json, Value};
use worker::{Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.get_async("/api/mock", list).get_async("/api/mock/start", start).post_async("/api/mock/submit", submit)
}

fn grade_lang(req: &Request, me: &crate::auth::User) -> (i64, String) {
    let g = query(req, "grade").and_then(|g| g.parse::<i64>().ok()).filter(|g| (1..=13).contains(g)).or(me.grade).unwrap_or(5);
    let l = query(req, "lang").filter(|l| ["si", "en", "ta"].contains(&l.as_str())).unwrap_or(me.lang.clone());
    (g, l)
}

/// Papers with at least 10 questions, subjects with enough questions for a mixed paper, and my last results.
async fn list(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let (grade, lang) = grade_lang(&req, &me);
    let vis = shown(&cx, &me).await?;
    let d = db(&cx)?;
    let papers = d
        .prepare(&format!(
            "SELECT q.doc_id AS id, doc.title, q.subject, COUNT(*) AS questions FROM questions q JOIN documents doc ON doc.id = q.doc_id \
             WHERE q.grade = ?1 AND q.lang = ?2 AND {vis} GROUP BY q.doc_id HAVING COUNT(*) >= 10 ORDER BY q.subject, doc.title DESC LIMIT 300"
        ))
        .bind(&[n(grade), s(&lang)])?.all().await?.results::<Value>()?;
    let subjects = d
        .prepare(&format!(
            "SELECT q.subject, COUNT(*) AS questions FROM questions q WHERE q.grade = ?1 AND q.lang = ?2 AND {vis} \
             GROUP BY q.subject HAVING COUNT(*) >= ?3 ORDER BY q.subject"
        ))
        .bind(&[n(grade), s(&lang), n(MOCK_MIXED)])?.all().await?.results::<Value>()?;
    let history = d
        .prepare("SELECT id, kind, ref, title, score, total, seconds, created_at AS at FROM mock_results WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 10")
        .bind(&[n(me.id)])?.all().await?.results::<Value>()?;
    let papers: Vec<Value> = papers.into_iter().map(|mut p| { p["minutes"] = json!(mock_minutes(p["questions"].as_i64().unwrap_or(0))); p }).collect();
    ok(&json!({ "grade": grade, "lang": lang, "papers": papers, "subjects": subjects, "mixed": MOCK_MIXED, "mixedMinutes": mock_minutes(MOCK_MIXED), "history": history }))
}

/// The questions to sit, without answers: ?paper=<doc id> (in paper order) or ?subject=<subject> (30 at random).
async fn start(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let (grade, lang) = grade_lang(&req, &me);
    let vis = shown(&cx, &me).await?;
    let base = cx.env.var("PUBLIC_FILES_URL").map(|v| v.to_string()).unwrap_or_default();
    let paper = query(&req, "paper").unwrap_or_default();
    let subject = query(&req, "subject").unwrap_or_default();
    if paper.is_empty() == subject.is_empty() {
        return fail(400, "bad_input", "Choose a paper or a subject.");
    }
    let (filter, order) = if paper.is_empty() { ("q.subject = ?3", "random()") } else { ("q.doc_id = ?3", "q.n, q.id") };
    let qs = db(&cx)?
        .prepare(&format!(
            "SELECT q.id, q.n, q.kind, q.stem, q.options, q.needs_picture AS needsPicture, doc.title AS paper, q.subject, \
             CASE WHEN p.has_image = 1 THEN ?4 || '/pages/' || q.doc_id || '/' || q.page || '.jpg' END AS image \
             FROM questions q JOIN documents doc ON doc.id = q.doc_id LEFT JOIN doc_pages p ON p.doc_id = q.doc_id AND p.n = q.page \
             WHERE q.grade = ?1 AND q.lang = ?2 AND {filter} AND {vis} ORDER BY {order} LIMIT ?5"
        ))
        .bind(&[n(grade), s(&lang), s(if paper.is_empty() { &subject } else { &paper }), s(&base), n(if paper.is_empty() { MOCK_MIXED } else { MOCK_MAX as i64 })])?
        .all().await?.results::<Value>()?;
    if qs.is_empty() {
        return fail(404, "not_found", "No questions for this paper yet.");
    }
    let title = if paper.is_empty() { String::new() } else { qs[0]["paper"].as_str().unwrap_or("").to_string() };
    let qs: Vec<Value> = qs.into_iter().map(|mut q| {
        q["options"] = q["options"].as_str().and_then(|o| serde_json::from_str::<Value>(o).ok()).unwrap_or(json!([]));
        q
    }).collect();
    ok(&json!({ "kind": if paper.is_empty() { "mixed" } else { "paper" }, "ref": if paper.is_empty() { &subject } else { &paper },
        "title": title, "grade": grade, "lang": lang, "minutes": mock_minutes(qs.len() as i64), "questions": qs }))
}

#[derive(Deserialize)]
struct Given { id: i64, #[serde(default)] given: String }
#[derive(Deserialize)]
struct Submit { kind: String, #[serde(rename = "ref")] r: String, #[serde(default)] title: String, grade: i64, lang: String, seconds: i64, answers: Vec<Given> }

/// Hand in: mark every answer, keep each as a practice attempt, store the result and return marks by unit.
async fn submit(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let b: Submit = tri!(read_json(&mut req, MAX_JSON).await);
    if !matches!(b.kind.as_str(), "paper" | "mixed") || b.answers.is_empty() || b.answers.len() > MOCK_MAX || b.r.len() > 200 {
        return fail(400, "bad_input", "That exam could not be marked.");
    }
    if hit_limit(&cx, &format!("mock:{}", me.id), 30, 86_400).await? {
        return fail(429, "rate_limited", "That is a lot of exams for one day. Try again tomorrow.");
    }
    let vis = shown(&cx, &me).await?;
    let d = db(&cx)?;
    let ids = serde_json::to_string(&b.answers.iter().map(|a| a.id).collect::<Vec<_>>()).unwrap_or_default();
    let rows = d
        .prepare(&format!(
            "SELECT q.id, q.kind, q.answer, q.explanation, q.answer_from AS answerFrom, COALESCE(u.title, '') AS unit FROM questions q \
             LEFT JOIN units u ON u.id = q.unit_id WHERE q.id IN (SELECT value FROM json_each(?1)) AND {vis}"
        ))
        .bind(&[s(&ids)])?.all().await?.results::<Value>()?;
    let t = now();
    let (mut results, mut marks, mut stmts) = (vec![], vec![], vec![]);
    for a in &b.answers {
        let Some(q) = rows.iter().find(|r| r["id"].as_i64() == Some(a.id)) else { continue };
        let given: String = a.given.chars().take(300).collect();
        let right = check(q["kind"].as_str().unwrap_or(""), q["answer"].as_str().unwrap_or(""), &given);
        marks.push((q["unit"].as_str().unwrap_or("").to_string(), right));
        results.push(json!({ "id": a.id, "correct": right, "answer": q["answer"], "explanation": q["explanation"], "answerFrom": q["answerFrom"] }));
        if !given.is_empty() {
            stmts.push(d.prepare("INSERT INTO question_attempts (user_id, question_id, correct, created_at) VALUES (?1, ?2, ?3, ?4)")
                .bind(&[n(me.id), n(a.id), n(right as i64), n(t)])?);
        }
    }
    if results.is_empty() {
        return fail(400, "bad_input", "That exam could not be marked.");
    }
    let score = marks.iter().filter(|m| m.1).count() as i64;
    stmts.push(d.prepare("INSERT INTO mock_results (user_id, kind, ref, title, grade, lang, score, total, seconds, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)")
        .bind(&[n(me.id), s(&b.kind), s(&b.r), s(&b.title.chars().take(200).collect::<String>()), n(b.grade), s(&b.lang), n(score), n(results.len() as i64), n(b.seconds.clamp(0, 86_400)), n(t)])?);
    d.batch(stmts).await?;
    let units: Vec<Value> = by_unit(&marks).into_iter().map(|(u, r, n)| json!({ "unit": u, "right": r, "total": n })).collect();
    ok(&json!({ "score": score, "total": results.len(), "results": results, "units": units }))
}
