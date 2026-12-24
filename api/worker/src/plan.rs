//! A class's term dates, closures, term plan (generated from the curriculum, with teacher overrides) and the
//! teacher's daily record book. All routes go through classes::class_for (404 unless ClassManage).
use crate::auth::require_user;
use crate::classes::{class_for, param, query, ClassRow};
use crate::ctx::{db, Ctx, Cx};
use crate::curriculum::load_tree;
use crate::db::{n, now, s};
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::tri;
use lms_core::ident::norm_text;
use lms_core::plan::{fmt_day, on_day, parse_day, school_days, spread, PlanUnit};
use serde::Deserialize;
use serde_json::{json, Value};
use worker::{wasm_bindgen::JsValue, Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.get_async("/api/classes/:id/terms", terms)
        .post_async("/api/classes/:id/terms", set_term)
        .post_async("/api/classes/:id/closures", add_closure)
        .post_async("/api/classes/:id/closures/:day/remove", remove_closure)
        .get_async("/api/classes/:id/plan", get_plan)
        .post_async("/api/classes/:id/plan", move_unit)
        .get_async("/api/classes/:id/record", get_record)
        .post_async("/api/classes/:id/record", save_record)
}

fn no_class() -> Result<Response> {
    fail(404, "not_found", "No such class.")
}

#[derive(Deserialize)]
struct TermRow { term: i64, start_day: String, end_day: String }
#[derive(Deserialize)]
struct Closure { day: String }

async fn term_rows(cx: &Cx, class: i64) -> Result<Vec<TermRow>> {
    db(cx)?.prepare("SELECT term, start_day, end_day FROM class_terms WHERE class_id = ?1 ORDER BY term").bind(&[n(class)])?.all().await?.results()
}

async fn closed_days(cx: &Cx, class: i64) -> Result<Vec<String>> {
    Ok(db(cx)?
        .prepare("SELECT day FROM class_closures WHERE class_id = ?1 ORDER BY day")
        .bind(&[n(class)])?
        .all()
        .await?
        .results::<Closure>()?
        .into_iter()
        .map(|c| c.day)
        .collect())
}

async fn terms(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let t: Vec<Value> = term_rows(&cx, c.id).await?.into_iter().map(|t| json!({ "term": t.term, "start": t.start_day, "end": t.end_day })).collect();
    let closures = db(&cx)?
        .prepare("SELECT day, reason FROM class_closures WHERE class_id = ?1 ORDER BY day")
        .bind(&[n(c.id)])?
        .all()
        .await?
        .results::<Value>()?;
    ok(&json!({ "terms": t, "closures": closures }))
}

#[derive(Deserialize)]
struct NewTerm { term: i64, start: String, end: String }

async fn set_term(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let b: NewTerm = tri!(read_json(&mut req, MAX_JSON).await);
    let ok_dates = matches!((parse_day(&b.start), parse_day(&b.end)), (Some(a), Some(z)) if a <= z && z - a <= 200);
    if !(1..=3).contains(&b.term) || !ok_dates {
        return fail(400, "bad_input", "Enter a term (1 to 3) with a start and end date, at most 200 days apart.");
    }
    db(&cx)?
        .prepare("INSERT INTO class_terms (class_id, term, start_day, end_day) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (class_id, term) DO UPDATE SET start_day = excluded.start_day, end_day = excluded.end_day")
        .bind(&[n(c.id), n(b.term), s(&b.start), s(&b.end)])?
        .run()
        .await?;
    terms(req, cx).await
}

#[derive(Deserialize)]
struct NewClosure { day: String, reason: Option<String> }

async fn add_closure(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let b: NewClosure = tri!(read_json(&mut req, MAX_JSON).await);
    let reason = b.reason.as_deref().map(norm_text).filter(|r| !r.is_empty());
    if parse_day(&b.day).is_none() || reason.as_ref().is_some_and(|r| r.chars().count() > 120) {
        return fail(400, "bad_input", "Pick a date; the reason can be up to 120 characters.");
    }
    db(&cx)?
        .prepare("INSERT INTO class_closures (class_id, day, reason) VALUES (?1, ?2, ?3) ON CONFLICT (class_id, day) DO UPDATE SET reason = excluded.reason")
        .bind(&[n(c.id), s(&b.day), reason.as_deref().map_or(JsValue::NULL, s)])?
        .run()
        .await?;
    terms(req, cx).await
}

