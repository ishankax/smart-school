//! Public site pages answered by the Worker (wrangler.toml `run_worker_first`): `/` (signed in: the app; else the
//! visitor's language), the open catalogue `/<lang>/learn/...` (titles only; opening anything needs sign-in) and
//! the sitemaps. Pages are read from D1, put into the Astro shell (`/shell/<lang>/`) and kept in the edge cache for a
//! day; the cache key carries a hash of the shell, so a new deploy (new CSS names) never serves stale pages.
//! Labels come from the app's `/i18n/<lang>.json` (`pub.*`, `subject.*`, `kind.*`, `papers.kind.*`).
//! Tailwind classes used here are compiled by the site build (it scans this file).
use lms_core::public_site::{self as ps, esc, fill, Page};
use serde::Deserialize;
use serde_json::{json, Value};
use worker::*;

const ORIGIN: &str = "https://eschool.edu.lk";
/// Content-Security-Policy for public HTML pages; kept the same as the `/*` rule in public/_headers.
pub const SITE_CSP: &str = "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://www.googletagmanager.com https://connect.facebook.net https://bat.bing.com https://www.clarity.ms https://*.clarity.ms https://analytics.tiktok.com https://snap.licdn.com https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; media-src 'self' blob: https://files.eschool.edu.lk; connect-src 'self' https: wss:; frame-src 'self' https://www.youtube-nocookie.com https://phet.colorado.edu https://www.googletagmanager.com https://td.doubleclick.net https://www.facebook.com; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'; upgrade-insecure-requests";
const APP: &str = "/app/#/";

pub fn wants(path: &str) -> bool {
    path == "/" || path == "/sitemap.xml" || path.starts_with("/sitemap-learn-") || ps::parse(path).is_some()
        || HOMES.contains(&path) || path == "/BingSiteAuth.xml" || (path.starts_with("/google") && path.ends_with(".html"))
}

const HOMES: [&str; 3] = ["/si/", "/en/", "/ta/"];

/// Search-engine and social verification set in the admin panel (site.verify.*): meta tags for the home pages.
fn verify_meta(cfg: &serde_json::Map<String, Value>) -> String {
    [("google-site-verification", "site.verify.google", "name"), ("msvalidate.01", "site.verify.bing", "name"), ("facebook-domain-verification", "site.verify.facebook", "name"),
     ("yandex-verification", "site.verify.yandex", "name"), ("p:domain_verify", "site.verify.pinterest", "name")]
        .iter()
        .filter_map(|(n, k, a)| Some(crate::config::text(cfg, k)).filter(|v| !v.is_empty()).map(|v| format!("<meta {a}=\"{n}\" content=\"{}\">", esc(&v))))
        .collect()
}

struct Lab(Value);
impl Lab {
    fn t(&self, k: &str) -> String {
        self.0.get(k).and_then(Value::as_str).map(str::to_string).unwrap_or_else(|| k.to_string())
    }
    fn f(&self, k: &str, vars: &[(&str, &str)]) -> String {
        fill(&self.t(k), vars)
    }
    fn subject(&self, s: &str) -> String {
        let k = format!("subject.{s}");
        match self.0.get(&k).and_then(Value::as_str) {
            Some(v) => v.to_string(),
            None if s == "general" => self.t("pub.general"),
            None => s.split('-').map(|w| { let mut c = w.chars(); c.next().map(|f| f.to_uppercase().collect::<String>() + c.as_str()).unwrap_or_default() }).collect::<Vec<_>>().join(" "),
        }
    }
    fn grade(&self, g: i64) -> String {
        self.f("grade.n", &[("n", &g.to_string())])
    }
    fn medium(&self, l: &str) -> String {
        self.t(&format!("pub.medium.{l}"))
    }
    fn kind(&self, k: &str) -> String {
        let v = self.t(&format!("kind.{k}"));
        if v.starts_with("kind.") { k.replace('_', " ") } else { v }
    }
    fn paper_kind(&self, k: &str) -> String {
        let v = self.t(&format!("papers.kind.{k}"));
        if v.starts_with("papers.kind.") { self.t("pub.papers") } else { v }
    }
}

struct Out {
    title: String,
    desc: String,
    main: String,
    index: bool,
    ld: Vec<String>,
}

async fn asset(env: &Env, origin: &str, path: &str) -> Result<Option<String>> {
    let mut r = env.assets("ASSETS")?.fetch(format!("{origin}{path}"), None).await?;
    if r.status_code() != 200 {
        return Ok(None);
    }
    Ok(Some(r.text().await?))
}

