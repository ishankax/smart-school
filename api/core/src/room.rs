//! Classroom rooms: a smart board, the teacher's phone remote and pupils in a live quiz talk through one Durable Object
//! per room.
//! Pure rules (which messages each side may send, and the short message log for polling) so cargo test covers them.
use serde::{Deserialize, Serialize};
use serde_json::Value;

pub const MAX_MSG: usize = 4096;
/// Messages kept for clients that poll instead of holding a WebSocket.
pub const KEEP: usize = 200;
/// A room lives this long after it is made, then the object deletes its storage.
pub const TTL_MS: i64 = 12 * 3600 * 1000;

#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Role {
    Board,
    Remote,
    Pupil,
}

impl Role {
    pub fn parse(s: &str) -> Option<Role> {
        match s {
            "board" => Some(Role::Board),
            "remote" => Some(Role::Remote),
            "pupil" => Some(Role::Pupil),
            _ => None,
        }
    }
    pub fn as_str(self) -> &'static str {
        match self {
            Role::Board => "board",
            Role::Remote => "remote",
            Role::Pupil => "pupil",
        }
    }
    /// Only the teacher who opened the room may be the board or the remote; any signed-in pupil may join a quiz.
    pub fn owner_only(self) -> bool {
        self != Role::Pupil
    }
}

/// Six digits, easy to type on a phone.
pub fn valid_code(c: &str) -> bool {
    c.len() == 6 && c.bytes().all(|b| b.is_ascii_digit())
}

pub fn code_from(r: u32) -> String {
    format!("{:06}", r % 1_000_000)
}

const FROM_REMOTE: &[&str] = &["next", "prev", "first", "last", "blank", "answer", "pick", "timer"];
/// Quiz messages the board sends to pupils; the last one is kept so a pupil who joins late sees the current question.
pub const TO_PUPILS: &[&str] = &["lobby", "q", "reveal", "end"];

/// Who receives a message sent by `from`, and the parsed message; None when it is not allowed.
pub fn target(from: Role, text: &str) -> Option<(Role, Value)> {
    if text.len() > MAX_MSG {
        return None;
    }
    let v: Value = serde_json::from_str(text).ok()?;
    let t = v.as_object()?.get("t")?.as_str()?;
    match from {
        Role::Remote if FROM_REMOTE.contains(&t) => Some((Role::Board, v)),
        Role::Board if t == "state" => Some((Role::Remote, v)),
        Role::Board if TO_PUPILS.contains(&t) => Some((Role::Pupil, v)),
        Role::Pupil if t == "ans" => Some((Role::Board, v)),
        _ => None,
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Item {
    pub seq: u64,
    pub to: Role,
    pub msg: Value,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct Log {
    pub seq: u64,
    pub items: Vec<Item>,
}

impl Log {
    /// Adds a message for `to`; returns it with its sequence number set (`seq` inside the message too).
    pub fn push(&mut self, to: Role, mut msg: Value) -> Value {
        self.seq += 1;
        if let Some(o) = msg.as_object_mut() {
            o.insert("seq".into(), self.seq.into());
        }
        self.items.push(Item { seq: self.seq, to, msg: msg.clone() });
        if self.items.len() > KEEP {
            self.items.drain(..self.items.len() - KEEP);
        }
        msg
    }
    pub fn since(&self, to: Role, after: u64) -> Vec<Value> {
        self.items.iter().filter(|i| i.to == to && i.seq > after).map(|i| i.msg.clone()).collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn codes() {
        assert!(valid_code("012345"));
        assert!(!valid_code("12345"));
        assert!(!valid_code("12a456"));
        assert_eq!(code_from(7), "000007");
        assert_eq!(code_from(4_123_456_789), "456789");
    }

    #[test]
    fn remote_drives_board_and_board_reports_state() {
        assert_eq!(target(Role::Remote, r#"{"t":"next"}"#).unwrap().0, Role::Board);
        assert_eq!(target(Role::Board, r#"{"t":"state","at":2}"#).unwrap().0, Role::Remote);
        assert!(target(Role::Remote, r#"{"t":"state"}"#).is_none());
        assert!(target(Role::Board, r#"{"t":"next"}"#).is_none());
        assert!(target(Role::Remote, r#"["next"]"#).is_none());
        assert_eq!(target(Role::Board, r#"{"t":"q","i":0}"#).unwrap().0, Role::Pupil);
        assert_eq!(target(Role::Pupil, r#"{"t":"ans","i":0,"v":2}"#).unwrap().0, Role::Board);
        assert!(target(Role::Pupil, r#"{"t":"next"}"#).is_none());
        assert!(target(Role::Pupil, r#"{"t":"q"}"#).is_none());
        assert!(Role::Board.owner_only() && Role::Remote.owner_only() && !Role::Pupil.owner_only());
        assert!(target(Role::Remote, "not json").is_none());
        let big = format!(r#"{{"t":"next","x":"{}"}}"#, "a".repeat(MAX_MSG));
        assert!(target(Role::Remote, &big).is_none());
    }

    #[test]
    fn log_numbers_trims_and_filters() {
        let mut l = Log::default();
        for _ in 0..KEEP + 5 {
            l.push(Role::Board, serde_json::json!({"t":"next"}));
        }
        let m = l.push(Role::Remote, serde_json::json!({"t":"state"}));
        assert_eq!(m["seq"], (KEEP + 6) as u64);
        assert_eq!(l.items.len(), KEEP);
        assert_eq!(l.since(Role::Remote, 0).len(), 1);
        assert_eq!(l.since(Role::Board, (KEEP + 3) as u64).len(), 2);
    }
}
