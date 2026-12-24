//! Game scores and the weekly class scoreboard. A pupil saves a finished round; the board sums this week's
//! points for the pupils of one class (first names only). Teachers see the board of a class they teach;
//! parents see their children's week.
use crate::auth::{hit_limit, require_user};
use crate::classes::query;
use crate::ctx::{db, Ctx, Cx};
use crate::db::{n, now, s};
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::tri;
use lms_core::scores::{stars, valid, week_start};
use serde::{Deserialize, Serialize};
use serde_json::json;
use worker::{Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.post_async("/api/scores", save).get_async("/api/scores", board)
}

#[derive(Deserialize)]
struct Round { game: String, points: i64, total: i64 }

async fn save(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let b: Round = tri!(read_json(&mut req, MAX_JSON).await);
    if !valid(&b.game, b.points, b.total) { return fail(400, "bad_input", "That score does not fit the game."); }
    if hit_limit(&cx, &format!("score:{}", me.id), 120, 3600).await? {
        return fail(429, "rate_limited", "Many rounds this hour. Take a short break.");
    }
    db(&cx)?
        .prepare("INSERT INTO scores (user_id, game, points, total, created_at) VALUES (?1, ?2, ?3, ?4, ?5)")
        .bind(&[n(me.id), s(&b.game), n(b.points), n(b.total), n(now())])?
        .run()
        .await?;
    ok(&json!({ "stars": stars(b.points, b.total), "week": week_points(&cx, me.id).await?, "total": points_since(&cx, me.id, 0).await? }))
}

#[derive(Deserialize)]
struct Sum { pts: Option<i64> }

async fn week_points(cx: &Cx, user: i64) -> Result<i64> {
    points_since(cx, user, week_start(now())).await
}

/// All points a user has scored since `since` (0 = ever; the app turns the total into XP and levels).
async fn points_since(cx: &Cx, user: i64, since: i64) -> Result<i64> {
    let r: Option<Sum> = db(cx)?
        .prepare("SELECT SUM(points) AS pts FROM scores WHERE user_id = ?1 AND created_at >= ?2")
        .bind(&[n(user), n(since)])?
        .first(None)
        .await?;
    Ok(r.and_then(|r| r.pts).unwrap_or(0))
}

#[derive(Deserialize, Serialize)]
struct Best { game: String, best: i64, rounds: i64 }
#[derive(Deserialize)]
struct Row { id: i64, name: String, avatar: Option<String>, pts: i64, rounds: i64 }
#[derive(Deserialize)]
struct Cid { id: i64, name: String }

async fn board(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let d = db(&cx)?;
    let week = week_start(now());
    let best: Vec<Best> = d
        .prepare("SELECT game, MAX(points * 100 / total) AS best, COUNT(*) AS rounds FROM scores WHERE user_id = ?1 GROUP BY game")
        .bind(&[n(me.id)])?
        .all()
        .await?
        .results()?;
    // Which class board: ?class= for a class I teach, else the newest class I am a pupil in.
    let class: Option<Cid> = match query(&req, "class").and_then(|v| v.parse::<i64>().ok()) {
        Some(id) => d
            .prepare("SELECT id, name FROM classes WHERE id = ?1 AND teacher_id = ?2")
            .bind(&[n(id), n(me.id)])?
            .first(None)
            .await?,
        None => d
            .prepare("SELECT c.id, c.name FROM class_students cs JOIN classes c ON c.id = cs.class_id WHERE cs.user_id = ?1 ORDER BY cs.added_at DESC LIMIT 1")
            .bind(&[n(me.id)])?
            .first(None)
            .await?,
    };
    let mut rows = Vec::new();
    if let Some(c) = &class {
        let list: Vec<Row> = d
            .prepare("SELECT u.id, u.name, u.avatar, COALESCE(SUM(sc.points), 0) AS pts, COUNT(sc.id) AS rounds FROM class_students cs JOIN users u ON u.id = cs.user_id LEFT JOIN scores sc ON sc.user_id = u.id AND sc.created_at >= ?2 WHERE cs.class_id = ?1 GROUP BY u.id ORDER BY pts DESC, u.name LIMIT 10")
            .bind(&[n(c.id), n(week)])?
            .all()
            .await?
            .results()?;
        rows = list
            .into_iter()
            .map(|r| json!({ "id": r.id, "name": r.name.split_whitespace().next().unwrap_or(""), "avatar": r.avatar, "points": r.pts, "rounds": r.rounds, "me": r.id == me.id }))
            .collect();
    }
    let kids: Vec<Row> = d
        .prepare("SELECT u.id, u.name, u.avatar, COALESCE(SUM(sc.points), 0) AS pts, COUNT(sc.id) AS rounds FROM family_links f JOIN users u ON u.id = f.child_id LEFT JOIN scores sc ON sc.user_id = u.id AND sc.created_at >= ?2 WHERE f.parent_id = ?1 GROUP BY u.id ORDER BY u.name")
        .bind(&[n(me.id), n(week)])?
        .all()
        .await?
        .results()?;
    let children: Vec<_> = kids.into_iter().map(|r| json!({ "id": r.id, "name": r.name, "avatar": r.avatar, "points": r.pts, "rounds": r.rounds })).collect();
    ok(&json!({
        "week": week_points(&cx, me.id).await?, "total": points_since(&cx, me.id, 0).await?, "weekStart": week, "best": best,
        "class": class.map(|c| json!({ "id": c.id, "name": c.name })), "board": rows, "children": children,
    }))
}