pub async fn serve(req: Request, env: &Env) -> Result<Response> {
    let url = req.url()?;
    let path = url.path().to_string();
    let origin = format!("{}://{}", url.scheme(), url.host_str().unwrap_or("eschool.edu.lk")) + &url.port().map(|p| format!(":{p}")).unwrap_or_default();
    if path == "/" {
        return root(&req, &url);
    }
    if path == "/sitemap.xml" {
        return xml(ps::sitemap_index(ORIGIN), 3600);
    }
    let cfg = crate::config::platform(env).await;
    if path == "/BingSiteAuth.xml" {
        let code = crate::config::text(&cfg, "site.verify.bingXml");
        if code.is_empty() { return Response::error("Not found", 404); }
        return xml(format!("<?xml version=\"1.0\"?>\n<users>\n\t<user>{}</user>\n</users>\n", esc(&code)), 300);
    }
    if path.starts_with("/google") && path.ends_with(".html") {
        let file = crate::config::text(&cfg, "site.verify.googleFile");
        if file.is_empty() || path.trim_start_matches('/') != file { return Response::error("Not found", 404); }
        return Response::ok(format!("google-site-verification: {file}"));
    }
    if HOMES.contains(&path.as_str()) {
        // The static home page, with the verification meta tags from the admin panel added to <head>.
        let Some(html) = asset(env, &origin, &path).await? else { return Response::error("Not found", 404) };
        let html = html.replacen("</head>", &format!("{}</head>", verify_meta(&cfg)), 1);
        let mut r = Response::from_html(html)?;
        r.headers_mut().set("cache-control", "public, max-age=300")?;
        return Ok(r);
    }
    if !crate::config::flag(&cfg, "site.learn.enabled", true) && ps::parse(&path).is_some() {
        return Response::redirect_with_status(Url::parse(&format!("{origin}/app/"))?, 302);
    }
    if let Some(l) = path.strip_prefix("/sitemap-learn-").and_then(|r| r.strip_suffix(".xml")) {
        let Some(lang) = ps::LANGS.iter().find(|x| **x == l) else { return Response::error("Not found", 404) };
        return sitemap(env, lang).await;
    }
    let Some((lang, page)) = ps::parse(&path) else { return Response::error("Not found", 404) };
    if !path.ends_with('/') {
        let mut to = url.clone();
        to.set_path(&format!("{path}/"));
        return Response::redirect_with_status(to, 301);
    }
    let Some(shell) = asset(env, &origin, &format!("/shell/{lang}/")).await? else {
        // Site not built into this deploy: send people to the app rather than a broken page.
        return Response::redirect_with_status(Url::parse(&format!("{origin}/app/"))?, 302);
    };
    // Admin switches change the page, so they are part of the cache key.
    let sw = ["site.learn.docTitles", "site.learn.paperTitles", "site.learn.videoThumbs", "site.search.index"].map(|k| if crate::config::flag(&cfg, k, true) { '1' } else { '0' });
    let key = format!("{origin}{path}?v={}&s={}", ps::fnv(&shell), sw.iter().collect::<String>());
    let cache = Cache::default();
    if let Some(mut r) = cache.get(key.as_str(), false).await? {
        // A cached response has read-only headers; copy it so the security headers can be added.
        let mut fresh = Response::from_html(r.text().await?)?.with_status(r.status_code());
        let h = fresh.headers_mut();
        h.set("cache-control", "public, max-age=600, s-maxage=86400")?;
        h.set("content-language", &format!("{lang}-LK"))?;
        return Ok(fresh);
    }
    let lab = Lab(asset(env, &origin, &format!("/i18n/{lang}.json")).await?.and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(json!({})));
    let db = env.d1("DB")?;
    let show = Show { docs: sw[0] == '1', papers: sw[1] == '1', video: sw[2] == '1' };
    let (out, status) = match render(&db, lang, &page, &lab, &show).await? {
        Some(o) => (o, 200),
        None => (Out { title: lab.t("pub.notFound"), desc: lab.t("pub.notFound"), main: format!("<section class=\"wrap py-24 text-center\"><h1 class=\"font-display text-4xl font-extrabold\">{}</h1><p class=\"mt-4\"><a class=\"btn btn-primary\" href=\"/{lang}/learn/\">{}</a></p></section>", esc(&lab.t("pub.notFound")), esc(&lab.t("pub.learn.title"))), index: false, ld: vec![] }, 404),
    };
    let og = format!("{ORIGIN}/og-{lang}.png");
    let head = ps::head(ORIGIN, &path, lang, &out.title, &out.desc, &og, out.index && status == 200 && sw[3] == '1', &out.ld);
    let html = ps::fill_shell(&shell, &format!("{} | Smart School", out.title), &out.desc, &head, &out.main, |l| ps::swap_lang(&path, l));
    let mut resp = Response::from_html(html)?.with_status(status);
    let h = resp.headers_mut();
    h.set("cache-control", "public, max-age=600, s-maxage=86400")?;
    h.set("content-language", &format!("{lang}-LK"))?;
    h.set("x-content-type-options", "nosniff")?;
    if status == 200 {
        cache.put(key.as_str(), resp.cloned()?).await?;
    }
    Ok(resp)
}

/// `/`: signed-in browsers go to the app; everyone else to their language (cookie, then Accept-Language, else si).
/// The browser keeps the `#/...` part of old app links across the redirect.
fn root(req: &Request, url: &Url) -> Result<Response> {
    let signed_in = crate::ctx::cookie(req, "sid").is_some_and(|t| t.len() == 64);
    let (cookie, accept) = (crate::ctx::cookie(req, "lang"), req.headers().get("accept-language")?);
    let lang = ps::pick_lang(cookie.as_deref(), accept.as_deref());
    let mut to = url.clone();
    let target = if signed_in { "/app/".to_string() } else { format!("/{lang}/") };
    to.set_path(&target);
    // Response::redirect has immutable headers, so build the 302 by hand.
    let h = Headers::new();
    h.set("location", to.as_str())?;
    h.set("cache-control", "private, no-store")?;
    h.set("vary", "Cookie, Accept-Language")?;
    Ok(Response::empty()?.with_status(302).with_headers(h))
}

fn xml(body: String, max_age: u32) -> Result<Response> {
    let mut r = Response::ok(body)?;
    r.headers_mut().set("content-type", "application/xml; charset=utf-8")?;
    r.headers_mut().set("cache-control", &format!("public, max-age={max_age}"))?;
    Ok(r)
}

#[derive(Deserialize)]
struct Id { id: String }
#[derive(Deserialize)]
struct GradeSubject { grade: i64, subject: String }

