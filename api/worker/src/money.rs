//! Paid plans (Phase 2d): products, bank slip orders approved by a platform admin, one-use access keys, and
//! per-child entitlements. Nothing is locked until the `pay.locked` setting names a feature.
use crate::admin::admin;
use crate::auth::{audit, hit_limit, require_user};
use crate::ctx::{db, random, Ctx, Cx};
use crate::db::{n, now, s};
use crate::http::{fail, ok, read_json, MAX_JSON};
use crate::settings::get_settings;
use crate::tri;
use lms_core::ident::{norm_text, sha256_hex, LINK_ALPHABET};
use lms_core::money::{format_key, locked, normalize_key, period, slip_ext, FAMILY_MAX, KEY_LEN, SLIP_MAX};
use serde::Deserialize;
use serde_json::{json, Value};
use worker::{wasm_bindgen::JsValue, Data, FormEntry, Request, Response, Result, Router};

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.get_async("/api/pay", overview)
        .post_async("/api/pay/slip", slip)
        .post_async("/api/pay/redeem", redeem)
        .get_async("/api/admin/payments", admin_list)
        .post_async("/api/admin/payments/:id/approve", approve)
        .post_async("/api/admin/payments/:id/reject", reject)
        .get_async("/api/admin/payments/:id/slip", admin_slip)
        .post_async("/api/admin/keys", make_keys)
        .post_async("/api/admin/products/:id", edit_product)
}

#[derive(Deserialize, serde::Serialize, Clone)]
struct Product {
    id: i64,
    code: String,
    #[serde(rename = "nameEn")]
    name_en: String,
    #[serde(rename = "nameSi")]
    name_si: String,
    #[serde(rename = "nameTa")]
    name_ta: String,
    scope: String,
    days: i64,
    #[serde(rename = "priceLkr")]
    price_lkr: i64,
    active: i64,
}
const PRODUCT_COLS: &str = "id, code, name_en AS nameEn, name_si AS nameSi, name_ta AS nameTa, scope, days, price_lkr AS priceLkr, active";

#[derive(Deserialize)]
struct Id { id: i64 }
#[derive(Deserialize)]
struct One { one: i64 }

/// The plan's name in `lang` (si, ta, else English), for emails.
fn plan_name<'a>(p: &'a Product, lang: &str) -> &'a str {
    match lang {
        "si" if !p.name_si.is_empty() => &p.name_si,
        "ta" if !p.name_ta.is_empty() => &p.name_ta,
        _ => &p.name_en,
    }
}

/// (name, lang) of a user, for emails.
async fn name_lang(cx: &Cx, user: i64) -> Result<(String, String)> {
    #[derive(Deserialize)]
    struct U { name: String, lang: String }
    let u: Option<U> = db(cx)?.prepare("SELECT name, lang FROM users WHERE id = ?1").bind(&[n(user)])?.first(None).await?;
    Ok(u.map_or_else(|| (String::new(), "en".into()), |u| (u.name, u.lang)))
}

async fn product(cx: &Cx, id: i64) -> Result<Option<Product>> {
    db(cx)?.prepare(&format!("SELECT {PRODUCT_COLS} FROM products WHERE id = ?1")).bind(&[n(id)])?.first(None).await
}

async fn children_of(cx: &Cx, parent: i64) -> Result<Vec<i64>> {
    let r: Vec<Id> = db(cx)?.prepare("SELECT child_id AS id FROM family_links WHERE parent_id = ?1 ORDER BY created_at, child_id").bind(&[n(parent)])?.all().await?.results()?;
    Ok(r.into_iter().map(|r| r.id).collect())
}

/// `child` if it is the user or one of their linked children.
async fn own_child(cx: &Cx, me: i64, child: i64) -> Result<bool> {
    Ok(child == me || children_of(cx, me).await?.contains(&child))
}

async fn paid_until(cx: &Cx, user: i64) -> Result<Option<i64>> {
    #[derive(Deserialize)]
    struct U { until: Option<i64> }
    let r: Option<U> = db(cx)?.prepare("SELECT MAX(ends_at) AS until FROM entitlements WHERE user_id = ?1").bind(&[n(user)])?.first(None).await?;
    Ok(r.and_then(|r| r.until))
}

