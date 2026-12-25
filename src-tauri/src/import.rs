//! Computes the diff (as `EnvChange`s) between the current registry state and
//! an imported `EnvSnapshot`, for `envarly import`. Backend-agnostic and pure
//! — no registry access here, so it's fully covered by unit tests alone.
//!
//! This mirrors the merge/replace semantics the GUI computes in the frontend
//! (`src/hooks/stagingLogic.ts` / `src/lib/diff.ts`), but is a separate,
//! CLI-only implementation: the CLI has no JS runtime to call into, and the
//! frontend logic is left untouched.

use std::collections::HashMap;

use crate::env_store::names_equal;
use crate::model::{EnvChange, EnvSnapshot, EnvValue, EnvValueKind, VarScope};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ImportStrategy {
    Merge,
    Replace,
}

/// `%[^%]+%` — mirrors `src/lib/envValueKind.ts`'s `inferEnvValueKind`, used
/// when an imported entry has no registry type (legacy export format).
///
/// Two consecutive `%` occurrences with more than 1 byte between them (i.e.
/// at least one non-`%` byte in between, since `%` is single-byte ASCII and
/// "consecutive" already rules out another `%` in that gap) is exactly a
/// `%[^%]+%` match — this avoids pulling in the `regex` crate for one
/// heuristic, and avoids manual byte-slicing (which would risk panicking on
/// a non-char-boundary index for non-ASCII values).
pub fn infer_env_value_kind(value: &str) -> EnvValueKind {
    let positions: Vec<usize> = value.match_indices('%').map(|(i, _)| i).collect();
    let has_reference = positions.windows(2).any(|w| w[1] > w[0] + 1);
    if has_reference {
        EnvValueKind::ExpandString
    } else {
        EnvValueKind::String
    }
}

pub fn resolve_kind(value: &EnvValue) -> EnvValueKind {
    value
        .kind
        .unwrap_or_else(|| infer_env_value_kind(&value.value))
}

/// Resolves the kind for `envarly set`. Mirrors the frontend's
/// `resolveEnvValueKind` (`src/lib/envValueKind.ts`): an explicit kind wins
/// outright; `None` (the CLI's "auto" selection) preserves the target
/// variable's existing stored kind if it already has one, otherwise infers
/// from the new value.
pub fn resolve_set_kind(
    explicit_kind: Option<EnvValueKind>,
    value: &str,
    existing: Option<&EnvValue>,
) -> EnvValueKind {
    explicit_kind.unwrap_or_else(|| {
        existing
            .and_then(|v| v.kind)
            .unwrap_or_else(|| infer_env_value_kind(value))
    })
}

fn scope_map(snapshot: &EnvSnapshot, scope: VarScope) -> Option<&HashMap<String, EnvValue>> {
    match scope {
        VarScope::User => Some(&snapshot.user),
        VarScope::System => Some(&snapshot.system),
        VarScope::OtherUser => snapshot.other_user.as_ref(),
    }
}

/// The entry for `name`, whatever the case of its name. Changes must carry the
/// registry's own spelling: setting `PATH` and then deleting "another" variable
/// `Path` would delete the value just written.
pub fn find_entry<'a>(
    map: &'a HashMap<String, EnvValue>,
    name: &str,
) -> Option<(&'a String, &'a EnvValue)> {
    map.get_key_value(name)
        .or_else(|| map.iter().find(|(key, _)| names_equal(key, name)))
}

/// Diff `imported` against `current`, restricted to `scopes`. `current` is
/// the live registry snapshot; `imported` is what was parsed from the file.
pub fn diff_for_import(
    current: &EnvSnapshot,
    imported: &EnvSnapshot,
    scopes: &[VarScope],
    strategy: ImportStrategy,
) -> Vec<EnvChange> {
    let mut changes = Vec::new();

    for scope in scopes {
        let current_map = scope_map(current, scope.clone())
            .cloned()
            .unwrap_or_default();
        let imported_map = scope_map(imported, scope.clone())
            .cloned()
            .unwrap_or_default();

        for (name, value) in &imported_map {
            let value_kind = resolve_kind(value);
            let existing = find_entry(&current_map, name);
            let unchanged = existing.is_some_and(|(_, existing)| {
                existing.value == value.value && resolve_kind(existing) == value_kind
            });
            if !unchanged {
                changes.push(EnvChange::Set {
                    name: existing.map_or(name, |(stored, _)| stored).clone(),
                    value: value.value.clone(),
                    value_kind,
                    scope: scope.clone(),
                });
            }
        }

        if strategy == ImportStrategy::Replace {
            for name in current_map.keys() {
                if find_entry(&imported_map, name).is_none() {
                    changes.push(EnvChange::Delete {
                        name: name.clone(),
                        scope: scope.clone(),
                    });
                }
            }
        }
    }

    changes
}

