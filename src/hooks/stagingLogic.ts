import { inferEnvValueKind, resolveEnvValueKind } from "../lib/envValueKind";
import { nameKey, sameName } from "../lib/varNames";
import type {
  EnvConflict,
  EnvSnapshot,
  EnvValueKind,
  EnvValueKindSelection,
  EnvVar,
  SnapshotValue,
  VarScope,
} from "../types";

export type StagedKind = "set" | "delete";

interface StagedChangeBase {
  name: string;
  scope: VarScope;
  /** Applying was refused because the registry no longer held `originalValue`,
   * which has since been updated. Editing the variable again clears this. */
  conflicted?: true;
}

export type StagedChange =
  /** Value currently in the registry; null if this is a brand-new variable. */
  | (StagedChangeBase & {
      kind: "set";
      originalValue: string | null;
      originalValueKind: EnvValueKind | null;
      newValue: string;
      newValueKind: EnvValueKind;
    })
  | (StagedChangeBase & {
      kind: "delete";
      originalValue: string;
      originalValueKind: EnvValueKind;
      newValue: null;
    });

/** Compound key format: `${VarScope}:${name}` */
export type StagedKey = string;

type RegistryByKey = Map<StagedKey, EnvVar>;
type StagedMap = Map<StagedKey, StagedChange>;

export function stagedKey(name: string, scope: VarScope): StagedKey {
  return `${scope}:${name}`;
}

/**
 * `name` as the registry spells it, or else as an earlier staged change does.
 * Windows ignores case, so staging "PATH" next to an existing "Path" would
 * write one variable twice, and deleting the "other" one would lose the value.
 */
function storedName(
  registryByKey: RegistryByKey,
  staged: StagedMap,
  name: string,
  scope: VarScope,
): string {
  if (registryByKey.has(stagedKey(name, scope))) return name;
  for (const known of [registryByKey, staged]) {
    for (const v of known.values()) {
      if (v.scope === scope && sameName(v.name, name)) return v.name;
    }
  }
  return name;
}

function inferListSeparator(name: string, value: string): ";" | "," | null {
  const upper = name.toUpperCase();
  if (upper === "PATH" || upper === "PATHEXT") return ";";
  if (upper === "NO_PROXY" || upper === "NOPROXY") return ",";
  if (value.includes(";") && value.split(";").some((p) => p.includes("\\"))) return ";";
  return null;
}

/** Compute the staged map after setting a value for one variable. */
export function computeStageSet(
  registryByKey: RegistryByKey,
  prev: StagedMap,
  givenName: string,
  scope: VarScope,
  newValue: string,
  valueKindSelection: EnvValueKindSelection = "Auto",
): StagedMap {
  const name = storedName(registryByKey, prev, givenName, scope);
  const k = stagedKey(name, scope);
  const registryValue = registryByKey.get(k);
  const original = registryValue?.value ?? null;
  const originalValueKind = registryValue
    ? (registryValue.valueKind ?? inferEnvValueKind(registryValue.value))
    : null;
  const newValueKind = resolveEnvValueKind(
    valueKindSelection,
    newValue,
    originalValueKind ?? undefined,
  );
  const next = new Map(prev);
  if (original === newValue && originalValueKind === newValueKind) {
    next.delete(k);
  } else {
    next.set(k, {
      kind: "set",
      name,
      scope,
      originalValue: original,
      originalValueKind,
      newValue,
      newValueKind,
    });
  }
  return next;
}

/** Compute the staged map after deleting one variable. Returns `prev` unchanged if there's nothing to delete. */
export function computeStageDelete(
  registryByKey: RegistryByKey,
  prev: StagedMap,
  name: string,
  scope: VarScope,
): StagedMap {
  const k = stagedKey(name, scope);
  const registryValue = registryByKey.get(k);
  const original = registryValue?.value ?? null;
  const originalValueKind = registryValue
    ? (registryValue.valueKind ?? inferEnvValueKind(registryValue.value))
    : undefined;
  if (original === null || !originalValueKind) return prev;
  const next = new Map(prev);
  next.set(k, {
    kind: "delete",
    name,
    scope,
    originalValue: original,
    originalValueKind,
    newValue: null,
  });
  return next;
}

/**
 * Compute the staged map after an apply was refused: the conflicting changes
 * keep what the user staged, but are now based on the current registry value,
 * so the review shows what they would really replace.
 */
export function computeRebase(prev: StagedMap, conflicts: EnvConflict[]): StagedMap {
  const next = new Map(prev);
  for (const { name, scope, current } of conflicts) {
    const k = stagedKey(name, scope);
    const change = prev.get(k);
    if (change?.kind === "set") {
      next.set(k, {
        ...change,
        originalValue: current?.value ?? null,
        originalValueKind: current && (current.kind ?? inferEnvValueKind(current.value)),
        conflicted: true,
      });
    } else if (change && current) {
      next.set(k, {
        ...change,
        originalValue: current.value,
        originalValueKind: current.kind ?? inferEnvValueKind(current.value),
        conflicted: true,
      });
    }
  }
  return next;
}

