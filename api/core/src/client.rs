//! Native-app request headers (backend-changes B1, B2, B4, B5): device id, client version, idempotency keys, ETags.
use sha2::{Digest, Sha256};

/// `X-Device-Id`: 32 lowercase hex characters (16 random bytes), the same shape as the `did` cookie.
pub fn valid_device_id(v: &str) -> bool {
    v.len() == 32 && v.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}

/// `X-Client: android/1.2.0 (120)` -> ("android", 120). Anything else is not an app.
pub fn parse_client(v: &str) -> Option<(&str, i64)> {
    let (platform, rest) = v.split_once('/')?;
    let code = rest.rsplit_once('(')?.1.strip_suffix(')')?.trim().parse().ok()?;
    (!platform.is_empty() && platform.bytes().all(|b| b.is_ascii_lowercase())).then_some((platform, code))
}

/// `Idempotency-Key`: 8 to 64 visible ASCII characters (apps send a UUID).
pub fn valid_idem_key(v: &str) -> bool {
    (8..=64).contains(&v.len()) && v.bytes().all(|b| b.is_ascii_graphic())
}

/// Weak ETag of a JSON body: `W/"<first 16 hex of sha256>"`.
pub fn etag(body: &str) -> String {
    format!("W/\"{}\"", &hex::encode(Sha256::digest(body.as_bytes()))[..16])
}

/// True when `If-None-Match` names `tag` (or is `*`). Weak comparison, so `W/` prefixes are ignored.
pub fn etag_matches(if_none_match: &str, tag: &str) -> bool {
    let bare = |t: &str| t.trim().trim_start_matches("W/").to_string();
    if_none_match.split(',').any(|t| t.trim() == "*" || bare(t) == bare(tag))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn device_ids() {
        assert!(valid_device_id("0123456789abcdef0123456789abcdef"));
        assert!(!valid_device_id("0123456789ABCDEF0123456789abcdef"));
        assert!(!valid_device_id("0123456789abcdef"));
        assert!(!valid_device_id("0123456789abcdef0123456789abcdeg"));
    }

    #[test]
    fn client_header() {
        assert_eq!(parse_client("android/1.2.0 (120)"), Some(("android", 120)));
        assert_eq!(parse_client("android/0.1.0-direct (1)"), Some(("android", 1)));
        assert_eq!(parse_client("Mozilla/5.0 (X11)"), None);
        assert_eq!(parse_client("android/1.0"), None);
    }

    #[test]
    fn idempotency_keys() {
        assert!(valid_idem_key("3f2c1a9e-8b7d-4c6e-a5f4-0123456789ab"));
        assert!(!valid_idem_key("short"));
        assert!(!valid_idem_key("has space in it"));
        assert!(!valid_idem_key(&"x".repeat(65)));
    }

    #[test]
    fn etags() {
        let t = etag("{\"a\":1}");
        assert!(t.starts_with("W/\"") && t.len() == 20);
        assert_eq!(t, etag("{\"a\":1}"));
        assert_ne!(t, etag("{\"a\":2}"));
        assert!(etag_matches(&t, &t));
        assert!(etag_matches(&format!("\"x\", {}", &t[2..]), &t));
        assert!(etag_matches("*", &t));
        assert!(!etag_matches("W/\"0000000000000000\"", &t));
    }
}