/// The changes that turn `current` into `target` in `scopes`, as the GUI
/// stages a snapshot restore (`computeStageSnapshot` in
/// `src/hooks/stagingLogic.ts`): every target value is set, every other
/// variable deleted. A value without a registry type (a legacy snapshot) keeps
/// the type the variable has now, else it is inferred. Sorted by scope, then
/// name, so the output is stable.
pub fn diff_for_restore(
    current: &EnvSnapshot,
    target: &EnvSnapshot,
    scopes: &[VarScope],
) -> Vec<EnvChange> {
    let mut changes = Vec::new();
    for scope in scopes {
        let empty = HashMap::new();
        let current_map = scope_map(current, scope.clone()).unwrap_or(&empty);
        let target_map = scope_map(target, scope.clone()).unwrap_or(&empty);

        let mut scope_changes = Vec::new();
        for (name, value) in target_map {
            let stored = find_entry(current_map, name);
            let existing = stored.map(|(_, value)| value);
            let value_kind = value
                .kind
                .or_else(|| existing.map(resolve_kind))
                .unwrap_or_else(|| infer_env_value_kind(&value.value));
            let unchanged =
                existing.is_some_and(|e| e.value == value.value && resolve_kind(e) == value_kind);
            if !unchanged {
                scope_changes.push(EnvChange::Set {
                    name: stored.map_or(name, |(stored, _)| stored).clone(),
                    value: value.value.clone(),
                    value_kind,
                    scope: scope.clone(),
                });
            }
        }
        for name in current_map.keys() {
            if find_entry(target_map, name).is_none() {
                scope_changes.push(EnvChange::Delete {
                    name: name.clone(),
                    scope: scope.clone(),
                });
            }
        }
        scope_changes.sort_by_key(|change| {
            let name = match change {
                EnvChange::Set { name, .. } | EnvChange::Delete { name, .. } => name,
            };
            (name.to_lowercase(), name.clone())
        });
        changes.extend(scope_changes);
    }
    changes
}

#[cfg(test)]
mod tests {
    use super::*;

    fn snap(user: &[(&str, &str)], system: &[(&str, &str)]) -> EnvSnapshot {
        EnvSnapshot {
            user: user
                .iter()
                .map(|(k, v)| {
                    (
                        k.to_string(),
                        EnvValue::typed(v.to_string(), EnvValueKind::String),
                    )
                })
                .collect(),
            system: system
                .iter()
                .map(|(k, v)| {
                    (
                        k.to_string(),
                        EnvValue::typed(v.to_string(), EnvValueKind::String),
                    )
                })
                .collect(),
            other_user: None,
        }
    }

    #[test]
    fn infers_expand_string_for_var_reference() {
        assert_eq!(
            infer_env_value_kind("%USERPROFILE%\\bin"),
            EnvValueKind::ExpandString
        );
        assert_eq!(
            infer_env_value_kind("C:\\Program Files"),
            EnvValueKind::String
        );
        assert_eq!(infer_env_value_kind("100%"), EnvValueKind::String); // lone %, no closing
        assert_eq!(infer_env_value_kind("%%"), EnvValueKind::String); // adjacent %s, empty middle
        assert_eq!(infer_env_value_kind("%%FOO%"), EnvValueKind::ExpandString); // valid pair after an empty one
    }

    #[test]
    fn merge_adds_new_and_updates_changed_leaves_extra_alone() {
        let current = snap(&[("KEEP_ME", "1"), ("CHANGE_ME", "old")], &[]);
        let imported = snap(&[("NEW_VAR", "v"), ("CHANGE_ME", "new")], &[]);

        let changes = diff_for_import(
            &current,
            &imported,
            &[VarScope::User],
            ImportStrategy::Merge,
        );

        assert_eq!(changes.len(), 2);
        assert!(changes.contains(&EnvChange::Set {
            name: "NEW_VAR".into(),
            value: "v".into(),
            value_kind: EnvValueKind::String,
            scope: VarScope::User,
        }));
        assert!(changes.contains(&EnvChange::Set {
            name: "CHANGE_ME".into(),
            value: "new".into(),
            value_kind: EnvValueKind::String,
            scope: VarScope::User,
        }));
        // KEEP_ME is untouched: no Set, no Delete.
        assert!(!changes.iter().any(|c| matches!(c, EnvChange::Set { name, .. } | EnvChange::Delete { name, .. } if name == "KEEP_ME")));
    }

    #[test]
    fn merge_with_no_differences_produces_no_changes() {
        let current = snap(&[("SAME", "1")], &[]);
        let imported = snap(&[("SAME", "1")], &[]);
        assert!(diff_for_import(
            &current,
            &imported,
            &[VarScope::User],
            ImportStrategy::Merge
        )
        .is_empty());
    }

