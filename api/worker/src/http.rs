//! JSON response helpers shared by every route module.
use serde::{de::DeserializeOwned, Serialize};
use worker::{Request, Response, Result};

pub const MAX_JSON: usize = 65_536;

pub fn ok<T: Serialize>(data: &T) -> Result<Response> {
    Response::from_json(data)
}

pub fn fail(status: u16, code: &str, message: &str) -> Result<Response> {
    Ok(Response::from_json(&serde_json::json!({ "error": code, "message": message }))?.with_status(status))
}

/// Reads a JSON body of at most `max_bytes`; on failure returns the error response to send.
pub async fn read_json<T: DeserializeOwned>(req: &mut Request, max_bytes: usize) -> std::result::Result<T, Response> {
    let bad = |s: u16, c: &str, m: &str| fail(s, c, m).unwrap_or_else(|_| Response::empty().unwrap());
    let text = req.text().await.map_err(|_| bad(400, "bad_json", "Could not read the request body."))?;
    if text.len() > max_bytes {
        return Err(bad(413, "too_big", "The request is too large."));
    }
    serde_json::from_str(&text).map_err(|_| bad(400, "bad_json", "The request is not valid JSON."))
}
