//! Auto groups for a class: random (seeded) or mixed by progress, sizes balanced.

pub const MIN_SIZE: usize = 2;
pub const MAX_SIZE: usize = 8;

/// How many groups `n` children make at `size` per group: ceil(n/size), at least 1 when there are children.
pub fn group_count(n: usize, size: usize) -> usize {
    if n == 0 {
        return 0;
    }
    n.div_ceil(size.max(1)).max(1)
}

/// xorshift64*: small, seedable, good enough to shuffle a class list.
fn next(state: &mut u64) -> u64 {
    let mut x = *state;
    x ^= x >> 12;
    x ^= x << 25;
    x ^= x >> 27;
    *state = x;
    x.wrapping_mul(0x2545_F491_4F6C_DD1D)
}

/// `ids` are (child id, score 0-100). Random: seeded shuffle, then deal in turn. Mixed: strongest first, dealt in a
/// snake (1,2,3,3,2,1,...) so each group gets a spread. Group sizes differ by at most one.
pub fn make(ids: &[(i64, f64)], size: usize, mixed: bool, seed: u64) -> Vec<Vec<i64>> {
    let k = group_count(ids.len(), size);
    let mut order: Vec<(i64, f64)> = ids.to_vec();
    if mixed {
        order.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal).then(a.0.cmp(&b.0)));
    } else {
        order.sort_by_key(|x| x.0);
        let mut st = seed | 1;
        for i in (1..order.len()).rev() {
            let j = (next(&mut st) % (i as u64 + 1)) as usize;
            order.swap(i, j);
        }
    }
    let mut groups = vec![Vec::new(); k];
    for (i, (id, _)) in order.iter().enumerate() {
        let round = i / k;
        let pos = i % k;
        let g = if mixed && round % 2 == 1 { k - 1 - pos } else { pos };
        groups[g].push(*id);
    }
    groups
}

#[cfg(test)]
mod tests {
    use super::*;

    fn kids(n: i64) -> Vec<(i64, f64)> {
        (1..=n).map(|i| (i, (i * 7 % 100) as f64)).collect()
    }

    #[test]
    fn counts_round_up() {
        assert_eq!(group_count(0, 4), 0);
        assert_eq!(group_count(1, 4), 1);
        assert_eq!(group_count(11, 4), 3);
        assert_eq!(group_count(12, 4), 3);
        assert_eq!(group_count(3, 8), 1);
    }

    #[test]
    fn sizes_are_balanced_and_everyone_once() {
        for mixed in [false, true] {
            let g = make(&kids(11), 4, mixed, 42);
            let mut sizes: Vec<usize> = g.iter().map(Vec::len).collect();
            sizes.sort();
            assert_eq!(sizes, vec![3, 4, 4]);
            let mut all: Vec<i64> = g.concat();
            all.sort();
            assert_eq!(all, (1..=11).collect::<Vec<_>>());
        }
    }

    #[test]
    fn tiny_class_is_one_group() {
        assert_eq!(make(&kids(1), 4, false, 1), vec![vec![1]]);
        assert!(make(&[], 4, true, 1).is_empty());
    }

    #[test]
    fn mixed_spreads_the_strongest() {
        let ids: Vec<(i64, f64)> = (1..=8).map(|i| (i, (100 - i * 10) as f64)).collect(); // 1 strongest
        let g = make(&ids, 4, true, 0);
        assert_eq!(g, vec![vec![1, 4, 5, 8], vec![2, 3, 6, 7]]);
        let avg = |v: &Vec<i64>| v.iter().map(|i| (100 - i * 10) as f64).sum::<f64>() / v.len() as f64;
        assert!((avg(&g[0]) - avg(&g[1])).abs() <= 10.0);
    }

    #[test]
    fn random_is_seeded() {
        assert_eq!(make(&kids(20), 5, false, 7), make(&kids(20), 5, false, 7));
        assert_ne!(make(&kids(20), 5, false, 7), make(&kids(20), 5, false, 8));
    }
}
