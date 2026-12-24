//! Syllabus units from the document summaries, and the guide pages each unit covers.
use crate::ident::search_key;

/// Maps a free-text subject from a summary to a short id. Only the first four words count, because
/// descriptions often mention other subjects later ("... also introduces mathematics").
pub fn canonical_subject(raw: &str) -> &'static str {
    let words: Vec<String> = raw.to_lowercase().split(|c: char| !c.is_ascii_alphanumeric()).filter(|w| !w.is_empty()).take(4).map(String::from).collect();
    let table: [(&[&str], &str); 10] = [
        (&["multi", "cross", "four", "subjects", "not"], "general"),
        (&["math"], "mathematics"),
        (&["buddh"], "buddhism"),
        (&["catholic"], "catholicism"),
        (&["christian"], "christianity"),
        (&["islam"], "islam"),
        (&["saiva", "hindu"], "saivism"),
        (&["english"], "english"),
        (&["mother", "sinhala", "tamil"], "mother-tongue"),
        (&["environment"], "environment"),
    ];
    table.iter().find(|(keys, _)| keys.iter().any(|k| words.iter().any(|w| w.starts_with(k)))).map_or("general", |(_, v)| v)
}

#[derive(Debug, Clone, PartialEq, serde::Serialize, serde::Deserialize)]
pub struct UnitDraft { pub term: u8, pub ord: u32, pub title: String, pub title_en: String }

/// A heading line: `#...`, `**...`, or a numbered bold heading like `2. **Units**`.
fn is_heading(line: &str) -> bool {
    let numbered_bold = line.split_once(". ").is_some_and(|(n, r)| {
        !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit()) && r.starts_with("**") && r.trim_end().ends_with("**") && r.matches("**").count() == 2
    });
    line.starts_with('#') || line.starts_with("**") || numbered_bold
}

fn opens_unit_list(line: &str) -> bool {
    let lower = line.to_lowercase();
    is_heading(line) && !line.contains(":**") && ["units", "lessons", "themes"].iter().any(|k| lower.contains(k))
}

/// Splits `English (local (nested)): notes` into (local, English). The local title is the first bracket
/// group with non-ASCII text; without one, the English text is used for both.
fn split_titles(rest: &str) -> (String, String) {
    let chars: Vec<(usize, char)> = rest.char_indices().collect();
    let mut i = 0;
    while i < chars.len() {
        if chars[i].1 == '(' {
            let (start, mut depth, mut j) = (chars[i].0, 0i32, i);
            while j < chars.len() {
                match chars[j].1 {
                    '(' => depth += 1,
                    ')' => {
                        depth -= 1;
                        if depth == 0 {
                            break;
                        }
                    }
                    _ => {}
                }
                j += 1;
            }
            if j >= chars.len() {
                break;
            }
            let inner = &rest[start + 1..chars[j].0];
            if inner.chars().any(|c| !c.is_ascii()) {
                let en = rest[..start].replace("**", "").trim().trim_end_matches(':').trim().to_string();
                return (inner.trim().to_string(), en);
            }
            i = j;
        }
        i += 1;
    }
    let en = rest.split(':').next().unwrap_or(rest).trim().to_string();
    (en.clone(), en)
}

/// Reads the "units/lessons in order" section of one SUMMARIES.md entry.
pub fn parse_unit_list(md: &str) -> Vec<UnitDraft> {
    let mut out = Vec::new();
    let (mut inside, mut term, mut numbered) = (false, 0u8, false);
    for raw in md.lines() {
        let line = raw.trim();
        let lower = line.to_lowercase();
        if !inside {
            inside = opens_unit_list(line);
            continue;
        }
        if is_heading(line) && !lower.contains("term") {
            if out.is_empty() {
                continue;
            }
            break;
        }
        let bare = lower.trim_matches(|c| c == '#' || c == '*' || c == ' ');
        if let Some(t) = bare.strip_prefix("term ") {
            term = t.trim_end_matches(':').trim().parse().unwrap_or(term);
            continue;
        }
        let rest = match line.split_once(". ") {
            Some((num, rest)) if !num.is_empty() && num.bytes().all(|b| b.is_ascii_digit()) => {
                numbered = true;
                rest
            }
            // Bullet units (only in lists without numbered units) must carry a local title in brackets.
            _ => match line.strip_prefix("- ") {
                Some(rest) if !numbered && rest.contains('(') && rest.chars().any(|c| !c.is_ascii()) => rest,
                _ => continue,
            },
        };
        let (title, title_en) = split_titles(rest);
        out.push(UnitDraft { term, ord: out.len() as u32 + 1, title, title_en });
    }
    out
}

