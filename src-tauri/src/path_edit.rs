//! Entry-level PATH edits for `envarly path`. Pure string work: the caller
//! supplies how two entries compare, normally `diagnostics::path_key`, so an
//! entry counts as present exactly when `doctor` would call it a duplicate.
#![cfg_attr(not(windows), allow(dead_code))]

use crate::error::EnvarlyError;
use crate::model::{EnvValue, EnvValueKind};

/// The non-blank entries of a PATH value, as stored.
pub fn entries(value: &str) -> Vec<&str> {
    value.split(';').filter(|e| !e.trim().is_empty()).collect()
}

/// The directory argument of `path add`/`path remove`: trimmed, outer quotes
/// removed. A `;` would turn one entry into several, so it is refused.
pub fn parse_dir(raw: &str) -> Result<String, EnvarlyError> {
    let trimmed = raw.trim();
    let dir = trimmed
        .strip_prefix('"')
        .and_then(|s| s.strip_suffix('"'))
        .unwrap_or(trimmed)
        .trim();
    if dir.is_empty() {
        return Err(EnvarlyError::InvalidInput(
            "the directory must not be empty".into(),
        ));
    }
    if dir.contains(';') {
        return Err(EnvarlyError::InvalidInput(format!(
            "{dir:?} contains ';', which separates PATH entries; add one directory at a time"
        )));
    }
    Ok(dir.to_string())
}

/// `current` with `dir` appended (or prepended), or `None` if an entry with
/// the same key is already there.
pub fn add(
    current: &str,
    dir: &str,
    prepend: bool,
    key: &dyn Fn(&str) -> String,
) -> Option<String> {
    let wanted = key(dir);
    if entries(current).iter().any(|e| key(e) == wanted) {
        return None;
    }
    Some(if prepend {
        match current.trim_start_matches(';') {
            "" => dir.to_string(),
            rest => format!("{dir};{rest}"),
        }
    } else {
        match current.trim_end_matches(';') {
            "" => dir.to_string(),
            rest => format!("{rest};{dir}"),
        }
    })
}

/// `current` without every entry that has `dir`'s key, and those entries as
/// they were stored; `None` if there was none. Other segments, blank ones
/// included, are left as they were.
pub fn remove(
    current: &str,
    dir: &str,
    key: &dyn Fn(&str) -> String,
) -> Option<(String, Vec<String>)> {
    let wanted = key(dir);
    let mut removed = Vec::new();
    let kept: Vec<&str> = current
        .split(';')
        .filter(|e| {
            let matches = !e.trim().is_empty() && key(e) == wanted;
            if matches {
                removed.push(e.to_string());
            }
            !matches
        })
        .collect();
    (!removed.is_empty()).then(|| (kept.join(";"), removed))
}

/// For two `;`-separated values, the entries only in `new` and the entries
/// only in `old`, each in its own order; `None` unless both hold a `;`. Both
/// lists are empty when only the order or blank segments changed.
pub fn entry_diff<'a>(old: &'a str, new: &'a str) -> Option<(Vec<&'a str>, Vec<&'a str>)> {
    if !old.contains(';') || !new.contains(';') {
        return None;
    }
    let (old, new) = (entries(old), entries(new));
    let added = new.iter().copied().filter(|e| !old.contains(e)).collect();
    let removed = old.iter().copied().filter(|e| !new.contains(e)).collect();
    Some((added, removed))
}

/// Why `clean` dropped an entry.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Removal {
    /// An earlier entry has the same key, so Windows never reaches this one.
    Duplicate,
    /// The directory does not exist.
    Missing,
}

/// `current` without later duplicates (if `duplicates`) and entries that do
/// not exist (if `missing`), plus each dropped entry as stored and why; `None`
/// if nothing goes. The first of each set of duplicates is kept, since it is
/// the one Windows searches. Other segments, blank ones included, are left as
/// they were.
pub fn clean(
    current: &str,
    duplicates: bool,
    missing: bool,
    key: &dyn Fn(&str) -> String,
    exists: &dyn Fn(&str) -> bool,
) -> Option<(String, Vec<(String, Removal)>)> {
    let mut seen = std::collections::HashSet::new();
    let mut removed = Vec::new();
    let kept: Vec<&str> = current
        .split(';')
        .filter(|e| {
            if e.trim().is_empty() {
                return true;
            }
            let first = seen.insert(key(e));
            let why = if duplicates && !first {
                Some(Removal::Duplicate)
            } else if missing && !exists(e) {
                Some(Removal::Missing)
            } else {
                None
            };
            if let Some(why) = why {
                removed.push((e.to_string(), why));
            }
            why.is_none()
        })
        .collect();
    (!removed.is_empty()).then(|| (kept.join(";"), removed))
}

