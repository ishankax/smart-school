//! Rules for children's accounts.
use crate::ident::{norm_text, pin_problem};

pub const CHILDREN_PER_CREATOR_PER_DAY: i64 = 10;

pub fn validate_child(name: &str, grade: u8, lang: &str, pin: &str) -> Option<&'static str> {
    let n = norm_text(name).chars().count();
    if n == 0 || n > 80 {
        return Some("Enter the child's name (up to 80 characters).");
    }
    if !(1..=13).contains(&grade) {
        return Some("Grade must be 1 to 13.");
    }
    if !matches!(lang, "si" | "en" | "ta") {
        return Some("Choose Sinhala, English or Tamil.");
    }
    pin_problem(pin)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sinhala_child_is_valid() {
        assert_eq!(validate_child("නිමල්", 5, "si", "1234"), None);
    }

    #[test]
    fn grades_one_to_thirteen_only() {
        assert!(validate_child("Nimal", 13, "en", "1234").is_none());
        assert!(validate_child("Nimal", 14, "en", "1234").is_some() && validate_child("Nimal", 0, "en", "1234").is_some());
    }

    #[test]
    fn short_pin_is_rejected() {
        assert!(validate_child("Nimal", 3, "en", "12").is_some());
        assert!(validate_child("  ", 3, "en", "1234").is_some());
        assert!(validate_child("Nimal", 3, "fr", "1234").is_some());
    }
}
