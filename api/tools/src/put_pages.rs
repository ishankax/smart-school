//! `tools put-pages <docId> <dir>`: uploads pdftoppm JPEGs to R2 (S3 API, SigV4 signed by hand with hmac + sha2).
use hmac::{Hmac, Mac};
use sha2::{Digest, Sha256};
use std::{fs, path::Path};

pub const BUCKET: &str = "eudora-lms-public";
pub const CACHE: &str = "public, max-age=31536000, immutable";

/// `p-007.jpg` (pdftoppm output) to `pages/<doc>/7.jpg`.
pub fn page_key(doc: &str, file: &str) -> Option<String> {
    let stem = file.strip_suffix(".jpg")?;
    let n: u32 = stem.rsplit('-').next()?.parse().ok()?;
    Some(format!("pages/{doc}/{n}.jpg"))
}

pub struct SignInput<'a> {
    pub method: &'a str,
    pub host: &'a str,
    pub path: &'a str,
    /// Extra headers to sign besides host, x-amz-content-sha256 and x-amz-date; lower-case names.
    pub headers: &'a [(&'a str, &'a str)],
    pub payload_hash: &'a str,
    pub amz_date: &'a str,
    pub region: &'a str,
    pub access_key: &'a str,
    pub secret_key: &'a str,
}

#[cfg_attr(not(test), allow(dead_code))]
pub struct Signed { pub authorization: String, pub signature: String }

fn hmac(key: &[u8], msg: &str) -> Vec<u8> {
    let mut m = Hmac::<Sha256>::new_from_slice(key).expect("any key length");
    m.update(msg.as_bytes());
    m.finalize().into_bytes().to_vec()
}

/// AWS Signature Version 4 for S3 (no query string).
pub fn sign(i: &SignInput) -> Signed {
    let mut hs: Vec<(String, String)> = i.headers.iter().map(|(k, v)| (k.to_lowercase(), v.trim().to_string())).collect();
    hs.push(("host".into(), i.host.into()));
    hs.push(("x-amz-content-sha256".into(), i.payload_hash.into()));
    hs.push(("x-amz-date".into(), i.amz_date.into()));
    hs.sort();
    let signed: Vec<&str> = hs.iter().map(|(k, _)| k.as_str()).collect();
    let signed = signed.join(";");
    let canon_headers: String = hs.iter().map(|(k, v)| format!("{k}:{v}\n")).collect();
    let canonical = format!("{}\n{}\n\n{}\n{}\n{}", i.method, i.path, canon_headers, signed, i.payload_hash);
    let day = &i.amz_date[..8];
    let scope = format!("{day}/{}/s3/aws4_request", i.region);
    let to_sign = format!("AWS4-HMAC-SHA256\n{}\n{scope}\n{}", i.amz_date, hex::encode(Sha256::digest(canonical.as_bytes())));
    let k = hmac(format!("AWS4{}", i.secret_key).as_bytes(), day);
    let k = hmac(&hmac(&hmac(&k, i.region), "s3"), "aws4_request");
    let signature = hex::encode(hmac(&k, &to_sign));
    let authorization = format!("AWS4-HMAC-SHA256 Credential={}/{scope}, SignedHeaders={signed}, Signature={signature}", i.access_key);
    Signed { authorization, signature }
}

/// Current UTC time as `YYYYMMDDTHHMMSSZ`.
fn amz_now() -> String {
    let secs = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_secs() as i64;
    let (days, rem) = (secs.div_euclid(86400), secs.rem_euclid(86400));
    // Civil-from-days (Howard Hinnant).
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = yoe + era * 400 + i64::from(m <= 2);
    format!("{y:04}{m:02}{d:02}T{:02}{:02}{:02}Z", rem / 3600, rem % 3600 / 60, rem % 60)
}

fn env_file() -> Result<std::collections::HashMap<String, String>, String> {
    let home = std::env::var("HOME").map_err(|e| e.to_string())?;
    let text = fs::read_to_string(format!("{home}/eschool/.r2.env")).map_err(|e| format!("~/eschool/.r2.env: {e}"))?;
    Ok(text.lines().filter_map(|l| l.split_once('=')).map(|(k, v)| (k.trim().to_string(), v.trim().trim_matches('"').to_string())).collect())
}

pub fn run(doc: &str, dir: &Path) -> Result<(), String> {
    let mut files: Vec<(String, String)> = fs::read_dir(dir)
        .map_err(|e| e.to_string())?
        .filter_map(|e| e.ok()?.file_name().into_string().ok())
        .filter_map(|f| page_key(doc, &f).map(|k| (f, k)))
        .collect();
    files.sort_by_key(|(_, k)| k.clone());
    if std::env::var("DRY").as_deref() == Ok("1") {
        for (_, k) in &files {
            println!("{k}");
        }
        return Ok(());
    }
    let env = env_file()?;
    let get = |k: &str| env.get(k).cloned().ok_or(format!("{k} missing in ~/eschool/.r2.env"));
    let (account, access, secret) = (get("R2_ACCOUNT_ID")?, get("R2_ACCESS_KEY_ID")?, get("R2_SECRET_ACCESS_KEY")?);
    let host = format!("{account}.r2.cloudflarestorage.com");
    for (f, key) in &files {
        let body = fs::read(dir.join(f)).map_err(|e| e.to_string())?;
        let hash = hex::encode(Sha256::digest(&body));
        let date = amz_now();
        let path = format!("/{BUCKET}/{key}");
        let extra = [("cache-control", CACHE), ("content-type", "image/jpeg")];
        let s = sign(&SignInput { method: "PUT", host: &host, path: &path, headers: &extra, payload_hash: &hash, amz_date: &date, region: "auto", access_key: &access, secret_key: &secret });
        ureq::put(&format!("https://{host}{path}"))
            .header("authorization", &s.authorization)
            .header("x-amz-content-sha256", &hash)
            .header("x-amz-date", &date)
            .header("cache-control", CACHE)
            .header("content-type", "image/jpeg")
            .send(&body[..])
            .map_err(|e| format!("{key}: {e}"))?;
    }
    eprintln!("put-pages: {doc}: {} pages", files.len());
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn page_key_from_pdftoppm_name() {
        assert_eq!(page_key("guide-g1-si-g1-math-tg-t1-sin-26", "p-007.jpg").as_deref(), Some("pages/guide-g1-si-g1-math-tg-t1-sin-26/7.jpg"));
        assert_eq!(page_key("d", "notes.txt"), None);
    }

    #[test]
    fn sigv4_matches_aws_example() {
        let empty = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
        let sig = sign(&SignInput {
            method: "GET",
            host: "examplebucket.s3.amazonaws.com",
            path: "/test.txt",
            headers: &[("range", "bytes=0-9")],
            payload_hash: empty,
            amz_date: "20130524T000000Z",
            region: "us-east-1",
            access_key: "AKIAIOSFODNN7EXAMPLE",
            secret_key: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
        });
        assert_eq!(sig.signature, "f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41");
        assert!(sig.authorization.starts_with("AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, Signature="));
    }
}
