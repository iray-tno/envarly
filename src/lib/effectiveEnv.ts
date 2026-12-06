import type { EnvVar, VarScope } from "../types";

/**
 * How Windows combines User and System variables for a newly started process:
 * a personal variable (User, or OtherUser in account-switch mode) replaces the
 * System one of the same name, except PATH, LIBPATH and OS2LIBPATH, which are
 * the System value followed by the personal one. Names compare
 * case-insensitively.
 */

const CONCATENATED = new Set(["PATH", "LIBPATH", "OS2LIBPATH"]);

const isPersonal = (scope: VarScope) => scope !== "System";
const upper = (name: string) => name.toUpperCase();

export function isConcatenated(name: string): boolean {
  return CONCATENATED.has(upper(name));
}

export interface ScopeOverride {
  /** "overrides": this personal variable hides a System one.
   *  "overridden": this System variable is hidden by a personal one. */
  kind: "overrides" | "overridden";
  other: EnvVar;
}

/** Whether `variable` overrides, or is overridden by, a same-named variable
 * in the other scope. PATH, LIBPATH and OS2LIBPATH are combined rather than
 * overridden, so never. */
export function findOverride(vars: EnvVar[], variable: EnvVar): ScopeOverride | null {
  if (isConcatenated(variable.name)) return null;
  const name = upper(variable.name);
  const personal = isPersonal(variable.scope);
  const other = vars.find((v) => upper(v.name) === name && isPersonal(v.scope) !== personal);
  if (!other) return null;
  return { kind: personal ? "overrides" : "overridden", other };
}

export interface EffectiveVar {
  name: string;
  value: string;
  /** Where the value comes from; "Merged" for a combined variable (such
   * as PATH) set in both scopes. */
  source: VarScope | "Merged";
  /** The variables that make up the value, System first. */
  from: EnvVar[];
  /** A System variable hidden by the personal one, if any. */
  shadowed: EnvVar | null;
}

/** The variables a newly started process receives, sorted by name. */
export function effectiveEnvironment(vars: EnvVar[]): EffectiveVar[] {
  const groups = new Map<string, EnvVar[]>();
  for (const v of vars) {
    const key = upper(v.name);
    groups.set(key, [...(groups.get(key) ?? []), v]);
  }

  const result = [...groups.values()].map((group): EffectiveVar => {
    const system = group.find((v) => v.scope === "System") ?? null;
    const personal = group.find((v) => isPersonal(v.scope)) ?? null;

    if (system && personal && isConcatenated(system.name)) {
      return {
        name: system.name,
        value: joinList(system.value, personal.value),
        source: "Merged",
        from: [system, personal],
        shadowed: null,
      };
    }
    const winner = personal ?? (system as EnvVar);
    return {
      name: winner.name,
      value: winner.value,
      source: winner.scope,
      from: [winner],
      shadowed: personal && system ? system : null,
    };
  });

  return result.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}

function joinList(first: string, second: string): string {
  const a = first.replace(/;+$/, "");
  const b = second.replace(/^;+/, "");
  if (!a) return b;
  if (!b) return a;
  return `${a};${b}`;
}

export interface EffectivePathEntry {
  value: string;
  /** The PATH variable this entry belongs to. */
  variable: EnvVar;
  /** 1-based position in the search order. */
  position: number;
  /** Position of an earlier entry for the same folder, which wins; null when
   * this is the first. */
  duplicateOf: number | null;
}

/** A folder as Windows compares it: case-insensitive, ignoring surrounding
 * spaces and quotes and a trailing backslash. */
function folderKey(entry: string): string {
  return entry
    .trim()
    .replace(/^"(.*)"$/, "$1")
    .replace(/[\\/]+$/, "")
    .toLowerCase();
}

/** PATH in the order folders are searched: System PATH, then personal PATH.
 * Empty entries are left out. */
export function effectivePath(vars: EnvVar[]): EffectivePathEntry[] {
  const paths = vars.filter((v) => upper(v.name) === "PATH");
  const ordered = [
    ...paths.filter((v) => v.scope === "System"),
    ...paths.filter((v) => isPersonal(v.scope)),
  ];

  const firstSeen = new Map<string, number>();
  const entries: EffectivePathEntry[] = [];
  for (const variable of ordered) {
    for (const value of variable.value.split(";")) {
      if (!value.trim()) continue;
      const position = entries.length + 1;
      const key = folderKey(value);
      const earlier = firstSeen.get(key);
      if (earlier === undefined) firstSeen.set(key, position);
      entries.push({ value, variable, position, duplicateOf: earlier ?? null });
    }
  }
  return entries;
}