async fn remove_closure(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let day = cx.param("day").cloned().unwrap_or_default();
    db(&cx)?.prepare("DELETE FROM class_closures WHERE class_id = ?1 AND day = ?2").bind(&[n(c.id), s(&day)])?.run().await?;
    terms(req, cx).await
}

/// One planned unit: generated start day, or the teacher's override.
struct Planned { info: Value, subject: String, day: String }

#[derive(Deserialize)]
struct Override { unit_id: String, day: String }

/// The term plan for a class: every unit of the class's grade and language in `term`, with its start day.
async fn plan_for(cx: &Cx, c: &ClassRow, term: &TermRow) -> Result<Vec<Planned>> {
    let db = db(cx)?;
    let days = school_days(&term.start_day, &term.end_day, &closed_days(cx, c.id).await?);
    let tree = load_tree(&db, c.teacher_id, c.grade, &c.lang).await?;
    let mut units: Vec<PlanUnit> = Vec::new();
    let mut infos: Vec<(String, Value)> = Vec::new();
    for y in tree["syllabi"].as_array().into_iter().flatten() {
        let subject = y["subject"].as_str().unwrap_or_default().to_string();
        for u in y["units"].as_array().into_iter().flatten() {
            let id = u["id"].as_str().unwrap_or_default().to_string();
            if infos.iter().any(|(i, _)| *i == id) {
                continue; // a unit with two page ranges appears twice in the tree
            }
            units.push(PlanUnit { id: id.clone(), subject: subject.clone(), term: u["term"].as_i64().unwrap_or(0), ord: u["ord"].as_i64().unwrap_or(0), periods: u["periods"].as_i64() });
            infos.push((id, json!({ "id": u["id"], "title": u["title"], "subject": subject, "syllabusId": y["id"], "ord": u["ord"], "periods": u["periods"], "docId": u["docId"], "fromPage": u["fromPage"] })));
        }
    }
    let overrides = db
        .prepare("SELECT unit_id, day FROM class_plan WHERE class_id = ?1")
        .bind(&[n(c.id)])?
        .all()
        .await?
        .results::<Override>()?;
    let mut out: Vec<Planned> = spread(&units, term.term, &days)
        .into_iter()
        .filter_map(|(id, day)| {
            let (_, info) = infos.iter().find(|(i, _)| *i == id)?;
            let moved = overrides.iter().find(|o| o.unit_id == id);
            let mut info = info.clone();
            info["generated"] = json!(day);
            info["moved"] = json!(moved.is_some());
            Some(Planned { subject: info["subject"].as_str().unwrap_or_default().to_string(), day: moved.map_or(day, |o| o.day.clone()), info })
        })
        .collect();
    out.sort_by(|a, b| (&a.subject, &a.day).cmp(&(&b.subject, &b.day)));
    Ok(out)
}

