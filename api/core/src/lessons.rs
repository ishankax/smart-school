//! Lessons per syllabus unit: an intro and a full lesson in each language, each with an optional YouTube video
//! and a text lesson. Shared by every school, so only reviewers and platform admins approve them.
use crate::can::{Actor, Role};

pub const KINDS: [&str; 5] = ["intro", "full", "practical", "activity", "lab"];
pub const MAX_BODY: usize = 20_000;

/// The 11-character video id from a YouTube link (watch, youtu.be, embed, shorts, live) or a bare id.
pub fn youtube_id(input: &str) -> Option<String> {
    let t = input.trim();
    let ok = |id: &str| (id.len() == 11 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')).then(|| id.to_string());
    if let Some(id) = ok(t) {
        return Some(id);
    }
    let rest = t.strip_prefix("https://").or_else(|| t.strip_prefix("http://")).unwrap_or(t);
    let (host, path) = rest.split_once('/').unwrap_or((rest, ""));
    let host = host.trim_start_matches("www.").trim_start_matches("m.");
    let first = |p: &str| p.split(['?', '&', '#', '/']).next().unwrap_or("").to_string();
    match host {
        "youtu.be" => ok(&first(path)),
        "youtube.com" | "youtube-nocookie.com" => {
            if let Some(q) = path.strip_prefix("watch?").or_else(|| path.split_once("?").filter(|(p, _)| *p == "watch").map(|(_, q)| q)) {
                q.split('&').find_map(|kv| kv.strip_prefix("v=")).and_then(|v| ok(&first(v)))
            } else {
                ["embed/", "shorts/", "live/", "v/"].iter().find_map(|p| path.strip_prefix(p)).and_then(|v| ok(&first(v)))
            }
        }
        _ => None,
    }
}

fn has(a: &Actor, roles: &[Role]) -> bool {
    a.platform_admin || a.memberships.iter().any(|m| m.active && roles.contains(&m.role))
}
/// Teachers, reviewers and platform admins may save lesson drafts.
pub fn can_write(a: &Actor) -> bool {
    has(a, &[Role::Teacher, Role::Reviewer])
}
/// Only reviewers and platform admins make a lesson visible to children.
pub fn can_approve(a: &Actor) -> bool {
    has(a, &[Role::Reviewer])
}
/// The review state to store: a writer who cannot approve always leaves a draft.
pub fn review_after_save(a: &Actor, wanted: Option<&str>, current: Option<&str>) -> &'static str {
    match (can_approve(a), wanted.or(current)) {
        (true, Some("approved")) => "approved",
        _ => "draft",
    }
}
/// Children see approved lessons only, unless the platform setting allows drafts.
pub fn visible(review: &str, child: bool, children_see_unapproved: bool) -> bool {
    review == "approved" || !child || children_see_unapproved
}
/// Owner (13 Dec 2026): "children can see but need to review". Drafts of practicals, activities and lab packs show
/// to children while teachers and reviewers still approve them; intro and full lessons follow `visible`.
pub fn visible_kind(kind: &str, review: &str, child: bool, children_see_unapproved: bool) -> bool {
    matches!(kind, "practical" | "activity" | "lab") || visible(review, child, children_see_unapproved)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::can::{Membership, Scope};
    #[test]
    fn hands_on_drafts_show_to_children() {
        for k in ["practical", "activity", "lab"] {
            assert!(visible_kind(k, "draft", true, false), "{k}");
        }
        for k in ["intro", "full"] {
            assert!(!visible_kind(k, "draft", true, false), "{k}");
        }
        assert!(visible_kind("intro", "draft", true, true));
        assert!(visible_kind("intro", "approved", true, false));
    }

    fn actor(role: Option<Role>, platform: bool) -> Actor {
        Actor { id: 5, platform_admin: platform, memberships: role.map(|r| vec![Membership { org_id: 11, role: r, scope: Scope::School, active: true }]).unwrap_or_default() }
    }

    #[test]
    fn youtube_links_in_every_common_shape_give_the_video_id() {
        let id = Some("dQw4w9WgXcQ".to_string());
        for u in ["dQw4w9WgXcQ", "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://youtube.com/watch?feature=share&v=dQw4w9WgXcQ&t=10",
                  "https://youtu.be/dQw4w9WgXcQ?si=abc", "https://www.youtube.com/embed/dQw4w9WgXcQ", "https://m.youtube.com/shorts/dQw4w9WgXcQ",
                  "youtube.com/live/dQw4w9WgXcQ", " https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ "] {
            assert_eq!(youtube_id(u), id, "{u}");
        }
    }

    #[test]
    fn other_sites_and_broken_ids_are_refused() {
        for u in ["", "https://vimeo.com/123456789", "https://evil.com/watch?v=dQw4w9WgXcQ", "https://youtu.be/short", "dQw4w9WgXc<", "https://youtube.com/watch?v=dQw4w9WgXcQ\"><script>"] {
            assert_eq!(youtube_id(u), None, "{u}");
        }
    }

    #[test]
    fn teachers_draft_reviewers_approve_parents_do_neither() {
        let (t, r, p, pa) = (actor(Some(Role::Teacher), false), actor(Some(Role::Reviewer), false), actor(Some(Role::Parent), false), actor(None, true));
        assert!(can_write(&t) && can_write(&r) && can_write(&pa) && !can_write(&p));
        assert!(!can_approve(&t) && can_approve(&r) && can_approve(&pa));
        assert_eq!(review_after_save(&t, Some("approved"), None), "draft");
        assert_eq!(review_after_save(&t, None, Some("approved")), "draft", "a teacher's edit sends an approved lesson back to draft");
        assert_eq!(review_after_save(&r, None, Some("approved")), "approved");
        assert_eq!(review_after_save(&r, Some("draft"), Some("approved")), "draft");
    }

    #[test]
    fn children_see_only_approved_unless_allowed() {
        assert!(visible("approved", true, false) && !visible("draft", true, false));
        assert!(visible("draft", false, false) && visible("draft", true, true));
    }
}

