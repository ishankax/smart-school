//! Checks the core migration declares every table later tasks rely on.
const SQL: &str = include_str!(concat!(env!("CARGO_MANIFEST_DIR"), "/../../migrations/0001_core.sql"));

#[test]
fn every_core_table_is_created() {
    for t in ["orgs", "users", "sessions", "memberships", "family_links", "settings", "audit_log", "error_log", "rate_limits"] {
        assert!(SQL.contains(&format!("CREATE TABLE {t} (")), "missing table {t}");
    }
}

#[test]
fn platform_org_is_seeded() {
    assert!(SQL.contains("INSERT INTO orgs"));
    assert!(SQL.contains("'Smart School'"));
}

#[test]
fn role_check_lists_all_eight_roles() {
    for r in ["student", "parent", "teacher", "school_admin", "principal", "zonal_officer", "reviewer", "platform_admin"] {
        assert!(SQL.contains(&format!("'{r}'")), "missing role {r}");
    }
}
