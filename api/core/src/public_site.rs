//! Public catalogue pages (`/<lang>/learn/...`) and the `/` language redirect: pure parts, tested here.
//! The Worker (`lms-worker::public_site`) reads D1 and the Astro shell; this module decides paths, languages and HTML.

pub const LANGS: [&str; 3] = ["si", "en", "ta"];

/// Which catalogue page a path names. Ids are checked to be plain (letters, digits, `-`, `_`, `.`), so they are safe
/// to put in SQL binds, URLs and HTML attributes.
#[derive(Debug, PartialEq, Eq, Clone)]
pub enum Page {
    Index,
    Grade(u8),
    Subject(u8, String),
    Syllabus(String),
    Unit(String),
    Doc(String),
}

fn plain(s: &str) -> bool {
    !s.is_empty() && s.len() <= 120 && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_' || b == b'.') && !s.contains("..")
}

/// `/si/learn/grade-3/mathematics/` -> (`si`, Subject(3, "mathematics")). Trailing slash optional; nothing else matches.
pub fn parse(path: &str) -> Option<(&'static str, Page)> {
    let mut it = path.trim_matches('/').split('/');
    let first = it.next()?;
    let lang = LANGS.iter().copied().find(|l| *l == first)?;
    if it.next()? != "learn" {
        return None;
    }
    let rest: Vec<&str> = it.collect();
    let page = match rest.as_slice() {
        [] => Page::Index,
        [g] if g.starts_with("grade-") => Page::Grade(grade(g)?),
        [g, s] if g.starts_with("grade-") && plain(s) => Page::Subject(grade(g)?, s.to_string()),
        ["syllabus", id] if plain(id) => Page::Syllabus(id.to_string()),
        ["unit", id] if plain(id) => Page::Unit(id.to_string()),
        ["doc", id] if plain(id) => Page::Doc(id.to_string()),
        _ => return None,
    };
    Some((lang, page))
}

fn grade(g: &str) -> Option<u8> {
    g.strip_prefix("grade-")?.parse::<u8>().ok().filter(|n| (1..=13).contains(n))
}

/// Language for `/`: the `lang` cookie, else the first si/ta/en in Accept-Language, else Sinhala.
pub fn pick_lang(cookie: Option<&str>, accept: Option<&str>) -> &'static str {
    if let Some(l) = cookie.and_then(|c| LANGS.iter().copied().find(|l| *l == c)) {
        return l;
    }
    for part in accept.unwrap_or("").split(',') {
        let tag = part.split(';').next().unwrap_or("").trim().to_ascii_lowercase();
        if let Some(l) = LANGS.iter().copied().find(|l| tag == *l || tag.starts_with(&format!("{l}-"))) {
            return l;
        }
    }
    "si"
}

/// Text for HTML (element content and quoted attributes).
pub fn esc(s: &str) -> String {
    let mut o = String::with_capacity(s.len());
    for c in s.chars() {
        match c {
            '&' => o.push_str("&amp;"),
            '<' => o.push_str("&lt;"),
            '>' => o.push_str("&gt;"),
            '"' => o.push_str("&quot;"),
            '\'' => o.push_str("&#39;"),
            _ => o.push(c),
        }
    }
    o
}

/// Fills `{name}` placeholders (values are inserted as given; escape them first when they go into HTML).
pub fn fill(t: &str, vars: &[(&str, &str)]) -> String {
    let mut s = t.to_string();
    for (k, v) in vars {
        s = s.replace(&format!("{{{k}}}"), v);
    }
    s
}

/// Puts a page into the Astro shell. The shell's language links point at `/<l>/learn/`; they are pointed at the
/// same page in each language (`path_of(l)`).
pub fn fill_shell(shell: &str, title: &str, desc: &str, head: &str, main: &str, path_of: impl Fn(&str) -> String) -> String {
    let mut s = shell
        .replacen("<!--TITLE-->", &esc(title), 1)
        .replacen("<!--DESC-->", &esc(desc), 1)
        .replacen("<!--HEAD-->", head, 1)
        .replacen("<!--MAIN-->", main, 1);
    for l in LANGS {
        s = s.replace(&format!("href=\"/{l}/learn/\" hreflang"), &format!("href=\"{}\" hreflang", path_of(l)));
        s = s.replace(&format!("href=\"/{l}/learn/\" data-lang-to"), &format!("href=\"{}\" data-lang-to", path_of(l)));
    }
    s
}

/// Same path in another language: `/si/learn/unit/x/` -> `/ta/learn/unit/x/`.
pub fn swap_lang(path: &str, to: &str) -> String {
    let p = path.trim_end_matches('/');
    let rest = LANGS.iter().find_map(|l| p.strip_prefix(&format!("/{l}"))).unwrap_or(p);
    format!("/{to}{rest}/")
}

/// Head tags for a catalogue page: canonical, hreflang for the three languages, Open Graph, robots, JSON-LD.
pub fn head(origin: &str, path: &str, lang: &str, title: &str, desc: &str, og_image: &str, index: bool, jsonld: &[String]) -> String {
    let locale = |l: &str| format!("{l}-LK");
    let mut h = format!("<link rel=\"canonical\" href=\"{origin}{}\">", esc(&swap_lang(path, lang)));
    for l in LANGS {
        h += &format!("<link rel=\"alternate\" hreflang=\"{}\" href=\"{origin}{}\">", locale(l), esc(&swap_lang(path, l)));
    }
    h += &format!("<link rel=\"alternate\" hreflang=\"x-default\" href=\"{origin}{}\">", esc(&swap_lang(path, "si")));
    h += &format!(
        "<meta property=\"og:type\" content=\"website\"><meta property=\"og:site_name\" content=\"Smart School\"><meta property=\"og:title\" content=\"{}\"><meta property=\"og:description\" content=\"{}\"><meta property=\"og:url\" content=\"{origin}{}\"><meta property=\"og:image\" content=\"{}\"><meta property=\"og:locale\" content=\"{}\"><meta name=\"twitter:card\" content=\"summary_large_image\">",
        esc(title), esc(desc), esc(&swap_lang(path, lang)), esc(og_image), locale(lang).replace('-', "_")
    );
    if !index {
        h += "<meta name=\"robots\" content=\"noindex,follow\">";
    }
    for j in jsonld {
        // `</` cannot end the script early.
        h += &format!("<script type=\"application/ld+json\">{}</script>", j.replace("</", "<\\/"));
    }
    h
}