async fn sitemap(env: &Env, lang: &str) -> Result<Response> {
    let db = env.d1("DB")?;
    let mut paths = vec!["/learn/".to_string()];
    let gs: Vec<GradeSubject> = db
        .prepare("SELECT grade, subject FROM syllabi UNION SELECT grade, COALESCE(subject, 'general') FROM documents WHERE status = 'ready' AND org_id IS NULL AND grade BETWEEN 1 AND 13 ORDER BY 1, 2")
        .all().await?.results()?;
    let mut grades: Vec<i64> = gs.iter().map(|g| g.grade).collect();
    grades.dedup();
    paths.extend(grades.iter().map(|g| format!("/learn/grade-{g}/")));
    paths.extend(gs.iter().filter(|g| !g.subject.is_empty()).map(|g| format!("/learn/grade-{}/{}/", g.grade, g.subject)));
    let syl: Vec<Id> = db.prepare("SELECT id FROM syllabi ORDER BY id").all().await?.results()?;
    paths.extend(syl.into_iter().map(|s| format!("/learn/syllabus/{}/", s.id)));
    let units: Vec<Id> = db.prepare("SELECT id FROM units ORDER BY id").all().await?.results()?;
    paths.extend(units.into_iter().map(|u| format!("/learn/unit/{}/", u.id)));
    xml(ps::sitemap(ORIGIN, lang, &paths), 21600)
}

// ---------- page building ----------

fn crumbs(lang: &str, lab: &Lab, items: &[(String, String)]) -> (String, String) {
    let mut all = vec![(format!("/{lang}/"), lab.t("pub.home")), (format!("/{lang}/learn/"), lab.t("pub.learn.title"))];
    all.extend(items.iter().cloned());
    let html = all.iter().enumerate().map(|(i, (h, n))| {
        let sep = if i + 1 < all.len() { "<span aria-hidden=\"true\" class=\"text-soft/60\">/</span>" } else { "" };
        format!("<a href=\"{}\" class=\"hover:text-teal-700\">{}</a>{sep}", esc(h), esc(n))
    }).collect::<String>();
    let ld = json!({ "@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": all.iter().enumerate().map(|(i, (h, n))| json!({ "@type": "ListItem", "position": i + 1, "name": n, "item": format!("{ORIGIN}{h}") })).collect::<Vec<_>>() });
    (format!("<nav aria-label=\"breadcrumb\" class=\"mb-4 flex flex-wrap items-center gap-2 text-sm font-bold text-soft\">{html}</nav>"), ld.to_string())
}

fn hero(crumbs: &str, eyebrow: &str, h1: &str, lead: &str, chips: &[String], cta: &str) -> String {
    let chips = chips.iter().map(|c| format!("<span class=\"chip\">{c}</span>")).collect::<String>();
    format!(
        "<section class=\"relative overflow-hidden\"><div class=\"blob -left-24 -top-24 h-80 w-80 bg-teal-100\" data-parallax=\"25\"></div><div class=\"blob right-0 top-10 h-72 w-72 bg-sun-300\" data-parallax=\"-20\"></div>\
         <div class=\"wrap relative py-10 md:py-14\">{crumbs}{}<h1 class=\"font-display text-3xl font-extrabold leading-tight sm:text-5xl\" data-split>{}</h1>\
         <p class=\"mt-4 max-w-3xl text-lg leading-relaxed text-soft\" data-hero-in>{}</p><div class=\"mt-5 flex flex-wrap gap-2\" data-hero-in>{chips}</div>{cta}</div></section>",
        if eyebrow.is_empty() { String::new() } else { format!("<p class=\"eyebrow mb-4\" data-hero-in>{}</p>", esc(eyebrow)) },
        esc(h1), esc(lead)
    )
}

fn cta(lab: &Lab, href: &str, label_key: &str) -> String {
    format!(
        "<div class=\"mt-7 flex flex-wrap gap-3\" data-hero-in><a class=\"btn btn-primary\" href=\"{}\" data-track=\"open_from_catalogue\">{} <span aria-hidden=\"true\">→</span></a><a class=\"btn btn-ghost\" href=\"/app/#/register\" data-track=\"sign_up_click\">{}</a></div>",
        esc(href), esc(&lab.t(label_key)), esc(&lab.t("pub.start"))
    )
}

fn section(title: &str, body: &str) -> String {
    format!("<section class=\"wrap mt-12\" data-reveal><h2 class=\"font-display text-2xl font-extrabold sm:text-3xl\">{}</h2><div class=\"mt-5\">{body}</div></section>", esc(title))
}

fn card_link(href: &str, title: &str, sub: &str, badge: &str) -> String {
    format!(
        "<a href=\"{}\" class=\"card group flex flex-col gap-1 p-5 transition hover:-translate-y-1\"><span class=\"flex items-start justify-between gap-3\"><span class=\"font-display text-lg font-extrabold leading-snug\">{}</span>{}</span><span class=\"text-sm text-soft\">{}</span></a>",
        esc(href), esc(title), if badge.is_empty() { String::new() } else { format!("<span class=\"chip shrink-0\">{}</span>", esc(badge)) }, esc(sub)
    )
}

fn grid(items: &[String]) -> String {
    format!("<div class=\"grid gap-4 sm:grid-cols-2 lg:grid-cols-3\" data-stagger data-reveal>{}</div>", items.concat())
}

fn locked_list(rows: &[(String, String, String)]) -> String {
    // (href, title, meta): every row links to its public page; opening the content itself needs sign-in.
    let li = rows.iter().map(|(h, t, m)| format!(
        "<li><a href=\"{}\" class=\"flex items-center justify-between gap-3 px-4 py-3 hover:bg-teal-50\"><span class=\"font-bold\">{}</span><span class=\"shrink-0 text-sm text-soft\">{}</span></a></li>",
        esc(h), esc(t), esc(m))).collect::<String>();
    format!("<ul class=\"card divide-y divide-line overflow-hidden\">{li}</ul>")
}

