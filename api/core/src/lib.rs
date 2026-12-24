//! Smart School pure logic: no I/O, tested natively with `cargo test`.

pub mod account;
pub mod public_site;
pub mod auth;
pub mod client;
pub mod board;
pub mod activity;
pub mod ask;
pub mod badges;
pub mod assess;
pub mod can;
pub mod curriculum;
pub mod family;
pub mod groups;
pub mod ident;
pub mod lessons;
pub mod library;
pub mod money;
pub mod notify;
pub mod scores;
pub mod look;
pub mod orgs;
pub mod page;
pub mod plan;
pub mod reset;
pub mod room;
pub mod practice;
pub mod progress;
pub mod settings;
pub mod settings_more;

pub const VERSION: &str = env!("CARGO_PKG_VERSION");

#[cfg(test)]
mod tests {
    #[test]
    fn version_is_set() {
        assert!(!super::VERSION.is_empty());
    }
}
