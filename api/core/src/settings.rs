//! Every admin-editable setting, its default and who may change it. Values inherit: class > school > zone > platform.
use crate::can::Role;
use serde::Serialize;
use serde_json::{json, Map, Value};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind { Bool, Int, Str, Enum, List }

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SettingDef {
    pub key: String,
    pub kind: Kind,
    pub default: Value,
    pub options: Vec<Value>,
    pub min: Option<i64>,
    pub max: Option<i64>,
    pub editors: Vec<Role>,
    pub group: &'static str,
    pub label_en: &'static str,
    pub label_si: &'static str,
    pub help_en: &'static str,
    pub help_si: &'static str,
}

#[allow(clippy::too_many_arguments)]
fn def(key: &str, kind: Kind, default: Value, options: Vec<Value>, school: bool, group: &'static str, label_en: &'static str, label_si: &'static str, help_en: &'static str, help_si: &'static str) -> SettingDef {
    let editors = if school { vec![Role::PlatformAdmin, Role::SchoolAdmin] } else { vec![Role::PlatformAdmin] };
    SettingDef { key: key.into(), kind, default, options, min: None, max: None, editors, group, label_en, label_si, help_en, help_si }
}

fn themes() -> Vec<Value> {
    crate::look::THEMES.iter().map(|t| json!(t)).collect()
}

/// Photos a school can put behind every page (keys under files.eschool.edu.lk/pics/).
pub const BACKGROUNDS: &[&str] = &["none", "sky/rainbow", "plants/tea", "plants/paddy", "animals/peacock", "sky/sun", "transport/train", "plants/bo-tree", "animals/elephant"];
pub const GAMES_LIST: &[&str] = &["maths", "words", "spell", "trace", "memory"];

