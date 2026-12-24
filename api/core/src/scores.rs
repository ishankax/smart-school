//! Game scores: which games count, what a fair score is, and the school week a score belongs to.

/// Games that save scores. Rounds are short, so a round is never more than 50 questions.
pub const GAMES: &[&str] = &["maths", "words", "memory", "pictures", "globe", "papers", "spell", "trace"];
pub const ROUND_MAX: i64 = 50;
/// Sri Lanka is UTC+5:30 all year.
const LK_OFFSET: i64 = 5 * 3600 + 1800;
const DAY: i64 = 86_400;

/// A score is fair when the game is known and 0 <= points <= total <= ROUND_MAX.
pub fn valid(game: &str, points: i64, total: i64) -> bool {
    GAMES.contains(&game) && total >= 1 && total <= ROUND_MAX && points >= 0 && points <= total
}

/// Start (unix seconds, UTC) of the Sri Lanka week (Monday 00:00 local) that `now` falls in.
pub fn week_start(now: i64) -> i64 {
    let local = now + LK_OFFSET;
    let day = local.div_euclid(DAY);
    // 1 Jan 1970 was a Thursday: (day + 3) % 7 is 0 on Mondays.
    let monday = day - (day + 3).rem_euclid(7);
    monday * DAY - LK_OFFSET
}

/// Stars for a round: 3 for 90% or better, 2 for 60%, 1 for any right answer.
pub fn stars(points: i64, total: i64) -> u8 {
    if total <= 0 || points <= 0 { return 0; }
    let pct = points * 100 / total;
    if pct >= 90 { 3 } else if pct >= 60 { 2 } else { 1 }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fair_scores_only() {
        assert!(valid("maths", 7, 10));
        assert!(valid("words", 0, 1));
        assert!(!valid("maths", 11, 10));
        assert!(!valid("maths", -1, 10));
        assert!(!valid("maths", 0, 0));
        assert!(!valid("maths", 51, 51));
        assert!(!valid("chess", 1, 1));
    }

    #[test]
    fn week_starts_monday_sri_lanka_time() {
        // Thu 10 Dec 2026 12:00 UTC -> Mon 7 Dec 2026 00:00 LK = Sun 6 Dec 18:30 UTC.
        assert_eq!(week_start(1_796_904_000), 1_796_581_800);
        // Sunday 23:00 LK still belongs to the week before Monday.
        assert_eq!(week_start(1_796_581_800 - 1), 1_796_581_800 - 7 * DAY);
        assert_eq!(week_start(1_796_581_800), 1_796_581_800);
    }

    #[test]
    fn stars_by_share() {
        assert_eq!(stars(10, 10), 3);
        assert_eq!(stars(9, 10), 3);
        assert_eq!(stars(6, 10), 2);
        assert_eq!(stars(1, 10), 1);
        assert_eq!(stars(0, 10), 0);
    }
}
