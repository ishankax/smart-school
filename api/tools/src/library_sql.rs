//! `tools library-sql <eschool-dir> <out-dir> [<existing-ids.txt>]`: CATALOGUE.md + text/unicode/**.md to D1 import files.
use lms_core::ident::search_key;
use lms_core::library::{doc_id_from, parse_catalogue_row, split_pages, sql_chunks, sql_str};
use std::{collections::HashSet, fs, path::Path};

pub const MAX_FILE: usize = 900_000;

/// Ids in `existing` (already in the live D1) are left out, so a re-import never replaces live rows.
pub fn keep(id: &str, existing: &HashSet<String>) -> bool {
    !existing.contains(id)
}

pub fn run(src: &Path, out: &Path, existing: &HashSet<String>) -> Result<(), String> {
    let cat = fs::read_to_string(src.join("CATALOGUE.md")).map_err(|e| format!("CATALOGUE.md: {e}"))?;
    let mut stmts = Vec::new();
    let (mut docs, mut pages, mut skipped) = (0, 0, 0);
    for row in cat.lines().filter_map(parse_catalogue_row) {
        let md_path = src.join("text/unicode").join(row.path.trim_end_matches(".pdf").to_string() + ".md");
        let Ok(md) = fs::read_to_string(&md_path) else {
            skipped += 1;
            continue;
        };
        let id = doc_id_from(&row.path);
        if !keep(&id, existing) {
            continue;
        }
        let split = split_pages(&md);
        stmts.push(format!(
            "INSERT OR REPLACE INTO documents (id, kind, grade, lang, framework, title, pages, src_key, status, created_at) VALUES ({}, {}, {}, {}, {}, {}, {}, {}, 'ready', unixepoch());",
            sql_str(&id), sql_str(&row.kind), row.grade, sql_str(&row.lang), sql_str(&row.framework), sql_str(&row.title), row.pages, sql_str(&format!("src/{}", row.path))
        ));
        stmts.push(format!("DELETE FROM doc_pages WHERE doc_id = {};", sql_str(&id)));
        for p in split {
            stmts.push(format!(
                "INSERT INTO doc_pages (doc_id, n, text, search, ocr, has_image) VALUES ({}, {}, {}, {}, {}, 0);",
                sql_str(&id), p.n, sql_str(&p.text), sql_str(&search_key(&p.text)), p.ocr as u8
            ));
            pages += 1;
        }
        docs += 1;
    }
    fs::create_dir_all(out).map_err(|e| e.to_string())?;
    for (i, chunk) in sql_chunks(stmts.into_iter(), MAX_FILE).iter().enumerate() {
        fs::write(out.join(format!("{:03}.sql", i + 1)), chunk).map_err(|e| e.to_string())?;
    }
    eprintln!("library-sql: {docs} documents, {pages} pages, {skipped} catalogue rows without text");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn skips_existing_documents() {
        let dir = std::env::temp_dir().join(format!("libsql-{}", std::process::id()));
        let (a, b) = ("textbooks/g3/si/1642-a.pdf", "textbooks/g3/si/1676-b.pdf");
        fs::create_dir_all(dir.join("text/unicode/textbooks/g3/si")).unwrap();
        fs::write(dir.join("CATALOGUE.md"), format!("| textbook | 3 | si | A | 1 | 1 | x | {a} |\n| textbook | 3 | si | B | 1 | 1 | x | {b} |\n")).unwrap();
        for p in [a, b] {
            fs::write(dir.join("text/unicode").join(p.replace(".pdf", ".md")), "## Page 1\nගණිතය\n").unwrap();
        }
        let existing = HashSet::from([doc_id_from(a)]);
        run(&dir, &dir.join("out"), &existing).unwrap();
        let sql = fs::read_to_string(dir.join("out/001.sql")).unwrap();
        assert!(sql.contains(&doc_id_from(b)) && !sql.contains(&doc_id_from(a)));
        fs::remove_dir_all(&dir).unwrap();
    }
}
