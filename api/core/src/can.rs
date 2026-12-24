//! Every permission decision. Routes never check roles themselves.
use std::collections::{HashMap, HashSet};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, serde::Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Role { Student, Parent, Teacher, SchoolAdmin, Principal, ZonalOfficer, Reviewer, PlatformAdmin }

impl Role {
    pub const ALL: [Role; 8] = [Role::Student, Role::Parent, Role::Teacher, Role::SchoolAdmin, Role::Principal, Role::ZonalOfficer, Role::Reviewer, Role::PlatformAdmin];
    pub fn as_str(self) -> &'static str {
        match self {
            Role::Student => "student", Role::Parent => "parent", Role::Teacher => "teacher", Role::SchoolAdmin => "school_admin",
            Role::Principal => "principal", Role::ZonalOfficer => "zonal_officer", Role::Reviewer => "reviewer", Role::PlatformAdmin => "platform_admin",
        }
    }
    pub fn parse(s: &str) -> Option<Role> {
        Role::ALL.into_iter().find(|r| r.as_str() == s)
    }
}

/// How much of an org a teacher can see: children they made, one grade, or everyone.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Scope { Own, Grade(u8), School }

impl Scope {
    pub fn parse(s: &str) -> Option<Scope> {
        match s {
            "own" => Some(Scope::Own),
            "school" => Some(Scope::School),
            _ => s.strip_prefix("grade:")?.parse().ok().filter(|g| (1..=13).contains(g)).map(Scope::Grade),
        }
    }
    pub fn as_string(self) -> String {
        match self { Scope::Own => "own".into(), Scope::School => "school".into(), Scope::Grade(g) => format!("grade:{g}") }
    }
}

#[derive(Debug, Clone)]
pub struct Membership { pub org_id: i64, pub role: Role, pub scope: Scope, pub active: bool }

#[derive(Debug, Clone)]
pub struct Actor { pub id: i64, pub platform_admin: bool, pub memberships: Vec<Membership> }

