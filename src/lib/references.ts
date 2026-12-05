import type { EnvVar, VarScope } from "../types";
import { WINDOWS_BUILTIN } from "./environmentDiagnostics";

const REFERENCE_PATTERN = /%([^%]+)%/g;

/** The upper-cased names a value refers to with `%NAME%`. */
export function referencedNames(value: string): Set<string> {
  return new Set([...value.matchAll(REFERENCE_PATTERN)].map((match) => match[1].toUpperCase()));
}

/**
 * Variables whose value refers to `%name%`, compared case-insensitively.
 * Variables of the same name are left out: `PATH=%PATH%;…` extends itself
 * rather than depending on another variable.
 */
export function findReferrers(vars: EnvVar[], name: string): EnvVar[] {
  const upper = name.toUpperCase();
  return vars.filter(
    (variable) =>
      variable.name.toUpperCase() !== upper && referencedNames(variable.value).has(upper),
  );
}

/** What a `%NAME%` reference resolves to once its variable is deleted. */
export type ReferenceFallback =
  /** A variable of the same name in another scope. */
  | { kind: "scope"; scope: VarScope }
  /** The value Windows itself provides, such as `%USERPROFILE%`. */
  | { kind: "windows" }
  /** Nothing: the reference is left as literal `%NAME%` text. */
  | { kind: "unresolved" };

export interface DeletedReference {
  name: string;
  scope: VarScope;
  referrers: EnvVar[];
  fallback: ReferenceFallback;
}

/**
 * For each variable about to be deleted, the remaining variables that still
 * refer to it, and what those references resolve to afterwards. Deletions
 * nothing refers to are left out.
 */
export function findDeletedReferences(
  vars: EnvVar[],
  deletions: Array<{ name: string; scope: VarScope }>,
): DeletedReference[] {
  const deleted = new Set(deletions.map((d) => `${d.scope}:${d.name.toUpperCase()}`));
  const remaining = vars.filter((v) => !deleted.has(`${v.scope}:${v.name.toUpperCase()}`));

  return deletions.flatMap(({ name, scope }) => {
    const referrers = findReferrers(remaining, name);
    if (referrers.length === 0) return [];
    const upper = name.toUpperCase();
    const other = remaining.find((v) => v.name.toUpperCase() === upper);
    const fallback: ReferenceFallback = other
      ? { kind: "scope", scope: other.scope }
      : WINDOWS_BUILTIN.has(upper)
        ? { kind: "windows" }
        : { kind: "unresolved" };
    return [{ name, scope, referrers, fallback }];
  });
}
