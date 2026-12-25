//! Shared domain types for environment variables, snapshots, and staged changes.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "PascalCase")]
pub enum VarScope {
    User,
    System,
    /// Another local account's per-user scope, selected via `select_account`.
    OtherUser,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub enum EnvValueKind {
    String,
    ExpandString,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct EnvValue {
    pub value: String,
    /// Legacy snapshots have no registry type. They remain readable, but the
    /// frontend must resolve the type before staging a restore.
    pub kind: Option<EnvValueKind>,
}

impl EnvValue {
    pub fn typed(value: String, kind: EnvValueKind) -> Self {
        Self {
            value,
            kind: Some(kind),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EnvVar {
    pub name: String,
    pub value: String,
    pub scope: VarScope,
    pub value_kind: EnvValueKind,
    /// ";", ",", or null — indicates how the value should be rendered as a list.
    pub list_separator: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct EnvSnapshot {
    pub user: HashMap<String, EnvValue>,
    pub system: HashMap<String, EnvValue>,
    /// Present only when an other-user account was active when this snapshot
    /// was taken. `#[serde(default)]` keeps pre-existing on-disk snapshots
    /// (without this field) readable.
    #[serde(default)]
    pub other_user: Option<HashMap<String, EnvValue>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct UnsupportedEnvValue {
    pub name: String,
    pub scope: VarScope,
    pub registry_type: String,
}

#[derive(Debug, Clone, Deserialize, PartialEq)]
#[serde(
    tag = "changeType",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum EnvChange {
    Set {
        name: String,
        value: String,
        value_kind: EnvValueKind,
        scope: VarScope,
    },
    Delete {
        name: String,
        scope: VarScope,
    },
}

/// A change staged in the GUI, with the registry value the user edited from
/// (`None`: the variable did not exist).
#[derive(Debug, Clone, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct StagedEnvChange {
    #[serde(flatten)]
    pub change: EnvChange,
    pub original: Option<EnvValue>,
}

/// A staged change whose variable no longer has the value it was based on.
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct EnvConflict {
    pub name: String,
    pub scope: VarScope,
    /// What the registry holds now (`None`: the variable does not exist).
    pub current: Option<EnvValue>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn staged_change_deserializes_with_its_original_value() {
        let change: StagedEnvChange = serde_json::from_value(serde_json::json!({
            "changeType": "delete",
            "name": "OLD",
            "scope": "User",
            "original": { "value": "x", "kind": "String" }
        }))
        .unwrap();

        assert_eq!(
            change,
            StagedEnvChange {
                change: EnvChange::Delete {
                    name: "OLD".into(),
                    scope: VarScope::User,
                },
                original: Some(EnvValue::typed("x".into(), EnvValueKind::String)),
            }
        );
    }

    #[test]
    fn env_change_deserializes_camel_case_fields() {
        let change: EnvChange = serde_json::from_value(serde_json::json!({
            "changeType": "set",
            "name": "EXPANDED",
            "value": "%USERPROFILE%\\tools",
            "valueKind": "ExpandString",
            "scope": "User"
        }))
        .unwrap();

        assert_eq!(
            change,
            EnvChange::Set {
                name: "EXPANDED".into(),
                value: "%USERPROFILE%\\tools".into(),
                value_kind: EnvValueKind::ExpandString,
                scope: VarScope::User,
            }
        );
    }
}
