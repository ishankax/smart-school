//! Adult password reset by emailed code (B7). Children never reset this way: a parent sets a new PIN.

pub const RESET_MINUTES: i64 = 15;
/// Wrong codes allowed before the code is thrown away.
pub const RESET_TRIES: i64 = 5;
pub const PER_IDENTIFIER_PER_HOUR: i64 = 3;
pub const PER_IP_PER_HOUR: i64 = 20;

/// A 6-digit code from 4 random bytes (bias under 0.03%, fine for a 15-minute, 5-try code).
pub fn reset_code(bytes: [u8; 4]) -> String {
    format!("{:06}", u32::from_le_bytes(bytes) % 1_000_000)
}

/// What a finish attempt does with the stored code.
#[derive(Debug, PartialEq)]
pub enum Check { Ok, Wrong { remove: bool }, Expired }

/// `tries` = wrong tries so far; `matches` = the code hash matched.
pub fn check_code(now: i64, expires_at: i64, tries: i64, matches: bool) -> Check {
    if now > expires_at || tries >= RESET_TRIES {
        Check::Expired
    } else if matches {
        Check::Ok
    } else {
        Check::Wrong { remove: tries + 1 >= RESET_TRIES }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn codes_are_six_digits() {
        assert_eq!(reset_code([0, 0, 0, 0]), "000000");
        assert_eq!(reset_code([255, 255, 255, 255]).len(), 6);
    }

    #[test]
    fn fifth_wrong_try_removes_the_code() {
        assert_eq!(check_code(10, 20, 0, true), Check::Ok);
        assert_eq!(check_code(10, 20, 3, false), Check::Wrong { remove: false });
        assert_eq!(check_code(10, 20, 4, false), Check::Wrong { remove: true });
        assert_eq!(check_code(10, 20, 5, true), Check::Expired);
        assert_eq!(check_code(21, 20, 0, true), Check::Expired);
    }
}
