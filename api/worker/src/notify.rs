//! Email notifications. Every feature calls `user`, `address` or `admin_notice` here; nothing else uses the
//! EMAIL binding. Sending never fails the request that caused it: problems go to notify_log and the console.
//! Kinds, texts and switchable defaults: `lms_core::notify`. Daily job (cron): plan reminders, weekly reports.
use crate::admin::admin;
use crate::auth::require_user;
use crate::ctx::{db, Ctx, Cx};
use crate::db::{n, now, s};
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::tri;
use lms_core::notify::{gap, lk_date, optional, render, test_address, KINDS};
use serde::Deserialize;
use serde_json::{json, Map, Value};
use worker::wasm_bindgen::{JsCast, JsValue};
use worker::{console_error, Env, Request, Response, Result, Router};

/// notify_log rows older than this go in the daily job.
const KEEP_DAYS: i64 = 180;

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.get_async("/api/me/notifications", get_prefs).put_async("/api/me/notifications", put_prefs).get_async("/api/admin/notify-log", log_list)
}

#[derive(Deserialize)]
struct Who { name: String, email: Option<String>, lang: String }
#[derive(Deserialize)]
struct One { one: i64 }

/// Mail to user `id` in their language; `{name}` is filled from the account. `refr` (e.g. "order:5") makes the
/// mail go once per user even if the event repeats; "" = no such check.
pub async fn user(env: &Env, kind: &str, id: i64, refr: &str, vars: &[(&str, &str)]) {
    if let Err(e) = to_user(env, kind, id, refr, vars).await {
        console_error!("notify {kind} user {id}: {e}");
    }
}

/// Mail to an address that is no longer (or never was) an account, e.g. after deletion.
pub async fn address(env: &Env, kind: &str, email: &str, lang: &str, refr: &str, vars: &[(&str, &str)]) {
    if let Err(e) = deliver(env, kind, None, email, lang, refr, vars).await {
        console_error!("notify {kind}: {e}");
    }
}

/// Mail to the platform's own mailbox (MAIL_ADMIN), in English.
pub async fn admin_notice(env: &Env, kind: &str, refr: &str, vars: &[(&str, &str)]) {
    match env.var("MAIL_ADMIN") {
        Ok(to) => address(env, kind, &to.to_string(), "en", refr, vars).await,
        Err(_) => console_error!("notify {kind}: MAIL_ADMIN not set"),
    }
}

async fn to_user(env: &Env, kind: &str, id: i64, refr: &str, vars: &[(&str, &str)]) -> Result<()> {
    let d = env.d1("DB")?;
    let w: Option<Who> = d.prepare("SELECT name, email, lang FROM users WHERE id = ?1 AND deleted_at IS NULL AND disabled = 0").bind(&[n(id)])?.first(None).await?;
    let Some(w) = w else { return Ok(()) };
    if let Some(default) = optional(kind) {
        #[derive(Deserialize)]
        struct P { enabled: i64 }
        let p: Option<P> = d.prepare("SELECT enabled FROM notify_prefs WHERE user_id = ?1 AND kind = ?2").bind(&[n(id), s(kind)])?.first(None).await?;
        if !p.map_or(default, |p| p.enabled == 1) {
            return Ok(());
        }
    }
    let Some(email) = w.email.filter(|e| !e.is_empty()) else {
        return log(env, kind, Some(id), refr, "no_email", None).await;
    };
    let mut all: Vec<(&str, &str)> = vars.to_vec();
    if !vars.iter().any(|(k, _)| *k == "name") {
        all.push(("name", &w.name));
    }
    deliver(env, kind, Some(id), &email, &w.lang, refr, &all).await
}