pub fn registry() -> Vec<SettingDef> {
    let fw = || vec![json!("2016"), json!("2018"), json!("2019"), json!("2020"), json!("2026")];
    let mut r = vec![
        def("ui.languages", Kind::List, json!(["si", "en"]), vec![json!("si"), json!("en"), json!("ta")], true, "ui",
            "Languages", "භාෂා", "Languages people can choose.", "තෝරාගත හැකි භාෂා."),
        def("ui.childModeGrades", Kind::List, json!([1, 2]), (1..=5).map(|g| json!(g)).collect(), true, "ui",
            "Child mode grades", "ළමා ආකාරය ඇති ශ්‍රේණි", "Grades that get the large, picture-first screens.", "විශාල, පින්තූර මුල් කරගත් තිර ලැබෙන ශ්‍රේණි."),
        def("ui.theme.child", Kind::Enum, json!("clay"), themes(), true, "ui",
            "Child mode look", "ළමා ආකාරයේ පෙනුම", "Look of the child mode screens.", "ළමා ආකාරයේ තිරවල පෙනුම."),
        def("ui.theme.adult", Kind::Enum, json!("calm"), themes(), true, "ui",
            "Look for adults", "වැඩිහිටි පෙනුම", "Look of parent, teacher and admin screens.", "දෙමාපිය, ගුරු සහ පරිපාලක තිරවල පෙනුම."),
        def("roles.principal.enabled", Kind::Bool, json!(false), vec![], false, "roles",
            "Principal role", "විදුහල්පති භූමිකාව", "Allow principal accounts.", "විදුහල්පති ගිණුම් ඉඩ දෙන්න."),
        def("roles.zonal.enabled", Kind::Bool, json!(false), vec![], false, "roles",
            "Zonal officer role", "කලාප නිලධාරී භූමිකාව", "Allow zonal officer accounts.", "කලාප නිලධාරී ගිණුම් ඉඩ දෙන්න."),
        def("roles.reviewer.enabled", Kind::Bool, json!(false), vec![], false, "roles",
            "Reviewer role", "සමාලෝචක භූමිකාව", "Allow content reviewer accounts.", "අන්තර්ගත සමාලෝචක ගිණුම් ඉඩ දෙන්න."),
        def("org.isolated", Kind::Bool, json!(false), vec![], true, "org",
            "Separate site for this school", "මෙම පාසලට වෙනම අඩවියක්", "Hide other schools' people and content.", "වෙනත් පාසල්වල අය සහ අන්තර්ගතය සඟවන්න."),
        def("content.childrenSeeUnapproved", Kind::Bool, json!(false), vec![], false, "content",
            "Children see unapproved content", "අනුමත නොකළ අන්තර්ගතය ළමුන්ට පෙන්වන්න", "Off: children see only approved content.", "අක්‍රියයි නම්: ළමුන්ට පෙනෙන්නේ අනුමත අන්තර්ගතය පමණි."),
        def("ai.dailyQuotaPerUser", Kind::Int, json!(20), vec![], false, "ai",
            "AI questions per user per day", "දිනකට පරිශීලකයෙකුට AI ප්‍රශ්න", "0 turns AI help off.", "0 නම් AI උදව් අක්‍රියයි."),
        def("signup.teacherOpen", Kind::Bool, json!(true), vec![], false, "signup",
            "Teachers can sign up", "ගුරුවරුන්ට ලියාපදිංචි විය හැක", "Let teachers create their own accounts.", "ගුරුවරුන්ට තමන්ගේම ගිණුම් සෑදීමට ඉඩ දෙන්න."),
        def("pay.locked", Kind::List, json!([]), vec![json!("ask"), json!("papers")], false, "pay",
            "Features that need a plan", "සැලසුමක් අවශ්‍ය අංග", "Empty: everything is free. Government schools never pay.", "හිස් නම්: සියල්ල නොමිලේ. රජයේ පාසල් කිසිවිටෙක ගෙවන්නේ නැත."),
        def("ui.background", Kind::Enum, json!("none"), BACKGROUNDS.iter().map(|b| json!(b)).collect(), true, "ui",
            "Background photo", "පසුබිම් ඡායාරූපය", "A soft photo behind every page. Each person can change it on their own device.", "සෑම පිටුවක් පිටුපසම මෘදු ඡායාරූපයක්. එක් එක් අයට තම උපාංගයේ එය වෙනස් කළ හැක."),
        def("ui.textSize", Kind::Enum, json!("m"), ["s", "m", "l", "xl"].iter().map(|b| json!(b)).collect(), true, "ui",
            "Text size", "අකුරු ප්‍රමාණය", "Starting text size. Each person can change it on their own device.", "ආරම්භක අකුරු ප්‍රමාණය. එක් එක් අයට තම උපාංගයේ එය වෙනස් කළ හැක."),
        def("ui.welcome", Kind::Str, json!(""), vec![], true, "ui",
            "Welcome message", "පිළිගැනීමේ පණිවිඩය", "A short note shown at the top of every home page. Leave empty for none.", "සෑම මුල් පිටුවකම ඉහළින් පෙන්වන කෙටි සටහනක්. නැත්නම් හිස්ව තබන්න."),
        def("ui.sounds", Kind::Bool, json!(true), vec![], true, "fun",
            "Sounds and vibration", "ශබ්ද සහ කම්පනය", "Off: no game sounds or phone vibration for anyone.", "අක්‍රියයි නම්: කිසිවෙකුට ක්‍රීඩා ශබ්ද හෝ කම්පනය නැත."),
        def("ui.celebrations", Kind::Bool, json!(true), vec![], true, "fun",
            "Celebrations", "සැමරුම්", "Confetti and level-up pop-ups when children do well.", "ළමුන් හොඳින් කළ විට වර්ණ කඩදාසි සහ මට්ටම් ඉහළ යාමේ පණිවිඩ."),
        def("ui.tour", Kind::Bool, json!(true), vec![], true, "fun",
            "Welcome tour", "පිළිගැනීමේ චාරිකාව", "A short guided tour the first time someone signs in.", "කෙනෙකු පළමු වරට පිවිසෙන විට කෙටි මඟ පෙන්වීමක්."),
        def("games.enabled", Kind::List, json!(GAMES_LIST), GAMES_LIST.iter().map(|g| json!(g)).collect(), true, "fun",
            "Games children can play", "ළමුන්ට සෙල්ලම් කළ හැකි ක්‍රීඩා", "Untick a game to hide it.", "ක්‍රීඩාවක් සැඟවීමට සලකුණ ඉවත් කරන්න."),
        def("scores.boardForPupils", Kind::Bool, json!(true), vec![], true, "fun",
            "Class scoreboard for pupils", "සිසුන්ට පන්ති ලකුණු පුවරුව", "Off: pupils see only their own points, not the class board.", "අක්‍රියයි නම්: සිසුන්ට පෙනෙන්නේ තමන්ගේ ලකුණු පමණි."),
        def("papers.enabled", Kind::Bool, json!(true), vec![], true, "content",
            "Past papers", "පසුගිය ප්‍රශ්න පත්‍ර", "Off: hide the past papers pages.", "අක්‍රියයි නම්: පසුගිය ප්‍රශ්න පත්‍ර පිටු සඟවන්න."),
        def("pay.bankDetails", Kind::Str, json!(""), vec![], false, "pay",
            "Bank details for slips", "ස්ලිප් සඳහා බැංකු විස්තර", "Bank, branch, account name and number shown on the pay page.", "ගෙවීම් පිටුවේ පෙන්වන බැංකුව, ශාඛාව, ගිණුමේ නම සහ අංකය."),
        def("app.android.minVersionCode", Kind::Int, json!(0), vec![], false, "app",
            "Oldest Android app allowed", "අවසර ඇති පැරණිම Android යෙදුම", "Apps with a lower version code must update before they can connect.", "මීට අඩු අනුවාද කේතයක් ඇති යෙදුම් සම්බන්ධ වීමට පෙර යාවත්කාලීන කළ යුතුය."),
        def("app.android.latestVersionCode", Kind::Int, json!(0), vec![], false, "app",
            "Newest Android app", "නවතම Android යෙදුම", "Apps below this offer an update.", "මීට අඩු යෙදුම් යාවත්කාලීනයක් පෙන්වයි."),
        def("app.android.updateUrl", Kind::Str, json!("https://play.google.com/store/apps/details?id=lk.eudora.lms"), vec![], false, "app",
            "Android update link", "Android යාවත්කාලීන සබැඳිය", "Where the app sends people to update.", "යාවත්කාලීන කිරීමට යෙදුම යවන ස්ථානය."),
    ];
    let labels = [
        ("Grade 1 syllabus", "1 ශ්‍රේණියේ විෂය නිර්දේශය"), ("Grade 2 syllabus", "2 ශ්‍රේණියේ විෂය නිර්දේශය"),
        ("Grade 3 syllabus", "3 ශ්‍රේණියේ විෂය නිර්දේශය"), ("Grade 4 syllabus", "4 ශ්‍රේණියේ විෂය නිර්දේශය"),
        ("Grade 5 syllabus", "5 ශ්‍රේණියේ විෂය නිර්දේශය"),
    ];
    for (g, (default, label)) in ["2026", "2016", "2018", "2019", "2020"].iter().zip(labels).enumerate() {
        r.push(def(&format!("curriculum.framework.g{}", g + 1), Kind::Enum, json!(default), fw(), true, "curriculum",
            label.0, label.1, "Which syllabus year this grade follows.", "මෙම ශ්‍රේණිය අනුගමනය කරන විෂය නිර්දේශ වර්ෂය."));
    }
    r.extend(crate::settings_more::more());
    for d in r.iter_mut().filter(|d| d.key == "ai.dailyQuotaPerUser") {
        d.min = Some(0);
        d.max = Some(500);
    }
    r
}