/// Every school uses the platform free; tuition classes and families pay for locked features.
/// The API keeps the field name `government` because the Android app reads it.
async fn school_member(cx: &Cx, user: i64) -> Result<bool> {
    let r: Option<One> = db(cx)?
        .prepare("SELECT 1 AS one FROM memberships m JOIN orgs o ON o.id = m.org_id WHERE m.user_id = ?1 AND m.status = 'active' AND o.type = 'school' LIMIT 1")
        .bind(&[n(user)])?
        .first(None)
        .await?;
    Ok(r.is_some())
}

/// Features named in `pay.locked` for any of the user's schools (the platform's setting when they have none).
async fn locked_list(cx: &Cx, user: i64) -> Result<Vec<String>> {
    let orgs: Vec<Id> = db(cx)?.prepare("SELECT DISTINCT org_id AS id FROM memberships WHERE user_id = ?1 AND status = 'active'").bind(&[n(user)])?.all().await?.results()?;
    let mut ids: Vec<i64> = orgs.into_iter().map(|o| o.id).collect();
    if ids.is_empty() {
        ids.push(1);
    }
    let mut out: Vec<String> = Vec::new();
    for org in ids {
        let set = get_settings(&db(cx)?, org).await?;
        for f in set.get("pay.locked").and_then(Value::as_array).into_iter().flatten().filter_map(Value::as_str) {
            if !out.iter().any(|x| x == f) {
                out.push(f.to_string());
            }
        }
    }
    Ok(out)
}

/// True when `feature` needs a plan this user does not have.
pub(crate) async fn is_locked(cx: &Cx, user: i64, feature: &str) -> Result<bool> {
    let list = locked_list(cx, user).await?;
    if !list.iter().any(|f| f == feature) {
        return Ok(false);
    }
    let entitled = paid_until(cx, user).await?.is_some_and(|u| u > now());
    Ok(locked(feature, &list, school_member(cx, user).await?, entitled))
}

/// Gives the order's product to its child, or to each linked child (up to FAMILY_MAX) for a family product.
async fn grant(cx: &Cx, order: i64, buyer: i64, child: Option<i64>, p: &Product) -> Result<Vec<i64>> {
    let targets = if p.scope == "family" {
        let kids: Vec<i64> = children_of(cx, buyer).await?.into_iter().take(FAMILY_MAX).collect();
        if kids.is_empty() { vec![buyer] } else { kids }
    } else {
        vec![child.unwrap_or(buyer)]
    };
    let t = now();
    for user in &targets {
        let (from, to) = period(t, paid_until(cx, *user).await?, p.days);
        db(cx)?
            .prepare("INSERT INTO entitlements (user_id, product_id, order_id, starts_at, ends_at) VALUES (?1, ?2, ?3, ?4, ?5)")
            .bind(&[n(*user), n(p.id), n(order), n(from), n(to)])?
            .run()
            .await?;
    }
    Ok(targets)
}

