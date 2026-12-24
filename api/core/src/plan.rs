//! School days and the term plan: which lesson each subject starts on which school day.
//! Days are 'YYYY-MM-DD' strings in Sri Lanka time.
use crate::progress::TZ_OFFSET;

/// Days since 1970-01-01 for a civil date (Howard Hinnant's algorithm).
fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let doy = (153 * (m + if m > 2 { -3 } else { 9 }) + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}

fn civil_from_days(z: i64) -> (i64, i64, i64) {
    let z = z + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    (yoe + era * 400 + i64::from(m <= 2), m, d)
}

/// Parses 'YYYY-MM-DD' into days since the epoch; None for anything else.
pub fn parse_day(s: &str) -> Option<i64> {
    let b = s.as_bytes();
    if b.len() != 10 || b[4] != b'-' || b[7] != b'-' {
        return None;
    }
    let (y, m, d) = (s[0..4].parse().ok()?, s[5..7].parse::<i64>().ok()?, s[8..10].parse::<i64>().ok()?);
    let n = days_from_civil(y, m, d);
    (civil_from_days(n) == (y, m, d)).then_some(n)
}

pub fn fmt_day(n: i64) -> String {
    let (y, m, d) = civil_from_days(n);
    format!("{y:04}-{m:02}-{d:02}")
}

/// The local (Sri Lanka) date of a unix time.
pub fn today(now: i64) -> String {
    fmt_day((now + TZ_OFFSET).div_euclid(86_400))
}

/// Monday to Friday from `start` to `end` inclusive, minus `closed`. Empty for bad input; at most 400 days.
pub fn school_days(start: &str, end: &str, closed: &[String]) -> Vec<String> {
    let (Some(a), Some(b)) = (parse_day(start), parse_day(end)) else { return Vec::new() };
    if b < a || b - a > 400 {
        return Vec::new();
    }
    // Day 0 (1970-01-01) was a Thursday, so (n + 3) % 7 is 0 on Mondays.
    (a..=b).filter(|n| (n + 3).rem_euclid(7) < 5).map(fmt_day).filter(|d| !closed.contains(d)).collect()
}

#[derive(Debug, Clone)]
pub struct PlanUnit { pub id: String, pub subject: String, pub term: i64, pub ord: i64, pub periods: Option<i64> }

/// (unit id, start day) for the units of `term`, spread per subject over `days` by their periods.
/// Units with term 0 are split in order into three equal parts; part `term` belongs to this term.
pub fn spread(units: &[PlanUnit], term: i64, days: &[String]) -> Vec<(String, String)> {
    if days.is_empty() || !(1..=3).contains(&term) {
        return Vec::new();
    }
    let mut subjects: Vec<&str> = Vec::new();
    for u in units {
        if !subjects.contains(&u.subject.as_str()) {
            subjects.push(&u.subject);
        }
    }
    let mut out = Vec::new();
    for subject in subjects {
        let mut own: Vec<&PlanUnit> = units.iter().filter(|u| u.subject == subject && u.term == term).collect();
        let mut any: Vec<&PlanUnit> = units.iter().filter(|u| u.subject == subject && u.term == 0).collect();
        any.sort_by_key(|u| u.ord);
        let n = any.len() as i64;
        own.extend(any[((term - 1) * n / 3) as usize..(term * n / 3) as usize].iter().copied());
        own.sort_by_key(|u| (u.term == 0, u.ord));
        let given: Vec<i64> = own.iter().filter_map(|u| u.periods.filter(|p| *p > 0)).collect();
        let avg = if given.is_empty() { 1 } else { (given.iter().sum::<i64>() / given.len() as i64).max(1) };
        let weights: Vec<i64> = own.iter().map(|u| u.periods.filter(|p| *p > 0).unwrap_or(avg)).collect();
        let total: i64 = weights.iter().sum();
        let mut before = 0;
        for (u, w) in own.iter().zip(&weights) {
            let idx = ((before * days.len() as i64) / total.max(1)).min(days.len() as i64 - 1) as usize;
            out.push((u.id.clone(), days[idx].clone()));
            before += w;
        }
    }
    out
}

