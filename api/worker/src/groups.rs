//! Auto groups for a class, group tasks (from a starter practical or the teacher's own text) and their status.
use crate::auth::{audit, require_user};
use crate::classes::{class_for, enrolled, param, query, ClassRow};
use crate::ctx::{db, Ctx, Cx};
use crate::db::{n, now, s};
use crate::family::allowed;
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::tri;
use lms_core::can::Action;
use lms_core::groups::{make, MAX_SIZE, MIN_SIZE};
use lms_core::plan::parse_day;
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::HashMap;
use worker::{Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.get_async("/api/classes/:id/groups", list)
        .post_async("/api/classes/:id/groups", remake)
        .post_async("/api/classes/:id/groups/move", move_child)
        .get_async("/api/practicals", practicals)
        .get_async("/api/classes/:id/tasks", tasks)
        .post_async("/api/classes/:id/tasks", add_task)
        .post_async("/api/classes/:id/tasks/:task/status", set_status)
        .delete_async("/api/classes/:id/tasks/:task", del_task)
        .get_async("/api/users/:id/group", my_group)
}

fn no_class() -> Result<Response> {
    fail(404, "not_found", "No such class.")
}

#[derive(Deserialize)]
struct Row { gid: i64, num: i64, mode: String, uid: Option<i64>, name: Option<String> }

async fn groups_of(cx: &Cx, class: i64) -> Result<Value> {
    let rows = db(cx)?
        .prepare(
            "SELECT g.id AS gid, g.num, g.mode, u.id AS uid, u.name FROM class_groups g \
             LEFT JOIN group_members m ON m.group_id = g.id LEFT JOIN users u ON u.id = m.user_id \
             WHERE g.class_id = ?1 ORDER BY g.num, u.name",
        )
        .bind(&[n(class)])?
        .all()
        .await?
        .results::<Row>()?;
    let mut out: Vec<Value> = Vec::new();
    let mut mode = Value::Null;
    for r in rows {
        mode = json!(r.mode);
        if out.last().and_then(|g| g["id"].as_i64()) != Some(r.gid) {
            out.push(json!({ "id": r.gid, "num": r.num, "members": [] }));
        }
        if let (Some(id), Some(name)) = (r.uid, r.name) {
            out.last_mut().unwrap()["members"].as_array_mut().unwrap().push(json!({ "id": id, "name": name }));
        }
    }
    Ok(json!({ "mode": mode, "groups": out }))
}

async fn list(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    ok(&groups_of(&cx, c.id).await?)
}

#[derive(Deserialize)]
struct Make { size: usize, mode: String }

#[derive(Deserialize)]
struct Score { user_id: i64, score: f64 }

/// Progress score 0-100: average mark in this class, else competency levels, else 50.
async fn scores(cx: &Cx, c: &ClassRow, kids: &[i64]) -> Result<Vec<(i64, f64)>> {
    let db = db(cx)?;
    let marks = db
        .prepare("SELECT user_id, AVG(mark) AS score FROM term_marks WHERE class_id = ?1 GROUP BY user_id")
        .bind(&[n(c.id)])?
        .all()
        .await?
        .results::<Score>()?;
    let levels = db
        .prepare(
            "SELECT l.user_id, AVG(CASE l.level WHEN 'proficient' THEN 100 WHEN 'near' THEN 60 ELSE 20 END) AS score \
             FROM competency_levels l JOIN class_students cs ON cs.user_id = l.user_id AND cs.class_id = ?1 GROUP BY l.user_id",
        )
        .bind(&[n(c.id)])?
        .all()
        .await?
        .results::<Score>()?;
    let m: HashMap<i64, f64> = marks.into_iter().map(|x| (x.user_id, x.score)).collect();
    let l: HashMap<i64, f64> = levels.into_iter().map(|x| (x.user_id, x.score)).collect();
    Ok(kids.iter().map(|k| (*k, *m.get(k).or(l.get(k)).unwrap_or(&50.0))).collect())
}

