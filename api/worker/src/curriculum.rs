//! Syllabus tree per grade and language, following each org's curriculum.framework.g<N> setting.
use crate::auth::{audit, require_user};
use crate::ctx::{db, Ctx, Cx};
use crate::db::{n, s};
use crate::facts::load_actor;
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::settings::get_settings;
use crate::tri;
use lms_core::ident::norm_text;
use serde::Deserialize;
use serde_json::{json, Value};
use worker::{wasm_bindgen::JsValue, Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.get_async("/api/curriculum", tree)
        .post_async("/api/curriculum/units/:id", edit_unit)
        .get_async("/api/units/:id/lessons", lessons)
        .post_async("/api/units/:id/lessons", save_lesson)
        .post_async("/api/units/:id/video", review_video)
}

async fn tree(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let url = req.url()?;
    let q = |k: &str| url.query_pairs().find(|(key, _)| key == k).map(|(_, v)| v.to_string());
    let Some(grade) = q("grade").and_then(|g| g.parse::<i64>().ok()).filter(|g| (1..=13).contains(g)) else {
        return fail(400, "bad_input", "Choose a grade from 1 to 13.");
    };
    let lang = q("lang").filter(|l| matches!(l.as_str(), "si" | "en" | "ta")).unwrap_or_else(|| me.lang.clone());
    ok(&load_tree(&db(&cx)?, me.id, grade, &lang).await?)
}

