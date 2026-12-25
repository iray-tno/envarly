use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

use crate::crypto;
use crate::error::EnvarlyError;
use crate::model::EnvSnapshot;

/// Snapshot file format version. Increment when the serialized shape changes.
/// Version history:
///   0 – legacy plaintext JSON (.json), no version field (pre-encryption era)
///   1 – DPAPI-encrypted JSON blob (.snap), version field present
///   2 – environment values include their registry type
pub const SNAPSHOT_FORMAT_VERSION: u32 = 2;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SnapshotMeta {
    /// Format version; absent in v0 files (defaults to 0 via serde default).
    /// When adding a migration, match on this field in `read_snap`.
    #[serde(default)]
    pub version: u32,
    pub id: String,
    pub created_at: String,
    pub label: String,
    pub snapshot: EnvSnapshot,
}

fn data_dir() -> PathBuf {
    dirs_next::data_local_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("Envarly")
}

fn snapshots_dir() -> Result<PathBuf, EnvarlyError> {
    let dir = data_dir().join("snapshots");
    fs::create_dir_all(&dir)
        .map_err(|e| EnvarlyError::Snapshot(format!("Cannot create snapshots dir: {e}")))?;
    Ok(dir)
}

fn write_snap(path: &Path, meta: &SnapshotMeta) -> Result<(), EnvarlyError> {
    let json = serde_json::to_vec(meta)?;
    let encrypted = crypto::protect(&json)?;
    fs::write(path, encrypted)
        .map_err(|e| EnvarlyError::Snapshot(format!("Cannot write snapshot: {e}")))?;
    Ok(())
}

fn read_snap(path: &Path) -> Result<SnapshotMeta, EnvarlyError> {
    let encrypted = fs::read(path)
        .map_err(|e| EnvarlyError::Snapshot(format!("Cannot read snapshot file: {e}")))?;
    let json = crypto::unprotect(&encrypted)?;
    match serde_json::from_slice(&json) {
        Ok(meta) => Ok(meta),
        Err(typed_error) => {
            let legacy: LegacySnapshotMeta = serde_json::from_slice(&json).map_err(|_| {
                EnvarlyError::Snapshot(format!("Cannot parse snapshot: {typed_error}"))
            })?;
            Ok(legacy.into())
        }
    }
}

/// The state of the registry the user last saw in the app, kept between runs to
/// show what changed while it was closed. It is stored like a snapshot, but
/// outside the snapshots directory, so it is not listed as one.
const LAST_SEEN_FILE: &str = "last-seen.snap";

pub fn save_last_seen(snapshot: EnvSnapshot) -> Result<(), EnvarlyError> {
    save_last_seen_to(snapshot, &data_dir())
}

fn save_last_seen_to(snapshot: EnvSnapshot, dir: &Path) -> Result<(), EnvarlyError> {
    fs::create_dir_all(dir)
        .map_err(|e| EnvarlyError::Snapshot(format!("Cannot create dir: {e}")))?;
    let meta = SnapshotMeta {
        version: SNAPSHOT_FORMAT_VERSION,
        id: "last-seen".to_string(),
        created_at: Utc::now().to_rfc3339(),
        label: String::new(),
        snapshot: EnvSnapshot {
            // Another account is selected anew in every run.
            other_user: None,
            ..snapshot
        },
    };
    write_snap(&dir.join(LAST_SEEN_FILE), &meta)
}

/// `None` on the first run.
pub fn read_last_seen() -> Result<Option<SnapshotMeta>, EnvarlyError> {
    read_last_seen_from(&data_dir())
}

