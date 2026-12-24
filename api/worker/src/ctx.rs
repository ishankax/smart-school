//! Per-request data shared with every route: the device id (`X-Device-Id` header from apps, else cookie `did`).
use worker::{D1Database, Request, Response, Result, RouteContext};

#[derive(Clone)]
pub struct Ctx {
    pub did: String,
    /// False only for plain-http local dev, so curl sends cookies back.
    pub https: bool,
    /// `X-Device-Name` from apps (shown in the signed-in devices list), at most 60 characters.
    pub device_name: Option<String>,
    /// `X-Client` from apps, e.g. `android/1.0.0 (100)`.
    pub client: Option<String>,
}

pub type Cx = RouteContext<Ctx>;

pub fn db(cx: &Cx) -> Result<D1Database> {
    cx.env.d1("DB")
}

pub fn random<const N: usize>() -> [u8; N] {
    let mut b = [0u8; N];
    getrandom::getrandom(&mut b).expect("crypto.getRandomValues");
    b
}

pub fn cookie(req: &Request, name: &str) -> Option<String> {
    let all = req.headers().get("cookie").ok().flatten()?;
    all.split(';').find_map(|p| p.trim().strip_prefix(name)?.strip_prefix('=').map(str::to_string))
}

pub fn set_cookie(resp: &mut Response, https: bool, name: &str, value: &str, max_age: i64) {
    let secure = if https { "; Secure" } else { "" };
    let _ = resp.headers_mut().append("set-cookie", &format!("{name}={value}; Path=/; HttpOnly{secure}; SameSite=Lax; Max-Age={max_age}"));
}

/// Unwraps a `Result<T, Response>` inside a route, returning the error response as-is.
#[macro_export]
macro_rules! tri {
    ($e:expr) => {
        match $e {
            Ok(v) => v,
            Err(r) => return Ok(r),
        }
    };
}
