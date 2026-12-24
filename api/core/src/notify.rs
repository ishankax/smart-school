//! Email notifications: which kinds exist, which a user may switch off, how often each may go, and the text.
//! Templates live in `notify.json` (built by `scripts/notify-templates.py` from `api/core/notify/source.json`).
use serde_json::Value;
use std::sync::OnceLock;

/// Every kind, with: user may switch it off (and its default), and the least gap in seconds between two of
/// the same kind to the same person (0 = no gap; reset has its own limits).
pub const KINDS: &[(&str, Option<bool>, i64)] = &[
    ("reset", None, 0),
    ("welcome", None, 0),
    ("new_sign_in", None, 600),
    ("child_linked", None, 60),
    ("join_request", None, 60),
    ("join_approved", None, 0),
    ("join_refused", None, 0),
    ("role_granted", None, 60),
    ("slip_received", None, 0),
    ("slip_approved", None, 0),
    ("slip_rejected", None, 0),
    ("plan_expiring", Some(true), 0),
    ("weekly_report", Some(false), 0),
    ("account_deleted", None, 0),
    ("admin_digest", None, 0),
];

fn kind(k: &str) -> Option<&'static (&'static str, Option<bool>, i64)> {
    KINDS.iter().find(|x| x.0 == k)
}

/// `Some(default)` when the user can switch this kind off; `None` for mail that always goes.
pub fn optional(k: &str) -> Option<bool> {
    kind(k).and_then(|x| x.1)
}

pub fn gap(k: &str) -> i64 {
    kind(k).map_or(0, |x| x.2)
}

fn templates() -> &'static Value {
    static T: OnceLock<Value> = OnceLock::new();
    T.get_or_init(|| serde_json::from_str(include_str!("notify.json")).expect("notify.json"))
}

/// One line, no control characters, at most 120 characters: values come from users (names) and go in the subject.
fn clean(v: &str) -> String {
    v.chars().map(|c| if c.is_control() { ' ' } else { c }).take(120).collect::<String>().trim().to_string()
}

/// (subject, body with footer) for `kind` in `lang` (si, en, ta; anything else is English), or None for an unknown
/// kind or a placeholder left without a value.
pub fn render(k: &str, lang: &str, vars: &[(&str, &str)]) -> Option<(String, String)> {
    let t = templates();
    let l = if matches!(lang, "si" | "ta") { lang } else { "en" };
    let pair = t.get(l)?.get(k)?.as_array()?;
    let fill = |s: &str| {
        let mut out = s.to_string();
        for (name, v) in vars {
            out = out.replace(&format!("{{{name}}}"), &clean(v));
        }
        out
    };
    let (subject, body) = (fill(pair.first()?.as_str()?), fill(pair.get(1)?.as_str()?));
    if subject.contains('{') || body.contains('{') {
        return None;
    }
    let footer = t.get(l)?.get("footer")?.as_str()?;
    Some((subject, format!("{body}\n\n--\n{footer}\n")))
}

/// Reserved test domains (RFC 2606, RFC 6761): never sent, so tests cannot bounce mail and hurt the sender.
pub fn test_address(email: &str) -> bool {
    let d = email.rsplit('@').next().unwrap_or("").to_ascii_lowercase();
    ["example.com", "example.net", "example.org"].iter().any(|x| d == *x || d.ends_with(&format!(".{x}")))
        || [".example", ".test", ".invalid", ".localhost"].iter().any(|x| d.ends_with(x))
}

/// Sri Lanka time (UTC+5:30) as "2026-12-13" and "2026-12-13 15:30".
pub fn lk_date(ts: i64) -> String {
    lk_time(ts)[..10].to_string()
}

pub fn lk_time(ts: i64) -> String {
    let t = ts + 5 * 3600 + 1800;
    let (days, secs) = (t.div_euclid(86_400), t.rem_euclid(86_400));
    // Civil date from days since 1970-01-01 (Howard Hinnant's algorithm).
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = yoe + era * 400 + i64::from(m <= 2);
    format!("{y:04}-{m:02}-{d:02} {:02}:{:02}", secs / 3600, secs % 3600 / 60)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Every value a kind may use, so a template with a typo in its placeholder fails here.
    const ALL: &[(&str, &str)] = &[
        ("code", "123456"), ("name", "Nimal"), ("device", "Android"), ("when", "2026-12-13 10:00"), ("child", "Kavi"),
        ("who", "Sunil"), ("org", "Royal College"), ("plan", "Year plan"), ("slips", "2"), ("orgs", "1"),
        ("until", "2027-12-13"), ("reason", "Amount differs"), ("date", "2026-12-20"), ("games", "4"), ("pages", "12"),
        ("questions", "20"), ("correct", "15"),
    ];

    #[test]
    fn every_kind_renders_in_every_language() {
        for (k, _, _) in KINDS {
            for l in ["en", "si", "ta"] {
                let (s, b) = render(k, l, ALL).unwrap_or_else(|| panic!("{k} {l}"));
                assert!(!s.is_empty() && !s.contains('\n') && b.contains("support@eschool.edu.lk"), "{k} {l}");
                assert!(!b.contains("{L:"), "{k} {l}: label not filled");
            }
        }
    }

    #[test]
    fn missing_value_or_unknown_kind_gives_none() {
        assert!(render("reset", "en", &[]).is_none());
        assert!(render("nope", "en", ALL).is_none());
        assert_eq!(render("reset", "xx", ALL), render("reset", "en", ALL));
    }

    #[test]
    fn values_cannot_break_the_subject() {
        let (s, _) = render("join_request", "en", &[("who", "Eve\r\nBcc: x@y.z"), ("org", "A")]).unwrap();
        assert!(!s.contains('\n') && !s.contains('\r'));
    }

    #[test]
    fn sri_lanka_time() {
        assert_eq!(lk_time(0), "1970-01-01 05:30");
        assert_eq!(lk_time(1_797_156_000), "2026-12-13 15:30");
        assert_eq!(lk_date(1_709_164_800 + 18 * 3600 + 1800), "2024-03-01"); // 29 Feb 2024 18:30 UTC
    }

    #[test]
    fn test_domains_are_not_mailed() {
        assert!(test_address("smoke-1@example.com") && test_address("a@x.test") && test_address("a@mail.example.org"));
        assert!(!test_address("parent@gmail.com") && !test_address("a@notexample.com"));
    }

    #[test]
    fn switchable_kinds() {
        assert_eq!(optional("weekly_report"), Some(false));
        assert_eq!(optional("plan_expiring"), Some(true));
        assert_eq!(optional("reset"), None);
        assert_eq!(gap("new_sign_in"), 600);
    }
}