/// (unit id, local title) in order + (page n, text) in order -> (unit id, from, to). A unit starts at the first page
/// after the previous matched start that contains its title (by search_key); it ends before the next start.
pub fn match_unit_pages(units: &[(i64, String)], pages: &[(u32, String)]) -> Vec<(i64, u32, u32)> {
    let keys: Vec<String> = pages.iter().map(|(_, t)| search_key(t)).collect();
    let mut starts: Vec<(i64, usize)> = Vec::new();
    let mut after = 0usize;
    for (id, title) in units {
        let k = search_key(title);
        if k.is_empty() {
            continue;
        }
        let from = if starts.is_empty() { 0 } else { after + 1 };
        if let Some(i) = (from..pages.len()).find(|&i| keys[i].contains(&k)) {
            starts.push((*id, i));
            after = i;
        }
    }
    let last = pages.last().map_or(0, |p| p.0);
    starts
        .iter()
        .enumerate()
        .map(|(j, (id, i))| {
            let to = starts.get(j + 1).map_or(last, |(_, next)| pages[next - 1].0);
            (*id, pages[*i].0, to)
        })
        .collect()
}

/// One syllabus row as the curriculum tree sees it; `units` is its unit count.
#[derive(Debug, Clone, PartialEq)]
pub struct SyllabusRow { pub id: String, pub subject: String, pub status: String, pub units: usize }

/// One syllabus per subject: current over upcoming over legacy, then more units, then the lower id.
/// Rows keep their input order.
pub fn pick_syllabi(rows: Vec<SyllabusRow>) -> Vec<SyllabusRow> {
    let rank = |s: &str| match s { "current" => 0, "upcoming" => 1, _ => 2 };
    let better = |a: &SyllabusRow, b: &SyllabusRow| (rank(&a.status), std::cmp::Reverse(a.units), &a.id) < (rank(&b.status), std::cmp::Reverse(b.units), &b.id);
    rows.iter().filter(|r| !rows.iter().any(|o| o.subject == r.subject && better(o, r))).cloned().collect()
}

#[cfg(test)]
mod tests {
    fn row(id: &str, subject: &str, status: &str, units: usize) -> SyllabusRow {
        SyllabusRow { id: id.into(), subject: subject.into(), status: status.into(), units }
    }

    #[test]
    fn picks_one_syllabus_per_subject() {
        let g5 = vec![row("g5-buddhism-si-2020", "buddhism", "current", 20), row("g5-mathematics-si-2020", "mathematics", "legacy", 31), row("g5-mathematics-si-2020-2", "mathematics", "current", 36)];
        let ids: Vec<String> = pick_syllabi(g5).into_iter().map(|r| r.id).collect();
        assert_eq!(ids, ["g5-buddhism-si-2020", "g5-mathematics-si-2020-2"]);
        // all-legacy subjects (Grade 1 2016) keep one each, the one with more units
        let g1 = vec![row("g1-general-si-2016", "general", "legacy", 3), row("g1-general-si-2016-2", "general", "legacy", 48), row("g1-mathematics-si-2016", "mathematics", "legacy", 33)];
        let ids: Vec<String> = pick_syllabi(g1).into_iter().map(|r| r.id).collect();
        assert_eq!(ids, ["g1-general-si-2016-2", "g1-mathematics-si-2016"]);
    }

    use super::*;

