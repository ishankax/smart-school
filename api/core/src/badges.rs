//! Badges and the daily streak. A day counts when the pupil read a page or finished a game round that day
//! (Sri Lanka time). Badges are earned from plain counts, so they never need storing.

const LK_OFFSET: i64 = 5 * 3600 + 1800;
const DAY: i64 = 86_400;

/// Every badge, in the order the page shows them.
pub const BADGES: &[&str] = &[
    "first-page", "pages-50", "pages-200", "first-lesson", "lessons-10", "first-game", "games-20", "three-stars",
    "all-games", "streak-3", "streak-7",
];
/// Games that count for "all-games".
const CORE_GAMES: &[&str] = &["maths", "words", "memory"];

pub struct Facts<'a> {
    pub pages: i64,
    pub lessons: i64,
    pub rounds: i64,
    pub three_star: i64,
    pub games: &'a [String],
    /// Active days as `lk_day` numbers, any order, repeats allowed.
    pub days: &'a [i64],
}

/// Day number of a unix time in Sri Lanka.
pub fn lk_day(ts: i64) -> i64 {
    (ts + LK_OFFSET).div_euclid(DAY)
}

fn sorted(days: &[i64]) -> Vec<i64> {
    let mut d = days.to_vec();
    d.sort_unstable();
    d.dedup();
    d
}

/// Days in a row up to today. A streak survives until the end of the day after the last active day.
pub fn streak(days: &[i64], today: i64) -> i64 {
    let d = sorted(days);
    let Some(&last) = d.last() else { return 0 };
    if last < today - 1 { return 0; }
    let mut n = 1;
    for w in d.windows(2).rev() {
        if w[1] - w[0] == 1 { n += 1 } else { break }
    }
    n
}

/// The longest run of days in a row ever.
pub fn best_streak(days: &[i64]) -> i64 {
    let d = sorted(days);
    let (mut best, mut run) = (0, 0);
    for (i, v) in d.iter().enumerate() {
        run = if i > 0 && v - d[i - 1] == 1 { run + 1 } else { 1 };
        best = best.max(run);
    }
    best
}

pub fn earned(f: &Facts) -> Vec<&'static str> {
    let best = best_streak(f.days);
    let all = CORE_GAMES.iter().all(|g| f.games.iter().any(|x| x == g));
    let got = [
        f.pages >= 1, f.pages >= 50, f.pages >= 200, f.lessons >= 1, f.lessons >= 10, f.rounds >= 1, f.rounds >= 20,
        f.three_star >= 1, all, best >= 3, best >= 7,
    ];
    BADGES.iter().zip(got).filter(|(_, g)| *g).map(|(b, _)| *b).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lk_day_turns_at_local_midnight() {
        // 18:29 UTC is 23:59 in Sri Lanka; 18:30 UTC is the next local day.
        let base = 1_796_581_800; // Mon 7 Dec 2026 00:00 LK
        assert_eq!(lk_day(base) - lk_day(base - 1), 1);
        assert_eq!(lk_day(base + DAY - 1), lk_day(base));
    }

    #[test]
    fn streak_counts_back_from_today_or_yesterday() {
        assert_eq!(streak(&[], 100), 0);
        assert_eq!(streak(&[98, 99, 100, 100], 100), 3);
        assert_eq!(streak(&[98, 99], 100), 2);
        assert_eq!(streak(&[97, 98], 100), 0);
        assert_eq!(streak(&[90, 91, 95, 96, 97], 97), 3);
    }

    #[test]
    fn best_streak_finds_longest_run() {
        assert_eq!(best_streak(&[]), 0);
        assert_eq!(best_streak(&[5, 1, 2, 3, 9, 10]), 3);
    }

    #[test]
    fn badges_from_counts() {
        let games = vec!["maths".to_string(), "words".into(), "memory".into()];
        let f = Facts { pages: 60, lessons: 1, rounds: 3, three_star: 1, games: &games, days: &[1, 2, 3] };
        assert_eq!(earned(&f), vec!["first-page", "pages-50", "first-lesson", "first-game", "three-stars", "all-games", "streak-3"]);
        let none = Facts { pages: 0, lessons: 0, rounds: 0, three_star: 0, games: &[], days: &[] };
        assert!(earned(&none).is_empty());
    }
}