#[derive(Deserialize)]
struct GradeCount { grade: i64, n: i64 }
#[derive(Deserialize)]
struct Syl { id: String, grade: i64, subject: String, lang: String, framework: String, status: String, units: Option<i64>, guide_doc_id: Option<String>, textbook_doc_ids: Option<String> }
#[derive(Deserialize)]
struct SubjCount { subject: String, kind: String, n: i64 }
#[derive(Deserialize)]
struct Doc { id: String, kind: String, grade: i64, subject: Option<String>, lang: String, framework: Option<String>, title: String, pages: i64, source_url: Option<String> }
#[derive(Deserialize)]
struct PaperRow { id: String, title: String, lang: String, year: Option<i64>, pkind: Option<String> }
#[derive(Deserialize)]
struct Unit { id: String, syllabus_id: String, term: i64, ord: i64, title: String, title_en: Option<String>, periods: Option<i64> }
#[derive(Deserialize)]
struct LessonRow { kind: String, lang: String }
#[derive(Deserialize)]
struct PageRef { doc_id: String, from_n: i64, to_n: i64, title: Option<String> }

const PAPER_KINDS: &str = "('past_paper','model_paper')";

fn unit_title(lang: &str, u: &Unit) -> String {
    match (lang, u.title_en.as_deref()) {
        ("en", Some(e)) if !e.is_empty() => e.to_string(),
        _ => u.title.clone(),
    }
}

fn syl_name(lab: &Lab, s: &Syl) -> String {
    format!("{} {} · {} · {}", lab.grade(s.grade), lab.subject(&s.subject), lab.medium(&s.lang), lab.f("pub.framework", &[("y", &s.framework)]))
}

/// What the admin panel allows on public pages.
struct Show { docs: bool, papers: bool, video: bool }

async fn render(db: &D1Database, lang: &str, page: &Page, lab: &Lab, show: &Show) -> Result<Option<Out>> {
    Ok(match page {
        Page::Index => Some(index(db, lang, lab).await?),
        Page::Grade(g) => grade(db, lang, *g as i64, lab).await?,
        Page::Subject(g, s) => subject(db, lang, *g as i64, s, lab, show).await?,
        Page::Syllabus(id) => syllabus(db, lang, id, lab).await?,
        Page::Unit(id) => unit(db, lang, id, lab, show).await?,
        Page::Doc(id) if show.docs || show.papers => doc(db, lang, id, lab).await?,
        Page::Doc(_) => None,
    })
}

async fn index(db: &D1Database, lang: &str, lab: &Lab) -> Result<Out> {
    let syl: Vec<GradeCount> = db.prepare("SELECT grade, COUNT(*) AS n FROM syllabi GROUP BY grade").all().await?.results()?;
    let docs: Vec<GradeCount> = db.prepare("SELECT grade, COUNT(*) AS n FROM documents WHERE status = 'ready' AND org_id IS NULL AND grade BETWEEN 1 AND 13 GROUP BY grade").all().await?.results()?;
    let units: Vec<GradeCount> = db.prepare("SELECT s.grade AS grade, COUNT(*) AS n FROM units u JOIN syllabi s ON s.id = u.syllabus_id GROUP BY s.grade").all().await?.results()?;
    let n = |v: &[GradeCount], g: i64| v.iter().find(|x| x.grade == g).map(|x| x.n).unwrap_or(0);
    let total_docs: i64 = docs.iter().map(|d| d.n).sum();
    let total_units: i64 = units.iter().map(|d| d.n).sum();
    let colors = ["bg-teal-600", "bg-indigo-600", "bg-orange-500", "bg-green-600", "bg-sun-500"];
    let mut cards = vec![];
    for g in 1..=13 {
        let (d, u, s) = (n(&docs, g), n(&units, g), n(&syl, g));
        if d + u + s == 0 { continue; }
        let color = if g <= 5 { colors[(g - 1) as usize] } else { "bg-teal-900" };
        cards.push(format!(
            "<a href=\"/{lang}/learn/grade-{g}/\" class=\"card group flex items-center gap-4 p-4 transition hover:-translate-y-1\"><span class=\"grid h-16 w-16 shrink-0 place-items-center rounded-2xl {color} font-display text-3xl font-extrabold text-white shadow-lg transition group-hover:rotate-[-6deg]\">{g}</span>\
             <span><span class=\"block font-display text-xl font-extrabold\">{}</span><span class=\"text-sm text-soft\">{}</span></span></a>",
            esc(&lab.grade(g)), esc(&lab.f("pub.gradeCounts", &[("units", &u.to_string()), ("docs", &d.to_string())]))));
    }
    let title = lab.t("pub.learn.title");
    let desc = lab.f("pub.desc.index", &[("docs", &total_docs.to_string()), ("units", &total_units.to_string())]);
    let (cr, ld) = crumbs(lang, lab, &[]);
    let main = hero(&cr, &lab.t("pub.learn.eyebrow"), &title, &desc, &[], "") + &section(&lab.t("pub.grades"), &format!("<div class=\"grid gap-4 sm:grid-cols-2 lg:grid-cols-3\" data-stagger data-reveal>{}</div>", cards.concat()))
        + &format!("<section class=\"wrap mt-12\" data-reveal><p class=\"rounded-2xl bg-teal-50 p-5 text-soft\">{}</p></section>", esc(&lab.t("pub.loginNote")));
    Ok(Out { title, desc, main, index: true, ld: vec![ld] })
}

