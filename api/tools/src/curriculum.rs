//! `tools curriculum <SUMMARIES.md> <unicode-dir> <out-dir>`: syllabus JSON drafts (one per guide) and curriculum.sql.
//! Existing JSON files are kept (they hold hand fixes); set FORCE=1 to rebuild them. The SQL is always built from the JSON.
use lms_core::curriculum::{canonical_subject, match_unit_pages, parse_unit_list};
use lms_core::library::{doc_id_from, parse_catalogue_row, split_pages, sql_str};
use serde::{Deserialize, Serialize};
use std::{collections::{HashMap, HashSet}, fs, path::Path};

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Unit {
    pub ord: u32,
    pub term: u8,
    pub title: String,
    pub title_en: String,
    pub from: Option<u32>,
    pub to: Option<u32>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub check: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub note: Option<String>,
    /// Document the pages are in, when not the syllabus guide (e.g. revision lessons only in the textbook).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub doc: Option<String>,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Syllabus {
    pub id: String,
    pub grade: u8,
    pub subject: String,
    pub lang: String,
    pub framework: String,
    pub status: String,
    pub guide_doc_id: String,
    #[serde(default)]
    pub textbook_doc_ids: Vec<String>,
    pub units: Vec<Unit>,
}

/// Framework each grade follows today (same defaults as the curriculum.framework.g<N> settings).
fn current_framework(grade: u8) -> &'static str {
    match grade {
        1 => "2026",
        3 => "2018",
        4 => "2019",
        5 => "2020",
        _ => "2016",
    }
}

fn subject_of(entry: &str) -> Option<String> {
    if let Some(line) = entry.lines().find(|l| l.contains("**Subject:**")) {
        return Some(canonical_subject(line.split("**Subject:**").nth(1)?).to_string());
    }
    // No Subject line: the first header line that names a known subject.
    let head = entry.lines().filter(|l| !l.trim().is_empty()).take(15);
    Some(head.map(|l| canonical_subject(l.trim_start_matches(|c: char| !c.is_alphanumeric()).trim_start_matches("Grade ").trim_start_matches(|c: char| c.is_ascii_digit() || c == ',' || c == ' '))).find(|s| *s != "general").unwrap_or("general").to_string())
}

pub fn run(summaries: &Path, unicode: &Path, out: &Path, existing: &HashSet<String>) -> Result<(), String> {
    let text = fs::read_to_string(summaries).map_err(|e| format!("{}: {e}", summaries.display()))?;
    let cat_path = summaries.with_file_name("CATALOGUE.md");
    let cat = fs::read_to_string(&cat_path).map_err(|e| format!("{}: {e}", cat_path.display()))?;
    let rows: HashMap<String, _> = cat.lines().filter_map(parse_catalogue_row).map(|r| (r.path.trim_end_matches(".pdf").to_string(), r)).collect();
    fs::create_dir_all(out).map_err(|e| e.to_string())?;
    let force = std::env::var("FORCE").as_deref() == Ok("1");
    let mut made: HashMap<String, usize> = HashMap::new();
    for part in text.split("<!-- ").skip(1) {
        let Some((path, entry)) = part.split_once(" -->") else { continue };
        let path = path.trim().trim_end_matches(".md");
        let Some(row) = rows.get(path).filter(|r| r.kind == "guide" && (1..=5).contains(&r.grade)) else { continue };
        let units = parse_unit_list(entry);
        let Some(subject) = subject_of(entry).filter(|_| units.len() >= 3) else { continue };
        let base = format!("g{}-{subject}-{}-{}", row.grade, row.lang, row.framework);
        // Two guides can share grade, subject, language and year (e.g. general guides): number the later ones.
        let seen = made.entry(base.clone()).or_insert(0);
        *seen += 1;
        let id = if *seen == 1 { base } else { format!("{base}-{seen}") };
        let file = out.join(format!("{id}.json"));
        if file.exists() && !force {
            continue;
        }
        let md = fs::read_to_string(unicode.join(format!("{path}.md"))).unwrap_or_default();
        let pages: Vec<(u32, String)> = split_pages(&md).into_iter().map(|p| (p.n, p.text)).collect();
        let keyed: Vec<(i64, String)> = units.iter().map(|u| (u.ord as i64, u.title.clone())).collect();
        let ranges: HashMap<i64, (u32, u32)> = match_unit_pages(&keyed, &pages).into_iter().map(|(o, f, t)| (o, (f, t))).collect();
        let cur = current_framework(row.grade);
        let status = if row.framework == cur { "current" } else if row.framework.as_str() > cur { "upcoming" } else { "legacy" };
        let syl = Syllabus {
            id: id.clone(),
            grade: row.grade,
            subject,
            lang: row.lang.clone(),
            framework: row.framework.clone(),
            status: status.into(),
            guide_doc_id: doc_id_from(&format!("{path}.pdf")),
            textbook_doc_ids: vec![],
            units: units
                .into_iter()
                .map(|u| {
                    let r = ranges.get(&(u.ord as i64));
                    Unit { ord: u.ord, term: u.term, title: u.title, title_en: u.title_en, from: r.map(|r| r.0), to: r.map(|r| r.1), check: r.is_none(), note: r.is_none().then(|| "Title not found in the guide's converted text; pages not set.".into()), doc: None }
                })
                .collect(),
        };
        fs::write(&file, serde_json::to_string_pretty(&syl).unwrap() + "\n").map_err(|e| e.to_string())?;
    }
    write_sql(out, existing)
}

