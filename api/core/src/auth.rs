//! Sign-in rules that do not touch the database.
use crate::ident::{norm_email, normalize_phone};

pub const SESSION_DAYS: i64 = 60;
pub const LOCK_AFTER: i64 = 10;
pub const LOCK_MINUTES: i64 = 15;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Ident { Phone(String), Email(String), Username(String) }

/// One sign-in field: a phone in any format, an email, or a child's username.
pub fn pick_identifier(s: &str) -> Ident {
    let t = s.trim();
    if t.contains('@') {
        return Ident::Email(norm_email(t).unwrap_or_else(|| t.to_lowercase()));
    }
    match normalize_phone(t) {
        Some(p) => Ident::Phone(p),
        None => Ident::Username(t.to_lowercase()),
    }
}

/// Without a secret, an account may only switch to a child it is linked to or created.
pub fn switch_allowed(from: i64, to: i64, linked_or_created: bool) -> bool {
    from > 0 && from != to && linked_or_created
}

/// Compares two hashes without stopping at the first difference.
pub fn same(a: &str, b: &str) -> bool {
    a.len() == b.len() && a.bytes().zip(b.bytes()).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn identifier_kinds() {
        assert_eq!(pick_identifier("0771234567"), Ident::Phone("+94771234567".into()));
        assert_eq!(pick_identifier("A@B.lk"), Ident::Email("a@b.lk".into()));
        assert_eq!(pick_identifier(" Nimal2 "), Ident::Username("nimal2".into()));
    }

    #[test]
    fn switching_down_to_a_child_needs_no_secret_but_up_does() {
        assert!(switch_allowed(1, 2, true));
        assert!(!switch_allowed(2, 1, false));
        assert!(!switch_allowed(0, 2, true));
    }

    #[test]
    fn constant_time_eq_matches_plain_eq() {
        assert!(same("abc", "abc"));
        assert!(!same("abc", "abd"));
        assert!(!same("abc", "ab"));
    }
}