fn read_last_seen_from(dir: &Path) -> Result<Option<SnapshotMeta>, EnvarlyError> {
    let path = dir.join(LAST_SEEN_FILE);
    if !path.exists() {
        return Ok(None);
    }
    read_snap(&path).map(Some)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct LegacySnapshotMeta {
    #[serde(default)]
    version: u32,
    id: String,
    created_at: String,
    label: String,
    snapshot: LegacyEnvSnapshot,
}

#[derive(Deserialize)]
struct LegacyEnvSnapshot {
    user: std::collections::HashMap<String, String>,
    system: std::collections::HashMap<String, String>,
}

impl From<LegacySnapshotMeta> for SnapshotMeta {
    fn from(legacy: LegacySnapshotMeta) -> Self {
        let unresolved = |values: std::collections::HashMap<String, String>| {
            values
                .into_iter()
                .map(|(name, value)| (name, crate::model::EnvValue { value, kind: None }))
                .collect()
        };
        Self {
            version: legacy.version,
            id: legacy.id,
            created_at: legacy.created_at,
            label: legacy.label,
            snapshot: EnvSnapshot {
                user: unresolved(legacy.snapshot.user),
                system: unresolved(legacy.snapshot.system),
                other_user: None,
            },
        }
    }
}

/// Label of the snapshot taken automatically before every apply. It also marks
/// the snapshot as automatic: renaming one turns it into a kept, manual one.
pub const AUTO_LABEL: &str = "auto: before apply";

/// How many automatic snapshots to keep. Older ones are deleted; manual
/// snapshots are never deleted automatically.
pub const AUTO_KEEP: usize = 20;

pub fn save_snapshot(snapshot: EnvSnapshot, label: &str) -> Result<SnapshotMeta, EnvarlyError> {
    save_snapshot_to(snapshot, label, &snapshots_dir()?)
}

pub fn save_snapshot_to(
    snapshot: EnvSnapshot,
    label: &str,
    dir: &Path,
) -> Result<SnapshotMeta, EnvarlyError> {
    let now = Utc::now();
    let id = now.format("%Y%m%dT%H%M%SZ").to_string();
    let meta = SnapshotMeta {
        version: SNAPSHOT_FORMAT_VERSION,
        id: id.clone(),
        created_at: now.to_rfc3339(),
        label: label.to_string(),
        snapshot,
    };
    fs::create_dir_all(dir)
        .map_err(|e| EnvarlyError::Snapshot(format!("Cannot create dir: {e}")))?;
    let path = dir.join(format!("{id}.snap"));
    write_snap(&path, &meta)?;
    Ok(meta)
}

/// Saves the automatic snapshot taken before an apply.
///
/// When the newest snapshot already holds the same environment, no new file
/// is written: an automatic one has its date moved up to now (it still is
/// "the state before the latest apply"), and a manual one is left exactly as
/// the user saved it. After saving, only the newest [`AUTO_KEEP`] automatic
/// snapshots are kept.
pub fn save_auto_snapshot(snapshot: EnvSnapshot) -> Result<SnapshotMeta, EnvarlyError> {
    save_auto_snapshot_to(snapshot, &snapshots_dir()?, AUTO_KEEP)
}

fn save_auto_snapshot_to(
    snapshot: EnvSnapshot,
    dir: &Path,
    keep: usize,
) -> Result<SnapshotMeta, EnvarlyError> {
    fs::create_dir_all(dir)
        .map_err(|e| EnvarlyError::Snapshot(format!("Cannot create dir: {e}")))?;
    let existing = list_snapshots_from(dir)?;
    if let Some(latest) = existing.first().filter(|m| m.snapshot == snapshot) {
        if latest.label != AUTO_LABEL {
            return Ok(latest.clone());
        }
        let mut bumped = latest.clone();
        bumped.created_at = Utc::now().to_rfc3339();
        write_snap(&dir.join(format!("{}.snap", bumped.id)), &bumped)?;
        return Ok(bumped);
    }

    let saved = save_snapshot_to(snapshot, AUTO_LABEL, dir)?;
    // Pruning is housekeeping: the backup itself is safely written, so a
    // failure here must not stop the apply.
    let _ = prune_auto_snapshots(dir, keep);
    Ok(saved)
}

fn prune_auto_snapshots(dir: &Path, keep: usize) -> Result<(), EnvarlyError> {
    let autos = list_snapshots_from(dir)?
        .into_iter()
        .filter(|m| m.label == AUTO_LABEL);
    for meta in autos.skip(keep) {
        let _ = fs::remove_file(dir.join(format!("{}.snap", meta.id)));
    }
    Ok(())
}

pub fn list_snapshots() -> Result<Vec<SnapshotMeta>, EnvarlyError> {
    list_snapshots_from(&snapshots_dir()?)
}

pub fn list_snapshots_from(dir: &Path) -> Result<Vec<SnapshotMeta>, EnvarlyError> {
    let mut metas: Vec<SnapshotMeta> = Vec::new();
    for entry in fs::read_dir(dir)
        .map_err(|e| EnvarlyError::Snapshot(format!("Cannot read snapshots dir: {e}")))?
    {
        let entry = entry.map_err(|e| EnvarlyError::Snapshot(format!("Read entry error: {e}")))?;
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) != Some("snap") {
            continue;
        }
        if let Ok(meta) = read_snap(&path) {
            metas.push(meta);
        }
    }
    metas.sort_by(|a, b| b.created_at.cmp(&a.created_at));
    Ok(metas)
}

pub fn rename_snapshot(id: &str, label: &str) -> Result<SnapshotMeta, EnvarlyError> {
    rename_snapshot_in(id, label, &snapshots_dir()?)
}