/// The syllabi (with units and page ranges) that user `who` sees for a grade and language.
pub async fn load_tree(db: &worker::D1Database, who: i64, grade: i64, lang: &str) -> Result<Value> {
    let lang = lang.to_string();
    // The user's first active school or class decides the framework; else the platform default.
    let actor = load_actor(db, who).await?;
    let org = actor.memberships.iter().filter(|m| m.active && m.org_id != 1).map(|m| m.org_id).min().unwrap_or(1);
    let settings = get_settings(db, org).await?;
    let wanted = settings.get(&format!("curriculum.framework.g{grade}")).and_then(Value::as_str).unwrap_or(if grade > 5 { "current" } else { "2016" }).to_string();
    #[derive(Deserialize)]
    struct F { framework: String }
    let frameworks: Vec<String> = db
        .prepare("SELECT DISTINCT framework FROM syllabi WHERE grade = ?1 AND lang = ?2 ORDER BY framework DESC")
        .bind(&[n(grade), s(&lang)])?
        .all()
        .await?
        .results::<F>()?
        .into_iter()
        .map(|f| f.framework)
        .collect();
    let framework = if frameworks.contains(&wanted) { Some(wanted.clone()) } else { frameworks.first().cloned() };
    // No syllabus in this medium for the grade: still go on, so the English syllabus below can be added.
    let framework = framework.unwrap_or_else(|| wanted.clone());
    let mut syllabi = db
        .prepare("SELECT id, subject, status, guide_doc_id AS guideDocId FROM syllabi WHERE grade = ?1 AND lang = ?2 AND framework = ?3 ORDER BY subject, id")
        .bind(&[n(grade), s(&lang), s(&framework)])?
        .all()
        .await?
        .results::<Value>()?;
    let mut units = db
        .prepare(
            "SELECT u.id, u.syllabus_id AS syllabusId, u.term, u.ord, u.title, u.title_en AS titleEn, u.periods, u.review, p.doc_id AS docId, p.from_n AS fromPage, p.to_n AS toPage \
             FROM units u JOIN syllabi y ON y.id = u.syllabus_id LEFT JOIN unit_pages p ON p.unit_id = u.id \
             WHERE y.grade = ?1 AND y.lang = ?2 AND y.framework = ?3 ORDER BY u.syllabus_id, u.ord",
        )
        .bind(&[n(grade), s(&lang), s(&framework)])?
        .all()
        .await?
        .results::<Value>()?;
    // English (the second language) is a subject in every medium, but its syllabi are stored in English
    // (lang 'en'), so Sinhala- and Tamil-medium pupils add the grade's English syllabus: the requested framework
    // if there is one, else the newest current one.
    if lang != "en" && !syllabi.iter().any(|y| y["subject"] == "english") {
        let eng: Option<Value> = db
            .prepare("SELECT id, subject, status, guide_doc_id AS guideDocId FROM syllabi WHERE grade = ?1 AND lang = 'en' AND subject = 'english' \
                      ORDER BY (framework = ?2) DESC, (status = 'current') DESC, framework DESC LIMIT 1")
            .bind(&[n(grade), s(&wanted)])?
            .first(None)
            .await?;
        if let Some(e) = eng {
            let more = db
                .prepare(
                    "SELECT u.id, u.syllabus_id AS syllabusId, u.term, u.ord, u.title, u.title_en AS titleEn, u.periods, u.review, p.doc_id AS docId, p.from_n AS fromPage, p.to_n AS toPage \
                     FROM units u LEFT JOIN unit_pages p ON p.unit_id = u.id WHERE u.syllabus_id = ?1 ORDER BY u.ord",
                )
                .bind(&[s(e["id"].as_str().unwrap_or_default())])?
                .all()
                .await?
                .results::<Value>()?;
            units.extend(more);
            syllabi.push(e);
        }
    }
    // Two syllabi of one subject in one framework (duplicate guides) would show twice; keep the best one.
    let rows = syllabi.iter().map(|y| lms_core::curriculum::SyllabusRow {
        id: y["id"].as_str().unwrap_or_default().into(),
        subject: y["subject"].as_str().unwrap_or_default().into(),
        status: y["status"].as_str().unwrap_or_default().into(),
        units: units.iter().filter(|u| u["syllabusId"] == y["id"]).count(),
    });
    let keep: Vec<String> = lms_core::curriculum::pick_syllabi(rows.collect()).into_iter().map(|r| r.id).collect();
    let syllabi: Vec<Value> = syllabi
        .into_iter()
        .filter(|y| keep.iter().any(|k| y["id"] == k.as_str()))
        .map(|mut y| {
            let id = y["id"].clone();
            y["units"] = Value::Array(units.iter().filter(|u| u["syllabusId"] == id).cloned().collect());
            y
        })
        .collect();
    Ok(json!({ "grade": grade, "lang": lang, "framework": framework, "requested": wanted, "syllabi": syllabi }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct UnitEdit {
    title: Option<String>,
    title_en: Option<String>,
    periods: Option<i64>,
    term: Option<i64>,
    ord: Option<i64>,
    review: Option<String>,
    doc_id: Option<String>,
    from_page: Option<i64>,
    to_page: Option<i64>,
}

async fn edit_unit(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let db = db(&cx)?;
    if !crate::admin::is_platform_admin(&db, &me).await? {
        return fail(403, "forbidden", "Only platform admins can edit the curriculum.");
    }
    let id = cx.param("id").cloned().unwrap_or_default();
    let b: UnitEdit = tri!(read_json(&mut req, MAX_JSON).await);
    #[derive(Deserialize)]
    struct Id { id: String }
    let found: Option<Id> = db.prepare("SELECT id FROM units WHERE id = ?1").bind(&[s(&id)])?.first(None).await?;
    if found.is_none() {
        return fail(404, "not_found", "No such unit.");
    }
    let text = |v: &Option<String>| v.as_deref().map(norm_text).filter(|t| !t.is_empty() && t.chars().count() <= 200);
    let bad_num = |v: Option<i64>, lo: i64, hi: i64| v.is_some_and(|x| !(lo..=hi).contains(&x));
    if bad_num(b.periods, 0, 500) || bad_num(b.term, 0, 3) || bad_num(b.ord, 1, 999) || b.review.as_deref().is_some_and(|r| !matches!(r, "draft" | "approved")) {
        return fail(400, "bad_input", "Check the term (0-3), order, periods and review values.");
    }
    let opt_s = |v: Option<String>| v.map_or(JsValue::NULL, |t| s(&t));
    let opt_n = |v: Option<i64>| v.map_or(JsValue::NULL, n);
    let mut stmts = vec![db
        .prepare("UPDATE units SET title = COALESCE(?1, title), title_en = COALESCE(?2, title_en), periods = COALESCE(?3, periods), term = COALESCE(?4, term), ord = COALESCE(?5, ord), review = COALESCE(?6, review) WHERE id = ?7")
        .bind(&[opt_s(text(&b.title)), opt_s(text(&b.title_en)), opt_n(b.periods), opt_n(b.term), opt_n(b.ord), opt_s(b.review.clone()), s(&id)])?];
    if let (Some(doc), Some(from), Some(to)) = (&b.doc_id, b.from_page, b.to_page) {
        if from < 1 || to < from {
            return fail(400, "bad_input", "Pages must run from a first page to a later or equal last page.");
        }
        stmts.push(db.prepare("DELETE FROM unit_pages WHERE unit_id = ?1").bind(&[s(&id)])?);
        stmts.push(db.prepare("INSERT INTO unit_pages (unit_id, doc_id, from_n, to_n) VALUES (?1, ?2, ?3, ?4)").bind(&[s(&id), s(doc), n(from), n(to)])?);
    }
    db.batch(stmts).await?;
    audit(&cx, me.id, "unit.edit", &format!("unit:{id}"), json!({ "title": b.title, "review": b.review, "pages": [b.from_page, b.to_page] })).await?;
    let unit: Option<Value> = db.prepare("SELECT id, term, ord, title, title_en AS titleEn, periods, review FROM units WHERE id = ?1").bind(&[s(&id)])?.first(None).await?;
    ok(&json!({ "unit": unit }))
}

/// GET /api/units/:id/lessons: the unit's intro and full lessons that this user may see, and what they may do.
async fn lessons(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let db = db(&cx)?;
    let id = cx.param("id").cloned().unwrap_or_default();
    let actor = load_actor(&db, me.id).await?;
    let see_drafts = get_settings(&db, 1).await?.get("content.childrenSeeUnapproved").and_then(Value::as_bool).unwrap_or(false);
    let child = me.secret_kind == "pin";
    let Some(unit) = db
        .prepare("SELECT u.id, u.title, u.title_en AS titleEn, u.ord, y.subject, y.grade, y.lang, \
                  (SELECT doc_id FROM unit_pages WHERE unit_id = u.id LIMIT 1) AS docId, (SELECT from_n FROM unit_pages WHERE unit_id = u.id LIMIT 1) AS fromPage \
                  FROM units u JOIN syllabi y ON y.id = u.syllabus_id WHERE u.id = ?1")
        .bind(&[s(&id)])?
        .first::<Value>(None)
        .await?
    else {
        return fail(404, "not_found", "No such unit.");
    };
    let rows = db
        .prepare("SELECT kind, lang, video, body, review, source, updated_at AS updatedAt FROM unit_lessons WHERE unit_id = ?1 ORDER BY kind DESC, lang")
        .bind(&[s(&id)])?
        .all()
        .await?
        .results::<Value>()?;
    let rows: Vec<Value> = rows.into_iter().filter(|r| lms_core::lessons::visible_kind(r["kind"].as_str().unwrap_or(""), r["review"].as_str().unwrap_or("draft"), child, see_drafts)).collect();
    // The narrated video (files.eschool.edu.lk/videos/<unit>/), shown by the same review rule as lesson text.
    let video = db
        .prepare("SELECT unit_id AS id, lang, review FROM unit_videos WHERE unit_id = ?1")
        .bind(&[s(&id)])?
        .first::<Value>(None)
        .await?
        .filter(|v| lms_core::lessons::visible(v["review"].as_str().unwrap_or("draft"), child, see_drafts));
    ok(&json!({ "unit": unit, "video": video, "canWrite": !child && lms_core::lessons::can_write(&actor), "canApprove": !child && lms_core::lessons::can_approve(&actor), "lessons": rows }))
}

#[derive(Deserialize)]
struct LessonEdit {
    kind: String,
    lang: String,
    video: Option<String>,
    body: Option<String>,
    review: Option<String>,
}

/// POST /api/units/:id/lessons: save one lesson (unit, kind, language). Teachers save drafts; reviewers approve.
async fn save_lesson(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let db = db(&cx)?;
    let actor = load_actor(&db, me.id).await?;
    if me.secret_kind == "pin" || !lms_core::lessons::can_write(&actor) {
        return fail(403, "forbidden", "Only teachers and reviewers can write lessons.");
    }
    let id = cx.param("id").cloned().unwrap_or_default();
    let b: LessonEdit = tri!(read_json(&mut req, MAX_JSON).await);
    if !lms_core::lessons::KINDS.contains(&b.kind.as_str()) || !matches!(b.lang.as_str(), "si" | "en" | "ta") || b.review.as_deref().is_some_and(|r| !matches!(r, "draft" | "approved")) {
        return fail(400, "bad_input", "Choose a lesson kind, a language and a review state.");
    }
    let video = match b.video.as_deref().map(str::trim).filter(|v| !v.is_empty()) {
        None => None,
        Some(v) => match lms_core::lessons::youtube_id(v) {
            Some(id) => Some(id),
            None => return fail(400, "bad_video", "Paste a YouTube link (youtube.com or youtu.be)."),
        },
    };
    let body = b.body.as_deref().map(str::trim).filter(|t| !t.is_empty()).map(str::to_string);
    if body.as_ref().is_some_and(|t| t.chars().count() > lms_core::lessons::MAX_BODY) {
        return fail(400, "too_long", "The lesson text is too long (20,000 letters at most).");
    }
    if b.kind == "activity" || b.kind == "lab" {
        let check = if b.kind == "lab" { lms_core::activity::valid_lab } else { lms_core::activity::valid };
        if let Some(Err(e)) = body.as_deref().map(check) {
            return fail(400, "bad_activity", &e);
        }
    }
    #[derive(Deserialize)]
    struct Cur { review: String }
    if db.prepare("SELECT id FROM units WHERE id = ?1").bind(&[s(&id)])?.first::<Value>(None).await?.is_none() {
        return fail(404, "not_found", "No such unit.");
    }
    let cur: Option<Cur> = db.prepare("SELECT review FROM unit_lessons WHERE unit_id = ?1 AND kind = ?2 AND lang = ?3").bind(&[s(&id), s(&b.kind), s(&b.lang)])?.first(None).await?;
    let review = lms_core::lessons::review_after_save(&actor, b.review.as_deref(), cur.as_ref().map(|c| c.review.as_str()));
    let opt = |v: &Option<String>| v.as_deref().map_or(JsValue::NULL, s);
    db.prepare(
        "INSERT INTO unit_lessons (unit_id, kind, lang, video, body, review, source, updated_by, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'person', ?7, ?8) \
         ON CONFLICT (unit_id, kind, lang) DO UPDATE SET video = ?4, body = ?5, review = ?6, source = 'person', updated_by = ?7, updated_at = ?8",
    )
    .bind(&[s(&id), s(&b.kind), s(&b.lang), opt(&video), opt(&body), s(review), n(me.id), n(crate::db::now())])?
    .run()
    .await?;
    audit(&cx, me.id, "lesson.save", &format!("{id}/{}/{}", b.kind, b.lang), json!({ "review": review, "video": video.is_some() })).await?;
    ok(&json!({ "ok": true, "review": review, "video": video }))
}

#[derive(Deserialize)]
struct VideoReview { review: String }

/// A reviewer approves the unit's video for pupils, or puts it back to draft.
async fn review_video(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let db = db(&cx)?;
    let actor = load_actor(&db, me.id).await?;
    if me.secret_kind == "pin" || !lms_core::lessons::can_approve(&actor) {
        return fail(403, "forbidden", "Only reviewers can approve videos.");
    }
    let id = cx.param("id").cloned().unwrap_or_default();
    let b: VideoReview = tri!(read_json(&mut req, MAX_JSON).await);
    if !matches!(b.review.as_str(), "draft" | "approved") {
        return fail(400, "bad_input", "Choose draft or approved.");
    }
    let r = db
        .prepare("UPDATE unit_videos SET review = ?1, updated_by = ?2, updated_at = ?3 WHERE unit_id = ?4")
        .bind(&[s(&b.review), n(me.id), n(crate::db::now()), s(&id)])?
        .run()
        .await?;
    if r.meta()?.and_then(|m| m.changes).unwrap_or(0) == 0 {
        return fail(404, "not_found", "This unit has no video.");
    }
    audit(&cx, me.id, "unit.video.review", &format!("unit:{id}"), json!({ "review": b.review })).await?;
    ok(&json!({ "id": id, "review": b.review }))
}
