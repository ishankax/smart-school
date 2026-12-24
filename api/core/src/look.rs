//! A user's own look: an animal photo avatar and a colour theme (the CSS token sets on <html data-theme>).

/// Animal photos at files.eschool.edu.lk/pics/animals/<key>.jpg.
pub const AVATARS: &[&str] = &["elephant", "leopard", "peacock", "buffalo", "cow", "goat", "dog", "cat", "monkey", "junglefowl"];
pub const THEMES: &[&str] = &["clay", "storybook", "calm", "night", "ocean", "jungle", "sunset"];

/// Empty means "back to the default" (None). Anything else must be on the list.
pub fn pick(v: Option<&str>, list: &[&str]) -> Result<Option<String>, ()> {
    match v.map(str::trim) {
        None | Some("") => Ok(None),
        Some(x) if list.contains(&x) => Ok(Some(x.to_string())),
        _ => Err(()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn listed_values_pass() {
        assert_eq!(pick(Some("leopard"), AVATARS), Ok(Some("leopard".into())));
        assert_eq!(pick(Some("calm"), THEMES), Ok(Some("calm".into())));
    }
    #[test]
    fn empty_resets() {
        assert_eq!(pick(Some(""), AVATARS), Ok(None));
        assert_eq!(pick(None, THEMES), Ok(None));
    }
    #[test]
    fn unknown_or_path_refused() {
        assert_eq!(pick(Some("dragon"), AVATARS), Err(()));
        assert_eq!(pick(Some("../x"), AVATARS), Err(()));
        assert_eq!(pick(Some("Calm"), THEMES), Err(()));
    }
}