fn rename_snapshot_in(id: &str, label: &str, dir: &Path) -> Result<SnapshotMeta, EnvarlyError> {
    let label = label.trim();
    if label.is_empty() {
        return Err(EnvarlyError::Snapshot(
            "Snapshot name cannot be empty".to_string(),
        ));
    }

    let path = dir.join(format!("{id}.snap"));
    let mut meta = read_snap(&path)?;
    meta.label = label.to_string();
    write_snap(&path, &meta)?;
    Ok(meta)
}

pub fn delete_snapshot(id: &str) -> Result<(), EnvarlyError> {
    let path = snapshots_dir()?.join(format!("{id}.snap"));
    fs::remove_file(&path)
        .map_err(|e| EnvarlyError::Snapshot(format!("Cannot delete snapshot: {e}")))?;
    Ok(())
}

#[cfg(test)]
pub fn delete_snapshot_from(id: &str, dir: &Path) -> Result<(), EnvarlyError> {
    let path = dir.join(format!("{id}.snap"));
    fs::remove_file(&path)
        .map_err(|e| EnvarlyError::Snapshot(format!("Cannot delete snapshot: {e}")))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn make_snapshot() -> EnvSnapshot {
        EnvSnapshot {
            user: HashMap::from([(
                "MY_VAR".to_string(),
                crate::model::EnvValue::typed(
                    "hello".to_string(),
                    crate::model::EnvValueKind::String,
                ),
            )]),
            system: HashMap::new(),
            other_user: None,
        }
    }

    #[test]
    fn save_and_list_roundtrip() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().to_path_buf();

        let saved = save_snapshot_to(make_snapshot(), "test label", &path).unwrap();
        assert_eq!(saved.label, "test label");
        assert!(!saved.id.is_empty());

        let list = list_snapshots_from(&path).unwrap();
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].id, saved.id);
        assert_eq!(list[0].label, "test label");
        assert_eq!(
            list[0]
                .snapshot
                .user
                .get("MY_VAR")
                .map(|value| value.value.as_str()),
            Some("hello")
        );
    }

    #[test]
    fn last_seen_is_kept_between_runs_without_the_other_account() {
        let dir = tempfile::tempdir().unwrap();
        assert!(read_last_seen_from(dir.path()).unwrap().is_none());

        let mut snapshot = make_snapshot();
        snapshot.other_user = Some(HashMap::new());
        save_last_seen_to(snapshot, dir.path()).unwrap();

        let seen = read_last_seen_from(dir.path()).unwrap().unwrap();
        assert_eq!(seen.snapshot, make_snapshot());
        assert!(!seen.created_at.is_empty());
    }

    #[test]
    fn unreadable_last_seen_is_an_error_and_can_be_replaced() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(dir.path().join(LAST_SEEN_FILE), b"broken").unwrap();
        assert!(read_last_seen_from(dir.path()).is_err());

        save_last_seen_to(make_snapshot(), dir.path()).unwrap();
        assert!(read_last_seen_from(dir.path()).unwrap().is_some());
    }

    #[test]
    fn list_empty_dir() {
        let dir = tempfile::tempdir().unwrap();
        let list = list_snapshots_from(dir.path()).unwrap();
        assert!(list.is_empty());
    }

    #[test]
    fn delete_snapshot_removes_file() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().to_path_buf();

        let saved = save_snapshot_to(make_snapshot(), "to delete", &path).unwrap();
        let before = list_snapshots_from(&path).unwrap();
        assert_eq!(before.len(), 1);

        delete_snapshot_from(&saved.id, &path).unwrap();
        let after = list_snapshots_from(&path).unwrap();
        assert!(after.is_empty());
    }

    #[test]
    fn rename_snapshot_updates_only_the_label() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().to_path_buf();

        let saved = save_snapshot_to(make_snapshot(), "before", &path).unwrap();
        let renamed = rename_snapshot_in(&saved.id, "  after  ", &path).unwrap();

        assert_eq!(renamed.id, saved.id);
        assert_eq!(renamed.created_at, saved.created_at);
        assert_eq!(renamed.label, "after");
        assert_eq!(renamed.snapshot.user, saved.snapshot.user);

        let listed = list_snapshots_from(&path).unwrap();
        assert_eq!(listed[0].label, "after");
    }

    #[test]
    fn rename_snapshot_rejects_an_empty_label() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().to_path_buf();
        let saved = save_snapshot_to(make_snapshot(), "before", &path).unwrap();

        let result = rename_snapshot_in(&saved.id, "   ", &path);

        assert!(result.is_err());
        assert_eq!(list_snapshots_from(&path).unwrap()[0].label, "before");
    }

    #[test]
    fn list_sorted_newest_first() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().to_path_buf();

        save_snapshot_to(make_snapshot(), "first", &path).unwrap();
        std::thread::sleep(std::time::Duration::from_secs(1));
        save_snapshot_to(make_snapshot(), "second", &path).unwrap();

        let list = list_snapshots_from(&path).unwrap();
        assert_eq!(list[0].label, "second");
        assert_eq!(list[1].label, "first");
    }

    fn snapshot_with(value: &str) -> EnvSnapshot {
        EnvSnapshot {
            user: HashMap::from([(
                "MY_VAR".to_string(),
                crate::model::EnvValue::typed(
                    value.to_string(),
                    crate::model::EnvValueKind::String,
                ),
            )]),
            system: HashMap::new(),
            other_user: None,
        }
    }

    /// Writes a snapshot with a chosen id and date, so tests can set up
    /// several without waiting for the per-second ids to differ.
    fn put(dir: &Path, id: &str, created_at: &str, label: &str, snapshot: EnvSnapshot) {
        let meta = SnapshotMeta {
            version: SNAPSHOT_FORMAT_VERSION,
            id: id.to_string(),
            created_at: created_at.to_string(),
            label: label.to_string(),
            snapshot,
        };
        write_snap(&dir.join(format!("{id}.snap")), &meta).unwrap();
    }

    #[test]
    fn auto_snapshot_is_saved_when_the_environment_changed() {
        let dir = tempfile::tempdir().unwrap();
        put(
            dir.path(),
            "old",
            "2026-01-01T00:00:00+00:00",
            AUTO_LABEL,
            snapshot_with("a"),
        );

        let saved = save_auto_snapshot_to(snapshot_with("b"), dir.path(), AUTO_KEEP).unwrap();

        let list = list_snapshots_from(dir.path()).unwrap();
        assert_eq!(list.len(), 2);
        assert_eq!(list[0].id, saved.id);
        assert_eq!(list[0].label, AUTO_LABEL);
    }

    #[test]
    fn auto_snapshot_same_as_latest_auto_only_moves_its_date() {
        let dir = tempfile::tempdir().unwrap();
        put(
            dir.path(),
            "old",
            "2026-01-01T00:00:00+00:00",
            AUTO_LABEL,
            snapshot_with("a"),
        );

        let saved = save_auto_snapshot_to(snapshot_with("a"), dir.path(), AUTO_KEEP).unwrap();

        let list = list_snapshots_from(dir.path()).unwrap();
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].id, "old");
        assert_eq!(saved.id, "old");
        assert!(list[0].created_at.as_str() > "2026-01-01T00:00:00+00:00");
    }

    #[test]
    fn auto_snapshot_same_as_latest_manual_leaves_it_untouched() {
        let dir = tempfile::tempdir().unwrap();
        put(
            dir.path(),
            "mine",
            "2026-01-01T00:00:00+00:00",
            "my backup",
            snapshot_with("a"),
        );

        save_auto_snapshot_to(snapshot_with("a"), dir.path(), AUTO_KEEP).unwrap();

        let list = list_snapshots_from(dir.path()).unwrap();
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].label, "my backup");
        assert_eq!(list[0].created_at, "2026-01-01T00:00:00+00:00");
    }

    #[test]
    fn only_the_newest_auto_snapshots_are_kept_and_manual_ones_never_pruned() {
        let dir = tempfile::tempdir().unwrap();
        put(
            dir.path(),
            "m",
            "2026-01-01T00:00:00+00:00",
            "my backup",
            snapshot_with("m"),
        );
        put(
            dir.path(),
            "a1",
            "2026-01-02T00:00:00+00:00",
            AUTO_LABEL,
            snapshot_with("1"),
        );
        put(
            dir.path(),
            "a2",
            "2026-01-03T00:00:00+00:00",
            AUTO_LABEL,
            snapshot_with("2"),
        );
        put(
            dir.path(),
            "a3",
            "2026-01-04T00:00:00+00:00",
            AUTO_LABEL,
            snapshot_with("3"),
        );

        let saved = save_auto_snapshot_to(snapshot_with("4"), dir.path(), 2).unwrap();

        let ids: Vec<String> = list_snapshots_from(dir.path())
            .unwrap()
            .into_iter()
            .map(|m| m.id)
            .collect();
        assert_eq!(ids, vec![saved.id, "a3".to_string(), "m".to_string()]);
    }

    #[test]
    fn delete_nonexistent_returns_error() {
        let dir = tempfile::tempdir().unwrap();
        let result = delete_snapshot_from("no-such-id", dir.path());
        assert!(result.is_err());
    }
}
