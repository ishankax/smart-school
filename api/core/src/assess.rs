//! Assessment rules: which Essential Learning Competency stage a grade belongs to, and valid marks.

/// NIE major stages: Grades 1-2 are stage 1, Grades 3-4 stage 2, Grade 5 stage 3; 0 for anything else.
pub fn stage_of(grade: i64) -> u8 {
    match grade {
        1 | 2 => 1,
        3 | 4 => 2,
        5 => 3,
        _ => 0,
    }
}

pub fn valid_mark(mark: i64) -> bool {
    (0..=100).contains(&mark)
}

pub const LEVELS: [&str; 3] = ["far", "near", "proficient"];

/// Subjects on the primary report card, in report order.
pub const REPORT_SUBJECTS: [&str; 6] = ["mother-tongue", "mathematics", "environment", "english", "second-language", "religion"];

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stages_follow_nie_key_stages() {
        assert_eq!([1, 2, 3, 4, 5].map(stage_of), [1, 1, 2, 2, 3]);
        assert_eq!(stage_of(0), 0);
        assert_eq!(stage_of(6), 0);
    }

    #[test]
    fn marks_are_0_to_100() {
        assert!(valid_mark(0) && valid_mark(100) && valid_mark(57));
        assert!(!valid_mark(-1) && !valid_mark(101));
    }
}
