import type { EnvSnapshot, SnapshotMeta } from "../types";

/** Label of the snapshot taken automatically before every apply (see snapshot.rs). */
export const AUTO_SNAPSHOT_LABEL = "auto: before apply";

/** A key that is equal for two snapshots exactly when they hold the same environment. */
function contentKey(snapshot: EnvSnapshot): string {
  const scope = (values: EnvSnapshot["user"] | null | undefined) =>
    values
      ? Object.keys(values)
          .sort()
          .map((name) => [name, values[name].value, values[name].kind ?? null])
      : null;
  return JSON.stringify([scope(snapshot.user), scope(snapshot.system), scope(snapshot.otherUser)]);
}

/**
 * Finds snapshots that hold the same environment as another one. Of each set
 * of identical snapshots one is kept: the oldest one the user saved, or the
 * oldest automatic one if all are automatic. Returns each other snapshot's id
 * mapped to the one that is kept.
 */
export function findDuplicateSnapshots(snapshots: SnapshotMeta[]): Map<string, SnapshotMeta> {
  const groups = new Map<string, SnapshotMeta[]>();
  for (const snap of snapshots) {
    const key = contentKey(snap.snapshot);
    groups.set(key, [...(groups.get(key) ?? []), snap]);
  }

  const duplicates = new Map<string, SnapshotMeta>();
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const oldestFirst = [...group].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const kept = oldestFirst.find((snap) => snap.label !== AUTO_SNAPSHOT_LABEL) ?? oldestFirst[0];
    for (const snap of group) {
      if (snap.id !== kept.id) duplicates.set(snap.id, kept);
    }
  }
  return duplicates;
}
