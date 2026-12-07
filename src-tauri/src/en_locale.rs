//! English UI strings for the CLI, read from the same `en.json` the GUI uses
//! so the two never word things differently.

use std::sync::OnceLock;

const EN_LOCALE: &str = include_str!("../../src/locales/en.json");

/// The whole parsed `en.json`.
pub fn en_locale() -> &'static serde_json::Value {
    static LOCALE: OnceLock<serde_json::Value> = OnceLock::new();
    LOCALE.get_or_init(|| serde_json::from_str(EN_LOCALE).expect("en.json is valid JSON"))
}

/// The string at a dotted key such as `check_command.not_found`, or the key
/// itself if it is missing.
pub fn en(key: &str) -> &str {
    key.split('.')
        .try_fold(en_locale(), |node, part| node.get(part))
        .and_then(serde_json::Value::as_str)
        .unwrap_or(key)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn looks_up_dotted_keys() {
        assert_eq!(en("check_command.shadowed"), "Shadowed");
        assert_eq!(en("check_command.no_such_key"), "check_command.no_such_key");
    }
}
