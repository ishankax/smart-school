//! Reading progress: the reader records pages a student opens; parents (and the child) see the next lesson
//! and this week's reading, worked out by lms_core::progress from the lesson page ranges.
use crate::auth::{hit_limit, require_user};
use crate::ctx::{db, Ctx, Cx};
use crate::curriculum::load_tree;
use crate::db::{n, now, s};
use crate::family::allowed;
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::tri;
use lms_core::can::Action;
use lms_core::badges::{earned, lk_day, streak, Facts};
use lms_core::progress::{summarize, week_days, Read, UnitPos};
use serde::Deserialize;
use serde_json::{json, Value};
use worker::{Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.post_async("/api/progress", record).get_async("/api/users/:id/progress", view)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Seen { doc_id: String, page: i64 }

async fn record(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let b: Seen = tri!(read_json(&mut req, MAX_JSON).await);
    // Only student (PIN) accounts are tracked; adults reading books leave no trace.
    if me.secret_kind != "pin" {
        return ok(&json!({ "recorded": false }));
    }
    if b.doc_id.is_empty() || b.doc_id.len() > 200 || !(1..=5000).contains(&b.page) {
        return fail(400, "bad_input", "No such page.");
    }
    if hit_limit(&cx, &format!("read:{}", me.id), 600, 3600).await? {
        return fail(429, "slow_down", "Too many pages at once. Try again later.");
    }
    let t = now();
    let row = db(&cx)?
        .prepare(
            "INSERT INTO page_reads (user_id, doc_id, page, first_at, last_at) \
             SELECT ?1, ?2, ?3, ?4, ?4 WHERE EXISTS (SELECT 1 FROM documents WHERE id = ?2) \
             ON CONFLICT (user_id, doc_id, page) DO UPDATE SET last_at = excluded.last_at RETURNING page",
        )
        .bind(&[n(me.id), s(&b.doc_id), n(b.page), n(t)])?
        .first::<Value>(None)
        .await?;
    ok(&json!({ "recorded": row.is_some() }))
}

#[derive(Deserialize)]
struct Who { grade: Option<i64>, lang: String, secret_kind: String }
#[derive(Deserialize)]
struct Row { doc_id: String, page: i64, first_at: i64, last_at: i64 }
#[derive(Deserialize)]
struct Game { game: String, points: i64, total: i64, created_at: i64 }

async fn view(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(id) = cx.param("id").and_then(|v| v.parse::<i64>().ok()) else { return fail(404, "not_found", "No such user.") };
    if id != me.id && !allowed(&cx, me.id, Action::UserView, id).await? {
        return fail(404, "not_found", "No such user.");
    }
    let db = db(&cx)?;
    let who: Option<Who> = db.prepare("SELECT grade, lang, secret_kind FROM users WHERE id = ?1").bind(&[n(id)])?.first(None).await?;
    let Some(who) = who else { return fail(404, "not_found", "No such user.") };
    let Some(grade) = who.grade.filter(|_| who.secret_kind == "pin") else {
        return ok(&json!({ "next": null, "done": 0, "doneIds": [], "doneThisWeek": 0, "pagesThisWeek": 0, "days": [false, false, false, false, false, false, false], "badges": [], "streak": 0 }));
    };
    let tree = load_tree(&db, id, grade, &who.lang).await?;
    let mut units: Vec<UnitPos> = Vec::new();
    let mut info: Vec<Value> = Vec::new();
    for y in tree["syllabi"].as_array().into_iter().flatten() {
        for u in y["units"].as_array().into_iter().flatten() {
            let (Some(doc), Some(from), Some(to)) = (u["docId"].as_str(), u["fromPage"].as_i64(), u["toPage"].as_i64()) else { continue };
            let str_of = |k: &str| u[k].as_str().unwrap_or_default().to_string();
            units.push(UnitPos {
                id: str_of("id"),
                syllabus: str_of("syllabusId"),
                subject: y["subject"].as_str().unwrap_or_default().into(),
                term: u["term"].as_i64().unwrap_or(0),
                ord: u["ord"].as_i64().unwrap_or(0),
                doc: doc.into(),
                from,
                to,
            });
            info.push(json!({ "id": u["id"], "title": u["title"], "subject": y["subject"], "syllabusId": y["id"], "docId": doc, "fromPage": from }));
        }
    }
    let rows = db
        .prepare("SELECT doc_id, page, first_at, last_at FROM page_reads WHERE user_id = ?1")
        .bind(&[n(id)])?
        .all()
        .await?
        .results::<Row>()?;
    let reads: Vec<Read> = rows.into_iter().map(|r| Read { doc: r.doc_id, page: r.page, first_at: r.first_at, last_at: r.last_at }).collect();
    let t = now();
    let sum = summarize(&units, &reads, t - 7 * 86_400);
    let next = sum.next.as_ref().and_then(|nid| info.iter().find(|i| i["id"] == nid.as_str())).cloned();
    let times: Vec<i64> = reads.iter().flat_map(|r| [r.first_at, r.last_at]).collect();
    // Badges and streak: reading days plus game days.
    let games: Vec<Game> = db
        .prepare("SELECT game, points, total, created_at FROM scores WHERE user_id = ?1")
        .bind(&[n(id)])?
        .all()
        .await?
        .results()?;
    let mut days: Vec<i64> = times.iter().map(|&x| lk_day(x)).collect();
    days.extend(games.iter().map(|g| lk_day(g.created_at)));
    let mut played: Vec<String> = games.iter().map(|g| g.game.clone()).collect();
    played.sort();
    played.dedup();
    let facts = Facts {
        pages: reads.len() as i64,
        lessons: sum.done as i64,
        rounds: games.len() as i64,
        three_star: games.iter().filter(|g| g.points * 10 >= g.total * 9).count() as i64,
        games: &played,
        days: &days,
    };
    ok(&json!({
        "badges": earned(&facts),
        "streak": streak(&days, lk_day(t)),
        "next": next,
        "done": sum.done,
        "doneIds": sum.done_ids,
        "doneThisWeek": sum.done_this_week,
        "pagesThisWeek": sum.pages_this_week,
        "days": week_days(&times, t),
    }))
}