async fn grade(db: &D1Database, lang: &str, g: i64, lab: &Lab) -> Result<Option<Out>> {
    let syl: Vec<Syl> = db.prepare("SELECT s.id, s.grade, s.subject, s.lang, s.framework, s.status, s.guide_doc_id, s.textbook_doc_ids, (SELECT COUNT(*) FROM units u WHERE u.syllabus_id = s.id) AS units FROM syllabi s WHERE s.grade = ?1 ORDER BY s.subject, s.lang, s.framework DESC")
        .bind(&[(g as f64).into()])?.all().await?.results()?;
    let counts: Vec<SubjCount> = db.prepare("SELECT COALESCE(subject, 'general') AS subject, kind, COUNT(*) AS n FROM documents WHERE grade = ?1 AND status = 'ready' AND org_id IS NULL GROUP BY 1, 2")
        .bind(&[(g as f64).into()])?.all().await?.results()?;
    if syl.is_empty() && counts.is_empty() {
        return Ok(None);
    }
    let mut subjects: Vec<String> = syl.iter().map(|s| s.subject.clone()).chain(counts.iter().map(|c| c.subject.clone())).collect();
    subjects.sort();
    subjects.dedup();
    let cards: Vec<String> = subjects.iter().map(|s| {
        let docs: i64 = counts.iter().filter(|c| &c.subject == s && !c.kind.ends_with("_paper")).map(|c| c.n).sum();
        let papers: i64 = counts.iter().filter(|c| &c.subject == s && c.kind.ends_with("_paper")).map(|c| c.n).sum();
        let units: i64 = syl.iter().filter(|x| &x.subject == s).filter_map(|x| x.units).sum();
        card_link(&format!("/{lang}/learn/grade-{g}/{s}/"), &lab.subject(s), &lab.f("pub.subjectCounts", &[("units", &units.to_string()), ("docs", &docs.to_string()), ("papers", &papers.to_string())]), "")
    }).collect();
    let gname = lab.grade(g);
    let title = lab.f("pub.title.grade", &[("grade", &gname)]);
    let desc = lab.f("pub.desc.grade", &[("grade", &gname), ("n", &subjects.len().to_string())]);
    let (cr, ld) = crumbs(lang, lab, &[(format!("/{lang}/learn/grade-{g}/"), gname.clone())]);
    let main = hero(&cr, &lab.t("pub.learn.title"), &title, &desc, &[], "") + &section(&lab.t("pub.subjects"), &grid(&cards));
    Ok(Some(Out { title, desc, main, index: true, ld: vec![ld] }))
}

async fn subject(db: &D1Database, lang: &str, g: i64, s: &str, lab: &Lab, show: &Show) -> Result<Option<Out>> {
    let gb = (g as f64).into();
    let syl: Vec<Syl> = db.prepare("SELECT s.id, s.grade, s.subject, s.lang, s.framework, s.status, s.guide_doc_id, s.textbook_doc_ids, (SELECT COUNT(*) FROM units u WHERE u.syllabus_id = s.id) AS units FROM syllabi s WHERE s.grade = ?1 AND s.subject = ?2 ORDER BY s.lang, s.framework DESC")
        .bind(&[(g as f64).into(), s.into()])?.all().await?.results()?;
    let docs: Vec<Doc> = db.prepare(&format!("SELECT id, kind, grade, subject, lang, framework, title, pages, source_url FROM documents WHERE grade = ?1 AND COALESCE(subject, 'general') = ?2 AND status = 'ready' AND org_id IS NULL AND kind NOT IN {PAPER_KINDS} ORDER BY kind, lang, title LIMIT 400"))
        .bind(&[gb, s.into()])?.all().await?.results()?;
    let papers: Vec<PaperRow> = db.prepare(&format!("SELECT d.id, d.title, d.lang, p.year, p.kind AS pkind FROM documents d LEFT JOIN papers p ON p.doc_id = d.id WHERE d.grade = ?1 AND COALESCE(d.subject, 'general') = ?2 AND d.status = 'ready' AND d.org_id IS NULL AND d.kind IN {PAPER_KINDS} ORDER BY p.year DESC, d.title LIMIT 300"))
        .bind(&[(g as f64).into(), s.into()])?.all().await?.results()?;
    if syl.is_empty() && docs.is_empty() && papers.is_empty() {
        return Ok(None);
    }
    let gname = lab.grade(g);
    let sname = lab.subject(s);
    let title = format!("{gname} {sname}");
    let desc = lab.f("pub.desc.subject", &[("grade", &gname), ("subject", &sname), ("docs", &docs.len().to_string()), ("papers", &papers.len().to_string())]);
    let (cr, ld) = crumbs(lang, lab, &[(format!("/{lang}/learn/grade-{g}/"), gname.clone()), (format!("/{lang}/learn/grade-{g}/{s}/"), sname.clone())]);
    let mut main = hero(&cr, &gname, &title, &desc, &[], "");
    if !syl.is_empty() {
        let cards: Vec<String> = syl.iter().map(|x| card_link(&format!("/{lang}/learn/syllabus/{}/", x.id), &format!("{} · {}", lab.medium(&x.lang), lab.f("pub.framework", &[("y", &x.framework)])),
            &lab.f("pub.unitCount", &[("n", &x.units.unwrap_or(0).to_string())]), &if x.status == "legacy" { lab.t("pub.legacy") } else { String::new() })).collect();
        main += &section(&lab.t("pub.syllabi"), &grid(&cards));
    }
    if !docs.is_empty() && show.docs {
        let rows: Vec<_> = docs.iter().map(|d| (format!("/{lang}/learn/doc/{}/", d.id), d.title.clone(), format!("{} · {} · {}", lab.kind(&d.kind), lab.medium(&d.lang), lab.f("pub.pageCount", &[("n", &d.pages.to_string())])))).collect();
        main += &section(&lab.t("pub.library"), &locked_list(&rows));
    }
    if !papers.is_empty() && show.papers {
        let rows: Vec<_> = papers.iter().map(|p| (format!("/{lang}/learn/doc/{}/", p.id), p.title.clone(),
            [p.year.map(|y| y.to_string()), p.pkind.as_deref().map(|k| lab.paper_kind(k)), Some(lab.medium(&p.lang))].into_iter().flatten().collect::<Vec<_>>().join(" · "))).collect();
        main += &section(&lab.t("pub.paperList"), &locked_list(&rows));
    }
    let list = json!({ "@context": "https://schema.org", "@type": "ItemList", "name": title, "numberOfItems": docs.len() + papers.len(),
        "itemListElement": docs.iter().take(50).enumerate().map(|(i, d)| json!({ "@type": "ListItem", "position": i + 1, "url": format!("{ORIGIN}/{lang}/learn/doc/{}/", d.id), "name": d.title })).collect::<Vec<_>>() });
    Ok(Some(Out { title, desc, main, index: true, ld: vec![ld, list.to_string()] }))
}

