//! Paid plans: entitlement periods, access key format, what is locked, slip checks. No I/O.
use crate::ident::LINK_ALPHABET;

pub const FAMILY_MAX: usize = 4;
pub const SLIP_MAX: usize = 5 * 1024 * 1024;
pub const KEY_LEN: usize = 12;
pub const DAY: i64 = 86_400;

/// The new entitlement period: it starts now, or at the end of a current one that is still running, and lasts `days`.
pub fn period(now: i64, current_end: Option<i64>, days: i64) -> (i64, i64) {
    let start = current_end.filter(|e| *e > now).unwrap_or(now);
    (start, start + days * DAY)
}

/// A typed key in stored form: upper case, spaces and dashes removed; None unless it is KEY_LEN letters of the
/// link alphabet.
pub fn normalize_key(raw: &str) -> Option<String> {
    let k: String = raw.chars().filter(|c| !c.is_whitespace() && *c != '-').flat_map(char::to_uppercase).collect();
    (k.len() == KEY_LEN && k.bytes().all(|b| LINK_ALPHABET.contains(&b))).then_some(k)
}

/// A key for display: XXXX-XXXX-XXXX.
pub fn format_key(key: &str) -> String {
    key.as_bytes().chunks(4).map(|c| String::from_utf8_lossy(c).into_owned()).collect::<Vec<_>>().join("-")
}

/// True when `feature` needs a plan the child does not have.
pub fn locked(feature: &str, locked_features: &[String], government: bool, entitled: bool) -> bool {
    !government && !entitled && locked_features.iter().any(|f| f == feature)
}

/// File extension for an allowed slip (JPEG, PNG or PDF, up to SLIP_MAX bytes).
pub fn slip_ext(content_type: &str, size: usize) -> Option<&'static str> {
    if size == 0 || size > SLIP_MAX {
        return None;
    }
    match content_type {
        "image/jpeg" => Some("jpg"),
        "image/png" => Some("png"),
        "application/pdf" => Some("pdf"),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_new_period_starts_now_and_a_renewal_starts_after_the_current_one() {
        assert_eq!(period(1000, None, 2), (1000, 1000 + 2 * DAY));
        assert_eq!(period(1000, Some(500), 2), (1000, 1000 + 2 * DAY)); // ended: start now
        assert_eq!(period(1000, Some(5000), 2), (5000, 5000 + 2 * DAY)); // running: no lost days
    }

    #[test]
    fn keys_normalize_from_how_people_type_them() {
        assert_eq!(normalize_key("abcd-efgh-jkmn").as_deref(), Some("ABCDEFGHJKMN"));
        assert_eq!(normalize_key(" ABCD EFGH JKMN ").as_deref(), Some("ABCDEFGHJKMN"));
        assert_eq!(normalize_key("ABCD-EFGH-JKM"), None); // too short
        assert_eq!(normalize_key("ABCD-EFGH-JKM0"), None); // 0 is not in the alphabet
        assert_eq!(format_key("ABCDEFGHJKMN"), "ABCD-EFGH-JKMN");
    }

    #[test]
    fn only_listed_features_lock_and_government_schools_and_payers_are_open() {
        let list = vec!["ask".to_string()];
        assert!(locked("ask", &list, false, false));
        assert!(!locked("ask", &list, false, true));
        assert!(!locked("ask", &list, true, false));
        assert!(!locked("papers", &list, false, false));
        assert!(!locked("ask", &[], false, false));
    }

    #[test]
    fn slips_are_pictures_or_pdfs_up_to_five_mb() {
        assert_eq!(slip_ext("image/jpeg", 1000), Some("jpg"));
        assert_eq!(slip_ext("image/png", 1000), Some("png"));
        assert_eq!(slip_ext("application/pdf", SLIP_MAX), Some("pdf"));
        assert_eq!(slip_ext("application/pdf", SLIP_MAX + 1), None);
        assert_eq!(slip_ext("text/html", 10), None);
        assert_eq!(slip_ext("image/jpeg", 0), None);
    }
}
