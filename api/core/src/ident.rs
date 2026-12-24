//! Names, contacts, secrets and codes. Randomness comes from the caller so this stays deterministic.
use std::collections::HashSet;

use pbkdf2::pbkdf2_hmac;
use sha2::{Digest, Sha256};
use unicode_normalization::UnicodeNormalization;

const ZWJ: char = '\u{200d}';
const ZWNJ: char = '\u{200c}';
pub const LINK_ALPHABET: &[u8; 32] = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
pub const PBKDF2_ROUNDS: u32 = 100_000;

/// NFC, trimmed, inner whitespace collapsed to one space. ZWJ is kept (Sinhala conjuncts need it).
pub fn norm_text(s: &str) -> String {
    s.nfc().collect::<String>().split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Search form: NFC, lower case, no ZWJ/ZWNJ, punctuation removed, single spaces.
pub fn search_key(s: &str) -> String {
    let cleaned: String = s
        .nfc()
        .filter(|c| *c != ZWJ && *c != ZWNJ)
        .map(|c| if c.is_ascii_punctuation() || "–—‘’“”…•·।".contains(c) { ' ' } else { c })
        .flat_map(char::to_lowercase)
        .collect();
    cleaned.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// About `len` chars of `text` around the first match of `key` (a search_key), starting `before` chars ahead of
/// it. Built from a char map so punctuation and ZWJ removed by search_key do not shift the window.
pub fn snippet(text: &str, key: &str, before: usize, len: usize) -> String {
    let chars: Vec<char> = text.chars().collect();
    let (mut norm, mut origin) = (String::new(), Vec::new()); // origin[k] = index in chars of the k-th norm char
    for (i, c) in chars.iter().enumerate() {
        if *c == ZWJ || *c == ZWNJ {
            continue;
        }
        let space = c.is_whitespace() || c.is_ascii_punctuation() || "–—‘’“”…•·।".contains(*c);
        if space {
            if !norm.is_empty() && !norm.ends_with(' ') {
                norm.push(' ');
                origin.push(i);
            }
            continue;
        }
        for l in c.to_lowercase() {
            norm.push(l);
            origin.push(i);
        }
    }
    let at = norm.find(key).map_or(0, |b| origin[norm[..b].chars().count()]);
    chars[at.saturating_sub(before)..].iter().take(len).collect()
}

/// Sri Lankan numbers in any common format to E.164 (+94 and 9 digits).
pub fn normalize_phone(s: &str) -> Option<String> {
    let digits: String = s.chars().filter(|c| !matches!(c, ' ' | '-' | '(' | ')' | '.')).collect();
    let rest = digits
        .strip_prefix("+94")
        .or_else(|| digits.strip_prefix("0094"))
        .or_else(|| digits.strip_prefix("94").filter(|r| r.len() == 9))
        .or_else(|| digits.strip_prefix('0'))?;
    (rest.len() == 9 && rest.bytes().all(|b| b.is_ascii_digit()) && !rest.starts_with('0')).then(|| format!("+94{rest}"))
}

pub fn norm_email(s: &str) -> Option<String> {
    let e = s.trim().to_lowercase();
    let (user, domain) = e.split_once('@')?;
    let ok = !user.is_empty() && domain.contains('.') && !domain.starts_with('.') && !domain.ends_with('.')
        && e.len() <= 254 && !e.chars().any(|c| c.is_whitespace()) && !domain.contains('@');
    ok.then_some(e)
}

pub fn password_problem(s: &str) -> Option<&'static str> {
    let n = s.chars().count();
    (!(8..=64).contains(&n)).then_some("Password must be 8 to 64 characters.")
}

pub fn pin_problem(s: &str) -> Option<&'static str> {
    let ok = (4..=6).contains(&s.len()) && s.bytes().all(|b| b.is_ascii_digit());
    (!ok).then_some("PIN must be 4 to 6 digits.")
}

/// Rough Sinhala-to-Latin for usernames only (not shown as a spelling of the name).
fn latin(c: char) -> &'static str {
    match c {
        'අ' | 'ආ' | 'ා' => "a", 'ඇ' | 'ඈ' | 'ැ' | 'ෑ' => "a", 'ඉ' | 'ඊ' | 'ි' | 'ී' => "i", 'උ' | 'ඌ' | 'ු' | 'ූ' => "u",
        'එ' | 'ඒ' | 'ෙ' | 'ේ' => "e", 'ඔ' | 'ඕ' | 'ො' | 'ෝ' => "o", 'ක' | 'ඛ' => "k", 'ග' | 'ඝ' => "g", 'ච' | 'ඡ' => "ch",
        'ජ' | 'ඣ' => "j", 'ට' | 'ඨ' | 'ත' | 'ථ' => "t", 'ඩ' | 'ඪ' | 'ද' | 'ධ' => "d", 'ණ' | 'න' => "n", 'ප' | 'ඵ' => "p",
        'බ' | 'භ' => "b", 'ම' => "m", 'ය' => "y", 'ර' => "r", 'ල' | 'ළ' => "l", 'ව' => "w", 'ශ' | 'ෂ' | 'ස' => "s",
        'හ' => "h", 'ෆ' => "f", 'ං' => "n", _ => "",
    }
}