/// From (unit, subject, start day) rows: per subject, the unit whose span covers `day`.
pub fn on_day(plan: &[(String, String, String)], day: &str) -> Vec<String> {
    let mut picked: Vec<(&str, &str, &str)> = Vec::new(); // (subject, unit, start)
    for (unit, subject, start) in plan {
        if start.as_str() > day {
            continue;
        }
        match picked.iter_mut().find(|p| p.0 == subject) {
            Some(p) if start.as_str() >= p.2 => *p = (subject, unit, start),
            Some(_) => {}
            None => picked.push((subject, unit, start)),
        }
    }
    picked.into_iter().map(|p| p.1.to_string()).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn days(v: &[&str]) -> Vec<String> {
        v.iter().map(|s| s.to_string()).collect()
    }
    fn pu(id: &str, subject: &str, term: i64, ord: i64, periods: Option<i64>) -> PlanUnit {
        PlanUnit { id: id.into(), subject: subject.into(), term, ord, periods }
    }

    #[test]
    fn school_days_skip_weekends_and_closures() {
        let got = school_days("2026-12-07", "2026-12-13", &days(&["2026-12-09"]));
        assert_eq!(got, days(&["2026-12-07", "2026-12-08", "2026-12-10", "2026-12-11"]));
    }

    #[test]
    fn school_days_reject_bad_input() {
        assert!(school_days("2026-12-13", "2026-12-07", &[]).is_empty());
        assert!(school_days("2026-02-30", "2026-03-07", &[]).is_empty());
        assert!(school_days("nonsense", "2026-03-07", &[]).is_empty());
        assert!(school_days("2026-01-01", "2028-01-01", &[]).is_empty());
    }

    #[test]
    fn today_uses_sri_lanka_time() {
        assert_eq!(today(1_765_391_400), "2025-12-11");
        assert_eq!(today(1_765_391_399), "2025-12-10");
    }

    #[test]
    fn spread_by_periods() {
        let d: Vec<String> = (1..=8).map(|i| format!("2026-01-{i:02}")).collect();
        let got = spread(&[pu("b", "m", 1, 2, Some(3)), pu("a", "m", 1, 1, Some(1)), pu("x", "m", 2, 1, Some(1))], 1, &d);
        assert_eq!(got, vec![("a".into(), "2026-01-01".into()), ("b".into(), "2026-01-03".into())]);
    }

    #[test]
    fn spread_even_without_periods() {
        let d: Vec<String> = (1..=6).map(|i| format!("2026-01-{i:02}")).collect();
        let got = spread(&[pu("a", "m", 1, 1, None), pu("b", "m", 1, 2, None), pu("c", "m", 1, 3, None), pu("e", "e", 1, 1, None)], 1, &d);
        let day = |id: &str| got.iter().find(|(u, _)| u == id).map(|(_, d)| d.clone()).unwrap();
        assert_eq!((day("a"), day("b"), day("c"), day("e")), ("2026-01-01".into(), "2026-01-03".into(), "2026-01-05".into(), "2026-01-01".into()));
    }

    #[test]
    fn term_zero_split_in_three() {
        let d = days(&["2026-05-04"]);
        let units: Vec<PlanUnit> = (1..=6).map(|i| pu(&format!("u{i}"), "m", 0, i, None)).collect();
        let ids: Vec<String> = spread(&units, 2, &d).into_iter().map(|(u, _)| u).collect();
        assert_eq!(ids, vec!["u3".to_string(), "u4".to_string()]);
    }

    #[test]
    fn spread_empty_days() {
        assert!(spread(&[pu("a", "m", 1, 1, Some(2))], 1, &[]).is_empty());
    }

    #[test]
    fn on_day_picks_covering_unit() {
        let p = |u: &str, s: &str, d: &str| (u.to_string(), s.to_string(), d.to_string());
        let plan = vec![p("a", "m", "2026-01-01"), p("b", "m", "2026-01-05"), p("e", "e", "2026-01-02")];
        assert_eq!(on_day(&plan, "2026-01-04"), vec!["a".to_string(), "e".to_string()]);
        assert_eq!(on_day(&plan, "2026-01-05"), vec!["b".to_string(), "e".to_string()]);
        assert!(on_day(&plan, "2025-12-31").is_empty());
    }
}