/// Syllabi in `existing` (already live) are left out, so a re-import never wipes reviewed units.
fn write_sql(out: &Path, existing: &HashSet<String>) -> Result<(), String> {
    let mut files: Vec<_> = fs::read_dir(out).map_err(|e| e.to_string())?.filter_map(|e| e.ok()).map(|e| e.path()).filter(|p| p.extension().is_some_and(|x| x == "json")).collect();
    files.sort();
    let (mut sql, mut n_units, mut flagged) = (String::new(), 0, 0);
    for f in &files {
        let s: Syllabus = serde_json::from_str(&fs::read_to_string(f).map_err(|e| e.to_string())?).map_err(|e| format!("{}: {e}", f.display()))?;
        if existing.contains(&s.id) {
            continue;
        }
        sql += &format!(
            "INSERT OR REPLACE INTO syllabi (id, grade, subject, lang, framework, status, guide_doc_id, textbook_doc_ids) VALUES ({}, {}, {}, {}, {}, {}, {}, {});\n",
            sql_str(&s.id), s.grade, sql_str(&s.subject), sql_str(&s.lang), sql_str(&s.framework), sql_str(&s.status), sql_str(&s.guide_doc_id), sql_str(&serde_json::to_string(&s.textbook_doc_ids).unwrap())
        );
        sql += &format!("DELETE FROM unit_pages WHERE unit_id IN (SELECT id FROM units WHERE syllabus_id = {0});\nDELETE FROM units WHERE syllabus_id = {0};\n", sql_str(&s.id));
        for u in &s.units {
            let uid = format!("{}-u{}", s.id, u.ord);
            sql += &format!(
                "INSERT INTO units (id, syllabus_id, term, ord, title, title_en, review) VALUES ({}, {}, {}, {}, {}, {}, 'draft');\n",
                sql_str(&uid), sql_str(&s.id), u.term, u.ord, sql_str(&u.title), sql_str(&u.title_en)
            );
            if let (Some(a), Some(b)) = (u.from, u.to) {
                sql += &format!("INSERT INTO unit_pages (unit_id, doc_id, from_n, to_n) VALUES ({}, {}, {a}, {b});\n", sql_str(&uid), sql_str(u.doc.as_deref().unwrap_or(&s.guide_doc_id)));
            }
            n_units += 1;
            flagged += u.check as usize;
        }
    }
    fs::write(out.join("curriculum.sql"), sql).map_err(|e| e.to_string())?;
    eprintln!("curriculum: {} syllabi, {n_units} units, {flagged} flagged for checking", files.len());
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sql_leaves_out_existing_syllabi_and_g3_g4_are_current() {
        let dir = std::env::temp_dir().join(format!("cursql-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        for id in ["g3-mathematics-si-2018", "g5-mathematics-si-2020"] {
            fs::write(dir.join(format!("{id}.json")), format!(r#"{{"id":"{id}","grade":3,"subject":"mathematics","lang":"si","framework":"2018","status":"current","guideDocId":"x","textbookDocIds":[],"units":[{{"ord":1,"term":1,"title":"a","titleEn":"a","from":1,"to":2}},{{"ord":2,"term":1,"title":"r","titleEn":"r","from":66,"to":67,"doc":"textbook-g3-si-1642"}}]}}"#)).unwrap();
        }
        write_sql(&dir, &HashSet::from(["g5-mathematics-si-2020".to_string()])).unwrap();
        let sql = fs::read_to_string(dir.join("curriculum.sql")).unwrap();
        assert!(sql.contains("g3-mathematics-si-2018") && !sql.contains("g5-mathematics-si-2020"));
        // a unit may point at another document (revision lessons live only in the textbook)
        assert!(sql.contains("'g3-mathematics-si-2018-u2', 'textbook-g3-si-1642', 66, 67"));
        assert_eq!((current_framework(3), current_framework(4)), ("2018", "2019"));
        fs::remove_dir_all(&dir).unwrap();
    }
}