    #[test]
    fn grade1_maths_2026_units() {
        let u = parse_unit_list(include_str!("../tests/data/g1-math.md"));
        assert_eq!(u.len(), 26);
        assert_eq!(u.iter().filter(|x| x.term == 1).count(), 8);
        assert!(u[0].title.starts_with("පූර්ව ගණිත සංකල්ප"), "{}", u[0].title);
        assert_eq!(u[8].title, "සංඛ්‍යා භාවිතය (1 සිට 9 තෙක් සංඛ්‍යා)");
        assert_eq!(u[0].title_en, "Pre-number concept: sorting by one attribute");
        assert_eq!((u[25].term, u[25].ord), (3, 26));
    }

    #[test]
    fn grade5_maths_units() {
        let u = parse_unit_list(include_str!("../tests/data/g5-math.md"));
        assert!(u.len() >= 24);
        let v = u.iter().find(|x| x.ord == 13).unwrap();
        assert_eq!((v.term, v.title.as_str()), (2, "පරිමාව හා ධාරිතාව - 1"));
    }

    #[test]
    fn bullet_and_numbered_heading_formats() {
        let md = "- **Subject:** Mother tongue, units listed below\n## 2. Units and lessons\n\nIntro (හැඳින්වීම).\n\n**Term 1**\n- Listening (ශ්‍රවණ කුසලතා): activity 1.\n- Visual (දෘෂ්ටි කුසලතා): activity 2.\n**Term 2**\n- Songs (සරල ළමා ගීත): activity 13.\n\n## 3. Competencies\n1. Not a unit (නැත)";
        let u = parse_unit_list(md);
        assert_eq!(u.len(), 3, "{u:?}");
        assert_eq!((u[2].term, u[2].ord, u[2].title.as_str()), (2, 3, "සරල ළමා ගීත"));
        let md2 = "2. **Units and lessons**\n\n   Term 1\n   1. Addition 1 (எண்களைக் கூட்டல் - 1)\n   2. Zero (பூச்சியம்)\n\n3. **Competencies**\n   1. Other (வேறு)";
        let u2 = parse_unit_list(md2);
        assert_eq!(u2.len(), 2, "{u2:?}");
        let md3 = "## 1. Themes in order (Grade 1)\n\n1. Our School (අපේ පාසල)\n2. Our Home (අපේ ගෙදර)\n3. Plants (ශාක)\n## 2. Next";
        assert_eq!(parse_unit_list(md3)[1].title, "අපේ ගෙදර");
        let md4 = "## 1. Units and lessons\n1. **The greatness of the Buddha** (බුදුරජාණන් වහන්සේ)\n   - 1.1 Wesak (වෙසක්)\n2. **Jataka** (ජාතක කතා)\n- Aims (අරමුණු)\n## 2. Next";
        let u4 = parse_unit_list(md4);
        assert_eq!(u4.len(), 2, "{u4:?}");
        assert_eq!((u4[0].title_en.as_str(), u4[1].title.as_str()), ("The greatness of the Buddha", "ජාතක කතා"));
    }

    #[test]
    fn canonical_subjects() {
        assert_eq!(canonical_subject("Mathematics (ගණිතය)"), "mathematics");
        assert_eq!(canonical_subject("Catholicism, under the Religion and Moral Education syllabus"), "catholicism");
        assert_eq!(canonical_subject("Tamil mother tongue and environment-based activities; the guide also introduces mathematics"), "mother-tongue");
        assert_eq!(canonical_subject("Multi-subject guide: mother tongue"), "general");
        assert_eq!(canonical_subject("Saiva Neri, covered under religion"), "saivism");
        assert_eq!(canonical_subject("Oral English (listening and speaking)"), "english");
        assert_eq!(canonical_subject("Something else"), "general");
    }

    #[test]
    fn matches_unit_pages_in_order() {
        let units = vec![(1, "එකතු කිරීම".to_string()), (2, "නොමැති පාඩම".to_string()), (3, "අඩු කිරීම".to_string())];
        let pages = vec![(1, "පෙරවදන".to_string()), (2, "1. එකතු කිරීම ක්‍රියාකාරකම".to_string()), (3, "එකතු කිරීම\nඅඩු කිරීම".to_string()), (4, "අඩු කිරීම 2".to_string()), (5, "අවසානය".to_string())];
        assert_eq!(match_unit_pages(&units, &pages), vec![(1, 2, 2), (3, 3, 5)]);
    }
}