async fn syllabus(db: &D1Database, lang: &str, id: &str, lab: &Lab) -> Result<Option<Out>> {
    let Some(s) = db.prepare("SELECT s.id, s.grade, s.subject, s.lang, s.framework, s.status, s.guide_doc_id, s.textbook_doc_ids, NULL AS units FROM syllabi s WHERE s.id = ?1").bind(&[id.into()])?.first::<Syl>(None).await? else { return Ok(None) };
    let units: Vec<Unit> = db.prepare("SELECT id, syllabus_id, term, ord, title, title_en, periods FROM units WHERE syllabus_id = ?1 ORDER BY term, ord").bind(&[id.into()])?.all().await?.results()?;
    let mut doc_ids: Vec<String> = s.textbook_doc_ids.as_deref().and_then(|t| serde_json::from_str::<Vec<String>>(t).ok()).unwrap_or_default();
    doc_ids.extend(s.guide_doc_id.clone());
    let mut docs = vec![];
    for d in doc_ids.iter().take(12) {
        if let Some(x) = db.prepare("SELECT id, kind, grade, subject, lang, framework, title, pages, source_url FROM documents WHERE id = ?1 AND status = 'ready' AND org_id IS NULL").bind(&[d.as_str().into()])?.first::<Doc>(None).await? { docs.push(x); }
    }
    let name = syl_name(lab, &s);
    let gname = lab.grade(s.grade);
    let sname = lab.subject(&s.subject);
    let desc = lab.f("pub.desc.syllabus", &[("name", &name), ("n", &units.len().to_string())]);
    let (cr, ld) = crumbs(lang, lab, &[(format!("/{lang}/learn/grade-{}/", s.grade), gname.clone()), (format!("/{lang}/learn/grade-{}/{}/", s.grade, s.subject), sname.clone()), (format!("/{lang}/learn/syllabus/{}/", s.id), lab.medium(&s.lang))]);
    let mut main = hero(&cr, &format!("{gname} · {sname}"), &name, &desc, &[esc(&lab.medium(&s.lang)), esc(&lab.f("pub.framework", &[("y", &s.framework)]))], &cta(lab, &format!("{APP}curriculum"), "pub.openSyllabus"));
    let mut terms: Vec<i64> = units.iter().map(|u| u.term).collect();
    terms.dedup();
    for t in terms {
        let rows: Vec<_> = units.iter().filter(|u| u.term == t).map(|u| (format!("/{lang}/learn/unit/{}/", u.id), format!("{}. {}", u.ord, unit_title(lang, u)),
            u.periods.map(|p| lab.f("pub.periods", &[("n", &p.to_string())])).unwrap_or_default())).collect();
        main += &section(&lab.f("pub.term", &[("n", &t.to_string())]), &locked_list(&rows));
    }
    if !docs.is_empty() {
        let rows: Vec<_> = docs.iter().map(|d| (format!("/{lang}/learn/doc/{}/", d.id), d.title.clone(), lab.kind(&d.kind))).collect();
        main += &section(&lab.t("pub.books"), &locked_list(&rows));
    }
    let course = json!({ "@context": "https://schema.org", "@type": "Course", "name": name, "description": desc, "inLanguage": format!("{}-LK", s.lang),
        "educationalLevel": gname, "provider": { "@type": "EducationalOrganization", "name": "Smart School", "url": ORIGIN },
        "hasPart": units.iter().take(60).map(|u| json!({ "@type": "LearningResource", "name": unit_title(lang, u), "url": format!("{ORIGIN}/{lang}/learn/unit/{}/", u.id) })).collect::<Vec<_>>() });
    Ok(Some(Out { title: name, desc, main, index: true, ld: vec![ld, course.to_string()] }))
}

