//! Who may create which kind of organisation.
use crate::can::{Actor, Role};

pub fn org_type_allowed(actor: &Actor, org_type: &str) -> bool {
    let active = |r: Role| actor.memberships.iter().any(|m| m.active && m.role == r);
    let platform = actor.platform_admin || active(Role::PlatformAdmin);
    match org_type {
        "tuition" => platform || active(Role::Teacher),
        "school" | "zone" | "province" => platform,
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::can::{Membership, Scope};

    fn teacher() -> Actor {
        Actor { id: 1, platform_admin: false, memberships: vec![Membership { org_id: 1, role: Role::Teacher, scope: Scope::Own, active: true }] }
    }

    #[test]
    fn teacher_cannot_create_school() {
        assert!(!org_type_allowed(&teacher(), "school"));
    }

    #[test]
    fn teacher_can_create_tuition() {
        assert!(org_type_allowed(&teacher(), "tuition"));
        let parent = Actor { id: 2, platform_admin: false, memberships: vec![] };
        assert!(!org_type_allowed(&parent, "tuition"));
    }

    #[test]
    fn platform_admin_can_create_school() {
        let a = Actor { id: 3, platform_admin: true, memberships: vec![] };
        assert!(org_type_allowed(&a, "school"));
        assert!(!org_type_allowed(&a, "platform"));
    }
}