async fn remake(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let b: Make = tri!(read_json(&mut req, MAX_JSON).await);
    if !(MIN_SIZE..=MAX_SIZE).contains(&b.size) || !["random", "mixed"].contains(&b.mode.as_str()) {
        return fail(400, "bad_input", "Pick a group size from 2 to 8, random or mixed.");
    }
    let kids = enrolled(&cx, c.id).await?;
    let mixed = b.mode == "mixed";
    let list = if mixed { scores(&cx, &c, &kids).await? } else { kids.iter().map(|k| (*k, 0.0)).collect() };
    let seed = (worker::Date::now().as_millis() as u64) ^ ((c.id as u64) << 32);
    let made = make(&list, b.size, mixed, seed);
    let db = db(&cx)?;
    let old = "SELECT id FROM class_groups WHERE class_id = ?1";
    let mut stmts = vec![
        db.prepare(&format!("DELETE FROM task_status WHERE group_id IN ({old})")).bind(&[n(c.id)])?,
        db.prepare(&format!("DELETE FROM group_members WHERE group_id IN ({old})")).bind(&[n(c.id)])?,
        db.prepare("DELETE FROM class_groups WHERE class_id = ?1").bind(&[n(c.id)])?,
    ];
    for (i, g) in made.iter().enumerate() {
        let num = i as i64 + 1;
        stmts.push(
            db.prepare("INSERT INTO class_groups (class_id, num, mode, made_at) VALUES (?1, ?2, ?3, ?4)")
                .bind(&[n(c.id), n(num), s(&b.mode), n(now())])?,
        );
        for k in g {
            stmts.push(
                db.prepare("INSERT INTO group_members (group_id, user_id) SELECT id, ?3 FROM class_groups WHERE class_id = ?1 AND num = ?2")
                    .bind(&[n(c.id), n(num), n(*k)])?,
            );
        }
    }
    db.batch(stmts).await?;
    audit(&cx, me.id, "class.groups.make", &format!("class:{}", c.id), json!({ "size": b.size, "mode": b.mode })).await?;
    ok(&groups_of(&cx, c.id).await?)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Move { user_id: i64, group_id: i64 }

#[derive(Deserialize)]
struct Id { id: i64 }

async fn group_in(cx: &Cx, class: i64, group: i64) -> Result<bool> {
    let g: Option<Id> = db(cx)?
        .prepare("SELECT id FROM class_groups WHERE id = ?1 AND class_id = ?2")
        .bind(&[n(group), n(class)])?
        .first(None)
        .await?;
    Ok(g.is_some())
}

async fn move_child(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let b: Move = tri!(read_json(&mut req, MAX_JSON).await);
    if !enrolled(&cx, c.id).await?.contains(&b.user_id) || !group_in(&cx, c.id, b.group_id).await? {
        return fail(404, "not_found", "No such child or group in this class.");
    }
    let db = db(&cx)?;
    db.batch(vec![
        db.prepare("DELETE FROM group_members WHERE user_id = ?2 AND group_id IN (SELECT id FROM class_groups WHERE class_id = ?1)")
            .bind(&[n(c.id), n(b.user_id)])?,
        db.prepare("INSERT INTO group_members (group_id, user_id) VALUES (?1, ?2)").bind(&[n(b.group_id), n(b.user_id)])?,
    ])
    .await?;
    ok(&groups_of(&cx, c.id).await?)
}

async fn practicals(req: Request, cx: Cx) -> Result<Response> {
    let _me = tri!(require_user(&req, &cx).await?);
    let grade: i64 = query(&req, "grade").and_then(|g| g.parse().ok()).unwrap_or(0);
    let list = db(&cx)?
        .prepare(
            "SELECT p.id, p.grade, p.subject, p.kind, p.unit_id AS unitId, u.title AS unitTitle, u.title_en AS unitTitleEn, \
             p.title_si AS titleSi, p.title_en AS titleEn, p.materials_si AS materialsSi, p.materials_en AS materialsEn, \
             p.steps_si AS stepsSi, p.steps_en AS stepsEn FROM practicals p LEFT JOIN units u ON u.id = p.unit_id \
             WHERE ?1 = 0 OR p.grade = ?1 ORDER BY p.grade, p.subject, p.id",
        )
        .bind(&[n(grade)])?
        .all()
        .await?
        .results::<Value>()?;
    ok(&json!({ "practicals": list }))
}

async fn tasks_of(cx: &Cx, class: i64) -> Result<Value> {
    let db = db(cx)?;
    let tasks = db
        .prepare("SELECT id, practical_id AS practicalId, kind, title, materials, steps, due, created_at AS createdAt FROM group_tasks WHERE class_id = ?1 ORDER BY id DESC")
        .bind(&[n(class)])?
        .all()
        .await?
        .results::<Value>()?;
    let status = db
        .prepare("SELECT t.task_id AS taskId, t.group_id AS groupId, t.status FROM task_status t JOIN group_tasks g ON g.id = t.task_id WHERE g.class_id = ?1")
        .bind(&[n(class)])?
        .all()
        .await?
        .results::<Value>()?;
    Ok(json!({ "tasks": tasks, "status": status }))
}

async fn tasks(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    ok(&tasks_of(&cx, c.id).await?)
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
struct NewTask { practical_id: Option<String>, kind: Option<String>, title: Option<String>, materials: Option<String>, steps: Option<String>, due: Option<String> }

#[derive(Deserialize)]
struct Practical { kind: String, title_si: String, title_en: String, materials_si: String, materials_en: String, steps_si: String, steps_en: String }

async fn add_task(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let b: NewTask = tri!(read_json(&mut req, MAX_JSON).await);
    let db = db(&cx)?;
    let (kind, title, materials, steps) = match &b.practical_id {
        Some(pid) => {
            let p: Option<Practical> = db.prepare("SELECT * FROM practicals WHERE id = ?1").bind(&[s(pid)])?.first(None).await?;
            let Some(p) = p else { return fail(404, "not_found", "No such practical.") };
            if c.lang == "si" { (p.kind, p.title_si, p.materials_si, p.steps_si) } else { (p.kind, p.title_en, p.materials_en, p.steps_en) }
        }
        None => (
            b.kind.clone().unwrap_or_else(|| "practical".into()),
            b.title.clone().unwrap_or_default().trim().to_string(),
            b.materials.clone().unwrap_or_default().trim().to_string(),
            b.steps.clone().unwrap_or_default().trim().to_string(),
        ),
    };
    if !["practical", "assignment"].contains(&kind.as_str())
        || title.is_empty()
        || title.chars().count() > 120
        || materials.chars().count() > 600
        || steps.chars().count() > 2000
    {
        return fail(400, "bad_input", "A task needs a title (up to 120 letters) and steps up to 2000.");
    }
    let due = b.due.as_deref().filter(|d| !d.is_empty());
    if due.is_some_and(|d| parse_day(d).is_none()) {
        return fail(400, "bad_input", "Due date must look like 2026-12-31.");
    }
    let due_v = due.map(s).unwrap_or(worker::wasm_bindgen::JsValue::NULL);
    let pid_v = b.practical_id.as_deref().map(s).unwrap_or(worker::wasm_bindgen::JsValue::NULL);
    db.prepare(
        "INSERT INTO group_tasks (class_id, practical_id, kind, title, materials, steps, due, created_by, created_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
    )
    .bind(&[n(c.id), pid_v, s(&kind), s(&title), s(&materials), s(&steps), due_v, n(me.id), n(now())])?
    .run()
    .await?;
    ok(&tasks_of(&cx, c.id).await?)
}

async fn task_in(cx: &Cx, class: i64) -> Result<Option<i64>> {
    let Some(t) = param(cx, "task") else { return Ok(None) };
    let r: Option<Id> = db(cx)?.prepare("SELECT id FROM group_tasks WHERE id = ?1 AND class_id = ?2").bind(&[n(t), n(class)])?.first(None).await?;
    Ok(r.map(|x| x.id))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SetStatus { group_id: i64, status: Option<String> }

async fn set_status(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let Some(task) = task_in(&cx, c.id).await? else { return fail(404, "not_found", "No such task.") };
    let b: SetStatus = tri!(read_json(&mut req, MAX_JSON).await);
    if b.status.as_deref().is_some_and(|x| !["done", "partly", "not"].contains(&x)) {
        return fail(400, "bad_input", "Pick done, partly done or not done.");
    }
    if !group_in(&cx, c.id, b.group_id).await? {
        return fail(404, "not_found", "No such group in this class.");
    }
    let db = db(&cx)?;
    match b.status {
        Some(st) => {
            db.prepare(
                "INSERT INTO task_status (task_id, group_id, status, marked_by, at) VALUES (?1, ?2, ?3, ?4, ?5) \
                 ON CONFLICT (task_id, group_id) DO UPDATE SET status = excluded.status, marked_by = excluded.marked_by, at = excluded.at",
            )
            .bind(&[n(task), n(b.group_id), s(&st), n(me.id), n(now())])?
            .run()
            .await?;
        }
        None => {
            db.prepare("DELETE FROM task_status WHERE task_id = ?1 AND group_id = ?2").bind(&[n(task), n(b.group_id)])?.run().await?;
        }
    }
    ok(&json!({ "ok": true }))
}

async fn del_task(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(c) = class_for(&cx, me.id, param(&cx, "id")).await? else { return no_class() };
    let Some(task) = task_in(&cx, c.id).await? else { return fail(404, "not_found", "No such task.") };
    let db = db(&cx)?;
    db.batch(vec![
        db.prepare("DELETE FROM task_status WHERE task_id = ?1").bind(&[n(task)])?,
        db.prepare("DELETE FROM group_tasks WHERE id = ?1").bind(&[n(task)])?,
    ])
    .await?;
    ok(&tasks_of(&cx, c.id).await?)
}

/// A child's groups and their tasks, for the child and their family. Other children's names are not shown.
async fn my_group(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let Some(id) = param(&cx, "id") else { return fail(404, "not_found", "No such user.") };
    if id != me.id && !allowed(&cx, me.id, Action::UserView, id).await? {
        return fail(404, "not_found", "No such user.");
    }
    let db = db(&cx)?;
    let groups = db
        .prepare(
            "SELECT g.id, g.num, c.id AS classId, c.name AS className, \
             (SELECT COUNT(*) FROM group_members x WHERE x.group_id = g.id) AS size \
             FROM group_members m JOIN class_groups g ON g.id = m.group_id JOIN classes c ON c.id = g.class_id \
             WHERE m.user_id = ?1 ORDER BY c.name",
        )
        .bind(&[n(id)])?
        .all()
        .await?
        .results::<Value>()?;
    let tasks = db
        .prepare(
            "SELECT t.id, t.kind, t.title, t.materials, t.steps, t.due, g.id AS groupId, st.status \
             FROM group_members m JOIN class_groups g ON g.id = m.group_id JOIN group_tasks t ON t.class_id = g.class_id \
             LEFT JOIN task_status st ON st.task_id = t.id AND st.group_id = g.id \
             WHERE m.user_id = ?1 ORDER BY t.id DESC LIMIT 20",
        )
        .bind(&[n(id)])?
        .all()
        .await?
        .results::<Value>()?;
    ok(&json!({ "groups": groups, "tasks": tasks }))
}