pub fn find(key: &str) -> Option<SettingDef> {
    registry().into_iter().find(|d| d.key == key)
}

/// Each key's value from the nearest org in `chain` (self first) that sets it, else the default.
/// `rows` are (org_id, key, JSON text).
pub fn resolve(chain: &[i64], rows: &[(i64, String, String)]) -> Map<String, Value> {
    registry()
        .into_iter()
        .map(|d| {
            let v = chain
                .iter()
                .find_map(|o| rows.iter().find(|(ro, k, _)| ro == o && *k == d.key))
                .and_then(|(_, _, t)| serde_json::from_str::<Value>(t).ok())
                .filter(|v| valid(&d, v))
                .unwrap_or(d.default.clone());
            (d.key, v)
        })
        .collect()
}

pub fn validate(key: &str, v: &Value) -> Option<String> {
    let Some(d) = find(key) else { return Some(format!("Unknown setting {key}.")) };
    (!valid(&d, v)).then(|| format!("Invalid value for {key}."))
}

fn valid(d: &SettingDef, v: &Value) -> bool {
    match d.kind {
        Kind::Bool => v.is_boolean(),
        Kind::Int => v.as_i64().is_some_and(|i| d.min.is_none_or(|m| i >= m) && d.max.is_none_or(|m| i <= m)),
        Kind::Str => v.as_str().is_some_and(|s| s.chars().count() <= 500),
        Kind::Enum => d.options.contains(v),
        Kind::List => v.as_array().is_some_and(|a| a.iter().all(|x| d.options.contains(x))),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn grade1_framework_defaults_to_2026() {
        assert_eq!(resolve(&[1], &[])["curriculum.framework.g1"], json!("2026"));
    }

    #[test]
    fn grades_3_and_4_default_to_their_current_frameworks() {
        let r = resolve(&[1], &[]);
        assert_eq!((r["curriculum.framework.g3"].clone(), r["curriculum.framework.g4"].clone()), (json!("2018"), json!("2019")));
        assert!(validate("curriculum.framework.g3", &json!("2018")).is_none());
    }

    #[test]
    fn nearest_org_wins() {
        let rows = vec![(1, "ai.dailyQuotaPerUser".to_string(), "50".to_string()), (5, "ai.dailyQuotaPerUser".to_string(), "10".to_string())];
        assert_eq!(resolve(&[5, 1], &rows)["ai.dailyQuotaPerUser"], json!(10));
        assert_eq!(resolve(&[5, 1], &rows[..1])["ai.dailyQuotaPerUser"], json!(50));
    }

    #[test]
    fn validation() {
        assert!(validate("ai.dailyQuotaPerUser", &json!(900)).is_some());
        assert!(validate("ai.dailyQuotaPerUser", &json!(30)).is_none());
        assert!(validate("curriculum.framework.g2", &json!("2026")).is_none());
        assert!(validate("curriculum.framework.g2", &json!("1999")).is_some());
        assert!(validate("ui.languages", &json!(["si", "xx"])).is_some());
        assert!(validate("ui.childModeGrades", &json!([1, 2])).is_none());
        assert!(validate("no.such.key", &json!(true)).is_some());
        assert_eq!(find("ui.theme.child").unwrap().default, json!("clay"));
        assert_eq!(find("ui.theme.adult").unwrap().default, json!("calm"));
        assert!(validate("ui.theme.adult", &json!("storybook")).is_none());
        assert!(validate("ui.theme.adult", &json!("neon")).is_some());
    }

    #[test]
    fn every_def_has_both_labels() {
        for d in registry() {
            assert!(!d.label_en.is_empty() && !d.label_si.is_empty(), "{}", d.key);
        }
    }
}
