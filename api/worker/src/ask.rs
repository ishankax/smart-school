//! "Ask me more": answers a question with sentences copied from library textbook and guide pages the user may
//! see, plus links to those pages. No generated text. With no answer the child can send the question to their
//! class thread, where the teacher and linked parents read it.
use crate::auth::{hit_limit, require_user};
use crate::board::insert;
use crate::ctx::{db, Ctx, Cx};
use crate::db::{n, s};
use crate::facts::load_actor;
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::library::{orgs_js, visible_orgs, VISIBLE};
use crate::tri;
use lms_core::ask::{best_sentences, keywords, needed, stem, tutor_answer, tutor_prompt, QUESTION_MAX};
use crate::settings::get_settings;
use lms_core::ident::norm_text;
use serde::Deserialize;
use serde_json::{json, Value};

use worker::{wasm_bindgen::JsValue, Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.post_async("/api/ask", ask).post_async("/api/ask/explain", explain).post_async("/api/ask/forward", forward)
}

#[derive(Deserialize)]
struct Ask {
    q: String,
    grade: Option<i64>,
    lang: Option<String>,
}

fn question(raw: &str) -> Option<String> {
    let q = norm_text(raw);
    (!q.is_empty() && q.chars().count() <= QUESTION_MAX).then_some(q)
}

async fn ask(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let b: Ask = tri!(read_json(&mut req, MAX_JSON).await);
    let Some(q) = question(&b.q) else { return fail(400, "bad_input", "Ask a question of up to 200 letters.") };
    if crate::money::is_locked(&cx, me.id, "ask").await? {
        return fail(402, "locked", "Ask me more needs a plan. A parent can get one on the Plans page.");
    }
    if hit_limit(&cx, &format!("ask:{}", me.id), 60, 3600).await? {
        return fail(429, "rate_limited", "That is a lot of questions. Try again in a while.");
    }
    let (words, picks, _) = find(&cx, &me, &q, b.grade, b.lang).await?;
    ok(&json!({ "words": words, "picks": picks }))
}

/// Page search shared by "Ask me more" and the tutor: keywords, the best sentences (with their pages), and the
/// grade and language searched.
async fn find(cx: &Cx, me: &crate::auth::User, q: &str, grade: Option<i64>, lang: Option<String>) -> Result<(Vec<String>, Vec<Value>, (i64, String))> {
    let words = keywords(q);
    let g = grade.or(me.grade).filter(|g| (1..=13).contains(g));
    let lang = lang.filter(|l| ["si", "en", "ta"].contains(&l.as_str())).unwrap_or(me.lang.clone());
    if words.is_empty() {
        return Ok((words, vec![], (g.unwrap_or(5), lang)));
    }
    let db = db(cx)?;
    let orgs = visible_orgs(&load_actor(&db, me.id).await?);
    let grade = g.map_or(JsValue::NULL, n);
    let score = (0..words.len()).map(|i| format!("(p.search LIKE '%' || ?{} || '%')", i + 4)).collect::<Vec<_>>().join(" + ");
    let min = words.len() + 4; // bind index of the minimum score
    let sql = format!(
        "SELECT * FROM (SELECT d.id AS docId, d.title, d.grade, p.n, p.text, {score} AS score \
         FROM doc_pages p JOIN documents d ON d.id = p.doc_id \
         WHERE {VISIBLE} AND d.status = 'ready' AND d.kind IN ('textbook', 'guide') AND d.lang = ?3 \
         AND (?2 IS NULL OR d.grade BETWEEN 1 AND ?2)) WHERE score >= ?{min} \
         ORDER BY score DESC, grade DESC, docId, n LIMIT 30"
    );
    let mut binds = vec![orgs_js(&orgs), grade, s(&lang)];
    binds.extend(words.iter().map(|w| s(stem(w))));
    binds.push(n(needed(&words) as i64));
    #[derive(Deserialize)]
    struct Hit {
        #[serde(rename = "docId")]
        doc_id: String,
        title: String,
        grade: i64,
        n: i64,
        text: String,
    }
    let hits: Vec<Hit> = db.prepare(&sql).bind(&binds)?.all().await?.results()?;
    let texts: Vec<&str> = hits.iter().map(|h| h.text.as_str()).collect();
    let picks: Vec<_> = best_sentences(&texts, &words, 5, needed(&words))
        .into_iter()
        .map(|p| { let h = &hits[p.page]; json!({ "text": p.text, "docId": h.doc_id, "title": h.title, "grade": h.grade, "n": h.n }) })
        .collect();
    Ok((words, picks, (g.unwrap_or(5), lang)))
}

