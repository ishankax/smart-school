//! Small D1 helpers: numbers as JS numbers (not BigInt) and id lists as JSON for json_each().
use worker::wasm_bindgen::JsValue;

pub fn n(v: i64) -> JsValue {
    JsValue::from_f64(v as f64)
}

pub fn s(v: &str) -> JsValue {
    JsValue::from_str(v)
}

pub fn ids(v: &[i64]) -> JsValue {
    JsValue::from_str(&serde_json::to_string(v).unwrap_or_else(|_| "[]".into()))
}

pub fn now() -> i64 {
    (worker::Date::now().as_millis() / 1000) as i64
}