/// The registry type to write PATH back as: `REG_EXPAND_SZ` whenever the new
/// value has a `%VAR%`, since a `REG_SZ` would leave it unexpanded; otherwise
/// whatever it was stored as, and `REG_EXPAND_SZ` (Windows' default) for a
/// new PATH.
pub fn kind_for(value: &str, existing: Option<&EnvValue>) -> EnvValueKind {
    if value.contains('%') {
        return EnvValueKind::ExpandString;
    }
    existing
        .and_then(|v| v.kind)
        .unwrap_or(EnvValueKind::ExpandString)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Like `path_key` without expansion: trimmed, no trailing slash, any case.
    fn key(entry: &str) -> String {
        entry.trim().trim_end_matches(['\\', '/']).to_lowercase()
    }

    #[test]
    fn entries_skip_blank_segments() {
        assert_eq!(entries(r"C:\a;; ;C:\b;"), vec![r"C:\a", r"C:\b"]);
    }

    #[test]
    fn parse_dir_unquotes_and_rejects_separators() {
        assert_eq!(
            parse_dir(r#"  "C:\Program Files\x"  "#).unwrap(),
            r"C:\Program Files\x"
        );
        assert!(parse_dir("  ").is_err());
        assert!(parse_dir(r"C:\a;C:\b").is_err());
    }

    #[test]
    fn add_appends_or_prepends() {
        assert_eq!(
            add(r"C:\a;C:\b;", r"C:\new", false, &key).unwrap(),
            r"C:\a;C:\b;C:\new"
        );
        assert_eq!(
            add(r"C:\a;C:\b", r"C:\new", true, &key).unwrap(),
            r"C:\new;C:\a;C:\b"
        );
        assert_eq!(add("", r"C:\new", false, &key).unwrap(), r"C:\new");
        assert_eq!(add(";", r"C:\new", true, &key).unwrap(), r"C:\new");
    }

    #[test]
    fn add_is_a_no_op_when_an_equivalent_entry_exists() {
        assert_eq!(add(r"C:\a;C:\Tools\", r"c:\tools", false, &key), None);
    }

    #[test]
    fn remove_drops_every_equivalent_entry_and_keeps_the_rest() {
        let (value, removed) = remove(r"C:\Tools;C:\a;;c:\tools\", r"C:\TOOLS", &key).unwrap();
        assert_eq!(value, r"C:\a;");
        assert_eq!(removed, vec![r"C:\Tools", r"c:\tools\"]);
    }

    #[test]
    fn remove_reports_nothing_to_remove() {
        assert_eq!(remove(r"C:\a;C:\b", r"C:\c", &key), None);
    }

    fn exists_unless(missing: &'static [&'static str]) -> impl Fn(&str) -> bool {
        move |entry: &str| !missing.iter().any(|m| key(m) == key(entry))
    }

    #[test]
    fn clean_keeps_the_first_of_each_duplicate() {
        let (value, removed) = clean(
            r"C:\a;C:\b;c:\A\;C:\b",
            true,
            false,
            &key,
            &exists_unless(&[]),
        )
        .unwrap();
        assert_eq!(value, r"C:\a;C:\b");
        assert_eq!(
            removed,
            vec![
                (r"c:\A\".to_string(), Removal::Duplicate),
                (r"C:\b".to_string(), Removal::Duplicate),
            ]
        );
    }

    #[test]
    fn clean_drops_missing_entries_only_when_asked() {
        let exists = exists_unless(&[r"C:\gone"]);
        let (value, removed) = clean(r"C:\a;C:\gone;;C:\a", false, true, &key, &exists).unwrap();
        assert_eq!(value, r"C:\a;;C:\a");
        assert_eq!(removed, vec![(r"C:\gone".to_string(), Removal::Missing)]);
    }

    #[test]
    fn clean_reports_a_missing_duplicate_once_as_each() {
        let exists = exists_unless(&[r"C:\gone"]);
        let (value, removed) = clean(r"C:\gone;C:\a;C:\gone", true, true, &key, &exists).unwrap();
        assert_eq!(value, r"C:\a");
        assert_eq!(
            removed,
            vec![
                (r"C:\gone".to_string(), Removal::Missing),
                (r"C:\gone".to_string(), Removal::Duplicate),
            ]
        );
    }

    #[test]
    fn clean_returns_none_when_nothing_goes() {
        assert_eq!(
            clean(r"C:\a;C:\b", true, true, &key, &exists_unless(&[])),
            None
        );
    }

    #[test]
    fn entry_diff_lists_added_and_removed_entries() {
        assert_eq!(
            entry_diff(r"C:\a;C:\b;C:\c", r"C:\c;C:\a;C:\new;"),
            Some((vec![r"C:\new"], vec![r"C:\b"]))
        );
        assert_eq!(
            entry_diff(r"C:\a;C:\b", r"C:\b;C:\a;"),
            Some((vec![], vec![]))
        );
        assert_eq!(entry_diff("plain", r"C:\a;C:\b"), None);
    }

    #[test]
    fn kind_keeps_the_stored_type_unless_the_value_needs_expansion() {
        let sz = EnvValue::typed(r"C:\a".into(), EnvValueKind::String);
        assert_eq!(kind_for(r"C:\a;C:\b", Some(&sz)), EnvValueKind::String);
        assert_eq!(
            kind_for(r"C:\a;%X%\b", Some(&sz)),
            EnvValueKind::ExpandString
        );
        assert_eq!(kind_for(r"C:\a", None), EnvValueKind::ExpandString);
    }
}
