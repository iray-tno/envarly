import type { EnvSnapshot, EnvValueKind, SnapshotValue, VarScope } from "../types";
import { nameKey, sameName } from "./varNames";

export type DiffKind = "added" | "removed" | "changed";

interface DiffEntryBase {
  name: string;
  scope: VarScope;
}

export type DiffEntry =
  | (DiffEntryBase & { kind: "added"; value: string; valueKind: EnvValueKind | null })
  | (DiffEntryBase & { kind: "removed"; value: string; valueKind: EnvValueKind | null })
  | (DiffEntryBase & {
      kind: "changed";
      oldValue: string;
      oldValueKind: EnvValueKind | null;
      newValue: string;
      newValueKind: EnvValueKind | null;
    });

function valuesEqual(a: SnapshotValue, b: SnapshotValue) {
  return (
    snapshotValue(a).value === snapshotValue(b).value &&
    snapshotValue(a).kind === snapshotValue(b).kind
  );
}

function snapshotValue(value: SnapshotValue | string): SnapshotValue {
  return typeof value === "string" ? { value, kind: null } : value;
}

function recordFor(snapshot: EnvSnapshot, scope: VarScope): Record<string, SnapshotValue> {
  if (scope === "User") return snapshot.user;
  if (scope === "System") return snapshot.system;
  return snapshot.otherUser ?? {};
}

const SCOPES: readonly VarScope[] = ["User", "System", "OtherUser"];

/**
 * Compare two snapshots and return a sorted list of differences. Names that
 * differ only in case are one variable, listed under its name in `current`.
 */
export function computeDiff(baseline: EnvSnapshot, current: EnvSnapshot): DiffEntry[] {
  const entries: DiffEntry[] = [];

  for (const scope of SCOPES) {
    const old = recordFor(baseline, scope);
    const cur = recordFor(current, scope);
    const oldNames = new Map(Object.keys(old).map((name) => [nameKey(name), name]));
    const curNames = new Set(Object.keys(cur).map(nameKey));

    for (const name of Object.keys(cur)) {
      const oldName = oldNames.get(nameKey(name));
      if (oldName === undefined) {
        const value = snapshotValue(cur[name]);
        entries.push({
          kind: "added",
          name,
          scope,
          value: value.value,
          valueKind: value.kind,
        });
      } else if (!valuesEqual(old[oldName], cur[name])) {
        const oldValue = snapshotValue(old[oldName]);
        const newValue = snapshotValue(cur[name]);
        entries.push({
          kind: "changed",
          name,
          scope,
          oldValue: oldValue.value,
          oldValueKind: oldValue.kind,
          newValue: newValue.value,
          newValueKind: newValue.kind,
        });
      }
    }
    for (const name of Object.keys(old)) {
      if (!curNames.has(nameKey(name))) {
        const value = snapshotValue(old[name]);
        entries.push({
          kind: "removed",
          name,
          scope,
          value: value.value,
          valueKind: value.kind,
        });
      }
    }
  }

  return entries.sort((a, b) => a.scope.localeCompare(b.scope) || a.name.localeCompare(b.name));
}

/** True when two snapshots are identical. */
export function snapshotsEqual(a: EnvSnapshot, b: EnvSnapshot): boolean {
  return computeDiff(a, b).length === 0;
}

/**
 * The baseline after Envarly applied changes to the `applied` variables:
 * `current` for those, and the old values for the rest, so that what other
 * programs changed meanwhile is still reported. The other account's values
 * are always taken from `current`: the baseline's may be from another account.
 */
export function baselineAfterApply(
  baseline: EnvSnapshot,
  current: EnvSnapshot,
  applied: Array<{ name: string; scope: VarScope }>,
): EnvSnapshot {
  const written = computeDiff(baseline, current).filter((entry) =>
    applied.some(({ name, scope }) => scope === entry.scope && sameName(name, entry.name)),
  );
  return { ...applyAccepted(baseline, written), otherUser: current.otherUser };
}

/**
 * Build a new baseline by merging accepted external changes into baseline.
 * Reverted entries are NOT merged — they stay as they were in baseline,
 * and the caller is responsible for writing them back to the registry.
 */
export function applyAccepted(baseline: EnvSnapshot, accepted: DiffEntry[]): EnvSnapshot {
  const user = { ...baseline.user };
  const system = { ...baseline.system };
  const otherUser = baseline.otherUser ? { ...baseline.otherUser } : null;

  const targetFor = (scope: VarScope) => {
    if (scope === "User") return user;
    if (scope === "System") return system;
    return otherUser;
  };

  for (const entry of accepted) {
    const target = targetFor(entry.scope);
    if (!target) continue; // no other-user baseline bucket to merge into
    for (const name of Object.keys(target)) {
      if (sameName(name, entry.name)) delete target[name];
    }
    if (entry.kind === "added") {
      target[entry.name] = { value: entry.value, kind: entry.valueKind };
    } else if (entry.kind === "changed") {
      target[entry.name] = { value: entry.newValue, kind: entry.newValueKind };
    }
  }

  return { user, system, otherUser };
}