/// The relations a decision needs, loaded only for the users and orgs involved.
#[derive(Debug, Clone, Default)]
pub struct Facts {
    pub parents_of: HashMap<i64, HashSet<i64>>,
    pub created_by: HashMap<i64, i64>,
    pub orgs_of: HashMap<i64, HashSet<i64>>,
    pub grade_of: HashMap<i64, u8>,
    pub org_parent: HashMap<i64, i64>,
    /// Users who sign in with a PIN (children). Only they can be edited by someone else.
    pub pin: HashSet<i64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Action { UserView, UserEdit, ChildCreate, MembershipApprove, OrgSettingsEdit, DocUpload, AdminView, ClassCreate, ClassManage }

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Target { User(i64), Org(i64), Class { org: i64, teacher: i64 }, None }

impl Actor {
    fn active(&self) -> impl Iterator<Item = &Membership> {
        self.memberships.iter().filter(|m| m.active)
    }
    fn is_platform(&self) -> bool {
        self.platform_admin || self.active().any(|m| m.role == Role::PlatformAdmin)
    }
}

/// True when `anc` is `org` or one of its ancestors.
fn covers(anc: i64, org: i64, f: &Facts) -> bool {
    let mut cur = Some(org);
    for _ in 0..16 {
        match cur {
            Some(o) if o == anc => return true,
            Some(o) => cur = f.org_parent.get(&o).copied(),
            None => return false,
        }
    }
    false
}

fn family(a: &Actor, user: i64, f: &Facts) -> bool {
    a.id == user || f.parents_of.get(&user).is_some_and(|p| p.contains(&a.id)) || f.created_by.get(&user) == Some(&a.id)
}

fn admin_over_user(a: &Actor, user: i64, f: &Facts, roles: &[Role]) -> bool {
    let orgs = f.orgs_of.get(&user);
    a.active().any(|m| roles.contains(&m.role) && orgs.is_some_and(|os| os.iter().any(|o| covers(m.org_id, *o, f))))
}

fn admin_over_org(a: &Actor, org: i64, f: &Facts) -> bool {
    a.active().any(|m| m.role == Role::SchoolAdmin && covers(m.org_id, org, f))
}

pub fn can(actor: &Actor, action: Action, target: Target, facts: &Facts) -> bool {
    if actor.is_platform() {
        return true;
    }
    let f = facts;
    match (action, target) {
        (Action::UserView, Target::User(u)) => {
            family(actor, u, f)
                || admin_over_user(actor, u, f, &[Role::SchoolAdmin, Role::Principal, Role::ZonalOfficer])
                || actor.active().any(|m| {
                    m.role == Role::Teacher
                        && f.orgs_of.get(&u).is_some_and(|os| os.contains(&m.org_id))
                        && match m.scope {
                            Scope::Own => f.created_by.get(&u) == Some(&actor.id),
                            Scope::Grade(g) => f.grade_of.get(&u) == Some(&g),
                            Scope::School => true,
                        }
                })
        }
        // Resetting a secret: only another person's PIN child, never an adult (account takeover) or yourself.
        (Action::UserEdit, Target::User(u)) => {
            u != actor.id && f.pin.contains(&u) && (family(actor, u, f) || admin_over_user(actor, u, f, &[Role::SchoolAdmin]))
        }
        (Action::ChildCreate, _) => actor.active().any(|m| matches!(m.role, Role::Parent | Role::Teacher)),
        (Action::MembershipApprove | Action::OrgSettingsEdit | Action::DocUpload, Target::Org(o)) => admin_over_org(actor, o, f),
        (Action::ClassCreate, Target::Org(o)) => {
            admin_over_org(actor, o, f) || actor.active().any(|m| m.org_id == o && matches!(m.role, Role::Teacher | Role::SchoolAdmin))
        }
        // The class teacher runs the class; school admins above it can step in. Other teachers cannot.
        (Action::ClassManage, Target::Class { org, teacher }) => actor.id == teacher || admin_over_org(actor, org, f),
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // Orgs: zone 10 under platform 1; schools 11 (A) and 12 (B) under the zone.
    // Children: 201 (grade 5, A, made by parent 101, parents 101+102), 202 (grade 5, A, made by teacher 301,
    // parent 103), 203 (grade 5, B, made by parent 103).
    fn facts() -> Facts {
        let mut f = Facts::default();
        f.parents_of.insert(201, [101, 102].into());
        f.parents_of.insert(202, [103].into());
        f.parents_of.insert(203, [103].into());
        f.created_by.extend([(201, 101), (202, 301), (203, 103)]);
        f.orgs_of.insert(201, [11].into());
        f.orgs_of.insert(202, [11].into());
        f.orgs_of.insert(203, [12].into());
        f.grade_of.extend([(201, 5), (202, 5), (203, 5)]);
        f.org_parent.extend([(10, 1), (11, 10), (12, 10)]);
        f.pin.extend([201, 202, 203]);
        f
    }
    fn m(org_id: i64, role: Role, scope: Scope, active: bool) -> Membership {
        Membership { org_id, role, scope, active }
    }
    fn actor(id: i64, ms: Vec<Membership>) -> Actor {
        Actor { id, platform_admin: false, memberships: ms }
    }
    fn sees(a: &Actor, user: i64) -> bool {
        can(a, Action::UserView, Target::User(user), &facts())
    }

    #[test]
    fn teacher_member_creates_class_in_own_org_only() {
        let t = actor(301, vec![m(11, Role::Teacher, Scope::Own, true)]);
        assert!(can(&t, Action::ClassCreate, Target::Org(11), &facts()));
        assert!(!can(&t, Action::ClassCreate, Target::Org(12), &facts()));
        let pending = actor(302, vec![m(11, Role::Teacher, Scope::Own, false)]);
        assert!(!can(&pending, Action::ClassCreate, Target::Org(11), &facts()));
        let parent = actor(101, vec![m(11, Role::Parent, Scope::Own, true)]);
        assert!(!can(&parent, Action::ClassCreate, Target::Org(11), &facts()));
        let zone_admin = actor(401, vec![m(10, Role::SchoolAdmin, Scope::School, true)]);
        assert!(can(&zone_admin, Action::ClassCreate, Target::Org(11), &facts()));
    }

    #[test]
    fn class_teacher_and_school_admin_manage_class() {
        let class = Target::Class { org: 11, teacher: 301 };
        assert!(can(&actor(301, vec![m(11, Role::Teacher, Scope::Own, true)]), Action::ClassManage, class, &facts()));
        assert!(!can(&actor(302, vec![m(11, Role::Teacher, Scope::School, true)]), Action::ClassManage, class, &facts()));
        assert!(!can(&actor(101, vec![m(11, Role::Parent, Scope::Own, true)]), Action::ClassManage, class, &facts()));
        assert!(can(&actor(402, vec![m(11, Role::SchoolAdmin, Scope::School, true)]), Action::ClassManage, class, &facts()));
        assert!(!can(&actor(403, vec![m(12, Role::SchoolAdmin, Scope::School, true)]), Action::ClassManage, class, &facts()));
    }

    #[test]
    fn parent_sees_only_own_children() {
        let p1 = actor(101, vec![m(1, Role::Parent, Scope::Own, true)]);
        assert!(sees(&p1, 201));
        assert!(!sees(&p1, 202));
        assert!(!sees(&p1, 203));
    }

    #[test]
    fn second_linked_parent_sees_child() {
        assert!(sees(&actor(102, vec![m(1, Role::Parent, Scope::Own, true)]), 201));
    }

    #[test]
    fn own_scope_teacher_sees_only_children_they_made() {
        let t1 = actor(301, vec![m(11, Role::Teacher, Scope::Own, true)]);
        assert!(sees(&t1, 202));
        assert!(!sees(&t1, 201));
    }

    #[test]
    fn grade_scope_teacher_sees_that_grade_in_own_school_only() {
        let t2 = actor(302, vec![m(11, Role::Teacher, Scope::Grade(5), true)]);
        assert!(sees(&t2, 201) && sees(&t2, 202));
        assert!(!sees(&t2, 203));
        let t4 = actor(304, vec![m(11, Role::Teacher, Scope::Grade(4), true)]);
        assert!(!sees(&t4, 201));
    }

    #[test]
    fn pending_membership_grants_nothing() {
        let t3 = actor(303, vec![m(11, Role::Teacher, Scope::School, false)]);
        assert!(!sees(&t3, 201) && !sees(&t3, 202));
        assert!(!can(&t3, Action::ChildCreate, Target::None, &facts()));
    }

    #[test]
    fn zonal_officer_sees_schools_in_zone() {
        let z = actor(401, vec![m(10, Role::ZonalOfficer, Scope::School, true)]);
        assert!(sees(&z, 201) && sees(&z, 203));
    }

    #[test]
    fn platform_admin_sees_all() {
        let a = Actor { id: 501, platform_admin: true, memberships: vec![] };
        assert!(sees(&a, 201) && sees(&a, 202) && sees(&a, 203));
        assert!(can(&a, Action::AdminView, Target::None, &facts()));
    }

    #[test]
    fn child_cannot_view_parent() {
        let c = actor(201, vec![m(11, Role::Student, Scope::Own, true)]);
        assert!(!sees(&c, 101));
        assert!(sees(&c, 201));
    }

    #[test]
    fn only_school_admin_or_platform_approves() {
        let f = facts();
        let p1 = actor(101, vec![m(11, Role::Parent, Scope::Own, true)]);
        assert!(!can(&p1, Action::MembershipApprove, Target::Org(11), &f));
        let sa = actor(601, vec![m(11, Role::SchoolAdmin, Scope::School, true)]);
        assert!(can(&sa, Action::MembershipApprove, Target::Org(11), &f));
        assert!(!can(&sa, Action::MembershipApprove, Target::Org(12), &f));
        assert!(can(&sa, Action::OrgSettingsEdit, Target::Org(11), &f));
        assert!(!can(&sa, Action::AdminView, Target::None, &f));
    }

    #[test]
    fn parents_and_teachers_create_children_students_do_not() {
        let f = facts();
        assert!(can(&actor(101, vec![m(1, Role::Parent, Scope::Own, true)]), Action::ChildCreate, Target::None, &f));
        assert!(can(&actor(301, vec![m(11, Role::Teacher, Scope::Own, true)]), Action::ChildCreate, Target::None, &f));
        assert!(!can(&actor(201, vec![m(11, Role::Student, Scope::Own, true)]), Action::ChildCreate, Target::None, &f));
    }

    #[test]
    fn edit_rights() {
        let f = facts();
        assert!(can(&actor(102, vec![]), Action::UserEdit, Target::User(201), &f));
        assert!(!can(&actor(302, vec![m(11, Role::Teacher, Scope::Grade(5), true)]), Action::UserEdit, Target::User(201), &f));
        assert!(can(&actor(601, vec![m(11, Role::SchoolAdmin, Scope::School, true)]), Action::UserEdit, Target::User(201), &f));
    }

    #[test]
    fn scope_and_role_parse() {
        assert_eq!(Scope::parse("grade:3"), Some(Scope::Grade(3)));
        assert_eq!(Scope::parse("grade:13"), Some(Scope::Grade(13)));
        assert_eq!(Scope::parse("grade:14"), None);
        assert_eq!(Scope::parse("school"), Some(Scope::School));
        assert_eq!(Role::parse("zonal_officer"), Some(Role::ZonalOfficer));
        assert_eq!(Role::parse("king"), None);
        assert_eq!(Role::ZonalOfficer.as_str(), "zonal_officer");
    }

    #[test]
    fn edit_only_reaches_pin_children_never_adults_or_self() {
        let mut f = facts();
        // 701 is an adult (password account) who was made a member of school 11.
        f.orgs_of.insert(701, [11].into());
        let admin = actor(601, vec![m(11, Role::SchoolAdmin, Scope::School, true)]);
        assert!(can(&admin, Action::UserEdit, Target::User(201), &f));
        assert!(!can(&admin, Action::UserEdit, Target::User(701), &f), "admin may not reset an adult's password");
        assert!(!can(&admin, Action::UserEdit, Target::User(601), &f), "nobody resets their own secret this way");
        assert!(!can(&actor(101, vec![]), Action::UserEdit, Target::User(101), &f));
        assert!(can(&actor(101, vec![]), Action::UserEdit, Target::User(201), &f));
    }
}