async fn unit(db: &D1Database, lang: &str, id: &str, lab: &Lab, show: &Show) -> Result<Option<Out>> {
    let Some(u) = db.prepare("SELECT id, syllabus_id, term, ord, title, title_en, periods FROM units WHERE id = ?1").bind(&[id.into()])?.first::<Unit>(None).await? else { return Ok(None) };
    let Some(s) = db.prepare("SELECT s.id, s.grade, s.subject, s.lang, s.framework, s.status, s.guide_doc_id, s.textbook_doc_ids, NULL AS units FROM syllabi s WHERE s.id = ?1").bind(&[u.syllabus_id.as_str().into()])?.first::<Syl>(None).await? else { return Ok(None) };
    let lessons: Vec<LessonRow> = db.prepare("SELECT kind, lang FROM unit_lessons WHERE unit_id = ?1 AND review = 'approved' ORDER BY kind DESC, lang").bind(&[id.into()])?.all().await?.results()?;
    let video = db.prepare("SELECT unit_id AS id FROM unit_videos WHERE unit_id = ?1 AND review = 'approved'").bind(&[id.into()])?.first::<Id>(None).await?;
    let pages: Vec<PageRef> = db.prepare("SELECT p.doc_id, p.from_n, p.to_n, d.title FROM unit_pages p LEFT JOIN documents d ON d.id = p.doc_id WHERE p.unit_id = ?1").bind(&[id.into()])?.all().await?.results()?;
    let papers: Vec<PaperRow> = db.prepare(&format!("SELECT d.id, d.title, d.lang, p.year, p.kind AS pkind FROM documents d LEFT JOIN papers p ON p.doc_id = d.id WHERE d.grade = ?1 AND d.subject = ?2 AND d.lang = ?3 AND d.status = 'ready' AND d.org_id IS NULL AND d.kind IN {PAPER_KINDS} ORDER BY p.year DESC LIMIT 8"))
        .bind(&[(s.grade as f64).into(), s.subject.as_str().into(), s.lang.as_str().into()])?.all().await?.results()?;
    let near: Vec<Unit> = db.prepare("SELECT id, syllabus_id, term, ord, title, title_en, periods FROM units WHERE syllabus_id = ?1 AND (term * 1000 + ord) BETWEEN ?2 - 1001 AND ?2 + 1001 ORDER BY term, ord")
        .bind(&[u.syllabus_id.as_str().into(), ((u.term * 1000 + u.ord) as f64).into()])?.all().await?.results()?;
    let key = u.term * 1000 + u.ord;
    let prev = near.iter().filter(|x| x.term * 1000 + x.ord < key).last();
    let next = near.iter().find(|x| x.term * 1000 + x.ord > key);
    let title = unit_title(lang, &u);
    let gname = lab.grade(s.grade);
    let sname = lab.subject(&s.subject);
    let other = if lang == "en" { Some(u.title.clone()) } else { u.title_en.clone().filter(|e| !e.is_empty() && *e != u.title) };
    let desc = lab.f("pub.desc.unit", &[("unit", &title), ("grade", &gname), ("subject", &sname), ("medium", &lab.medium(&s.lang)), ("term", &u.term.to_string())]);
    let (cr, ld) = crumbs(lang, lab, &[(format!("/{lang}/learn/grade-{}/", s.grade), gname.clone()), (format!("/{lang}/learn/grade-{}/{}/", s.grade, s.subject), sname.clone()), (format!("/{lang}/learn/syllabus/{}/", s.id), lab.medium(&s.lang)), (format!("/{lang}/learn/unit/{}/", u.id), title.clone())]);
    let mut chips = vec![esc(&lab.f("pub.term", &[("n", &u.term.to_string())])), esc(&lab.medium(&s.lang))];
    if let Some(p) = u.periods { chips.push(esc(&lab.f("pub.periods", &[("n", &p.to_string())]))); }
    if let Some(o) = &other { chips.push(esc(o)); }
    let mut main = hero(&cr, &format!("{gname} · {sname}"), &title, &desc, &chips, &cta(lab, &format!("{APP}lesson/{}", u.id), "pub.openLesson"));
    // What a member gets for this unit (all locked).
    let mut gets: Vec<String> = vec![];
    for l in &lessons {
        let k = if l.kind == "intro" { "pub.lessonIntro" } else { "pub.lessonFull" };
        gets.push(format!("<li class=\"card flex items-center gap-3 p-4\"><span class=\"icon-tile tone-indigo !h-11 !w-11 !rounded-xl text-xl\" aria-hidden=\"true\">📖</span><span><span class=\"block font-extrabold\">{}</span><span class=\"text-sm text-soft\">{} · 🔒 {}</span></span></li>",
            esc(&lab.t(k)), esc(&lab.medium(&l.lang)), esc(&lab.t("pub.signIn"))));
    }
    for p in &pages {
        gets.push(format!("<li><a href=\"/{lang}/learn/doc/{}/\" class=\"card flex items-center gap-3 p-4 hover:bg-teal-50\"><span class=\"icon-tile tone-teal !h-11 !w-11 !rounded-xl text-xl\" aria-hidden=\"true\">📘</span><span><span class=\"block font-extrabold\">{}</span><span class=\"text-sm text-soft\">{} · 🔒 {}</span></span></a></li>",
            esc(&p.doc_id), esc(p.title.as_deref().unwrap_or(&lab.t("kind.textbook"))), esc(&lab.f("pub.pageRange", &[("from", &p.from_n.to_string()), ("to", &p.to_n.to_string())])), esc(&lab.t("pub.signIn"))));
    }
    gets.push(format!("<li class=\"card flex items-center gap-3 p-4\"><span class=\"icon-tile tone-orange !h-11 !w-11 !rounded-xl text-xl\" aria-hidden=\"true\">🎮</span><span><span class=\"block font-extrabold\">{}</span><span class=\"text-sm text-soft\">🔒 {}</span></span></li>", esc(&lab.t("pub.practiceGames")), esc(&lab.t("pub.signIn"))));
    main += &section(&lab.t("pub.memberGets"), &format!("<ul class=\"grid gap-3 sm:grid-cols-2\" data-stagger data-reveal>{}</ul>", gets.concat()));
    if let Some(v) = video.as_ref().filter(|_| show.video) {
        let thumb = format!("https://files.eschool.edu.lk/videos/{}/thumb.jpg", v.id);
        main += &section(&lab.t("pub.video"), &format!(
            "<a href=\"{APP}lesson/{}\" class=\"group relative block max-w-2xl overflow-hidden rounded-3xl shadow-xl\" data-track=\"video_locked_click\"><img src=\"{}\" alt=\"{}\" width=\"1280\" height=\"720\" loading=\"lazy\" decoding=\"async\" class=\"aspect-video w-full object-cover transition duration-700 group-hover:scale-105\">\
             <span class=\"absolute inset-0 grid place-items-center bg-ink/35\"><span class=\"btn btn-sun\">🔒 {}</span></span></a>",
            esc(&u.id), esc(&thumb), esc(&title), esc(&lab.t("pub.watch"))));
    }
    if !papers.is_empty() {
        let rows: Vec<_> = papers.iter().map(|p| (format!("/{lang}/learn/doc/{}/", p.id), p.title.clone(), [p.year.map(|y| y.to_string()), p.pkind.as_deref().map(|k| lab.paper_kind(k))].into_iter().flatten().collect::<Vec<_>>().join(" · "))).collect();
        main += &section(&lab.t("pub.paperList"), &locked_list(&rows));
    }
    let nav = |x: Option<&Unit>, k: &str| x.map(|x| format!("<a href=\"/{lang}/learn/unit/{}/\" class=\"card flex-1 p-4 hover:bg-teal-50\"><span class=\"block text-sm text-soft\">{}</span><span class=\"font-extrabold\">{}</span></a>", esc(&x.id), esc(&lab.t(k)), esc(&unit_title(lang, x)))).unwrap_or_default();
    main += &format!("<section class=\"wrap mt-12 flex flex-col gap-3 sm:flex-row\" data-reveal>{}{}</section>", nav(prev, "pub.prev"), nav(next, "pub.next"));
    let lr = json!({ "@context": "https://schema.org", "@type": "LearningResource", "name": title, "description": desc, "inLanguage": format!("{}-LK", s.lang), "educationalLevel": gname,
        "isAccessibleForFree": false, "learningResourceType": "Lesson", "isPartOf": { "@type": "Course", "name": syl_name(lab, &s), "url": format!("{ORIGIN}/{lang}/learn/syllabus/{}/", s.id) },
        "provider": { "@type": "EducationalOrganization", "name": "Smart School", "url": ORIGIN } });
    let mut ld = vec![ld, lr.to_string()];
    if let Some(v) = video.as_ref().filter(|_| show.video) {
        ld.push(json!({ "@context": "https://schema.org", "@type": "VideoObject", "name": title, "description": desc, "thumbnailUrl": format!("https://files.eschool.edu.lk/videos/{}/thumb.jpg", v.id), "uploadDate": "2026-12-12", "inLanguage": format!("{}-LK", s.lang), "isAccessibleForFree": false }).to_string());
    }
    Ok(Some(Out { title, desc, main, index: true, ld }))
}

