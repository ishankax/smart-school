//! On-screen activity of a unit (lesson kind "activity"): JSON `{"tasks":[...]}` with eight task types. The same rules
//! live in `public/activities/logic.js` (taskOk) and `scripts/lessons/activities.py` (valid); keep the three in step.
//! A lab pack (lesson kind "lab", docs/2026-12-13-primary-labs-round3-design.md) is `{"title", "intro"?, "tasks"}` and
//! may also use five hands-on types: label, trace, build, record, spot (`valid_lab`; JS twin `labOk` in logic.js).
use serde_json::Value;

pub const MAX_TASKS: usize = 12;
const MAX_TEXT: usize = 300;

fn text(v: &Value, what: &str) -> Result<(), String> {
    match v.as_str() {
        Some(s) if !s.trim().is_empty() && s.chars().count() <= MAX_TEXT => Ok(()),
        _ => Err(format!("{what} must be text of 1 to {MAX_TEXT} letters")),
    }
}

fn list<'a>(t: &'a Value, key: &str, min: usize, max: usize) -> Result<&'a Vec<Value>, String> {
    match t[key].as_array() {
        Some(a) if (min..=max).contains(&a.len()) => Ok(a),
        _ => Err(format!("\"{key}\" needs {min} to {max} entries")),
    }
}

fn index(v: &Value, len: usize, what: &str) -> Result<(), String> {
    match v.as_u64() {
        Some(i) if (i as usize) < len => Ok(()),
        _ => Err(format!("{what} must be a number from 0 to {}", len.saturating_sub(1))),
    }
}

