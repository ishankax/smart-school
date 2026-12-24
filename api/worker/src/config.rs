//! Platform settings (org 1) for code that runs outside a route: emails, the public site, feature switches and
//! security limits. Kept for 30 s per isolate so a change in the admin panel shows within half a minute without a
//! D1 read on every request. A platform settings write clears this isolate's copy at once.
use serde_json::{Map, Value};
use std::cell::RefCell;
use std::collections::HashMap;
use worker::{Date, Env};

thread_local! {
    static CACHE: RefCell<Option<(f64, Map<String, Value>)>> = const { RefCell::new(None) };
    static HITS: RefCell<HashMap<String, (i64, i64)>> = RefCell::new(HashMap::new());
}

pub async fn platform(env: &Env) -> Map<String, Value> {
    let now = Date::now().as_millis() as f64;
    if let Some(m) = CACHE.with(|c| c.borrow().as_ref().filter(|(t, _)| now - t < 30_000.0).map(|(_, m)| m.clone())) {
        return m;
    }
    let m = match env.d1("DB") {
        Ok(db) => crate::settings::get_settings(&db, 1).await.unwrap_or_else(|_| lms_core::settings::resolve(&[1], &[])),
        Err(_) => lms_core::settings::resolve(&[1], &[]),
    };
    CACHE.with(|c| *c.borrow_mut() = Some((now, m.clone())));
    m
}

pub fn bust() {
    CACHE.with(|c| *c.borrow_mut() = None);
}

pub fn flag(m: &Map<String, Value>, k: &str, default: bool) -> bool {
    m.get(k).and_then(Value::as_bool).unwrap_or(default)
}

pub fn int(m: &Map<String, Value>, k: &str, default: i64) -> i64 {
    m.get(k).and_then(Value::as_i64).unwrap_or(default)
}

pub fn text(m: &Map<String, Value>, k: &str) -> String {
    m.get(k).and_then(Value::as_str).unwrap_or("").trim().to_string()
}

/// One hit for `key` in the current minute; false when it is over `max`. Per isolate, so it damps bursts from one
/// device rather than giving an exact global count (sign-in, sign-up and reset limits use D1 for that).
pub fn take(key: &str, max: i64) -> bool {
    let minute = (Date::now().as_millis() / 60_000) as i64;
    HITS.with(|h| {
        let mut h = h.borrow_mut();
        if h.len() > 5000 {
            h.retain(|_, (m, _)| *m == minute);
        }
        let e = h.entry(key.to_string()).or_insert((minute, 0));
        if e.0 != minute {
            *e = (minute, 0);
        }
        e.1 += 1;
        e.1 <= max
    })
}