/// The textbook tutor: an AI explanation written only from the sentences page search found, with [n] marks that
/// point at those pages. Off when ai.dailyQuotaPerUser is 0; that number is also each user's daily limit.
async fn explain(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let b: Ask = tri!(read_json(&mut req, MAX_JSON).await);
    let Some(q) = question(&b.q) else { return fail(400, "bad_input", "Ask a question of up to 200 letters.") };
    if crate::money::is_locked(&cx, me.id, "ask").await? {
        return fail(402, "locked", "Ask me more needs a plan. A parent can get one on the Plans page.");
    }
    let quota = get_settings(&db(&cx)?, 1).await?.get("ai.dailyQuotaPerUser").and_then(Value::as_i64).unwrap_or(20);
    if quota <= 0 {
        return fail(403, "ai_off", "AI help is turned off.");
    }
    if hit_limit(&cx, &format!("tutor:{}", me.id), quota, 86_400).await? {
        return fail(429, "rate_limited", "That is all the AI help for today. Try again tomorrow.");
    }
    let (words, picks, (grade, lang)) = find(&cx, &me, &q, b.grade, b.lang).await?;
    if picks.is_empty() {
        return ok(&json!({ "answer": Value::Null, "picks": picks, "words": words }));
    }
    let sources: Vec<(String, i64, String)> = picks
        .iter()
        .map(|p| (p["title"].as_str().unwrap_or("").to_string(), p["n"].as_i64().unwrap_or(0), p["text"].as_str().unwrap_or("").to_string()))
        .collect();
    let prompt = tutor_prompt(&q, grade, &lang, &sources);
    let input = json!({ "messages": [{ "role": "user", "content": prompt }], "max_tokens": 500, "temperature": 0.2 });
    let out: Value = match cx.env.ai("AI")?.run(TUTOR_MODEL, input).await {
        Ok(v) => v,
        Err(e) => {
            worker::console_error!("tutor AI failed: {e}");
            return fail(503, "ai_busy", "The AI helper is busy. Try again in a minute.");
        }
    };
    let raw = out["response"].as_str().or_else(|| out["choices"][0]["message"]["content"].as_str()).unwrap_or("");
    ok(&json!({ "answer": tutor_answer(raw), "picks": picks, "words": words }))
}

/// Llama 4 Scout answers Sinhala and Tamil plainly and cheaply (no long hidden reasoning), checked 10 Dec 2026.
const TUTOR_MODEL: &str = "@cf/meta/llama-4-scout-17b-16e-instruct";

/// Sends the question to the child's newest class thread, for the teacher and linked parents.
async fn forward(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let b: Ask = tri!(read_json(&mut req, MAX_JSON).await);
    let Some(q) = question(&b.q) else { return fail(400, "bad_input", "Ask a question of up to 200 letters.") };
    #[derive(Deserialize)]
    struct C { class_id: i64 }
    let class: Option<C> = db(&cx)?
        .prepare("SELECT class_id FROM class_students WHERE user_id = ?1 ORDER BY added_at DESC LIMIT 1")
        .bind(&[n(me.id)])?
        .first(None)
        .await?;
    let Some(c) = class else { return fail(404, "no_class", "You are not in a class yet. Ask your teacher or a parent.") };
    if hit_limit(&cx, &format!("askfwd:{}", me.id), 10, 86_400).await? {
        return fail(429, "rate_limited", "You have sent many questions today. Try again tomorrow.");
    }
    insert(&cx, c.class_id, me.id, me.id, false, "msg", &format!("? {q}")).await?;
    ok(&json!({ "sent": true }))
}