async fn get_plan(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let want: i64 = query(&req, "term").and_then(|t| t.parse().ok()).unwrap_or(1);
    let terms = term_rows(&cx, c.id).await?;
    let Some(term) = terms.iter().find(|t| t.term == want) else { return ok(&json!({ "term": want, "needsDates": true, "units": [] })) };
    let days = school_days(&term.start_day, &term.end_day, &closed_days(&cx, c.id).await?);
    let units: Vec<Value> = plan_for(&cx, &c, term).await?.into_iter().map(|p| { let mut v = p.info; v["day"] = json!(p.day); v }).collect();
    ok(&json!({ "term": want, "start": term.start_day, "end": term.end_day, "schoolDays": days.len(), "units": units }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Move { unit_id: String, day: Option<String> }

async fn move_unit(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let b: Move = tri!(read_json(&mut req, MAX_JSON).await);
    if b.unit_id.is_empty() || b.unit_id.len() > 200 {
        return fail(400, "bad_input", "No such lesson.");
    }
    let db = db(&cx)?;
    match b.day {
        Some(day) if parse_day(&day).is_some() => {
            db.prepare("INSERT INTO class_plan (class_id, unit_id, day) VALUES (?1, ?2, ?3) ON CONFLICT (class_id, unit_id) DO UPDATE SET day = excluded.day")
                .bind(&[n(c.id), s(&b.unit_id), s(&day)])?
                .run()
                .await?;
        }
        Some(_) => return fail(400, "bad_input", "Pick a date."),
        None => {
            db.prepare("DELETE FROM class_plan WHERE class_id = ?1 AND unit_id = ?2").bind(&[n(c.id), s(&b.unit_id)])?.run().await?;
        }
    }
    ok(&json!({ "ok": true }))
}

async fn get_record(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let (from, to) = (query(&req, "from").unwrap_or_default(), query(&req, "to").unwrap_or_default());
    let (Some(a), Some(z)) = (parse_day(&from), parse_day(&to)) else { return fail(400, "bad_input", "Pick a week.") };
    if z < a || z - a > 6 {
        return fail(400, "bad_input", "Show at most 7 days at a time.");
    }
    let terms = term_rows(&cx, c.id).await?;
    let mut plans: Vec<(i64, Vec<Planned>)> = Vec::new();
    let mut days = Vec::new();
    for d in a..=z {
        let day = fmt_day(d);
        let mut units: Vec<Value> = Vec::new();
        if let Some(t) = terms.iter().find(|t| t.start_day <= day && day <= t.end_day) {
            if !plans.iter().any(|(k, _)| *k == t.term) {
                plans.push((t.term, plan_for(&cx, &c, t).await?));
            }
            let plan = &plans.iter().find(|(k, _)| *k == t.term).expect("just added").1;
            let rows: Vec<(String, String, String)> = plan.iter().map(|p| (p.info["id"].as_str().unwrap_or_default().to_string(), p.subject.clone(), p.day.clone())).collect();
            for id in on_day(&rows, &day) {
                if let Some(p) = plan.iter().find(|p| p.info["id"] == id.as_str()) {
                    units.push(p.info.clone());
                }
            }
        }
        days.push(json!({ "day": day, "units": units }));
    }
    let entries = db(&cx)?
        .prepare("SELECT day, unit_id AS unitId, status, note FROM record_entries WHERE class_id = ?1 AND day BETWEEN ?2 AND ?3")
        .bind(&[n(c.id), s(&from), s(&to)])?
        .all()
        .await?
        .results::<Value>()?;
    ok(&json!({ "class": c, "days": days, "entries": entries }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Entry { day: String, unit_id: String, status: String, note: Option<String> }

async fn save_record(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let b: Entry = tri!(read_json(&mut req, MAX_JSON).await);
    let note = b.note.as_deref().map(str::trim).filter(|t| !t.is_empty());
    if parse_day(&b.day).is_none() || b.unit_id.is_empty() || b.unit_id.len() > 200 || !matches!(b.status.as_str(), "done" | "partly" | "not")
        || note.is_some_and(|t| t.chars().count() > 500)
    {
        return fail(400, "bad_input", "Pick done, partly or not done; a note can be up to 500 characters.");
    }
    db(&cx)?
        .prepare(
            "INSERT INTO record_entries (class_id, day, unit_id, status, note, updated_by, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) \
             ON CONFLICT (class_id, day, unit_id) DO UPDATE SET status = excluded.status, note = excluded.note, updated_by = excluded.updated_by, updated_at = excluded.updated_at",
        )
        .bind(&[n(c.id), s(&b.day), s(&b.unit_id), s(&b.status), note.map_or(JsValue::NULL, s), n(me.id), n(now())])?
        .run()
        .await?;
    ok(&json!({ "ok": true }))
}