    #[test]
    fn replace_deletes_entries_missing_from_import() {
        let current = snap(&[("KEEP_ME", "1"), ("REMOVE_ME", "gone")], &[]);
        let imported = snap(&[("KEEP_ME", "1")], &[]);

        let changes = diff_for_import(
            &current,
            &imported,
            &[VarScope::User],
            ImportStrategy::Replace,
        );

        assert_eq!(
            changes,
            vec![EnvChange::Delete {
                name: "REMOVE_ME".into(),
                scope: VarScope::User
            }]
        );
    }

    #[test]
    fn scope_filter_ignores_other_scopes_in_both_snapshots() {
        let current = snap(&[("U", "1")], &[("S", "1")]);
        let imported = snap(&[("U", "2")], &[("S", "2")]);

        let changes = diff_for_import(
            &current,
            &imported,
            &[VarScope::User],
            ImportStrategy::Merge,
        );

        assert_eq!(changes.len(), 1);
        assert!(matches!(
            &changes[0],
            EnvChange::Set {
                scope: VarScope::User,
                ..
            }
        ));
    }

    #[test]
    fn legacy_entry_without_kind_falls_back_to_inference() {
        let current = EnvSnapshot {
            user: HashMap::new(),
            system: HashMap::new(),
            other_user: None,
        };
        let mut imported = EnvSnapshot {
            user: HashMap::new(),
            system: HashMap::new(),
            other_user: None,
        };
        imported.user.insert(
            "PATHLIKE".into(),
            EnvValue {
                value: "%USERPROFILE%\\bin".into(),
                kind: None,
            },
        );

        let changes = diff_for_import(
            &current,
            &imported,
            &[VarScope::User],
            ImportStrategy::Merge,
        );

        assert_eq!(
            changes,
            vec![EnvChange::Set {
                name: "PATHLIKE".into(),
                value: "%USERPROFILE%\\bin".into(),
                value_kind: EnvValueKind::ExpandString,
                scope: VarScope::User,
            }]
        );
    }

    #[test]
    fn resolve_set_kind_explicit_wins_regardless_of_existing() {
        let existing = EnvValue::typed("old".into(), EnvValueKind::ExpandString);
        assert_eq!(
            resolve_set_kind(Some(EnvValueKind::String), "new", Some(&existing)),
            EnvValueKind::String
        );
    }

    #[test]
    fn resolve_set_kind_auto_preserves_existing_stored_kind() {
        let existing = EnvValue::typed("old".into(), EnvValueKind::ExpandString);
        // New value has no %VAR% reference, so inference alone would say
        // String — but the existing stored kind should win under Auto.
        assert_eq!(
            resolve_set_kind(None, "plain value", Some(&existing)),
            EnvValueKind::ExpandString
        );
    }

    #[test]
    fn resolve_set_kind_auto_infers_when_no_existing_entry() {
        assert_eq!(
            resolve_set_kind(None, "%USERPROFILE%\\bin", None),
            EnvValueKind::ExpandString
        );
        assert_eq!(
            resolve_set_kind(None, "plain value", None),
            EnvValueKind::String
        );
    }

    #[test]
    fn resolve_set_kind_auto_infers_when_existing_entry_has_no_kind() {
        let existing = EnvValue {
            value: "irrelevant".into(),
            kind: None,
        };
        assert_eq!(
            resolve_set_kind(None, "%USERPROFILE%\\bin", Some(&existing)),
            EnvValueKind::ExpandString
        );
    }

    // --- End-to-end: parse -> diff -> apply, against MemBackend only.
    // Zero real-registry interaction anywhere in this test.

    #[test]
    fn end_to_end_merge_applies_only_the_diff() {
        use crate::env_store::{apply_changes_with, read_snapshot_with, MemBackend};
        use crate::export::parse_json;

        let backend = MemBackend::new().with_user([("KEEP_ME", "1"), ("CHANGE_ME", "old")]);

        let file_contents = r#"{
            "version": 2,
            "user": {
                "CHANGE_ME": { "value": "new", "kind": "String" },
                "NEW_VAR": { "value": "v", "kind": "String" }
            }
        }"#;
        let imported = parse_json(file_contents).expect("valid fixture JSON");
        let current = read_snapshot_with(&backend).expect("read from MemBackend");
        let changes = diff_for_import(
            &current,
            &imported,
            &[VarScope::User],
            ImportStrategy::Merge,
        );

        apply_changes_with(&backend, &changes, |_, _, _, _| {}).expect("apply against MemBackend");