async fn deliver(env: &Env, kind: &str, user: Option<i64>, email: &str, lang: &str, refr: &str, vars: &[(&str, &str)]) -> Result<()> {
    if test_address(email) {
        return log(env, kind, user, refr, "test_address", None).await;
    }
    // Admin panel switches (platform settings): all mail, one kind, new-device mail. Reset codes always go.
    let cfg = crate::config::platform(env).await;
    let flag = |k: &str| crate::config::flag(&cfg, k, true);
    if kind != "reset" && (!flag("notify.enabled") || !flag(&format!("notify.kind.{kind}")) || (kind == "new_sign_in" && !flag("security.newDeviceEmail"))) {
        return log(env, kind, user, refr, "switched_off", None).await;
    }
    let d = env.d1("DB")?;
    let uid = user.map_or(JsValue::NULL, n);
    if !refr.is_empty() {
        let seen: Option<One> = d
            .prepare("SELECT 1 AS one FROM notify_log WHERE kind = ?1 AND ref = ?2 AND user_id IS ?3 AND result = 'sent' LIMIT 1")
            .bind(&[s(kind), s(refr), uid.clone()])?
            .first(None)
            .await?;
        if seen.is_some() {
            return Ok(());
        }
    }
    if gap(kind) > 0 {
        let recent: Option<One> = d
            .prepare("SELECT 1 AS one FROM notify_log WHERE user_id IS ?1 AND kind = ?2 AND at > ?3 AND result = 'sent' LIMIT 1")
            .bind(&[uid, s(kind), n(now() - gap(kind))])?
            .first(None)
            .await?;
        if recent.is_some() {
            return log(env, kind, user, refr, "limited", None).await;
        }
    }
    let Some((subject, text)) = render(kind, lang, vars) else {
        return log(env, kind, user, refr, "no_template", None).await;
    };
    let from_name = Some(crate::config::text(&cfg, "notify.fromName")).filter(|n| !n.is_empty()).unwrap_or_else(|| "Smart School".into());
    match send_mail(env, email, &subject, &text, &from_name).await {
        Ok(()) => log(env, kind, user, refr, "sent", None).await,
        Err(e) => log(env, kind, user, refr, "failed", Some(&e)).await,
    }
}

