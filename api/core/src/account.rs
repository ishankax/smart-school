//! Account deletion (B8): which rows go, which are blanked, which stay attached to the anonymised user row.

/// What deleting a user does to one table column that points at users.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Step {
    /// The rows are personal: delete them.
    Delete,
    /// The user's own message text is emptied; the row stays so teacher threads keep their order.
    Blank,
    /// School or financial record, or an actor column: kept, pointing at the anonymised user.
    Keep,
}

/// Every column that holds a user id, and what deletion does to it. A new table with a user column fails
/// `every_user_column_is_classified` until it is added here.
pub const PLAN: &[(&str, &str, Step)] = &[
    ("sessions", "user_id", Step::Delete),
    ("family_links", "child_id", Step::Delete),
    ("family_links", "parent_id", Step::Delete),
    ("memberships", "user_id", Step::Delete),
    ("student_profiles", "user_id", Step::Delete),
    ("measures", "user_id", Step::Delete),
    ("page_reads", "user_id", Step::Delete),
    ("scores", "user_id", Step::Delete),
    ("question_attempts", "user_id", Step::Delete),
    ("mock_results", "user_id", Step::Delete),
    ("paper_attempts", "user_id", Step::Delete),
    ("class_students", "user_id", Step::Delete),
    ("group_members", "user_id", Step::Delete),
    ("idempotency", "user_id", Step::Delete),
    ("entitlements", "user_id", Step::Delete),
    ("reset_codes", "user_id", Step::Delete),
    ("notify_prefs", "user_id", Step::Delete),
    ("notify_log", "user_id", Step::Delete),
    ("parent_messages", "from_user", Step::Blank),
    ("attendance", "user_id", Step::Keep),
    ("term_marks", "user_id", Step::Keep),
    ("competency_levels", "user_id", Step::Keep),
    ("report_comments", "user_id", Step::Keep),
    ("audit_log", "actor_id", Step::Keep),
    ("orders", "buyer_id", Step::Keep),
    ("orders", "child_id", Step::Keep),
    ("orders", "decided_by", Step::Keep),
    ("parent_messages", "child_id", Step::Keep),
    ("parent_messages", "from_teacher", Step::Keep), // a 0/1 flag, not a user id
    ("access_keys", "created_by", Step::Keep),
    ("access_keys", "used_by", Step::Keep),
    ("attendance", "marked_by", Step::Keep),
    ("class_notices", "created_by", Step::Keep),
    ("class_students", "added_by", Step::Keep),
    ("classes", "teacher_id", Step::Keep),
    ("competency_levels", "marked_by", Step::Keep),
    ("documents", "uploaded_by", Step::Keep),
    ("group_tasks", "created_by", Step::Keep),
    ("measures", "recorded_by", Step::Keep),
    ("memberships", "granted_by", Step::Keep),
    ("orgs", "created_by", Step::Keep),
    ("orgs", "parent_id", Step::Keep), // a parent org, not a user
    ("record_entries", "updated_by", Step::Keep),
    ("settings", "updated_by", Step::Keep),
    ("student_profiles", "updated_by", Step::Keep),
    ("task_status", "marked_by", Step::Keep),
    ("unit_lessons", "updated_by", Step::Keep),
    ("unit_lessons_new", "updated_by", Step::Keep),
    ("unit_videos", "updated_by", Step::Keep),
    ("users", "created_by", Step::Keep),
];

/// The SQL that deletes user `?1`, in order (one D1 batch). The users row is anonymised last.
pub fn statements() -> Vec<String> {
    let mut out: Vec<String> = PLAN
        .iter()
        .filter_map(|(t, c, step)| match step {
            Step::Delete => Some(format!("DELETE FROM {t} WHERE {c} = ?1")),
            Step::Blank => Some(format!("UPDATE {t} SET body = '' WHERE {c} = ?1")),
            Step::Keep => None,
        })
        .collect();
    // Random hash and salt (?2, ?3) so no secret can ever match again.
    out.push(
        "UPDATE users SET name = 'Deleted user', username = NULL, email = NULL, phone = NULL, link_code = NULL, avatar = NULL, \
         secret_hash = ?2, salt = ?3, disabled = 1, deleted_at = ?4 WHERE id = ?1"
            .into(),
    );
    out
}

/// Real accounts the smoke cleanup must never touch, even if one were renamed to start with "smoke".
pub const PROTECTED: &[i64] = &[27, 28, 57];