/// Lines pasted by an admin after uploading lesson videos: the render manifest ("file,unit,kind,lang,title,url") or
/// short "unit,kind,lang,url". Returns (unit, kind, lang, youtube id) for good lines and the 1-based numbers of bad ones;
/// a header line and lines with no link yet are skipped.
pub fn video_lines(text: &str) -> (Vec<(String, String, String, String)>, Vec<usize>) {
    let (mut good, mut bad) = (vec![], vec![]);
    for (i, line) in text.lines().enumerate() {
        let f: Vec<&str> = line.split(',').map(|x| x.trim().trim_matches('"')).collect();
        let Some(k) = (1..f.len().saturating_sub(1)).find(|&k| matches!(f[k], "intro" | "full") && matches!(f[k + 1], "si" | "en" | "ta")) else {
            if !line.trim().is_empty() && !line.contains("youtube_url") { bad.push(i + 1); }
            continue;
        };
        let url = if f.len() > k + 2 { f[f.len() - 1] } else { "" };
        if url.is_empty() { continue; }
        match youtube_id(url) {
            Some(id) if !f[k - 1].is_empty() => good.push((f[k - 1].to_string(), f[k].to_string(), f[k + 1].to_string(), id)),
            _ => bad.push(i + 1),
        }
    }
    (good, bad)
}

#[cfg(test)]
mod video_line_tests {
    use super::*;

    #[test]
    fn reads_manifest_and_short_lines_and_flags_bad_ones() {
        let text = "file,unit,kind,lang,youtube_title,youtube_url\n\
si/g1/u1-intro.mp4,g1-x-si-u1,intro,si,Title | x,https://youtu.be/dQw4w9WgXcQ\n\
g1-x-si-u1,full,si,https://www.youtube.com/watch?v=abcdefghijk\n\
si/g1/u2-intro.mp4,g1-x-si-u2,intro,si,Title,\n\
g1-x-si-u3,full,si,not a link\n\
rubbish line";
        let (good, bad) = video_lines(text);
        assert_eq!(good, vec![
            ("g1-x-si-u1".into(), "intro".into(), "si".into(), "dQw4w9WgXcQ".into()),
            ("g1-x-si-u1".into(), "full".into(), "si".into(), "abcdefghijk".into()),
        ]);
        assert_eq!(bad, vec![5, 6]);
    }
}
