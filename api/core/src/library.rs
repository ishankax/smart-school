//! Source documents: page splitting, stable ids, catalogue parsing and SQL import chunks.
use serde::Serialize;

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Page { pub n: u32, pub text: String, pub ocr: bool }

/// Splits converted text on `## Page N` headers; ` (OCR)` after the number marks an OCR page.
pub fn split_pages(md: &str) -> Vec<Page> {
    let mut pages: Vec<Page> = Vec::new();
    for line in md.lines() {
        if let Some(rest) = line.strip_prefix("## Page ") {
            let ocr = rest.contains("(OCR)");
            if let Ok(n) = rest.trim_end_matches("(OCR)").trim().parse() {
                pages.push(Page { n, text: String::new(), ocr });
                continue;
            }
        }
        if let Some(p) = pages.last_mut() {
            if !p.text.is_empty() {
                p.text.push('\n');
            }
            p.text.push_str(line);
        }
    }
    for p in &mut pages {
        p.text = p.text.trim().to_string();
    }
    pages
}

fn slug(s: &str) -> String {
    let mut out = String::new();
    for c in s.to_lowercase().chars() {
        if c.is_ascii_alphanumeric() {
            out.push(c);
        } else if !out.ends_with('-') {
            out.push('-');
        }
    }
    out.trim_matches('-').to_string()
}