/// SQL that runs the deletion PLAN for the given smoke test users (live smoke runs leave about 10 a run).
/// Every statement only reaches ids that are in `ids`, still named `smoke%`, not deleted and not PROTECTED,
/// so a wrong id list can never touch a real account. Hash and salt are random per row; the users row goes last,
/// after which the guard no longer matches (safe to run twice). Errors on an empty list or a protected id.
pub fn smoke_cleanup(ids: &[i64]) -> Result<Vec<String>, String> {
    if ids.is_empty() {
        return Err("no smoke user ids".into());
    }
    if let Some(p) = ids.iter().find(|i| PROTECTED.contains(i)) {
        return Err(format!("refusing protected user {p}"));
    }
    let list = |v: &[i64]| v.iter().map(i64::to_string).collect::<Vec<_>>().join(",");
    let guard = format!(
        "IN (SELECT id FROM users WHERE id IN ({}) AND name LIKE 'smoke%' AND deleted_at IS NULL AND id NOT IN ({}))",
        list(ids),
        list(PROTECTED)
    );
    Ok(statements()
        .into_iter()
        .map(|s| {
            s.replace("= ?1", &guard)
                .replace("?2", "lower(hex(randomblob(32)))")
                .replace("?3", "lower(hex(randomblob(32)))")
                .replace("?4", "CAST(strftime('%s','now') AS INTEGER)")
        })
        .collect())
}

/// The PIN children an adult's deletion takes along: ones they created that no other adult is linked to.
/// `created` = PIN children with created_by = the adult; `links` = (child, parent) for those children.
pub fn children_to_delete(adult: i64, created: &[i64], links: &[(i64, i64)]) -> Vec<i64> {
    created.iter().copied().filter(|c| !links.iter().any(|(ch, p)| ch == c && *p != adult)).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn children_with_another_parent_stay() {
        assert_eq!(children_to_delete(1, &[10, 11, 12], &[(10, 1), (11, 1), (11, 2)]), vec![10, 12]);
        assert!(children_to_delete(1, &[], &[(10, 2)]).is_empty());
    }

    #[test]
    fn statements_end_with_the_anonymised_row() {
        let s = statements();
        assert!(s.iter().any(|x| x == "DELETE FROM sessions WHERE user_id = ?1"));
        assert!(s.iter().any(|x| x.starts_with("UPDATE parent_messages SET body = ''")));
        assert!(!s.iter().any(|x| x.contains("attendance") || x.contains("audit_log")));
        assert!(s.last().unwrap().starts_with("UPDATE users SET name = 'Deleted user'"));
    }

    #[test]
    fn smoke_cleanup_is_guarded() {
        assert!(smoke_cleanup(&[]).is_err());
        for p in PROTECTED {
            assert!(smoke_cleanup(&[100, *p]).unwrap_err().contains(&p.to_string()));
        }
        let s = smoke_cleanup(&[100, 101]).unwrap();
        assert_eq!(s.len(), statements().len());
        for x in &s {
            assert!(!x.contains('?'), "unbound placeholder: {x}");
            assert!(x.contains("id IN (100,101) AND name LIKE 'smoke%' AND deleted_at IS NULL AND id NOT IN (27,28,57)"), "{x}");
        }
        assert!(s.last().unwrap().starts_with("UPDATE users SET name = 'Deleted user'"));
        assert!(s.last().unwrap().contains("secret_hash = lower(hex(randomblob(32)))"));
    }
    /// Reads every migration and fails on a user-like column that PLAN does not classify.
    #[test]
    fn every_user_column_is_classified() {
        let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/../../migrations");
        let mut sql = String::new();
        let mut files: Vec<_> = std::fs::read_dir(dir).unwrap().map(|e| e.unwrap().path()).collect();
        files.sort();
        for f in files {
            sql.push_str(&std::fs::read_to_string(f).unwrap());
            sql.push('\n');
        }
        let userish = |c: &str| ["user", "_by", "child", "buyer", "teacher", "parent", "actor"].iter().any(|k| c.contains(k));
        let mut missing = vec![];
        let mut table = String::new();
        for line in sql.lines() {
            let l = line.trim();
            if let Some(rest) = l.strip_prefix("CREATE TABLE ") {
                table = rest.trim_start_matches("IF NOT EXISTS ").split(|c: char| c == ' ' || c == '(').next().unwrap().to_string();
                continue;
            }
            let (t, col) = if let Some(rest) = l.strip_prefix("ALTER TABLE ") {
                let w: Vec<&str> = rest.split_whitespace().collect();
                if w.len() < 5 || w[1] != "ADD" { continue; }
                (w[0].to_string(), w[3].to_string())
            } else if !table.is_empty() && l.contains(" INTEGER") {
                (table.clone(), l.split_whitespace().next().unwrap().to_string())
            } else {
                if l.starts_with(");") { table.clear(); }
                continue;
            };
            if userish(&col) && !PLAN.iter().any(|(pt, pc, _)| *pt == t && *pc == col) {
                missing.push(format!("{t}.{col}"));
            }
        }
        missing.sort();
        missing.dedup();
        assert!(missing.is_empty(), "classify these columns in account::PLAN: {missing:?}");
    }
}