/// Labelled figures and their part keys (drawings in public/activities/figures.js; a web test keeps both in step).
pub const FIGURES: &str = include_str!("figures.json");
pub const LAB_TYPES: [&str; 5] = ["label", "trace", "build", "record", "spot"];
pub const MAX_LAB_TASKS: usize = 8;
fn short(v: &Value, what: &str, max: usize) -> Result<(), String> {
    match v.as_str() {
        Some(s) if !s.trim().is_empty() && s.chars().count() <= max => Ok(()),
        _ => Err(format!("{what} must be text of 1 to {max} letters")),
    }
}
fn lab_task(t: &Value) -> Result<(), String> {
    match t["t"].as_str().unwrap_or("") {
        "label" => {
            let figs: Value = serde_json::from_str(FIGURES).map_err(|_| "figures.json is broken".to_string())?;
            let fig = t["fig"].as_str().unwrap_or("");
            let known = figs[fig].as_array().ok_or_else(|| format!("unknown figure \"{fig}\""))?;
            let parts = list(t, "parts", 2, 8)?;
            let mut seen = std::collections::HashSet::new();
            for p in parts {
                let p = p.as_array().filter(|p| p.len() == 2).ok_or("each part is [part key, name]")?;
                let k = p[0].as_str().unwrap_or("");
                if !known.iter().any(|x| x.as_str() == Some(k)) {
                    return Err(format!("\"{fig}\" has no part \"{k}\""));
                }
                if !seen.insert(k) {
                    return Err(format!("part \"{k}\" is used twice"));
                }
                text(&p[1], "a part name")?;
            }
            Ok(())
        }
        "trace" => list(t, "glyphs", 1, 4)?.iter().try_for_each(|g| short(g, "a glyph", 6)),
        "build" => {
            let pieces = list(t, "pieces", 2, 8)?;
            pieces.iter().try_for_each(|x| short(x, "a piece", 40))?;
            if !t["extra"].is_null() {
                for x in list(t, "extra", 0, 4)? {
                    short(x, "an extra piece", 40)?;
                    if pieces.contains(x) {
                        return Err("an extra piece is also a right piece".into());
                    }
                }
            }
            Ok(())
        }
        "record" => {
            list(t, "fields", 1, 6)?.iter().try_for_each(|x| short(x, "a field", 60))?;
            match t["max"].as_u64() {
                None if t["max"].is_null() => Ok(()),
                Some(1..=100) => Ok(()),
                _ => Err("\"max\" must be 1 to 100".into()),
            }
        }
        "spot" => {
            let items = list(t, "items", 4, 12)?;
            let mut yes = 0;
            for it in items {
                let p = it.as_array().filter(|p| p.len() == 2).ok_or("each item is [text, true or false]")?;
                text(&p[0], "an item")?;
                yes += usize::from(p[1].as_bool().ok_or("each item's second value is true or false")?);
            }
            if yes == 0 || yes == items.len() {
                return Err("at least one item to find and one to leave".into());
            }
            Ok(())
        }
        _ => task(t),
    }
}
fn task(t: &Value) -> Result<(), String> {
    text(&t["q"], "\"q\"")?;
    if !t["pic"].is_null() {
        text(&t["pic"], "\"pic\"")?;
    }
    if !t["after"].is_null() && t["after"].as_u64().is_none() {
        return Err("\"after\" must be a section number".into());
    }
    match t["t"].as_str().unwrap_or("") {
        "choose" => {
            let o = list(t, "opts", 2, 4)?;
            o.iter().try_for_each(|x| text(x, "an option"))?;
            index(&t["a"], o.len(), "\"a\"")
        }
        "tf" => t["a"].as_bool().map(|_| ()).ok_or_else(|| "\"a\" must be true or false".into()),
        "sort" => {
            let g = list(t, "groups", 2, 3)?;
            g.iter().try_for_each(|x| text(x, "a group"))?;
            for it in list(t, "items", 2, 8)? {
                let p = it.as_array().filter(|p| p.len() == 2).ok_or("each item is [text, group number]")?;
                text(&p[0], "an item")?;
                index(&p[1], g.len(), "an item's group")?;
            }
            Ok(())
        }
        "match" => {
            for p in list(t, "pairs", 2, 6)? {
                let p = p.as_array().filter(|p| p.len() == 2).ok_or("each pair is [left, right]")?;
                text(&p[0], "a pair")?;
                text(&p[1], "a pair")?;
            }
            Ok(())
        }
        "order" => list(t, "steps", 2, 6)?.iter().try_for_each(|x| text(x, "a step")),
        "count" => match t["n"].as_u64() {
            Some(1..=20) => Ok(()),
            _ => Err("\"n\" must be 1 to 20".into()),
        },
        "num" => {
            t["a"].as_f64().ok_or("\"a\" must be a number")?;
            if !t["tol"].is_null() && !t["tol"].as_f64().is_some_and(|x| x >= 0.0) {
                return Err("\"tol\" must be a number of 0 or more".into());
            }
            if !t["unit"].is_null() {
                short(&t["unit"], "\"unit\"", 12)?;
            }
            Ok(())
        }
        "fill" => {
            text(&t["text"], "\"text\"")?;
            if t["text"].as_str().unwrap_or("").matches("___").count() != 1 {
                return Err("\"text\" needs exactly one ___ gap".into());
            }
            let o = list(t, "opts", 2, 4)?;
            o.iter().try_for_each(|x| text(x, "an option"))?;
            index(&t["a"], o.len(), "\"a\"")
        }
        other => Err(format!("unknown task type \"{other}\"")),
    }
}

/// Ok when the body is a valid activity; otherwise a short reason naming the task.
pub fn valid(body: &str) -> Result<(), String> {
    let v: Value = serde_json::from_str(body).map_err(|_| "The activity is not valid JSON.".to_string())?;
    let tasks = v["tasks"].as_array().ok_or("The activity needs a \"tasks\" list.")?;
    if tasks.is_empty() || tasks.len() > MAX_TASKS {
        return Err(format!("An activity has 1 to {MAX_TASKS} tasks."));
    }
    tasks.iter().enumerate().try_for_each(|(i, t)| task(t).map_err(|e| format!("Task {}: {e}.", i + 1)))
}

