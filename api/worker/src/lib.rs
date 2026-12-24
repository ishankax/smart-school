//! Smart School API (Cloudflare Worker, workers-rs). Each area adds its routes in its own module.
use worker::*;

mod account;
mod reset;
mod room;
mod paging;
mod app;
mod assess;
mod ask;
mod board;
mod groups;
mod auth;
mod classes;
mod admin;
mod config;
mod ctx;
mod curriculum;
mod db;
mod facts;
mod family;
mod http;
mod insights;
mod mock;
mod library;
mod money;
mod notify;
mod papers;
mod scores;
mod orgs;
mod plan;
mod practice;
mod profile;
mod public_site;
mod progress;
mod settings;

/// Refuses writes a browser sent from another site (e.g. a sibling *.eudora.lk page): SameSite=Lax cookies
/// still ride along on same-site requests. Apps and scripts send neither header, so they pass.
fn same_site_write(req: &Request) -> Result<bool> {
    if matches!(req.method(), Method::Get | Method::Head | Method::Options) {
        return Ok(true);
    }
    let h = req.headers();
    if let Some(site) = h.get("sec-fetch-site")? {
        return Ok(site == "same-origin" || site == "none");
    }
    let url = req.url()?;
    let me = format!("{}://{}", url.scheme(), url.host_str().unwrap_or_default()) + &url.port().map(|p| format!(":{p}")).unwrap_or_default();
    Ok(h.get("origin")?.is_none_or(|o| o == me))
}

/// Daily cron (wrangler.toml `crons`): email reminders and reports, see `notify::daily`.
#[event(scheduled)]
async fn scheduled(_e: ScheduledEvent, env: Env, _c: ScheduleContext) {
    if let Err(e) = notify::daily(&env).await {
        console_error!("daily job: {e}");
    }
}

#[event(fetch)]
async fn fetch(req: Request, env: Env, _ctx: Context) -> Result<Response> {
    // Public site pages the Worker answers (`/`, `/<lang>/learn/...`, sitemaps); everything else static is assets.
    let path = req.path();
    if !path.starts_with("/api/") && matches!(req.method(), Method::Get | Method::Head) && public_site::wants(&path) {
        let mut resp = public_site::serve(req, &env).await?;
        secure_headers(&mut resp);
        return Ok(resp);
    }
    // `/api/v1/*` (apps) is the same API as `/api/*` (website), marked with an api-version header.
    let v1 = req.path().starts_with("/api/v1/");
    let req = if v1 { app::unversion(req)? } else { req };
    let mut resp = handle(req, env).await?;
    if v1 {
        resp.headers_mut().set("api-version", "1")?;
    }
    secure_headers(&mut resp);
    Ok(resp)
}

/// Security headers on every response the Worker makes (static files get theirs from public/_headers).
/// HTML (public catalogue, home pages) gets the public site's policy; everything else (JSON, XML) may not run
/// anything or be framed. A WebSocket upgrade is left untouched.
fn secure_headers(resp: &mut Response) {
    if resp.status_code() == 101 {
        return;
    }
    let html = resp.headers().get("content-type").ok().flatten().is_some_and(|c| c.starts_with("text/html"));
    let h = resp.headers_mut();
    let _ = h.set("strict-transport-security", "max-age=31536000; includeSubDomains");
    let _ = h.set("x-content-type-options", "nosniff");
    let _ = h.set("referrer-policy", "strict-origin-when-cross-origin");
    let _ = h.set("cross-origin-opener-policy", "same-origin");
    let _ = h.set("permissions-policy", "camera=(self), microphone=(), geolocation=(), payment=(), usb=()");
    if html {
        let _ = h.set("x-frame-options", "SAMEORIGIN");
        let _ = h.set("content-security-policy", public_site::SITE_CSP);
    } else {
        let _ = h.set("x-frame-options", "DENY");
        let _ = h.set("content-security-policy", "default-src 'none'; frame-ancestors 'none'");
    }
}

async fn handle(req: Request, env: Env) -> Result<Response> {
    let h = req.headers();
    // Device id: apps send X-Device-Id; browsers get a random cookie. Either groups the accounts used on one device.
    let header_did = h.get("x-device-id")?;
    if header_did.as_deref().is_some_and(|d| !lms_core::client::valid_device_id(d)) {
        return http::fail(400, "bad_device", "X-Device-Id must be 32 lowercase hex characters.");
    }
    let cookie_did = ctx::cookie(&req, "did").filter(|d| d.len() == 32 && d.bytes().all(|b| b.is_ascii_hexdigit()));
    let set_cookie = header_did.is_none() && cookie_did.is_none();
    let did = header_did.or(cookie_did).unwrap_or_else(|| hex::encode(ctx::random::<16>()));
    let https = req.url()?.scheme() == "https";
    let device_name = h.get("x-device-name")?.map(|n| n.chars().filter(|c| !c.is_control()).take(60).collect());
    let client = h.get("x-client")?.map(|c| c.chars().take(60).collect());
    let if_none_match = if req.method() == Method::Get { h.get("if-none-match")? } else { None };
    if !same_site_write(&req)? {
        return http::fail(403, "cross_site", "This request did not come from this site.");
    }
    // Writes per device per minute (admin panel: security.write.perUserPerMinute), counted in this isolate.
    if !matches!(req.method(), Method::Get | Method::Head | Method::Options) {
        let max = config::int(&config::platform(&env).await, "security.write.perUserPerMinute", 120);
        if !config::take(&format!("w:{did}"), max) {
            return http::fail(429, "slow_down", "Too many changes at once. Wait a minute and try again.");
        }
    }
    // Parts of the app switched off platform-wide in the admin panel are refused here too, not only hidden.
    if let Some(f) = lms_core::settings_more::feature_for_path(&req.path()) {
        if !config::flag(&config::platform(&env).await, &format!("features.{f}"), true) {
            return http::fail(403, "feature_off", "This part of Smart School is switched off.");
        }
    }
    if let Some(r) = app::too_old(&req, &env).await? {
        return Ok(r);
    }
    let idem = app::idem_begin(&req, &env).await?;
    if let app::Idem::Done(r) = idem {
        return Ok(r);
    }
    let get = req.method() == Method::Get;
    let router = Router::with_data(ctx::Ctx { did: did.clone(), https, device_name, client })
        .get("/api/health", |_, _| http::ok(&serde_json::json!({ "ok": true, "version": env!("CARGO_PKG_VERSION") })));
    let mut resp = notify::routes(room::routes(reset::routes(account::routes(app::routes(mock::routes(insights::routes(practice::routes(papers::routes(scores::routes(money::routes(admin::routes(ask::routes(board::routes(groups::routes(assess::routes(profile::routes(plan::routes(classes::routes(progress::routes(curriculum::routes(library::routes(settings::routes(orgs::routes(family::routes(auth::routes(router))))))))))))))))))))))))))
        .or_else_any_method("/api/*path", |_, _| http::fail(404, "not_found", "No such API route."))
        .run(req, env.clone())
        .await?;
    // A WebSocket upgrade (smart board rooms) goes back untouched: no ETag, no cookie.
    if resp.status_code() == 101 {
        return Ok(resp);
    }
    if let app::Idem::Record { user, key, route } = idem {
        resp = app::idem_end(&env, user, &key, &route, resp).await?;
    }
    if get {
        resp = app::with_etag(if_none_match, resp).await?;
    }
    if set_cookie {
        ctx::set_cookie(&mut resp, https, "did", &did, 400 * 86400);
    }
    Ok(resp)
}