        let result = read_snapshot_with(&backend).expect("read back");
        assert_eq!(result.user.len(), 3);
        assert_eq!(result.user["KEEP_ME"].value, "1"); // untouched by merge
        assert_eq!(result.user["CHANGE_ME"].value, "new");
        assert_eq!(result.user["NEW_VAR"].value, "v");
    }

    #[test]
    fn end_to_end_replace_deletes_what_merge_would_have_kept() {
        use crate::env_store::{apply_changes_with, read_snapshot_with, MemBackend};
        use crate::export::parse_json;

        let backend = MemBackend::new().with_user([("KEEP_ME", "1"), ("REMOVE_ME", "gone")]);

        let file_contents =
            r#"{ "version": 2, "user": { "KEEP_ME": { "value": "1", "kind": "String" } } }"#;
        let imported = parse_json(file_contents).expect("valid fixture JSON");
        let current = read_snapshot_with(&backend).expect("read from MemBackend");
        let changes = diff_for_import(
            &current,
            &imported,
            &[VarScope::User],
            ImportStrategy::Replace,
        );

        apply_changes_with(&backend, &changes, |_, _, _, _| {}).expect("apply against MemBackend");

        let result = read_snapshot_with(&backend).expect("read back");
        assert_eq!(result.user.len(), 1);
        assert!(result.user.contains_key("KEEP_ME"));
        assert!(!result.user.contains_key("REMOVE_ME"));
    }

    /// The registry has `Path`, the file or snapshot `PATH`: one variable.
    #[test]
    fn replace_and_restore_keep_a_variable_whose_name_differs_only_in_case() {
        use crate::env_store::{apply_changes_with, read_snapshot_with, MemBackend};

        let target = snap(&[("PATH", "new")], &[]);
        let scopes = [VarScope::User];
        let diffs: [fn(&EnvSnapshot, &EnvSnapshot, &[VarScope]) -> Vec<EnvChange>; 2] = [
            |current, target, scopes| {
                diff_for_import(current, target, scopes, ImportStrategy::Replace)
            },
            diff_for_restore,
        ];
        for diff in diffs {
            let backend = MemBackend::new().with_user([("Path", "old"), ("OTHER", "x")]);
            let current = read_snapshot_with(&backend).unwrap();
            let changes = diff(&current, &target, &scopes);
            apply_changes_with(&backend, &changes, |_, _, _, _| {}).unwrap();
            let after = read_snapshot_with(&backend).unwrap().user;
            assert_eq!(after.len(), 1, "{after:?}");
            assert_eq!(after["Path"].value, "new");
            // The same value under another case is no change at all.
            let current = snap(&[("Path", "new")], &[]);
            assert_eq!(diff(&current, &target, &scopes), vec![]);
        }
    }

    // ── diff_for_restore ───────────────────────────────────────────────

    fn names(changes: &[EnvChange]) -> Vec<String> {
        changes
            .iter()
            .map(|c| match c {
                EnvChange::Set { name, scope, .. } => format!("set {scope:?} {name}"),
                EnvChange::Delete { name, scope } => format!("delete {scope:?} {name}"),
            })
            .collect()
    }

    #[test]
    fn restore_sets_changed_values_and_deletes_the_rest_sorted() {
        let current = snap(&[("b", "1"), ("KEEP", "x"), ("Gone", "y")], &[("S", "old")]);
        let target = snap(&[("KEEP", "x"), ("b", "2"), ("a", "new")], &[("S", "old")]);
        let changes = diff_for_restore(&current, &target, &[VarScope::User, VarScope::System]);
        assert_eq!(
            names(&changes),
            vec!["set User a", "set User b", "delete User Gone"]
        );
    }

    #[test]
    fn restore_only_touches_the_requested_scopes() {
        let current = snap(&[("U", "1")], &[("S", "1")]);
        let target = snap(&[], &[]);
        let changes = diff_for_restore(&current, &target, &[VarScope::System]);
        assert_eq!(names(&changes), vec!["delete System S"]);
    }

    #[test]
    fn restore_of_a_typeless_value_keeps_the_current_type() {
        let mut current = snap(&[("P", "%A%")], &[]);
        current.user.get_mut("P").unwrap().kind = Some(EnvValueKind::String);
        let mut target = snap(&[("P", "%A%"), ("NEW", "%B%")], &[]);
        for value in target.user.values_mut() {
            value.kind = None;
        }
        let changes = diff_for_restore(&current, &target, &[VarScope::User]);
        // P is unchanged: same value, and the missing type means "as it is now".
        assert_eq!(
            changes,
            vec![EnvChange::Set {
                name: "NEW".into(),
                value: "%B%".into(),
                value_kind: EnvValueKind::ExpandString,
                scope: VarScope::User,
            }]
        );
    }

    #[test]
    fn restore_changes_the_type_alone() {
        let current = snap(&[("P", "%A%")], &[]);
        let mut target = current.clone();
        target.user.get_mut("P").unwrap().kind = Some(EnvValueKind::ExpandString);
        let changes = diff_for_restore(&current, &target, &[VarScope::User]);
        assert_eq!(names(&changes), vec!["set User P"]);
    }
}