async fn doc(db: &D1Database, lang: &str, id: &str, lab: &Lab) -> Result<Option<Out>> {
    let Some(d) = db.prepare("SELECT id, kind, grade, subject, lang, framework, title, pages, source_url FROM documents WHERE id = ?1 AND status = 'ready' AND org_id IS NULL").bind(&[id.into()])?.first::<Doc>(None).await? else { return Ok(None) };
    let paper = d.kind.ends_with("_paper");
    let p = db.prepare("SELECT d.id, d.title, d.lang, p.year, p.kind AS pkind FROM documents d LEFT JOIN papers p ON p.doc_id = d.id WHERE d.id = ?1").bind(&[id.into()])?.first::<PaperRow>(None).await?;
    let used: Vec<Unit> = db.prepare("SELECT u.id, u.syllabus_id, u.term, u.ord, u.title, u.title_en, u.periods FROM unit_pages p JOIN units u ON u.id = p.unit_id WHERE p.doc_id = ?1 ORDER BY u.term, u.ord LIMIT 40").bind(&[id.into()])?.all().await?.results()?;
    let subj = d.subject.clone().unwrap_or_else(|| "general".into());
    let gname = if d.grade > 0 { lab.grade(d.grade) } else { String::new() };
    let sname = lab.subject(&subj);
    let mut chips = vec![esc(&lab.kind(&d.kind)), esc(&lab.medium(&d.lang))];
    if !gname.is_empty() { chips.push(esc(&gname)); }
    if d.pages > 0 { chips.push(esc(&lab.f("pub.pageCount", &[("n", &d.pages.to_string())]))); }
    if let Some(y) = p.as_ref().and_then(|p| p.year) { chips.push(y.to_string()); }
    if let Some(f) = &d.framework { chips.push(esc(&lab.f("pub.framework", &[("y", f)]))); }
    let desc = lab.f("pub.desc.doc", &[("title", &d.title), ("kind", &lab.kind(&d.kind)), ("grade", &gname), ("subject", &sname)]);
    let mut items = vec![];
    if d.grade > 0 {
        items.push((format!("/{lang}/learn/grade-{}/", d.grade), gname.clone()));
        items.push((format!("/{lang}/learn/grade-{}/{subj}/", d.grade), sname.clone()));
    }
    items.push((format!("/{lang}/learn/doc/{}/", d.id), d.title.clone()));
    let (cr, ld) = crumbs(lang, lab, &items);
    let open = if paper { format!("{APP}papers/sit/{}", d.id) } else { format!("{APP}doc/{}", d.id) };
    let mut main = hero(&cr, &sname, &d.title, &desc, &chips, &cta(lab, &open, if paper { "pub.openPaper" } else { "pub.openDoc" }));
    if !used.is_empty() {
        let rows: Vec<_> = used.iter().map(|u| (format!("/{lang}/learn/unit/{}/", u.id), unit_title(lang, u), lab.f("pub.term", &[("n", &u.term.to_string())]))).collect();
        main += &section(&lab.t("pub.usedIn"), &locked_list(&rows));
    }
    if let Some(src) = d.source_url.as_deref().filter(|s| s.starts_with("https://") || s.starts_with("http://")) {
        main += &format!("<section class=\"wrap mt-10\" data-reveal><p class=\"text-sm text-soft\">{}: <a class=\"font-bold text-teal-700 underline\" href=\"{}\" rel=\"nofollow noopener\">{}</a></p></section>",
            esc(&lab.t("pub.source")), esc(src), esc(src.split('/').nth(2).unwrap_or(src)));
    }
    // Title-only pages: kept out of the index (thin content), but their links are followed.
    Ok(Some(Out { title: d.title.clone(), desc, main, index: false, ld: vec![ld] }))
}
