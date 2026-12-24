//! Class notices and parent-teacher messages: shared text rules.

pub const TITLE_MAX: usize = 120;
pub const BODY_MAX: usize = 2000;
pub const MESSAGE_MAX: usize = 1000;

/// Trimmed text when it is not empty and at most `max` letters (chars, so Sinhala and Tamil count fairly).
pub fn text(raw: &str, max: usize) -> Option<String> {
    let t = raw.trim();
    (!t.is_empty() && t.chars().count() <= max).then(|| t.to_string())
}

/// Message kinds: an ordinary message, or the teacher's note of a parent meeting.
pub fn kind_ok(kind: &str, from_teacher: bool) -> bool {
    kind == "msg" || (kind == "meeting" && from_teacher)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn trims_and_refuses_empty() {
        assert_eq!(text("  hello ", 10).as_deref(), Some("hello"));
        assert_eq!(text("   ", 10), None);
    }

    #[test]
    fn counts_letters_not_bytes() {
        let si = "ආයුබෝවන්"; // 8 chars, 24 bytes
        assert!(text(si, 8).is_some());
        assert!(text(si, 7).is_none());
    }

    #[test]
    fn only_teachers_write_meeting_notes() {
        assert!(kind_ok("msg", false));
        assert!(kind_ok("meeting", true));
        assert!(!kind_ok("meeting", false));
        assert!(!kind_ok("note", true));
    }
}
