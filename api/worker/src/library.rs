//! Library of textbooks, guides and papers: browse, search, page text and images, uploads.
use crate::auth::{audit, require_user};
use crate::ctx::{db, random, Ctx, Cx};
use crate::db::{ids, n, now, s};
use crate::facts::{load_actor, load_facts};
use crate::http::{fail, ok};
use crate::paging::{fetch, page_of, with_next, List};
use crate::tri;
use lms_core::can::{can, Action, Actor, Target};
use lms_core::ident::{norm_text, search_key};
use lms_core::library::{split_pages, Page};
use serde::Deserialize;
use worker::{wasm_bindgen::JsValue, Data, Fetch, FormEntry, Headers, Method, Request, RequestInit, Response, Result, Router};

pub const MAX_UPLOAD: usize = 30 * 1024 * 1024;
const DOC_COLS: &str = "id, kind, grade, subject, lang, framework, title, pages, source_url AS sourceUrl, status, org_id AS orgId, created_at AS createdAt";

pub fn routes(r: Router<'_, Ctx>) -> Router<'_, Ctx> {
    r.get_async("/api/library", search)
        .post_async("/api/library", upload)
        .get_async("/api/library/:id", doc)
        .get_async("/api/library/:id/pages/:n", page)
        .get_async("/api/library/:id/file", file)
}

/// Orgs whose private documents this actor may see (None = platform admin, sees all).
pub(crate) fn visible_orgs(a: &Actor) -> Option<Vec<i64>> {
    if a.platform_admin {
        return None;
    }
    Some(a.memberships.iter().filter(|m| m.active).map(|m| m.org_id).collect())
}

pub(crate) const VISIBLE: &str = "(d.org_id IS NULL OR ?1 IS NULL OR d.org_id IN (SELECT value FROM json_each(?1)))";

pub(crate) fn orgs_js(v: &Option<Vec<i64>>) -> JsValue {
    v.as_deref().map_or(JsValue::NULL, ids)
}

#[derive(Deserialize, serde::Serialize)]
struct DocRow {
    id: String,
    kind: String,
    grade: i64,
    subject: Option<String>,
    lang: String,
    framework: Option<String>,
    title: String,
    pages: i64,
    #[serde(rename = "sourceUrl", default)]
    source_url: Option<String>,
    status: String,
    #[serde(rename = "orgId")]
    org_id: Option<i64>,
    #[serde(rename = "createdAt")]
    created_at: i64,
}

/// The document if it exists and the actor may see it.
async fn visible_doc(cx: &Cx, user: i64, id: &str) -> Result<Option<DocRow>> {
    let db = db(cx)?;
    let orgs = visible_orgs(&load_actor(&db, user).await?);
    let sql = format!("SELECT {} FROM documents d WHERE {VISIBLE} AND d.id = ?2 AND d.status != 'hidden'", DOC_COLS.replace("id,", "d.id,"));
    db.prepare(&sql).bind(&[orgs_js(&orgs), s(id)])?.first(None).await
}

async fn search(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let url = req.url()?;
    let q = |k: &str| url.query_pairs().find(|(key, _)| key == k).map(|(_, v)| v.to_string()).filter(|v| !v.is_empty());
    let db = db(&cx)?;
    let orgs = visible_orgs(&load_actor(&db, me.id).await?);
    let grade = q("grade").and_then(|g| g.parse::<i64>().ok()).map_or(JsValue::NULL, n);
    let opt = |k: &str| q(k).map_or(JsValue::NULL, |v| s(&v));
    // English (the second language) books are English medium but used by every medium, so a language filter keeps them.
    let filters = "(?2 IS NULL OR d.grade = ?2) AND (?3 IS NULL OR d.lang = ?3 OR d.subject = 'english') AND (?4 IS NULL OR d.kind = ?4) AND (?5 IS NULL OR d.subject = ?5)";
    let binds = vec![orgs_js(&orgs), grade, opt("lang"), opt("kind"), opt("subject")];
    let Some(text) = q("q").map(|t| search_key(&t)).filter(|t| t.chars().count() >= 2) else {
        let (cols, from) = (DOC_COLS.replace("id,", "d.id,"), format!("documents d WHERE {VISIBLE} AND {filters} AND d.status = 'ready'"));
        let list = List { cols: &cols, from: &from, keys: &["COALESCE(d.grade, 0)", "d.kind", "d.title", "d.id"], old_limit: 300 };
        let pg = match page_of(&req, &list) { Ok(p) => p, Err(e) => return e };
        let (docs, next) = fetch(&cx, &list, binds, &pg).await?;
        return ok(&with_next(serde_json::json!({ "documents": docs }), &pg, next));
    };
    #[derive(Deserialize, serde::Serialize)]
    struct Hit { id: String, title: String, grade: i64, lang: String, kind: String, n: i64, snippet: String }
    let sql = format!(
        "SELECT d.id, d.title, d.grade, d.lang, d.kind, p.n, p.text AS snippet \
         FROM doc_pages p JOIN documents d ON d.id = p.doc_id WHERE {VISIBLE} AND {filters} AND d.status = 'ready' AND p.search LIKE '%' || ?6 || '%' \
         ORDER BY d.grade, d.id, p.n LIMIT 30"
    );
    let mut b = binds;
    b.push(s(&text));
    let mut hits: Vec<Hit> = db.prepare(&sql).bind(&b)?.all().await?.results()?;
    for h in &mut hits {
        h.snippet = lms_core::ident::snippet(&h.snippet, &text, 60, 200);
    }
    ok(&serde_json::json!({ "hits": hits }))
}

async fn doc(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let id = cx.param("id").cloned().unwrap_or_default();
    let Some(d) = visible_doc(&cx, me.id, &id).await? else { return fail(404, "not_found", "No such document.") };
    let pages = db(&cx)?
        .prepare("SELECT n, has_image AS hasImage, ocr FROM doc_pages WHERE doc_id = ?1 ORDER BY n")
        .bind(&[s(&id)])?
        .all()
        .await?
        .results::<serde_json::Value>()?;
    ok(&serde_json::json!({ "document": d, "pages": pages }))
}

async fn page(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let id = cx.param("id").cloned().unwrap_or_default();
    let Some(num) = cx.param("n").and_then(|v| v.parse::<i64>().ok()) else { return fail(404, "no_page", "No such page.") };
    if visible_doc(&cx, me.id, &id).await?.is_none() {
        return fail(404, "not_found", "No such document.");
    }
    #[derive(Deserialize)]
    struct P { text: String, has_image: i64 }
    let p: Option<P> = db(&cx)?.prepare("SELECT text, has_image FROM doc_pages WHERE doc_id = ?1 AND n = ?2").bind(&[s(&id), n(num)])?.first(None).await?;
    let Some(p) = p else { return fail(404, "no_page", "No such page.") };
    let base = cx.env.var("PUBLIC_FILES_URL").map(|v| v.to_string()).unwrap_or_default();
    let image = (p.has_image == 1).then(|| format!("{base}/pages/{id}/{num}.jpg"));
    ok(&serde_json::json!({ "n": num, "text": p.text, "image": image }))
}

async fn file(req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let id = cx.param("id").cloned().unwrap_or_default();
    if visible_doc(&cx, me.id, &id).await?.is_none() {
        return fail(404, "not_found", "No such document.");
    }
    #[derive(Deserialize)]
    struct K { src_key: Option<String> }
    let k: Option<K> = db(&cx)?.prepare("SELECT src_key FROM documents WHERE id = ?1").bind(&[s(&id)])?.first(None).await?;
    let Some(key) = k.and_then(|k| k.src_key) else { return fail(404, "no_file", "The original file is not stored.") };
    let Some(obj) = cx.bucket("FILES")?.get(key).execute().await? else { return fail(404, "no_file", "The original file is missing.") };
    let Some(body) = obj.body() else { return fail(404, "no_file", "The original file is empty.") };
    let mut resp = Response::from_stream(body.stream()?)?;
    resp.headers_mut().set("content-type", "application/pdf")?;
    resp.headers_mut().set("x-content-type-options", "nosniff")?;
    resp.headers_mut().set("content-disposition", &format!("inline; filename=\"{id}.pdf\""))?;
    resp.headers_mut().set("cache-control", "private, max-age=3600")?;
    Ok(resp)
}

/// Converts a PDF to Markdown with the Workers AI toMarkdown REST endpoint (no workers-rs binding exists).
async fn to_markdown(cx: &Cx, bytes: &[u8], name: &str) -> Result<String> {
    // No token set: keep the upload, just without extracted text.
    let (Ok(account), Ok(token)) = (cx.env.secret("CF_ACCOUNT_ID"), cx.env.secret("CF_AI_TOKEN")) else { return Ok(String::new()) };
    let (account, token) = (account.to_string(), token.to_string());
    let form = web_sys::FormData::new().map_err(|_| "FormData")?;
    let opts = web_sys::BlobPropertyBag::new();
    opts.set_type("application/pdf");
    let parts = js_sys::Array::of1(&js_sys::Uint8Array::from(bytes));
    let blob = web_sys::Blob::new_with_u8_array_sequence_and_options(&parts, &opts).map_err(|_| "Blob")?;
    form.append_with_blob_and_filename("files", &blob, name).map_err(|_| "append")?;
    let headers = Headers::new();
    headers.set("authorization", &format!("Bearer {token}"))?;
    let mut init = RequestInit::new();
    init.with_method(Method::Post).with_headers(headers).with_body(Some(form.into()));
    let url = format!("https://api.cloudflare.com/client/v4/accounts/{account}/ai/tomarkdown");
    let mut resp = Fetch::Request(Request::new_with_init(&url, &init)?).send().await?;
    #[derive(Deserialize)]
    struct Item { data: Option<String> }
    #[derive(Deserialize)]
    struct Out { result: Option<Vec<Item>> }
    let out: Out = resp.json().await.unwrap_or(Out { result: None });
    Ok(out.result.unwrap_or_default().into_iter().filter_map(|i| i.data).collect::<Vec<_>>().join("\n"))
}

async fn upload(mut req: Request, cx: Cx) -> Result<Response> {
    let me = tri!(require_user(&req, &cx).await?);
    let len: usize = req.headers().get("content-length")?.and_then(|v| v.parse().ok()).unwrap_or(0);
    if len > MAX_UPLOAD + 65_536 {
        return fail(413, "too_big", "The file is larger than 30 MB.");
    }
    let form = req.form_data().await?;
    let org: i64 = form.get_field("orgId").and_then(|v| v.parse().ok()).unwrap_or(1);
    let db = db(&cx)?;
    let actor = load_actor(&db, me.id).await?;
    if !can(&actor, Action::DocUpload, Target::Org(org), &load_facts(&db, &[], &[org]).await?) {
        return fail(403, "forbidden", "Only admins can upload to this library.");
    }
    let Some(FormEntry::File(f)) = form.get("file") else { return fail(400, "bad_input", "Choose a PDF file.") };
    let bytes = f.bytes().await?;
    if bytes.len() > MAX_UPLOAD {
        return fail(413, "too_big", "The file is larger than 30 MB.");
    }
    if !bytes.starts_with(b"%PDF") {
        return fail(400, "bad_input", "Only PDF files can be uploaded.");
    }
    let field = |k: &str| form.get_field(k).map(|v| norm_text(&v)).filter(|v| !v.is_empty());
    let kind = field("kind").unwrap_or_else(|| "notice".into());
    let lang = field("lang").unwrap_or_else(|| "si".into());
    let grade: i64 = field("grade").and_then(|g| g.parse().ok()).filter(|g| (0..=5).contains(g)).unwrap_or(0);
    let title = field("title").unwrap_or_else(|| f.name());
    let valid_kind = matches!(kind.as_str(), "textbook" | "guide" | "syllabus" | "reform" | "circular" | "notice" | "past_paper" | "model_paper");
    if !valid_kind || !matches!(lang.as_str(), "si" | "en" | "ta") || title.chars().count() > 200 {
        return fail(400, "bad_input", "Check the kind, language and title.");
    }
    let hex = hex::encode(random::<16>());
    let key = format!("uploads/{org}/{hex}.pdf");
    let id = format!("upload-{hex}");
    // Memory: the isolate has 128 MB and the form already holds one copy, so convert before the R2 put
    // (which then takes the bytes without a clone) and skip the AI conversion for big files.
    let len = bytes.len();
    let md = if len <= 15 * 1024 * 1024 { to_markdown(&cx, &bytes, &f.name()).await.unwrap_or_default() } else { String::new() };
    cx.bucket("FILES")?.put(&key, Data::Bytes(bytes)).execute().await?;
    let opt = |k: &str| field(k).map_or(JsValue::NULL, |v| s(&v));
    let org_js = if org == 1 { JsValue::NULL } else { n(org) };
    db.prepare("INSERT INTO documents (id, kind, grade, subject, lang, framework, title, pages, src_key, source_url, status, org_id, uploaded_by, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 0, ?8, ?9, 'processing', ?10, ?11, ?12)")
        .bind(&[s(&id), s(&kind), n(grade), opt("subject"), s(&lang), opt("framework"), s(&title), s(&key), opt("sourceUrl"), org_js, n(me.id), n(now())])?
        .run()
        .await?;
    audit(&cx, me.id, "library.upload", &format!("doc:{id}"), serde_json::json!({ "org": org, "bytes": len })).await?;
    let mut pages = split_pages(&md);
    if pages.is_empty() && !md.trim().is_empty() {
        pages.push(Page { n: 1, text: md.trim().to_string(), ocr: false });
    }
    if !pages.is_empty() {
        let mut stmts = Vec::new();
        for p in &pages {
            stmts.push(db.prepare("INSERT INTO doc_pages (doc_id, n, text, search, ocr, has_image) VALUES (?1, ?2, ?3, ?4, ?5, 0)")
                .bind(&[s(&id), n(p.n as i64), s(&p.text), s(&search_key(&p.text)), n(p.ocr as i64)])?);
        }
        stmts.push(db.prepare("UPDATE documents SET status = 'ready', pages = ?1 WHERE id = ?2").bind(&[n(pages.len() as i64), s(&id)])?);
        db.batch(stmts).await?;
    }
    let status = if pages.is_empty() { "processing" } else { "ready" };
    ok(&serde_json::json!({ "id": id, "status": status, "pages": pages.len() }))
}