/// Stable id from a source path such as `textbooks/g5/si/1677-x.pdf` or `nie/guide/g1/si/name.pdf`.
pub fn doc_id_from(path: &str) -> String {
    let parts: Vec<&str> = path.split('/').collect();
    let file = parts.last().copied().unwrap_or_default();
    let stem = file.rsplit_once('.').map_or(file, |(a, _)| a);
    let grade = parts.iter().find_map(|p| p.strip_prefix('g').filter(|g| !g.is_empty() && g.bytes().all(|b| b.is_ascii_digit()))).unwrap_or("0");
    let lang = parts.iter().find(|p| matches!(**p, "si" | "en" | "ta"));
    let (kind, tail) = if parts.first() == Some(&"textbooks") {
        let mut bits = stem.splitn(3, '-');
        let book = bits.next().unwrap_or(stem);
        // Some books are split into chapter files: `1420-10._name`.
        let chapter = bits.next().and_then(|c| c.split_once('.')).map(|(n, _)| n).filter(|n| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit()));
        ("textbooks", chapter.map_or(book.to_string(), |c| format!("{book}-{c}")))
    } else {
        (parts.get(1).copied().unwrap_or("doc"), slug(stem))
    };
    match lang {
        Some(l) => format!("{kind}-g{grade}-{l}-{tail}"),
        None => format!("{kind}-g{grade}-{tail}"),
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct CatalogueRow { pub kind: String, pub grade: u8, pub lang: String, pub title: String, pub pages: u32, pub framework: String, pub path: String }

/// One `| Kind | Grade | Lang | Title | Pages | MB | Text | File |` row of CATALOGUE.md.
pub fn parse_catalogue_row(line: &str) -> Option<CatalogueRow> {
    let cols: Vec<&str> = line.trim().strip_prefix('|')?.strip_suffix('|')?.split('|').map(str::trim).collect();
    if cols.len() != 8 {
        return None;
    }
    let kind = cols[0];
    if !matches!(kind, "textbook" | "guide" | "syllabus" | "reform") {
        return None;
    }
    let grade: u8 = cols[1].parse().unwrap_or(0);
    let title = cols[3].to_string();
    // Grades 3-5 follow the NIE edition year of their current guides; a "(2026)" title tag marks the reform.
    let framework = if title.contains("2026") { "2026" } else { match grade { 3 => "2018", 4 => "2019", 5 => "2020", _ => "2016" } };
    Some(CatalogueRow { kind: kind.into(), grade, lang: cols[2].into(), title, pages: cols[4].parse().ok()?, framework: framework.into(), path: cols[7].into() })
}

/// Packs statements into files of at most `max_bytes` each (one statement larger than that gets its own file).
pub fn sql_chunks(stmts: impl Iterator<Item = String>, max_bytes: usize) -> Vec<String> {
    let mut out = vec![String::new()];
    for st in stmts {
        let cur = out.last_mut().unwrap();
        if !cur.is_empty() && cur.len() + st.len() + 1 > max_bytes {
            out.push(String::new());
        }
        let cur = out.last_mut().unwrap();
        cur.push_str(&st);
        cur.push('\n');
    }
    out.retain(|c| !c.is_empty());
    out
}

pub fn sql_str(s: &str) -> String {
    format!("'{}'", s.replace('\'', "''"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn splits_pages_and_marks_ocr() {
        let p = split_pages("# title\n## Page 1\nabc\n## Page 2 (OCR)\ndef");
        assert_eq!(p.len(), 2);
        assert_eq!((p[0].n, p[0].text.as_str(), p[0].ocr), (1, "abc", false));
        assert_eq!((p[1].n, p[1].text.as_str(), p[1].ocr), (2, "def", true));
    }

    #[test]
    fn textbook_id_uses_book_number() {
        assert_eq!(doc_id_from("textbooks/g5/si/1677-Grade_5_-_Maths_S_.pdf"), "textbooks-g5-si-1677");
    }

    #[test]
    fn textbook_chapter_files_get_their_own_ids() {
        assert_eq!(doc_id_from("textbooks/g5/ta/1420-10._x.pdf"), "textbooks-g5-ta-1420-10");
        assert_eq!(doc_id_from("textbooks/g5/ta/1420-5.y.pdf"), "textbooks-g5-ta-1420-5");
        assert_eq!(doc_id_from("textbooks/g1/si/1671-islam_gi_S.pdf"), "textbooks-g1-si-1671");
    }

    #[test]
    fn guide_id_uses_stem() {
        assert_eq!(doc_id_from("nie/guide/g1/si/g1_math_tg_t1_sin_26.pdf"), "guide-g1-si-g1-math-tg-t1-sin-26");
        assert_eq!(doc_id_from("nie/reform/pilot-booklet-2024-si.pdf"), "reform-g0-pilot-booklet-2024-si");
    }

    #[test]
    fn parses_catalogue_row() {
        let r = parse_catalogue_row("| guide | 1 | si | ගණිතය (2026) | 107 | 1 | fm-sinhala | nie/guide/g1/si/g1_math_tg_t1_sin_26.pdf |").unwrap();
        assert_eq!((r.kind.as_str(), r.grade, r.lang.as_str(), r.pages, r.framework.as_str()), ("guide", 1, "si", 107, "2026"));
        assert_eq!(r.path, "nie/guide/g1/si/g1_math_tg_t1_sin_26.pdf");
        let old = parse_catalogue_row("| guide | 5 | si | ගණිතය | 95 | 1 | x | nie/guide/g5/si/a.pdf |").unwrap();
        assert_eq!(old.framework, "2020");
        // Grades 3 and 4 follow the NIE edition years of their guides (2018, 2019).
        let g3 = parse_catalogue_row("| textbook | 3 | si | ගණිතය I කොටස | 120 | 11 | x | textbooks/g3/si/1642-a.pdf |").unwrap();
        let g4 = parse_catalogue_row("| guide | 4 | ta | Mathematics (2019) | 200 | 9 | x | nie/guide/g4/ta/b.pdf |").unwrap();
        assert_eq!((g3.framework.as_str(), g4.framework.as_str()), ("2018", "2019"));
        let reform = parse_catalogue_row("| reform | 1-5 | ta | p.pdf | 13 | 23 | x | nie/reform/p.pdf |").unwrap();
        assert_eq!(reform.grade, 0);
        assert!(parse_catalogue_row("|---|---|").is_none());
        assert!(parse_catalogue_row("| Kind | Grade | Lang | Title | Pages | MB | Text | File |").is_none());
    }

    #[test]
    fn chunks_stay_under_limit() {
        let stmts = (0..500).map(|i| format!("INSERT INTO t VALUES ({i}, '{}');", "x".repeat(i % 97)));
        let chunks = sql_chunks(stmts, 2_000);
        assert!(chunks.len() > 1);
        assert!(chunks.iter().all(|c| c.len() <= 2_000));
        assert_eq!(chunks.concat().matches("INSERT").count(), 500);
    }

    #[test]
    fn quotes_sql_strings() {
        assert_eq!(sql_str("it's"), "'it''s'");
    }
}
