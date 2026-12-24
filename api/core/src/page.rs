//! Cursor pagination (backend change B6). A cursor is base64url (no padding) of the last row's sort key as a JSON
//! array, e.g. `[-17]` or `[2,"textbook","Maths",41]`. Lists pass it back to SQLite, which compares row values, so
//! one rule works for every list: the query sorts by the key ascending (descending columns are negated).

use serde_json::Value;

pub const DEFAULT_LIMIT: i64 = 50;
pub const MAX_LIMIT: i64 = 100;

/// A requested page: how many rows, and the key of the last row already seen (as JSON text), if any.
#[derive(Debug, PartialEq)]
pub struct PageReq {
    pub limit: i64,
    pub after: Option<String>,
}

/// None when the request asked for no paging (old behaviour); Err for a bad cursor or limit (400 bad_cursor).
/// `keys` is the number of values in this list's sort key.
pub fn page_req(limit: Option<&str>, cursor: Option<&str>, keys: usize) -> Result<Option<PageReq>, ()> {
    if limit.is_none() && cursor.is_none() {
        return Ok(None);
    }
    let limit = match limit {
        None => DEFAULT_LIMIT,
        Some(l) => l.parse::<i64>().ok().filter(|n| (1..=MAX_LIMIT).contains(n)).ok_or(())?,
    };
    let after = match cursor.filter(|c| !c.is_empty()) {
        None => None,
        Some(c) => Some(decode(c, keys).ok_or(())?),
    };
    Ok(Some(PageReq { limit, after }))
}

/// The cursor for a row's sort key (the `json_array(...)` text the query selected).
pub fn encode(key_json: &str) -> String {
    b64(key_json.as_bytes())
}

/// The JSON text of a cursor, if it is an array of `keys` plain values (numbers, strings or null).
pub fn decode(cursor: &str, keys: usize) -> Option<String> {
    if cursor.len() > 1024 {
        return None;
    }
    let text = String::from_utf8(unb64(cursor)?).ok()?;
    let v: Value = serde_json::from_str(&text).ok()?;
    let a = v.as_array()?;
    (a.len() == keys && a.iter().all(|x| x.is_number() || x.is_string() || x.is_null())).then_some(text)
}

/// SQL pieces for a list sorted by `exprs` ascending: the key column to select, the keyset condition (bound to
/// parameter `?{param}`), and the ORDER BY.
pub fn key_column(exprs: &[&str]) -> String {
    format!("json_array({}) AS _k", exprs.join(", "))
}

pub fn after_clause(exprs: &[&str], param: usize) -> String {
    let rhs: Vec<String> = (0..exprs.len()).map(|i| format!("json_extract(?{param}, '$[{i}]')")).collect();
    format!("({}) > ({})", exprs.join(", "), rhs.join(", "))
}

pub fn order_by(exprs: &[&str]) -> String {
    format!("ORDER BY {}", exprs.join(", "))
}

/// Trims a fetched page (asked for limit + 1 rows) to `limit`, drops the `_k` column, and returns the next cursor.
pub fn finish(rows: &mut Vec<Value>, limit: i64) -> Option<String> {
    let more = rows.len() as i64 > limit;
    rows.truncate(limit.max(0) as usize);
    let next = if more { rows.last().and_then(|r| r["_k"].as_str()).map(encode) } else { None };
    for r in rows.iter_mut() {
        if let Some(o) = r.as_object_mut() {
            o.remove("_k");
        }
    }
    next
}

const ABC: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

fn b64(data: &[u8]) -> String {
    let mut out = String::new();
    for ch in data.chunks(3) {
        let n = ch.iter().enumerate().fold(0u32, |n, (i, b)| n | (*b as u32) << (16 - 8 * i));
        for i in 0..=ch.len() {
            out.push(ABC[(n >> (18 - 6 * i) & 63) as usize] as char);
        }
    }
    out
}

fn unb64(s: &str) -> Option<Vec<u8>> {
    if s.len() % 4 == 1 {
        return None;
    }
    let mut bits = 0u32;
    let mut n = 0;
    let mut out = Vec::new();
    for c in s.bytes() {
        bits = bits << 6 | ABC.iter().position(|&a| a == c)? as u32;
        n += 6;
        if n >= 8 {
            n -= 8;
            out.push((bits >> n) as u8);
            bits &= (1 << n) - 1;
        }
    }
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn cursor_round_trip() {
        for k in [r#"[-17]"#, r#"[2,"textbook","ගණිතය",41]"#, r#"[99999,1,"maths","Paper 1",7]"#, "[null,1]"] {
            let keys = serde_json::from_str::<Value>(k).unwrap().as_array().unwrap().len();
            assert_eq!(decode(&encode(k), keys).as_deref(), Some(k));
        }
    }

    #[test]
    fn bad_cursors_and_limits_are_refused() {
        assert_eq!(page_req(None, None, 1), Ok(None));
        assert_eq!(page_req(Some("20"), None, 1), Ok(Some(PageReq { limit: 20, after: None })));
        assert_eq!(page_req(None, Some(""), 1), Ok(Some(PageReq { limit: DEFAULT_LIMIT, after: None })));
        assert!(page_req(Some("0"), None, 1).is_err());
        assert!(page_req(Some("101"), None, 1).is_err());
        assert!(page_req(None, Some("not base64!"), 1).is_err());
        assert!(page_req(None, Some(&encode("[1,2]")), 1).is_err()); // wrong length
        assert!(page_req(None, Some(&encode(r#"[{"a":1}]"#)), 1).is_err()); // not a plain value
        assert!(page_req(None, Some(&encode("{}")), 1).is_err());
    }

    #[test]
    fn page_boundaries_with_equal_sort_values() {
        // Rows sorted by (name, id): two "Amal"s; a page of 1 ends on the first, and the cursor carries its id.
        let mut rows = vec![
            json!({"id": 3, "name": "Amal", "_k": r#"["Amal",3]"#}),
            json!({"id": 5, "name": "Amal", "_k": r#"["Amal",5]"#}),
        ];
        let next = finish(&mut rows, 1).unwrap();
        assert_eq!(rows, vec![json!({"id": 3, "name": "Amal"})]);
        assert_eq!(decode(&next, 2).as_deref(), Some(r#"["Amal",3]"#));
        let mut last = vec![json!({"id": 5, "_k": "[5]"})];
        assert_eq!(finish(&mut last, 1), None);
        assert_eq!(last, vec![json!({"id": 5})]);
    }

    #[test]
    fn sql_pieces() {
        let k = ["u.name", "m.id"];
        assert_eq!(key_column(&k), "json_array(u.name, m.id) AS _k");
        assert_eq!(after_clause(&k, 3), "(u.name, m.id) > (json_extract(?3, '$[0]'), json_extract(?3, '$[1]'))");
        assert_eq!(order_by(&k), "ORDER BY u.name, m.id");
    }
}
