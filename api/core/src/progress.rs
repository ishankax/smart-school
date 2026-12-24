//! Reading progress: which lessons a child has finished, which comes next, and this week's numbers.
//! A lesson is done once its last page has been read. Inputs come from the curriculum tree and page_reads.

/// A lesson with its page range in one document.
#[derive(Debug, Clone)]
pub struct UnitPos { pub id: String, pub syllabus: String, pub subject: String, pub term: i64, pub ord: i64, pub doc: String, pub from: i64, pub to: i64 }

/// One page a child has read: when first and when last.
#[derive(Debug, Clone)]
pub struct Read { pub doc: String, pub page: i64, pub first_at: i64, pub last_at: i64 }

#[derive(Debug, PartialEq)]
pub struct Summary { pub next: Option<String>, pub done: usize, pub done_ids: Vec<String>, pub done_this_week: usize, pub pages_this_week: usize }

/// `since` is the start of "this week" (unix seconds). Next lesson: the first unfinished one (term, then order)
/// in the subject read most recently, else Maths, else any subject.
pub fn summarize(units: &[UnitPos], reads: &[Read], since: i64) -> Summary {
    let finished_at = |x: &UnitPos| reads.iter().find(|r| r.doc == x.doc && r.page == x.to).map(|r| r.first_at);
    let done: Vec<i64> = units.iter().filter_map(finished_at).collect();
    let latest = reads
        .iter()
        .max_by_key(|r| r.last_at)
        .and_then(|r| units.iter().find(|x| x.doc == r.doc && (x.from..=x.to).contains(&r.page)))
        .map(|x| x.subject.as_str());
    let mut open: Vec<&UnitPos> = units.iter().filter(|x| finished_at(x).is_none()).collect();
    open.sort_by_key(|x| (x.term, x.ord));
    let pick = |s: &str| open.iter().find(|x| x.subject == s).map(|x| x.id.clone());
    let next = latest.and_then(pick).or_else(|| pick("mathematics")).or_else(|| open.first().map(|x| x.id.clone()));
    Summary {
        next,
        done: done.len(),
        done_ids: units.iter().filter(|x| finished_at(x).is_some()).map(|x| x.id.clone()).collect(),
        done_this_week: done.iter().filter(|&&t| t >= since).count(),
        pages_this_week: reads.iter().filter(|r| r.last_at >= since).count(),
    }
}

/// Sri Lanka time (UTC+5:30); days run midnight to midnight there.
pub const TZ_OFFSET: i64 = 19_800;

/// Seven flags, oldest first, ending today: true on days with any reading in `times`.
pub fn week_days(times: &[i64], now: i64) -> [bool; 7] {
    let day = |t: i64| (t + TZ_OFFSET).div_euclid(86_400);
    let today = day(now);
    let mut out = [false; 7];
    for &t in times {
        let ago = today - day(t);
        if (0..7).contains(&ago) {
            out[6 - ago as usize] = true;
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn week_days_use_local_midnight() {
        let today0 = 20_000 * 86_400 - TZ_OFFSET; // local midnight
        let now = today0 + 3_600;
        let d = week_days(&[now, today0 - 60, today0 - 6 * 86_400, today0 - 7 * 86_400], now);
        assert_eq!(d, [true, false, false, false, false, true, true]);
    }

    fn u(id: &str, subject: &str, term: i64, ord: i64, from: i64, to: i64) -> UnitPos {
        UnitPos { id: id.into(), syllabus: format!("s-{subject}"), subject: subject.into(), term, ord, doc: format!("d-{subject}"), from, to }
    }
    fn r(subject: &str, page: i64, first_at: i64, last_at: i64) -> Read {
        Read { doc: format!("d-{subject}"), page, first_at, last_at }
    }
    fn units() -> Vec<UnitPos> {
        vec![u("m2", "mathematics", 1, 2, 5, 8), u("m1", "mathematics", 1, 1, 1, 4), u("m3", "mathematics", 2, 3, 9, 12), u("e1", "environment", 0, 1, 1, 6), u("e2", "environment", 0, 2, 7, 9)]
    }

    #[test]
    fn nothing_read_starts_with_the_first_maths_lesson() {
        assert_eq!(summarize(&units(), &[], 100), Summary { next: Some("m1".into()), done: 0, done_ids: vec![], done_this_week: 0, pages_this_week: 0 });
    }

    #[test]
    fn last_page_marks_done_and_next_follows_the_latest_subject() {
        // Maths 1 finished long ago; Environment 1 finished this week and read most recently.
        let reads = [r("mathematics", 4, 10, 10), r("environment", 3, 150, 150), r("environment", 6, 160, 170)];
        assert_eq!(summarize(&units(), &reads, 100), Summary { next: Some("e2".into()), done: 2, done_ids: vec!["m1".into(), "e1".into()], done_this_week: 1, pages_this_week: 2 });
    }

    #[test]
    fn a_page_inside_a_lesson_is_not_done_and_order_is_term_then_ord() {
        let reads = [r("mathematics", 2, 150, 150)];
        assert_eq!(summarize(&units(), &reads, 100).next, Some("m1".into()));
        let reads = [r("mathematics", 4, 150, 150), r("mathematics", 8, 150, 151)];
        assert_eq!(summarize(&units(), &reads, 100).next, Some("m3".into()));
    }

    #[test]
    fn everything_done_has_no_next() {
        let reads = [r("environment", 6, 1, 1), r("environment", 9, 2, 2)];
        assert_eq!(summarize(&units()[3..], &reads, 100).next, None);
    }
}
