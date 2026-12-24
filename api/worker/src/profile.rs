//! A child's record card: notes, health notes, height and weight. Read: UserView. Write: UserEdit (family,
//! admins) or a teacher who runs a class the child is in now.
use crate::auth::require_user;
use crate::classes::{param, teaches};
use crate::ctx::{db, Ctx, Cx};
use crate::db::{n, now, s};
use crate::family::allowed;
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::tri;
use lms_core::can::Action;
use lms_core::plan::{parse_day, today};
use serde::Deserialize;
use serde_json::{json, Value};
use worker::{wasm_bindgen::JsValue, Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.get_async("/api/users/:id/profile", get_profile)
        .post_async("/api/users/:id/profile", set_profile)
        .post_async("/api/users/:id/measures", add_measure)
}

fn none() -> Result<Response> {
    fail(404, "not_found", "No such user.")
}

async fn may_write(cx: &Cx, me: i64, id: i64) -> Result<bool> {
    Ok(allowed(cx, me, Action::UserEdit, id).await? || teaches(cx, me, id).await?)
}

async fn get_profile(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(id) = param(&cx, "id") else { return none() };
    if id != me.id && !allowed(&cx, me.id, Action::UserView, id).await? {
        return none();
    }
    let db = db(&cx)?;
    let p: Option<Value> = db
        .prepare("SELECT health_notes AS healthNotes, notes, updated_at AS updatedAt FROM student_profiles WHERE user_id = ?1")
        .bind(&[n(id)])?
        .first(None)
        .await?;
    let m = db
        .prepare("SELECT day, height_cm AS heightCm, weight_kg AS weightKg FROM measures WHERE user_id = ?1 ORDER BY day DESC LIMIT 24")
        .bind(&[n(id)])?
        .all()
        .await?
        .results::<Value>()?;
    ok(&json!({ "profile": p, "measures": m, "canEdit": may_write(&cx, me.id, id).await? }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Profile { health_notes: Option<String>, notes: Option<String> }

fn clean(v: &Option<String>) -> Option<String> {
    v.as_deref().map(str::trim).filter(|t| !t.is_empty()).map(str::to_string)
}

async fn set_profile(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(id) = param(&cx, "id") else { return none() };
    if !may_write(&cx, me.id, id).await? {
        return none();
    }
    let b: Profile = tri!(read_json(&mut req, MAX_JSON).await);
    let (h, t) = (clean(&b.health_notes), clean(&b.notes));
    if [&h, &t].iter().any(|v| v.as_ref().is_some_and(|x| x.chars().count() > 1000)) {
        return fail(400, "bad_input", "Notes can be up to 1000 characters.");
    }
    let opt = |v: &Option<String>| v.as_deref().map_or(JsValue::NULL, s);
    db(&cx)?
        .prepare(
            "INSERT INTO student_profiles (user_id, health_notes, notes, updated_by, updated_at) VALUES (?1, ?2, ?3, ?4, ?5) \
             ON CONFLICT (user_id) DO UPDATE SET health_notes = excluded.health_notes, notes = excluded.notes, updated_by = excluded.updated_by, updated_at = excluded.updated_at",
        )
        .bind(&[n(id), opt(&h), opt(&t), n(me.id), n(now())])?
        .run()
        .await?;
    ok(&json!({ "ok": true }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Measure { day: String, height_cm: Option<f64>, weight_kg: Option<f64> }

async fn add_measure(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(id) = param(&cx, "id") else { return none() };
    if !may_write(&cx, me.id, id).await? {
        return none();
    }
    let b: Measure = tri!(read_json(&mut req, MAX_JSON).await);
    // Plausible ranges for a child of 4 to 12.
    let h_ok = b.height_cm.is_none_or(|h| (60.0..=200.0).contains(&h));
    let w_ok = b.weight_kg.is_none_or(|w| (8.0..=120.0).contains(&w));
    if parse_day(&b.day).is_none() || b.day > today(now()) || (b.height_cm.is_none() && b.weight_kg.is_none()) || !h_ok || !w_ok {
        return fail(400, "bad_input", "Enter a date up to today, height 60-200 cm and/or weight 8-120 kg.");
    }
    let num = |v: Option<f64>| v.map_or(JsValue::NULL, JsValue::from_f64);
    db(&cx)?
        .prepare(
            "INSERT INTO measures (user_id, day, height_cm, weight_kg, recorded_by) VALUES (?1, ?2, ?3, ?4, ?5) \
             ON CONFLICT (user_id, day) DO UPDATE SET height_cm = excluded.height_cm, weight_kg = excluded.weight_kg, recorded_by = excluded.recorded_by",
        )
        .bind(&[n(id), s(&b.day), num(b.height_cm), num(b.weight_kg), n(me.id)])?
        .run()
        .await?;
    ok(&json!({ "ok": true }))
}
