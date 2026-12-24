//! Practice questions cut from past papers: checking a pupil's answer. Multiple choice answers are the 0-based
//! index of the right option; short answers compare after folding case, spaces and punctuation, and a number
//! answer also matches the same number written differently ("12.0", "12").
use crate::ident::search_key;

pub const ROUND: i64 = 10;

pub fn check(kind: &str, answer: &str, given: &str) -> bool {
    let (a, g) = (answer.trim(), given.trim());
    if g.is_empty() {
        return false;
    }
    match kind {
        "mcq" => a.parse::<i64>().ok() == g.parse::<i64>().ok() && a.parse::<i64>().is_ok(),
        _ => {
            let num = |s: &str| s.replace([',', ' '], "").parse::<f64>().ok();
            match (num(a), num(g)) {
                (Some(x), Some(y)) => (x - y).abs() < 1e-9,
                _ => !search_key(a).is_empty() && search_key(a) == search_key(g),
            }
        }
    }
}

/// Questions in a mixed mock exam; a past-paper mock uses every question of that paper.
pub const MOCK_MIXED: i64 = 30;
/// Most questions one mock can hold (the longest papers cut so far have under 100).
pub const MOCK_MAX: usize = 100;

/// Exam time: a minute and a half per question, at least 10 minutes.
pub fn mock_minutes(questions: i64) -> i64 {
    ((questions * 3 + 1) / 2).max(10)
}

/// Marks per unit, weakest first: (unit title, right, total). Questions with no unit count as "".
pub fn by_unit(results: &[(String, bool)]) -> Vec<(String, i64, i64)> {
    let mut m: Vec<(String, i64, i64)> = vec![];
    for (u, ok) in results {
        match m.iter_mut().find(|x| &x.0 == u) {
            Some(x) => { x.1 += *ok as i64; x.2 += 1; }
            None => m.push((u.clone(), *ok as i64, 1)),
        }
    }
    m.sort_by(|a, b| (a.1 * b.2).cmp(&(b.1 * a.2)).then(b.2.cmp(&a.2)));
    m
}

/// Days in a row (ending today or yesterday) with at least one answer. `days` are day numbers in any order.
pub fn streak(days: &[i64], today: i64) -> i64 {
    let set: std::collections::HashSet<i64> = days.iter().copied().collect();
    let mut d = if set.contains(&today) { today } else { today - 1 };
    let mut n = 0;
    while set.contains(&d) {
        n += 1;
        d -= 1;
    }
    n
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mock_time_is_ninety_seconds_a_question_with_a_floor() {
        assert_eq!(mock_minutes(40), 60);
        assert_eq!(mock_minutes(3), 10);
        assert_eq!(mock_minutes(25), 38);
    }

    #[test]
    fn units_are_listed_weakest_first() {
        let r = vec![("A".into(), true), ("B".into(), false), ("A".into(), true), ("B".into(), true), ("C".into(), false)];
        assert_eq!(by_unit(&r), vec![("C".into(), 0, 1), ("B".into(), 1, 2), ("A".into(), 2, 2)]);
    }

    #[test]
    fn streak_counts_days_in_a_row_up_to_today_or_yesterday() {
        assert_eq!(streak(&[10, 9, 8, 5], 10), 3);
        assert_eq!(streak(&[9, 8], 10), 2);
        assert_eq!(streak(&[8, 7], 10), 0);
        assert_eq!(streak(&[], 10), 0);
        assert_eq!(streak(&[10, 10, 9], 10), 2);
    }

    #[test]
    fn mcq_matches_the_index_only() {
        assert!(check("mcq", "2", "2"));
        assert!(!check("mcq", "2", "1"));
        assert!(!check("mcq", "2", ""));
        assert!(!check("mcq", "x", "x"));
    }

    #[test]
    fn short_answers_fold_case_spaces_and_numbers() {
        assert!(check("short", "Colombo", "  colombo. "));
        assert!(check("short", "1,250", "1250"));
        assert!(check("short", "12", "12.0"));
        assert!(check("short", "සිංහල", "සිංහල"));
        assert!(!check("short", "Kandy", "Galle"));
        assert!(!check("short", "Kandy", " "));
    }
}
