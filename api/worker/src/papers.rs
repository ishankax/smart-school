//! Past and model papers as exams: browse and search, sit a paper with a timer, then check the marking scheme
//! and save the mark. Papers are library documents (public, org_id NULL) plus a `papers` row.
use crate::auth::{hit_limit, require_user};
use crate::ctx::{db, Ctx, Cx};
use crate::db::{n, now, s};
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::paging::{fetch, page_of, with_next, List};
use crate::tri;
use lms_core::ident::search_key;
use serde::{Deserialize, Serialize};
use serde_json::json;
use worker::{wasm_bindgen::JsValue, Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.get_async("/api/papers", list).post_async("/api/papers/:id/attempt", attempt).get_async("/api/papers/mine", mine)
}

fn q(req: &Request, k: &str) -> Option<String> {
    crate::classes::query(req, k).map(|v| v.trim().to_string()).filter(|v| !v.is_empty())
}

#[derive(Deserialize, Serialize)]
struct Paper {
    id: String,
    title: String,
    grade: i64,
    subject: String,
    lang: String,
    pages: i64,
    year: Option<i64>,
    term: Option<i64>,
    kind: String,
    source: String,
    #[serde(rename = "schemeId")]
    scheme_id: Option<String>,
    #[serde(rename = "withAnswers")]
    with_answers: i64,
    best: Option<i64>,
    tries: i64,
}

#[derive(Deserialize, Serialize)]
struct Facet { grade: i64, subject: String, kind: String, c: i64 }

const PAPER_COLS: &str = "d.id, d.title, p.grade, p.subject, d.lang, d.pages, p.year, p.term, p.kind, p.source, p.scheme_id AS schemeId, \
     p.with_answers AS withAnswers, (SELECT MAX(mark) FROM paper_attempts a WHERE a.doc_id = d.id AND a.user_id = ?1) AS best, \
     (SELECT COUNT(*) FROM paper_attempts a WHERE a.doc_id = d.id AND a.user_id = ?1) AS tries";

const MINE: List = List {
    cols: "d.id, d.title, p.subject, p.grade, a.seconds, a.mark, a.created_at AS createdAt",
    from: "paper_attempts a JOIN documents d ON d.id = a.doc_id JOIN papers p ON p.doc_id = a.doc_id WHERE a.user_id = ?1",
    keys: &["-a.created_at", "-a.id"],
    old_limit: 20,
};

async fn list(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let mut sql = String::from("papers p JOIN documents d ON d.id = p.doc_id WHERE d.status = 'ready' AND p.kind != 'scheme'");
    let mut binds: Vec<JsValue> = vec![n(me.id)];
    let mut add = |cond: &str, v: JsValue, sql: &mut String| {
        binds.push(v);
        sql.push_str(&format!(" AND {cond} ?{}", binds.len()));
    };
    if let Some(g) = q(&req, "grade").and_then(|v| v.parse::<i64>().ok()) { add("p.grade =", n(g), &mut sql) }
    if let Some(v) = q(&req, "subject") { add("p.subject =", s(&v), &mut sql) }
    if let Some(v) = q(&req, "kind") { add("p.kind =", s(&v), &mut sql) }
    if let Some(v) = q(&req, "id") { add("d.id =", s(&v), &mut sql) }
    if let Some(v) = q(&req, "lang") { add("d.lang =", s(&v), &mut sql) }
    if let Some(v) = q(&req, "year").and_then(|v| v.parse::<i64>().ok()) { add("p.year =", n(v), &mut sql) }
    if let Some(text) = q(&req, "q").map(|t| search_key(&t)).filter(|t| t.chars().count() >= 2) {
        if hit_limit(&cx, &format!("psearch:{}", me.id), 120, 3600).await? {
            return fail(429, "rate_limited", "Many searches this hour. Try again soon.");
        }
        add("d.id IN (SELECT doc_id FROM doc_pages WHERE search LIKE '%' ||", s(&text.chars().take(60).collect::<String>()), &mut sql);
        sql.push_str(" || '%')");
    }
    // Newest year first, papers with no year last (B6 sort key; descending columns negated).
    let list = List { cols: PAPER_COLS, from: &sql, keys: &["COALESCE(-p.year, 99999)", "p.grade", "p.subject", "d.title", "d.id"], old_limit: 120 };
    let pg = match page_of(&req, &list) { Ok(p) => p, Err(e) => return e };
    let (papers, next) = fetch(&cx, &list, binds, &pg).await?;
    let d = db(&cx)?;
    let facets: Vec<Facet> = d
        .prepare("SELECT p.grade, p.subject, p.kind, COUNT(*) AS c FROM papers p JOIN documents d ON d.id = p.doc_id WHERE d.status = 'ready' AND p.kind != 'scheme' GROUP BY 1, 2, 3")
        .all()
        .await?
        .results()?;
    ok(&with_next(json!({ "papers": papers, "facets": facets }), &pg, next))
}