/** Compute the staged map after importing a batch of sets/deletes. */
export function computeStageImport(
  registryByKey: RegistryByKey,
  prev: StagedMap,
  sets: Array<{ name: string; scope: VarScope; value: string; valueKind: EnvValueKind | null }>,
  deletes: Array<{ name: string; scope: VarScope }> = [],
): StagedMap {
  const next = new Map(prev);
  for (const v of sets) {
    const name = storedName(registryByKey, next, v.name, v.scope);
    const k = stagedKey(name, v.scope);
    const registryValue = registryByKey.get(k);
    const original = registryValue?.value ?? null;
    const originalValueKind = registryValue
      ? (registryValue.valueKind ?? inferEnvValueKind(registryValue.value))
      : null;
    const newValueKind = v.valueKind ?? originalValueKind ?? inferEnvValueKind(v.value);
    if (original === v.value && originalValueKind === newValueKind) {
      next.delete(k);
    } else {
      next.set(k, {
        kind: "set",
        name,
        scope: v.scope,
        originalValue: original,
        originalValueKind,
        newValue: v.value,
        newValueKind,
      });
    }
  }
  for (const d of deletes) {
    const k = stagedKey(d.name, d.scope);
    const registryValue = registryByKey.get(k);
    const original = registryValue?.value ?? null;
    if (original !== null && registryValue) {
      next.set(k, {
        kind: "delete",
        name: d.name,
        scope: d.scope,
        originalValue: original,
        originalValueKind: registryValue.valueKind ?? inferEnvValueKind(registryValue.value),
        newValue: null,
      });
    }
  }
  return next;
}

/** Compute the staged map needed to make the registry match a snapshot. */
export function computeStageSnapshot(
  registryByKey: RegistryByKey,
  registryVars: EnvVar[],
  prev: StagedMap,
  snap: EnvSnapshot,
): StagedMap {
  const next = new Map(prev);

  const stageValue = (givenName: string, scope: VarScope, value: SnapshotValue) => {
    const name = storedName(registryByKey, next, givenName, scope);
    const k = stagedKey(name, scope);
    const registryValue = registryByKey.get(k);
    const original = registryValue?.value ?? null;
    const originalValueKind = registryValue
      ? (registryValue.valueKind ?? inferEnvValueKind(registryValue.value))
      : null;
    const snapshotValue = typeof value === "string" ? { value, kind: null } : value;
    const newValueKind =
      snapshotValue.kind ?? originalValueKind ?? inferEnvValueKind(snapshotValue.value);
    if (original === snapshotValue.value && originalValueKind === newValueKind) {
      next.delete(k);
    } else {
      next.set(k, {
        kind: "set",
        name,
        scope,
        originalValue: original,
        originalValueKind,
        newValue: snapshotValue.value,
        newValueKind,
      });
    }
  };
  for (const [name, value] of Object.entries(snap.user)) {
    stageValue(name, "User", value);
  }
  for (const [name, value] of Object.entries(snap.system)) {
    stageValue(name, "System", value);
  }
  for (const [name, value] of Object.entries(snap.otherUser ?? {})) {
    stageValue(name, "OtherUser", value);
  }

  // Stage deletes for registry vars not present in the snapshot
  const keysOf = (values: Record<string, SnapshotValue>) =>
    new Set(Object.keys(values).map(nameKey));
  const inSnap: Record<VarScope, Set<string>> = {
    User: keysOf(snap.user),
    System: keysOf(snap.system),
    OtherUser: keysOf(snap.otherUser ?? {}),
  };
  for (const v of registryVars) {
    if (!inSnap[v.scope].has(nameKey(v.name))) {
      const k = stagedKey(v.name, v.scope);
      next.set(k, {
        kind: "delete",
        name: v.name,
        scope: v.scope,
        originalValue: v.value,
        originalValueKind: v.valueKind ?? inferEnvValueKind(v.value),
        newValue: null,
      });
    }
  }
  return next;
}

/**
 * Effective var list: registry vars merged with staged changes.
 * Staged-deleted vars remain visible so the sidebar can show a D marker
 * and the user can unstage the deletion.
 */
export function computeEffectiveVars(registryVars: EnvVar[], staged: StagedMap): EnvVar[] {
  const result = new Map<string, EnvVar>(registryVars.map((v) => [stagedKey(v.name, v.scope), v]));
  for (const [k, change] of staged) {
    if (change.kind === "set") {
      const existing = result.get(k);
      result.set(k, {
        name: change.name,
        scope: change.scope,
        value: change.newValue,
        valueKind: change.newValueKind,
        listSeparator: existing?.listSeparator ?? inferListSeparator(change.name, change.newValue),
      });
    }
    // "delete": var stays in result with original value; sidebar renders D marker
  }
  return Array.from(result.values()).sort(
    (a, b) => a.scope.localeCompare(b.scope) || a.name.localeCompare(b.name),
  );
}

/**
 * Compute the staged map after a rename / duplicate / copy / move: set the
 * value under the target, and, when `removeFrom` is given, delete the source.
 * A source that exists only as a staged addition is simply unstaged.
 */
export function computeStageTransfer(
  registryByKey: RegistryByKey,
  prev: StagedMap,
  set: { name: string; scope: VarScope; value: string; valueKind: EnvValueKind },
  removeFrom: { name: string; scope: VarScope } | null,
): StagedMap {
  const next = computeStageImport(registryByKey, prev, [set], removeFrom ? [removeFrom] : []);
  if (removeFrom) {
    const k = stagedKey(removeFrom.name, removeFrom.scope);
    if (!registryByKey.has(k)) next.delete(k);
  }
  return next;
}
