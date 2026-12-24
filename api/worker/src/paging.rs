//! Cursor pagination on list endpoints (backend change B6). Opt-in: without `limit` or `cursor` a list keeps its old
//! order, limit and response; with them it gains `nextCursor`. The cursor logic lives in lms_core::page.
use crate::classes::query;
use crate::ctx::{db, Cx};
use crate::db::s;
use crate::http::fail;
use lms_core::page::{self, PageReq};
use serde_json::Value;
use worker::wasm_bindgen::JsValue;
use worker::{Request, Response, Result};

/// One list: its columns, `FROM ... WHERE ...` (binds ?1..?n), its sort key (ascending; negate descending
/// columns), and the limit it had before paging existed.
pub struct List<'a> {
    pub cols: &'a str,
    pub from: &'a str,
    pub keys: &'a [&'a str],
    pub old_limit: i64,
}

/// The page asked for, or the 400 bad_cursor answer to return.
pub fn page_of(req: &Request, list: &List) -> std::result::Result<Option<PageReq>, Result<Response>> {
    page::page_req(query(req, "limit").as_deref(), query(req, "cursor").as_deref(), list.keys.len())
        .map_err(|_| fail(400, "bad_cursor", "That page link is not valid. Load the list again."))
}

/// The rows of one page and the next cursor (None at the end, and always None without paging).
pub async fn fetch(cx: &Cx, list: &List<'_>, mut binds: Vec<JsValue>, pg: &Option<PageReq>) -> Result<(Vec<Value>, Option<String>)> {
    let mut sql = format!("SELECT {}, {} FROM {}", list.cols, page::key_column(list.keys), list.from);
    if let Some(after) = pg.as_ref().and_then(|p| p.after.as_deref()) {
        sql.push_str(&format!(" AND {}", page::after_clause(list.keys, binds.len() + 1)));
        binds.push(s(after));
    }
    let limit = pg.as_ref().map_or(list.old_limit, |p| p.limit + 1);
    sql.push_str(&format!(" {} LIMIT {limit}", page::order_by(list.keys)));
    let mut rows = db(cx)?.prepare(&sql).bind(&binds)?.all().await?.results::<Value>()?;
    let next = page::finish(&mut rows, pg.as_ref().map_or(i64::MAX, |p| p.limit));
    Ok((rows, pg.as_ref().and(next)))
}

/// Adds `nextCursor` to a list response when the request asked for paging.
pub fn with_next(mut v: Value, pg: &Option<PageReq>, next: Option<String>) -> Value {
    if pg.is_some() {
        v["nextCursor"] = next.map_or(Value::Null, Value::String);
    }
    v
}