pub fn username_from(name: &str, taken: &HashSet<String>) -> String {
    let chars: Vec<char> = name.to_lowercase().chars().collect();
    let mut base = String::new();
    for (i, &c) in chars.iter().enumerate() {
        if c.is_ascii_lowercase() || c.is_ascii_digit() {
            base.push(c);
            continue;
        }
        base.push_str(latin(c));
        // Sinhala consonants (U+0D9A..U+0DC6) carry "a" unless a vowel sign (U+0DCF..U+0DDF) or hal (U+0DCA) follows.
        let consonant = ('\u{0D9A}'..='\u{0DC6}').contains(&c);
        let marked = chars.get(i + 1).is_some_and(|n| *n == '\u{0DCA}' || ('\u{0DCF}'..='\u{0DDF}').contains(n));
        if consonant && !marked {
            base.push('a');
        }
    }
    base.truncate(20);
    if base.is_empty() {
        base = "student".into();
    }
    if !taken.contains(&base) {
        return base;
    }
    (2..).map(|n| format!("{base}{n}")).find(|u| !taken.contains(u)).unwrap()
}

pub fn link_code(bytes: [u8; 8]) -> String {
    let c: String = bytes.iter().map(|b| LINK_ALPHABET[(*b % 32) as usize] as char).collect();
    format!("{}-{}", &c[..4], &c[4..])
}

pub fn hash_secret(secret: &str, salt_hex: &str) -> String {
    let mut out = [0u8; 32];
    pbkdf2_hmac::<Sha256>(secret.as_bytes(), salt_hex.as_bytes(), PBKDF2_ROUNDS, &mut out);
    hex::encode(out)
}

pub fn sha256_hex(s: &str) -> String {
    hex::encode(Sha256::digest(s.as_bytes()))
}

pub fn hex32(bytes: [u8; 32]) -> String {
    hex::encode(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn phone_formats_become_one_identity() {
        for s in ["0771234567", "+94 77 123 4567", "94771234567"] {
            assert_eq!(normalize_phone(s).as_deref(), Some("+94771234567"), "{s}");
        }
        assert_eq!(normalize_phone("12345"), None);
    }

    #[test]
    fn norm_text_trims_and_keeps_zwj() {
        let t = norm_text("  ශ්‍රේණිය  ");
        assert_eq!(t, "ශ්‍රේණිය");
        assert!(t.contains('\u{200d}'));
    }

    #[test]
    fn snippet_finds_the_match_in_the_original_text() {
        // Lots of punctuation and doubled spaces before the match shift search_key offsets away from text offsets.
        let text = format!("{}ශ්\u{200D}රී ලංකාව ලස්සනයි", "... ,, --  ".repeat(40));
        let s = snippet(&text, &search_key("ශ්රී ලංකාව"), 20, 60);
        assert!(s.contains("ශ්\u{200D}රී ලංකාව"), "{s}");
        assert_eq!(snippet("abc", "zzz", 20, 60), "abc");
    }

    #[test]
    fn search_key_ignores_zwj() {
        assert_eq!(search_key("ශ්‍රේණිය"), search_key("ශ්රේණිය"));
        assert_eq!(search_key("Grade, 5!"), "grade 5");
    }

    #[test]
    fn email_is_lowercased_and_checked() {
        assert_eq!(norm_email(" A@B.lk ").as_deref(), Some("a@b.lk"));
        assert_eq!(norm_email("nope"), None);
    }

    #[test]
    fn pin_and_password_rules() {
        assert!(pin_problem("1234").is_none());
        assert!(pin_problem("12a4").is_some());
        assert!(pin_problem("1234567").is_some());
        assert!(password_problem("short").is_some());
        assert!(password_problem("long enough").is_none());
    }

    #[test]
    fn usernames_are_latin_and_unique() {
        let taken: HashSet<String> = ["nimal".to_string()].into();
        assert_eq!(username_from("Nimal", &taken), "nimal2");
        let u = username_from("නිමල්", &HashSet::new());
        assert!(!u.is_empty() && u.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit()), "{u}");
        // A consonant keeps its built-in "a" unless a vowel sign or the hal kirima follows it.
        assert_eq!(username_from("නිමල් පෙරේරා", &HashSet::new()), "nimalperera");
        assert_eq!(username_from("කමල", &HashSet::new()), "kamala");
    }

    #[test]
    fn link_code_shape() {
        assert_eq!(link_code([0; 8]), "AAAA-AAAA");
        assert_eq!(link_code([31; 8]), "9999-9999");
    }

    #[test]
    fn secret_hash_is_stable_hex() {
        let a = hash_secret("abcd1234", "00ff");
        assert_eq!(a, hash_secret("abcd1234", "00ff"));
        assert_eq!(a.len(), 64);
        assert_ne!(a, hash_secret("abcd1235", "00ff"));
        assert_eq!(sha256_hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        assert_eq!(hex32([0; 32]).len(), 64);
    }
}