async fn overview(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let db = db(&cx)?;
    let products: Vec<Product> = db.prepare(&format!("SELECT {PRODUCT_COLS} FROM products WHERE active = 1 ORDER BY price_lkr")).all().await?.results()?;
    let bank = get_settings(&db, 1).await?.get("pay.bankDetails").and_then(Value::as_str).unwrap_or("").to_string();
    #[derive(Deserialize)]
    struct Kid { id: i64, name: String }
    let mut people: Vec<Kid> = db
        .prepare("SELECT u.id, u.name FROM family_links f JOIN users u ON u.id = f.child_id WHERE f.parent_id = ?1 ORDER BY f.created_at")
        .bind(&[n(me.id)])?
        .all()
        .await?
        .results()?;
    people.insert(0, Kid { id: me.id, name: me.name.clone() });
    let mut access = Vec::new();
    for k in &people {
        access.push(json!({ "id": k.id, "name": k.name, "until": paid_until(&cx, k.id).await?, "government": school_member(&cx, k.id).await? }));
    }
    #[derive(Deserialize, serde::Serialize)]
    struct Order { id: i64, product: String, method: String, status: String, #[serde(rename = "amountLkr")] amount_lkr: i64, note: Option<String>, #[serde(rename = "createdAt")] created_at: i64 }
    let orders: Vec<Order> = db
        .prepare("SELECT o.id, p.code AS product, o.method, o.status, o.amount_lkr AS amountLkr, o.note, o.created_at AS createdAt FROM orders o JOIN products p ON p.id = o.product_id WHERE o.buyer_id = ?1 ORDER BY o.created_at DESC LIMIT 20")
        .bind(&[n(me.id)])?
        .all()
        .await?
        .results()?;
    ok(&json!({ "products": products, "bankDetails": bank, "access": access, "orders": orders, "locked": locked_list(&cx, me.id).await? }))
}

async fn slip(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let len: usize = req.headers().get("content-length")?.and_then(|v| v.parse().ok()).unwrap_or(0);
    if len > SLIP_MAX + 65_536 {
        return fail(413, "too_big", "The slip is larger than 5 MB.");
    }
    let form = req.form_data().await?;
    let num = |k: &str| form.get_field(k).and_then(|v| v.parse::<i64>().ok());
    let Some(p) = product(&cx, num("productId").unwrap_or(0)).await?.filter(|p| p.active == 1) else { return fail(400, "bad_input", "Choose a plan.") };
    let child = num("childId").unwrap_or(me.id);
    if !own_child(&cx, me.id, child).await? {
        return fail(404, "not_found", "No such child.");
    }
    let Some(FormEntry::File(f)) = form.get("file") else { return fail(400, "bad_input", "Add a photo or PDF of the slip.") };
    let bytes = f.bytes().await?;
    let Some(ext) = slip_ext(&f.type_(), bytes.len()) else { return fail(400, "bad_input", "The slip must be a photo or PDF of up to 5 MB.") };
    if hit_limit(&cx, &format!("slip:{}", me.id), 10, 86_400).await? {
        return fail(429, "rate_limited", "Too many slips today. Try again tomorrow.");
    }
    let key = format!("uploads/slips/{}.{ext}", hex::encode(random::<16>()));
    cx.bucket("FILES")?.put(&key, Data::Bytes(bytes)).execute().await?;
    let note = form.get_field("note").map(|v| norm_text(&v)).filter(|v| !v.is_empty() && v.chars().count() <= 300);
    let id: Option<Id> = db(&cx)?
        .prepare("INSERT INTO orders (buyer_id, child_id, product_id, method, amount_lkr, slip_key, note, created_at) VALUES (?1, ?2, ?3, 'slip', ?4, ?5, ?6, ?7) RETURNING id")
        .bind(&[n(me.id), n(child), n(p.id), n(p.price_lkr), s(&key), note.as_deref().map_or(JsValue::NULL, s), n(now())])?
        .first(None)
        .await?;
    let id = id.map_or(0, |i| i.id);
    audit(&cx, me.id, "pay.slip", &format!("order:{id}"), json!({ "product": p.code, "child": child })).await?;
    let (child_name, _) = name_lang(&cx, child).await?;
    let refr = format!("order:{id}");
    crate::notify::user(&cx.env, "slip_received", me.id, &refr, &[("plan", plan_name(&p, &me.lang)), ("child", &child_name)]).await;
    ok(&json!({ "orderId": id, "status": "pending" }))
}

#[derive(Deserialize)]
struct Redeem {
    code: String,
    #[serde(rename = "childId")]
    child_id: Option<i64>,
}

async fn redeem(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let b: Redeem = tri!(read_json(&mut req, MAX_JSON).await);
    if hit_limit(&cx, &format!("redeem:{}", me.id), 10, 3600).await? {
        return fail(429, "rate_limited", "Too many tries. Try again in an hour.");
    }
    let child = b.child_id.unwrap_or(me.id);
    if !own_child(&cx, me.id, child).await? {
        return fail(404, "not_found", "No such child.");
    }
    let Some(code) = normalize_key(&b.code) else { return fail(400, "bad_key", "That key is not right. Check the 12 letters.") };
    #[derive(Deserialize)]
    struct P { product_id: i64 }
    let used: Option<P> = db(&cx)?
        .prepare("UPDATE access_keys SET used_by = ?1, used_at = ?2 WHERE code_hash = ?3 AND used_by IS NULL RETURNING product_id")
        .bind(&[n(me.id), n(now()), s(&sha256_hex(&code))])?
        .first(None)
        .await?;
    let Some(p) = used else { return fail(400, "bad_key", "That key is not right or was already used.") };
    let Some(p) = product(&cx, p.product_id).await? else { return fail(400, "bad_key", "That key is not right or was already used.") };
    let order: Option<Id> = db(&cx)?
        .prepare("INSERT INTO orders (buyer_id, child_id, product_id, method, status, amount_lkr, created_at, decided_at) VALUES (?1, ?2, ?3, 'key', 'approved', 0, ?4, ?4) RETURNING id")
        .bind(&[n(me.id), n(child), n(p.id), n(now())])?
        .first(None)
        .await?;
    let order = order.map_or(0, |o| o.id);
    let to = grant(&cx, order, me.id, Some(child), &p).await?;
    audit(&cx, me.id, "pay.redeem", &format!("order:{order}"), json!({ "product": p.code, "users": to })).await?;
    ok(&json!({ "orderId": order, "users": to }))
}

async fn admin_list(req: Request, cx: Cx) -> Result<Response> {
    let _me = tri!(admin(&req, &cx).await?);
    let db = db(&cx)?;
    let pending: Vec<Value> = db
        .prepare(
            "SELECT o.id, o.created_at AS createdAt, o.amount_lkr AS amountLkr, o.note, p.code AS product, b.name AS buyer, c.name AS child \
             FROM orders o JOIN products p ON p.id = o.product_id JOIN users b ON b.id = o.buyer_id LEFT JOIN users c ON c.id = o.child_id \
             WHERE o.status = 'pending' ORDER BY o.created_at LIMIT 100",
        )
        .all()
        .await?
        .results()?;
    let products: Vec<Product> = db.prepare(&format!("SELECT {PRODUCT_COLS} FROM products ORDER BY price_lkr")).all().await?.results()?;
    let keys: Vec<Value> = db
        .prepare("SELECT batch, p.code AS product, COUNT(*) AS made, COUNT(used_by) AS used, MIN(k.created_at) AS createdAt FROM access_keys k JOIN products p ON p.id = k.product_id GROUP BY batch ORDER BY createdAt DESC LIMIT 20")
        .all()
        .await?
        .results()?;
    ok(&json!({ "pending": pending, "products": products, "keys": keys }))
}

fn param_id(cx: &Cx) -> i64 {
    cx.param("id").and_then(|v| v.parse().ok()).unwrap_or(0)
}

#[derive(Deserialize, Default)]
struct Note { note: Option<String> }

#[derive(Deserialize)]
struct Decided { id: i64, buyer_id: i64, child_id: Option<i64>, product_id: i64 }

async fn decide(mut req: Request, cx: Cx, status: &str) -> Result<Response> {
    let me = tri!(admin(&req, &cx).await?);
    let b: Note = read_json(&mut req, MAX_JSON).await.unwrap_or_default();
    let note = b.note.map(|v| norm_text(&v)).filter(|v| !v.is_empty() && v.chars().count() <= 300);
    let d: Option<Decided> = db(&cx)?
        .prepare("UPDATE orders SET status = ?1, decided_by = ?2, decided_at = ?3, note = COALESCE(?4, note) WHERE id = ?5 AND status = 'pending' RETURNING id, buyer_id, child_id, product_id")
        .bind(&[s(status), n(me.id), n(now()), note.as_deref().map_or(JsValue::NULL, s), n(param_id(&cx))])?
        .first(None)
        .await?;
    let Some(d) = d else { return fail(404, "not_found", "No such pending payment.") };
    let mut users = Vec::new();
    let Some(p) = product(&cx, d.product_id).await? else { return fail(404, "not_found", "No such plan.") };
    let (_, lang) = name_lang(&cx, d.buyer_id).await?;
    let refr = format!("order:{}", d.id);
    if status == "approved" {
        users = grant(&cx, d.id, d.buyer_id, d.child_id, &p).await?;
        let first = users.first().copied().unwrap_or(d.buyer_id);
        let (child, _) = name_lang(&cx, first).await?;
        let until = paid_until(&cx, first).await?.map(lms_core::notify::lk_date).unwrap_or_default();
        crate::notify::user(&cx.env, "slip_approved", d.buyer_id, &refr, &[("plan", plan_name(&p, &lang)), ("child", &child), ("until", &until)]).await;
    } else {
        let reason = note.clone().unwrap_or_else(|| "-".into());
        crate::notify::user(&cx.env, "slip_rejected", d.buyer_id, &refr, &[("plan", plan_name(&p, &lang)), ("reason", &reason)]).await;
    }
    audit(&cx, me.id, &format!("pay.{status}"), &format!("order:{}", d.id), json!({ "users": users })).await?;
    ok(&json!({ "id": d.id, "status": status, "users": users }))
}

async fn approve(req: Request, cx: Cx) -> Result<Response> {
    decide(req, cx, "approved").await
}

async fn reject(req: Request, cx: Cx) -> Result<Response> {
    decide(req, cx, "rejected").await
}

async fn admin_slip(req: Request, cx: Cx) -> Result<Response> {
    let _me = tri!(admin(&req, &cx).await?);
    #[derive(Deserialize)]
    struct K { slip_key: Option<String> }
    let k: Option<K> = db(&cx)?.prepare("SELECT slip_key FROM orders WHERE id = ?1").bind(&[n(param_id(&cx))])?.first(None).await?;
    let Some(key) = k.and_then(|k| k.slip_key) else { return fail(404, "not_found", "No slip for this payment.") };
    let Some(obj) = cx.bucket("FILES")?.get(&key).execute().await? else { return fail(404, "not_found", "The slip file is missing.") };
    let Some(body) = obj.body() else { return fail(404, "not_found", "The slip file is empty.") };
    let ct = if key.ends_with(".pdf") { "application/pdf" } else if key.ends_with(".png") { "image/png" } else { "image/jpeg" };
    let mut resp = Response::from_stream(body.stream()?)?;
    resp.headers_mut().set("content-type", ct)?;
    resp.headers_mut().set("x-content-type-options", "nosniff")?;
    resp.headers_mut().set("cache-control", "private, no-store")?;
    Ok(resp)
}

#[derive(Deserialize)]
struct MakeKeys {
    #[serde(rename = "productId")]
    product_id: i64,
    count: i64,
}

async fn make_keys(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(admin(&req, &cx).await?);
    let b: MakeKeys = tri!(read_json(&mut req, MAX_JSON).await);
    let Some(p) = product(&cx, b.product_id).await? else { return fail(400, "bad_input", "Choose a plan.") };
    if !(1..=200).contains(&b.count) {
        return fail(400, "bad_input", "Make 1 to 200 keys at a time.");
    }
    let batch = format!("{}-{}", p.code, hex::encode(random::<3>()));
    let t = now();
    let db = db(&cx)?;
    let mut codes = Vec::new();
    let mut stmts = Vec::new();
    for _ in 0..b.count {
        // 32 letters in the alphabet, so a byte mod 32 is uniform.
        let code: String = random::<KEY_LEN>().iter().map(|x| LINK_ALPHABET[(*x as usize) % 32] as char).collect();
        stmts.push(
            db.prepare("INSERT INTO access_keys (code_hash, product_id, batch, created_by, created_at) VALUES (?1, ?2, ?3, ?4, ?5)")
                .bind(&[s(&sha256_hex(&code)), n(p.id), s(&batch), n(me.id), n(t)])?,
        );
        codes.push(format_key(&code));
    }
    db.batch(stmts).await?;
    audit(&cx, me.id, "pay.keys", &format!("batch:{batch}"), json!({ "product": p.code, "count": b.count })).await?;
    ok(&json!({ "batch": batch, "codes": codes }))
}

#[derive(Deserialize)]
struct EditProduct {
    #[serde(rename = "priceLkr")]
    price_lkr: i64,
    active: bool,
}

async fn edit_product(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(admin(&req, &cx).await?);
    let b: EditProduct = tri!(read_json(&mut req, MAX_JSON).await);
    if !(0..=1_000_000).contains(&b.price_lkr) {
        return fail(400, "bad_input", "Price must be 0 to 1,000,000 rupees.");
    }
    let id = param_id(&cx);
    let r: Option<Id> = db(&cx)?
        .prepare("UPDATE products SET price_lkr = ?1, active = ?2 WHERE id = ?3 RETURNING id")
        .bind(&[n(b.price_lkr), n(b.active as i64), n(id)])?
        .first(None)
        .await?;
    if r.is_none() {
        return fail(404, "not_found", "No such plan.");
    }
    audit(&cx, me.id, "pay.product", &format!("product:{id}"), json!({ "priceLkr": b.price_lkr, "active": b.active })).await?;
    ok(&json!({ "id": id }))
}