#[derive(Deserialize)]
struct Attempt { seconds: i64, mark: Option<i64> }

async fn attempt(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let id = cx.param("id").cloned().unwrap_or_default();
    let b: Attempt = tri!(read_json(&mut req, MAX_JSON).await);
    if !(0..=6 * 3600).contains(&b.seconds) || b.mark.is_some_and(|m| !(0..=100).contains(&m)) {
        return fail(400, "bad_input", "Give the time in seconds and a mark from 0 to 100.");
    }
    #[derive(Deserialize)]
    struct One { doc_id: String }
    let found: Option<One> = db(&cx)?.prepare("SELECT doc_id FROM papers WHERE doc_id = ?1").bind(&[s(&id)])?.first(None).await?;
    if found.is_none() { return fail(404, "not_found", "No such paper."); }
    if hit_limit(&cx, &format!("pattempt:{}", me.id), 60, 3600).await? {
        return fail(429, "rate_limited", "Many papers this hour. Take a break.");
    }
    let t = now();
    let d = db(&cx)?;
    d.prepare("INSERT INTO paper_attempts (user_id, doc_id, seconds, mark, created_at) VALUES (?1, ?2, ?3, ?4, ?5)")
        .bind(&[n(me.id), s(&id), n(b.seconds), b.mark.map_or(JsValue::NULL, n), n(t)])?
        .run()
        .await?;
    // A marked paper also counts on the weekly scoreboard, as up to 10 points.
    if let Some(m) = b.mark {
        d.prepare("INSERT INTO scores (user_id, game, points, total, created_at) VALUES (?1, 'papers', ?2, 10, ?3)")
            .bind(&[n(me.id), n((m + 5) / 10), n(t)])?
            .run()
            .await?;
    }
    ok(&json!({ "saved": true }))
}

#[derive(Deserialize, Serialize)]
struct Mine { id: String, title: String, subject: String, grade: i64, seconds: i64, mark: Option<i64>, #[serde(rename = "createdAt")] created_at: i64 }
#[derive(Deserialize, Serialize)]
struct Avg { subject: String, avg: Option<f64>, n: i64 }

async fn mine(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let pg = match page_of(&req, &MINE) { Ok(p) => p, Err(e) => return e };
    let (recent, next) = fetch(&cx, &MINE, vec![n(me.id)], &pg).await?;
    let d = db(&cx)?;
    let subjects: Vec<Avg> = d
        .prepare("SELECT p.subject, AVG(a.mark) AS avg, COUNT(*) AS n FROM paper_attempts a JOIN papers p ON p.doc_id = a.doc_id WHERE a.user_id = ?1 AND a.mark IS NOT NULL GROUP BY 1 ORDER BY avg")
        .bind(&[n(me.id)])?
        .all()
        .await?
        .results()?;
    ok(&with_next(json!({ "recent": recent, "subjects": subjects }), &pg, next))
}