/// `<urlset>` with hreflang alternates for each path (paths without the language prefix, e.g. `/learn/grade-3/`).
pub fn sitemap(origin: &str, lang: &str, paths: &[String]) -> String {
    let mut x = String::from("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\" xmlns:xhtml=\"http://www.w3.org/1999/xhtml\">\n");
    for p in paths {
        x += &format!("<url><loc>{origin}/{lang}{}</loc>", esc(p));
        for l in LANGS {
            x += &format!("<xhtml:link rel=\"alternate\" hreflang=\"{l}-LK\" href=\"{origin}/{l}{}\"/>", esc(p));
        }
        x += "</url>\n";
    }
    x + "</urlset>\n"
}

/// The sitemap index at `/sitemap.xml`: the Astro pages plus one catalogue sitemap per language.
pub fn sitemap_index(origin: &str) -> String {
    let mut x = String::from("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<sitemapindex xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n");
    x += &format!("<sitemap><loc>{origin}/sitemap-0.xml</loc></sitemap>\n");
    for l in LANGS {
        x += &format!("<sitemap><loc>{origin}/sitemap-learn-{l}.xml</loc></sitemap>\n");
    }
    x + "</sitemapindex>\n"
}

/// Short stable hash (FNV-1a) of the shell, so cached pages from an older deploy (older CSS file names) are not reused.
pub fn fnv(s: &str) -> String {
    let mut h: u64 = 0xcbf29ce484222325;
    for b in s.bytes() {
        h ^= b as u64;
        h = h.wrapping_mul(0x100000001b3);
    }
    format!("{:x}", h)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn parses_paths() {
        assert_eq!(parse("/si/learn/"), Some(("si", Page::Index)));
        assert_eq!(parse("/ta/learn"), Some(("ta", Page::Index)));
        assert_eq!(parse("/en/learn/grade-3/"), Some(("en", Page::Grade(3))));
        assert_eq!(parse("/en/learn/grade-3/mathematics"), Some(("en", Page::Subject(3, "mathematics".into()))));
        assert_eq!(parse("/si/learn/unit/g3-mathematics-si-2018-u1/"), Some(("si", Page::Unit("g3-mathematics-si-2018-u1".into()))));
        assert_eq!(parse("/si/learn/doc/textbooks-g1-en-1757"), Some(("si", Page::Doc("textbooks-g1-en-1757".into()))));
        for bad in ["/fr/learn/", "/si/learnx/", "/si/learn/grade-0/", "/si/learn/grade-14/", "/si/learn/unit/a..b", "/si/learn/unit/<x>", "/si/learn/a/b/c/d", "/si/features/"] {
            assert_eq!(parse(bad), None, "{bad}");
        }
    }
    #[test]
    fn picks_language() {
        assert_eq!(pick_lang(Some("ta"), Some("en-US")), "ta");
        assert_eq!(pick_lang(Some("fr"), Some("ta-LK,ta;q=0.9,en;q=0.5")), "ta");
        assert_eq!(pick_lang(None, Some("en-GB,en;q=0.9")), "en");
        assert_eq!(pick_lang(None, Some("de-DE")), "si");
        assert_eq!(pick_lang(None, None), "si");
    }
    #[test]
    fn escapes_and_fills() {
        assert_eq!(esc("<a href=\"x\">'&'</a>"), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
        let shell = "<title><!--TITLE--></title><!--HEAD--><a href=\"/si/learn/\" hreflang=\"si\"><a href=\"/ta/learn/\" data-lang-to=\"ta\"><main><!--MAIN--></main>";
        let out = fill_shell(shell, "A<b", "d", "<link>", "<p>hi</p>", |l| format!("/{l}/learn/unit/x/"));
        assert!(out.contains("<title>A&lt;b</title>") && out.contains("<p>hi</p>") && out.contains("<link>"));
        assert!(out.contains("href=\"/si/learn/unit/x/\" hreflang") && out.contains("href=\"/ta/learn/unit/x/\" data-lang-to"));
        assert_eq!(fill("{a} and {b}", &[("a", "1"), ("b", "2")]), "1 and 2");
    }
    #[test]
    fn heads_and_sitemaps() {
        assert_eq!(swap_lang("/si/learn/unit/x/", "ta"), "/ta/learn/unit/x/");
        let h = head("https://e.lk", "/si/learn/grade-3/", "si", "T", "D", "https://e.lk/og.png", false, &["{\"a\":\"</script>\"}".into()]);
        assert!(h.contains("hreflang=\"ta-LK\" href=\"https://e.lk/ta/learn/grade-3/\"") && h.contains("noindex,follow") && h.contains("<\\/script>"));
        let s = sitemap("https://e.lk", "en", &["/learn/grade-1/".into()]);
        assert!(s.contains("<loc>https://e.lk/en/learn/grade-1/</loc>") && s.contains("hreflang=\"si-LK\""));
        assert!(sitemap_index("https://e.lk").contains("sitemap-learn-ta.xml"));
        assert_ne!(fnv("a"), fnv("b"));
    }
}