/// Ok when the body is a valid lab pack: a title, an optional intro, 1 to 8 tasks with at least one hands-on type.
pub fn valid_lab(body: &str) -> Result<(), String> {
    let v: Value = serde_json::from_str(body).map_err(|_| "The lab is not valid JSON.".to_string())?;
    short(&v["title"], "\"title\"", 80)?;
    if !v["intro"].is_null() {
        text(&v["intro"], "\"intro\"")?;
    }
    let tasks = v["tasks"].as_array().ok_or("The lab needs a \"tasks\" list.")?;
    if tasks.is_empty() || tasks.len() > MAX_LAB_TASKS {
        return Err(format!("A lab has 1 to {MAX_LAB_TASKS} tasks."));
    }
    if !tasks.iter().any(|t| LAB_TYPES.contains(&t["t"].as_str().unwrap_or(""))) {
        return Err("A lab needs at least one label, trace, build, record or spot task.".into());
    }
    tasks.iter().enumerate().try_for_each(|(i, t)| {
        text(&t["q"], "\"q\"").and_then(|_| lab_task(t)).map_err(|e| format!("Task {}: {e}.", i + 1))
    })
}
#[cfg(test)]
mod tests {
    use super::*;

    const GOOD: &str = r#"{"tasks":[
        {"t":"choose","q":"Which is a fruit?","opts":["Mango","Stone"],"a":0,"after":1},
        {"t":"tf","q":"Fish live in water.","a":true},
        {"t":"sort","q":"Living or not?","groups":["Living","Non-living"],"items":[["pic:elephant",0],["Stone",1]]},
        {"t":"match","q":"Match","pairs":[["2+3","5"],["4+4","8"]]},
        {"t":"order","q":"Plant growth","steps":["Seed","Sprout","Plant"]},
        {"t":"count","q":"How many?","pic":"elephant","n":5},
        {"t":"num","q":"7 x 8 = ?","a":56},
        {"t":"num","q":"Length?","a":2.5,"tol":0.1,"unit":"cm"},
        {"t":"fill","q":"Fill the gap","text":"Plants make food by ___.","opts":["photosynthesis","digestion"],"a":0}]}"#;

    #[test]
    fn good_activity_passes() {
        assert_eq!(valid(GOOD), Ok(()));
    }

    #[test]
    fn bad_activities_fail() {
        let bad = |s: &str| valid(s).unwrap_err();
        assert!(bad("not json").contains("JSON"));
        assert!(bad(r#"{"tasks":[]}"#).contains("1 to 12"));
        let many = format!(r#"{{"tasks":[{}]}}"#, vec![r#"{"t":"tf","q":"x","a":true}"#; 13].join(","));
        assert!(bad(&many).contains("1 to 12"));
        assert!(bad(r#"{"tasks":[{"t":"draw","q":"x"}]}"#).contains("unknown task type"));
        assert!(bad(r#"{"tasks":[{"t":"choose","q":"x","opts":["a","b"],"a":2}]}"#).starts_with("Task 1:"));
        assert!(bad(r#"{"tasks":[{"t":"sort","q":"x","groups":["a","b"],"items":[["c",0],["d",5]]}]}"#).contains("group"));
        assert!(bad(r#"{"tasks":[{"t":"count","q":"x","n":0}]}"#).contains("1 to 20"));
        assert!(bad(r#"{"tasks":[{"t":"tf","q":"","a":true}]}"#).contains("\"q\""));
    }
    const LAB: &str = r#"{"title":"Parts of a plant","intro":"Look and try.","tasks":[
        {"t":"label","q":"Name the parts","fig":"plant","parts":[["root","Root"],["leaf","Leaf"]]},
        {"t":"trace","q":"Trace","glyphs":["අ","ආ"]},
        {"t":"build","q":"Make the word","pieces":["අ","ම්","මා"],"extra":["ක"]},
        {"t":"record","q":"Count at home","fields":["Chairs","Doors"],"max":30},
        {"t":"spot","q":"Tap the living things","items":[["Cat",true],["Stone",false],["Tree",true],["Cup",false]]},
        {"t":"tf","q":"Roots drink water.","a":true}]}"#;
    #[test]
    fn good_lab_passes() {
        assert_eq!(valid_lab(LAB), Ok(()));
    }
    #[test]
    fn bad_labs_fail() {
        let bad = |s: &str| valid_lab(s).unwrap_err();
        assert!(bad(r#"{"tasks":[{"t":"trace","q":"x","glyphs":["a"]}]}"#).contains("title"));
        assert!(bad(r#"{"title":"x","tasks":[{"t":"tf","q":"x","a":true}]}"#).contains("at least one label"));
        assert!(bad(r#"{"title":"x","tasks":[{"t":"label","q":"x","fig":"robot","parts":[["a","A"],["b","B"]]}]}"#).contains("unknown figure"));
        assert!(bad(r#"{"title":"x","tasks":[{"t":"label","q":"x","fig":"plant","parts":[["root","A"],["wing","B"]]}]}"#).contains("no part"));
        assert!(bad(r#"{"title":"x","tasks":[{"t":"label","q":"x","fig":"plant","parts":[["root","A"],["root","B"]]}]}"#).contains("twice"));
        assert!(bad(r#"{"title":"x","tasks":[{"t":"build","q":"x","pieces":["a","b"],"extra":["a"]}]}"#).contains("extra"));
        assert!(bad(r#"{"title":"x","tasks":[{"t":"spot","q":"x","items":[["a",true],["b",true],["c",true],["d",true]]}]}"#).contains("one to leave"));
        assert!(bad(r#"{"title":"x","tasks":[{"t":"record","q":"x","fields":["a"],"max":500}]}"#).contains("max"));
        assert!(bad(r#"{"title":"x","tasks":[{"t":"trace","q":"x","glyphs":["abcdefgh"]}]}"#).contains("glyph"));
        // Plain activities stay on the six types.
        assert!(valid(r#"{"tasks":[{"t":"trace","q":"x","glyphs":["a"]}]}"#).unwrap_err().contains("unknown task type"));
    }
    #[test]
    fn num_and_fill_rules() {
        let bad = |t: &str| valid(&format!(r#"{{"tasks":[{t}]}}"#)).unwrap_err();
        assert!(bad(r#"{"t":"num","q":"x","a":"5"}"#).contains("must be a number"));
        assert!(bad(r#"{"t":"num","q":"x"}"#).contains("must be a number"));
        assert!(bad(r#"{"t":"num","q":"x","a":5,"tol":-1}"#).contains("tol"));
        assert!(bad(r#"{"t":"num","q":"x","a":5,"unit":"abcdefghijklm"}"#).contains("unit"));
        assert!(bad(r#"{"t":"fill","q":"x","text":"No gap here.","opts":["a","b"],"a":0}"#).contains("exactly one"));
        assert!(bad(r#"{"t":"fill","q":"x","text":"___ and ___","opts":["a","b"],"a":0}"#).contains("exactly one"));
        assert!(bad(r#"{"t":"fill","q":"x","text":"A ___.","opts":["a"],"a":0}"#).contains("opts"));
        assert!(bad(r#"{"t":"fill","q":"x","text":"A ___.","opts":["a","b"],"a":2}"#).contains("\"a\""));
        let lab = r#"{"title":"Plant lab","tasks":[
            {"t":"label","q":"Name the parts","fig":"plant","parts":[["root","Root"],["leaf","Leaf"]]},
            {"t":"num","q":"How many leaves?","a":4},
            {"t":"fill","q":"Fill the gap","text":"Roots take in ___.","opts":["water","light"],"a":0}]}"#;
        assert_eq!(valid_lab(lab), Ok(()));
    }
    #[test]
    fn every_figure_has_parts() {
        let figs: Value = serde_json::from_str(FIGURES).unwrap();
        for (k, v) in figs.as_object().unwrap() {
            assert!(v.as_array().is_some_and(|a| a.len() >= 2), "{k}");
        }
    }
}
