//! Import tools for Smart School (run on claude-ct).
mod curriculum;
mod library_sql;
mod put_pages;

/// One id per line; no file means nothing exists yet.
fn read_ids(file: Option<&String>) -> Result<std::collections::HashSet<String>, String> {
    let Some(f) = file else { return Ok(Default::default()) };
    let t = std::fs::read_to_string(f).map_err(|e| format!("{f}: {e}"))?;
    Ok(t.lines().map(|l| l.trim().to_string()).filter(|l| !l.is_empty()).collect())
}

/// Prints the account deletion SQL for the given smoke test users (scripts/cf/smoke-clean.sh runs it on live D1).
fn smoke_clean_sql(args: &[String]) -> Result<(), String> {
    let ids = args.iter().map(|a| a.parse::<i64>().map_err(|_| format!("not a user id: {a}"))).collect::<Result<Vec<_>, _>>()?;
    for s in lms_core::account::smoke_cleanup(&ids)? {
        println!("{s};");
    }
    Ok(())
}
/// Checks activity bodies with the same rules as the save route. Input: JSON lines `{"id": ..., "body": "..."}`.
/// Prints `id<TAB>reason` for each bad one and a count on stderr (scripts/lessons/audit.py uses it).
fn activity_check(file: &str) -> Result<(), String> {
    let t = std::fs::read_to_string(file).map_err(|e| format!("{file}: {e}"))?;
    let (mut n, mut bad) = (0, 0);
    for line in t.lines().filter(|l| !l.trim().is_empty()) {
        let v: serde_json::Value = serde_json::from_str(line).map_err(|e| format!("bad input line: {e}"))?;
        n += 1;
        if let Err(e) = lms_core::activity::valid(v["body"].as_str().unwrap_or("")) {
            bad += 1;
            println!("{}\t{e}", v["id"].as_str().unwrap_or("?"));
        }
    }
    eprintln!("checked {n}, bad {bad}");
    Ok(())
}
/// Checks a lab pack file (data/labpacks/*.json: unit id -> pack) with `lms_core::activity::valid_lab`.
fn lab_check(file: &str) -> Result<(), String> {
    let t = std::fs::read_to_string(file).map_err(|e| format!("{file}: {e}"))?;
    let v: serde_json::Value = serde_json::from_str(&t).map_err(|e| format!("{file}: {e}"))?;
    let packs = v.as_object().ok_or("the file must be an object: unit id -> pack")?;
    let bad: Vec<String> = packs
        .iter()
        .filter_map(|(id, p)| lms_core::activity::valid_lab(&p.to_string()).err().map(|e| format!("{id}\t{e}")))
        .collect();
    bad.iter().for_each(|b| println!("{b}"));
    eprintln!("checked {}, bad {}", packs.len(), bad.len());
    if bad.is_empty() { Ok(()) } else { Err(format!("{} bad pack(s)", bad.len())) }
}
fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let result = match args.first().map(String::as_str) {
        Some("library-sql") if args.len() == 3 || args.len() == 4 => {
            read_ids(args.get(3)).and_then(|e| library_sql::run(args[1].as_ref(), args[2].as_ref(), &e))
        }
        Some("curriculum") if args.len() == 4 || args.len() == 5 => {
            read_ids(args.get(4)).and_then(|e| curriculum::run(args[1].as_ref(), args[2].as_ref(), args[3].as_ref(), &e))
        }
        Some("doc-id") if args.len() == 2 => {
            println!("{}", lms_core::library::doc_id_from(&args[1]));
            Ok(())
        }
        Some("put-pages") if args.len() == 3 => put_pages::run(&args[1], args[2].as_ref()),
        Some("smoke-clean-sql") if args.len() > 1 => smoke_clean_sql(&args[1..]),
        Some("activity-check") if args.len() == 2 => activity_check(&args[1]),
        Some("lab-check") if args.len() == 2 => lab_check(&args[1]),
        _ => Err("usage: tools library-sql <eschool-dir> <out-dir> [<existing-ids.txt>] | tools curriculum <summaries.md> <unicode-dir> <out-dir> [<existing-syllabi.txt>] | tools put-pages <docId> <dir> | tools smoke-clean-sql <user-id>... | tools activity-check <bodies.jsonl> | tools lab-check <packs.json>".into()),
    };
    if let Err(e) = result {
        eprintln!("{e}");
        std::process::exit(2);
    }
}
