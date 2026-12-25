use crate::env_store;
use crate::error::EnvarlyError;
use crate::model::EnvSnapshot;
use crate::snapshot::{self, SnapshotMeta};

#[tauri::command]
pub fn create_snapshot(label: String) -> Result<SnapshotMeta, EnvarlyError> {
    let snap = env_store::read_snapshot()?;
    snapshot::save_snapshot(snap, &label)
}

#[tauri::command]
pub fn list_snapshots() -> Result<Vec<SnapshotMeta>, EnvarlyError> {
    snapshot::list_snapshots()
}

#[tauri::command]
pub fn rename_snapshot(id: String, label: String) -> Result<SnapshotMeta, EnvarlyError> {
    snapshot::rename_snapshot(&id, &label)
}

#[tauri::command]
pub fn delete_snapshot(id: String) -> Result<(), EnvarlyError> {
    snapshot::delete_snapshot(&id)
}

/// The registry state the user last saw, from an earlier run.
#[tauri::command]
pub fn get_last_seen() -> Result<Option<SnapshotMeta>, EnvarlyError> {
    snapshot::read_last_seen()
}

#[tauri::command]
pub fn save_last_seen(snapshot: EnvSnapshot) -> Result<(), EnvarlyError> {
    snapshot::save_last_seen(snapshot)
}