async fn log(env: &Env, kind: &str, user: Option<i64>, refr: &str, result: &str, error: Option<&str>) -> Result<()> {
    let err = error.map_or(JsValue::NULL, |e| s(&e.chars().take(200).collect::<String>()));
    env.d1("DB")?
        .prepare("INSERT INTO notify_log (at, kind, user_id, ref, result, error) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
        .bind(&[n(now()), s(kind), user.map_or(JsValue::NULL, n), s(refr), s(result), err])?
        .run()
        .await?;
    Ok(())
}

/// Sends through the Email Service binding EMAIL: from MAIL_FROM as "Smart School", Reply-To MAIL_REPLY_TO.
async fn send_mail(env: &Env, to: &str, subject: &str, text: &str, from_name: &str) -> std::result::Result<(), String> {
    let from = env.var("MAIL_FROM").map_err(|_| "MAIL_FROM not set")?.to_string();
    let js: &JsValue = env.as_ref();
    let binding = js_sys::Reflect::get(js, &"EMAIL".into()).map_err(|_| "no EMAIL binding")?;
    if binding.is_undefined() {
        return Err("no EMAIL binding".into());
    }
    let send: js_sys::Function = js_sys::Reflect::get(&binding, &"send".into()).map_err(|_| "no send")?.dyn_into().map_err(|_| "send is not a function")?;
    let set = |o: &js_sys::Object, k: &str, v: &JsValue| js_sys::Reflect::set(o, &k.into(), v).map(|_| ()).map_err(|_| "message".to_string());
    let sender = js_sys::Object::new();
    set(&sender, "email", &from.as_str().into())?;
    set(&sender, "name", &from_name.into())?;
    let msg = js_sys::Object::new();
    set(&msg, "from", &sender)?;
    for (k, v) in [("to", to), ("subject", subject), ("text", text)] {
        set(&msg, k, &v.into())?;
    }
    if let Ok(r) = env.var("MAIL_REPLY_TO") {
        set(&msg, "replyTo", &r.to_string().into())?;
    }
    let p: js_sys::Promise = send.call1(&binding, &msg).map_err(|e| format!("{e:?}"))?.dyn_into().map_err(|_| "not a promise")?;
    worker::wasm_bindgen_futures::JsFuture::from(p).await.map_err(|e| format!("{e:?}"))?;
    Ok(())
}

/// The kinds this adult may switch, each with its current state.
async fn prefs_of(cx: &Cx, user: i64) -> Result<Value> {
    #[derive(Deserialize)]
    struct P { kind: String, enabled: i64 }
    let rows: Vec<P> = db(cx)?.prepare("SELECT kind, enabled FROM notify_prefs WHERE user_id = ?1").bind(&[n(user)])?.all().await?.results()?;
    let items: Vec<Value> = KINDS
        .iter()
        .filter_map(|(k, opt, _)| opt.map(|d| json!({ "kind": k, "on": rows.iter().find(|r| r.kind == *k).map_or(d, |r| r.enabled == 1) })))
        .collect();
    Ok(json!(items))
}

/// GET /api/me/notifications → {hasEmail, items: [{kind, on}]}. Mail that always goes is not listed.
async fn get_prefs(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    if me.secret_kind != "password" {
        return fail(403, "forbidden", "Only adults get emails.");
    }
    ok(&json!({ "hasEmail": me.email.as_deref().is_some_and(|e| !e.is_empty()), "items": prefs_of(&cx, me.id).await? }))
}

/// PUT /api/me/notifications {"weekly_report": true, ...} → the same answer as GET.
async fn put_prefs(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    if me.secret_kind != "password" {
        return fail(403, "forbidden", "Only adults get emails.");
    }
    let b: Map<String, Value> = tri!(read_json(&mut req, MAX_JSON).await);
    let mut stmts = Vec::new();
    let d = db(&cx)?;
    for (k, v) in &b {
        let (Some(_), Some(on)) = (optional(k), v.as_bool()) else {
            return fail(400, "bad_input", "Send the email kinds you can switch, each true or false.");
        };
        stmts.push(
            d.prepare("INSERT INTO notify_prefs (user_id, kind, enabled) VALUES (?1, ?2, ?3) ON CONFLICT(user_id, kind) DO UPDATE SET enabled = ?3")
                .bind(&[n(me.id), s(k), n(i64::from(on))])?,
        );
    }
    if !stmts.is_empty() {
        d.batch(stmts).await?;
    }
    ok(&json!({ "hasEmail": me.email.as_deref().is_some_and(|e| !e.is_empty()), "items": prefs_of(&cx, me.id).await? }))
}

/// GET /api/admin/notify-log?kind=&result= → the latest 200 sends (no message text).
async fn log_list(req: Request, cx: Cx) -> Result<Response> {
    let _me = tri!(admin(&req, &cx).await?);
    let q = |k: &str| req.url().ok().and_then(|u| u.query_pairs().find(|(a, _)| a == k).map(|(_, v)| v.to_string())).filter(|v| !v.is_empty());
    let (kind, result) = (q("kind"), q("result"));
    let rows: Vec<Value> = db(&cx)?
        .prepare(
            "SELECT l.id, l.at, l.kind, l.user_id AS userId, u.name AS userName, l.ref, l.result, l.error FROM notify_log l \
             LEFT JOIN users u ON u.id = l.user_id WHERE (?1 IS NULL OR l.kind = ?1) AND (?2 IS NULL OR l.result = ?2) ORDER BY l.id DESC LIMIT 200",
        )
        .bind(&[kind.as_deref().map_or(JsValue::NULL, s), result.as_deref().map_or(JsValue::NULL, s)])?
        .all()
        .await?
        .results()?;
    ok(&json!({ "log": rows }))
}

/// Cron, once a day (08:00 Sri Lanka): the Owner's digest, plan reminders, Sunday weekly reports, old log rows.
pub async fn daily(env: &Env) -> Result<()> {
    let t = now();
    admin_digest(env, t).await?;
    plan_reminders(env, t).await?;
    // 1970-01-01 (Sri Lanka) was a Thursday, so a day number where (day + 4) % 7 == 0 is a Sunday.
    if (lms_core::badges::lk_day(t) + 4) % 7 == 0 {
        weekly_reports(env, t).await?;
    }
    env.d1("DB")?.prepare("DELETE FROM notify_log WHERE at < ?1").bind(&[n(t - KEEP_DAYS * 86_400)])?.run().await?;
    Ok(())
}

/// One mail to MAIL_ADMIN when slips wait or organisations were made in the last day. Once a day, not per event,
/// so test runs (whose accounts are deleted by then) never reach the Owner's inbox.
async fn admin_digest(env: &Env, t: i64) -> Result<()> {
    #[derive(Deserialize)]
    struct C { slips: i64, orgs: i64 }
    let c: Option<C> = env
        .d1("DB")?
        .prepare(
            "SELECT (SELECT COUNT(*) FROM orders o JOIN users u ON u.id = o.buyer_id WHERE o.status = 'pending' AND u.deleted_at IS NULL) AS slips, \
             (SELECT COUNT(*) FROM orgs g JOIN users u ON u.id = g.created_by WHERE g.created_at >= ?1 AND u.deleted_at IS NULL) AS orgs",
        )
        .bind(&[n(t - 86_400)])?
        .first(None)
        .await?;
    if let Some(c) = c.filter(|c| c.slips + c.orgs > 0) {
        let (sl, og) = (c.slips.to_string(), c.orgs.to_string());
        admin_notice(env, "admin_digest", &format!("day:{}", lms_core::badges::lk_day(t)), &[("slips", &sl), ("orgs", &og)]).await;
    }
    Ok(())
}

/// Each child whose latest plan ends within 7 days: the buyer of that plan hears once a week before and once on
/// the last day (the ref holds the end date, so a renewed plan starts over).
async fn plan_reminders(env: &Env, t: i64) -> Result<()> {
    #[derive(Deserialize)]
    struct E { child: i64, name: String, ends: i64, buyer: i64 }
    let rows: Vec<E> = env
        .d1("DB")?
        .prepare(
            "SELECT e.user_id AS child, u.name, e.ends_at AS ends, o.buyer_id AS buyer FROM entitlements e \
             JOIN orders o ON o.id = e.order_id JOIN users u ON u.id = e.user_id \
             WHERE e.ends_at = (SELECT MAX(ends_at) FROM entitlements x WHERE x.user_id = e.user_id) AND e.ends_at > ?1 AND e.ends_at <= ?2",
        )
        .bind(&[n(t), n(t + 7 * 86_400)])?
        .all()
        .await?
        .results()?;
    for e in rows {
        let stage = if e.ends - t <= 86_400 { "day" } else { "week" };
        let date = lk_date(e.ends);
        user(env, "plan_expiring", e.buyer, &format!("child:{}:{}:{stage}", e.child, e.ends), &[("child", &e.name), ("date", &date)]).await;
    }
    Ok(())
}

/// Parents who switched the weekly email on: one mail per linked child with the last 7 days' activity.
async fn weekly_reports(env: &Env, t: i64) -> Result<()> {
    #[derive(Deserialize)]
    struct K { parent: i64, child: i64, name: String }
    #[derive(Deserialize)]
    struct C { games: i64, pages: i64, questions: i64, correct: Option<i64> }
    let d = env.d1("DB")?;
    let kids: Vec<K> = d
        .prepare(
            "SELECT f.parent_id AS parent, f.child_id AS child, u.name FROM notify_prefs p JOIN family_links f ON f.parent_id = p.user_id \
             JOIN users u ON u.id = f.child_id WHERE p.kind = 'weekly_report' AND p.enabled = 1 AND u.deleted_at IS NULL",
        )
        .all()
        .await?
        .results()?;
    let since = t - 7 * 86_400;
    let week = lms_core::badges::lk_day(t);
    for k in kids {
        let c: Option<C> = d
            .prepare(
                "SELECT (SELECT COUNT(*) FROM scores WHERE user_id = ?1 AND created_at >= ?2) AS games, \
                 (SELECT COUNT(*) FROM page_reads WHERE user_id = ?1 AND last_at >= ?2) AS pages, \
                 (SELECT COUNT(*) FROM question_attempts WHERE user_id = ?1 AND created_at >= ?2) AS questions, \
                 (SELECT SUM(correct) FROM question_attempts WHERE user_id = ?1 AND created_at >= ?2) AS correct",
            )
            .bind(&[n(k.child), n(since)])?
            .first(None)
            .await?;
        let Some(c) = c else { continue };
        let (g, p, q, r) = (c.games.to_string(), c.pages.to_string(), c.questions.to_string(), c.correct.unwrap_or(0).to_string());
        let vars = [("child", k.name.as_str()), ("games", &g), ("pages", &p), ("questions", &q), ("correct", &r)];
        user(env, "weekly_report", k.parent, &format!("week:{}:{week}", k.child), &vars).await;
    }
    Ok(())
}
