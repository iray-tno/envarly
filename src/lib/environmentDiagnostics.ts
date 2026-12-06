import type { EnvValueKind, EnvVar, UnsupportedEnvValue, VarScope } from "../types";
import { effectiveEnvironment } from "./effectiveEnv";
import { expandWithVars } from "./expand";

export type DiagnosticSeverity = "attention" | "info";
export type DiagnosticKind =
  | "expandable-stored-as-string"
  | "undefined-reference"
  | "missing-temp-directory"
  | "unsupported-registry-type"
  | "invalid-nul"
  | "windows-generated-override"
  | "missing-path-entry"
  | "duplicate-path-entry"
  | "system-references-user-variable"
  | "circular-reference"
  | "path-too-long"
  | "effective-path-too-long"
  | "environment-block-too-large"
  | "malformed-path-quote"
  | "empty-path-segment"
  | "cross-scope-duplicate-path-entry";

export type DiagnosticAction =
  | { kind: "set-type"; valueKind: EnvValueKind }
  | { kind: "set-value"; value: string }
  | { kind: "delete" };

export interface EnvironmentDiagnostic {
  id: string;
  kind: DiagnosticKind;
  severity: DiagnosticSeverity;
  name: string;
  scope: VarScope;
  detail?: string;
  action?: DiagnosticAction;
}

const REFERENCE_PATTERN = /%([^%]+)%/g;

/** Variables Windows provides itself, so a reference to them resolves without a registry value. */
export const WINDOWS_BUILTIN = new Set([
  "ALLUSERSPROFILE",
  "APPDATA",
  "COMPUTERNAME",
  "COMSPEC",
  "HOMEDRIVE",
  "HOMEPATH",
  "LOCALAPPDATA",
  "NUMBER_OF_PROCESSORS",
  "OS",
  "PROCESSOR_ARCHITECTURE",
  "PROGRAMDATA",
  "PROGRAMFILES",
  "PROGRAMFILES(X86)",
  "COMMONPROGRAMFILES",
  "COMMONPROGRAMFILES(X86)",
  "PUBLIC",
  "SYSTEMDRIVE",
  "SYSTEMROOT",
  "TEMP",
  "TMP",
  "USERDOMAIN",
  "USERNAME",
  "USERPROFILE",
  "WINDIR",
]);

const WINDOWS_GENERATED = new Set([
  "APPDATA",
  "COMPUTERNAME",
  "HOMEDRIVE",
  "HOMEPATH",
  "LOCALAPPDATA",
  "USERNAME",
  "USERPROFILE",
  "USERDOMAIN",
]);

function references(value: string): string[] {
  return [...new Set([...value.matchAll(REFERENCE_PATTERN)].map((match) => match[1]))];
}

function diagnosticId(kind: DiagnosticKind, scope: VarScope, name: string, detail = ""): string {
  return `${kind}:${scope}:${name}:${detail}`;
}

function pathKey(value: string): string {
  return value
    .trim()
    .replace(/[\\/]+$/, "")
    .toLowerCase();
}

const isPersonal = (variable: EnvVar) => variable.scope !== "System";
const isPath = (variable: EnvVar) => variable.name.toUpperCase() === "PATH";

/**
 * The variable a `%NAME%` in `from` reads when Windows builds a new
 * environment: System values are expanded against System only; a personal
 * value sees the personal variable of that name, else the System one, and a
 * personal variable naming itself reads the System one (so a User
 * `PATH=%PATH%;…` gets System PATH, not itself).
 */
function resolveReference(vars: EnvVar[], from: EnvVar, name: string): EnvVar | undefined {
  const upper = name.toUpperCase();
  const named = (variable: EnvVar) => variable.name.toUpperCase() === upper;
  const system = vars.find((variable) => variable.scope === "System" && named(variable));
  if (from.scope === "System") return system;
  if (from.name.toUpperCase() === upper) return system ?? from;
  return vars.find((variable) => isPersonal(variable) && named(variable)) ?? system;
}

/** Variables whose `%NAME%` references lead back to themselves; such values
 * never expand cleanly. One diagnostic per variable on a cycle. */
function circularReferences(vars: EnvVar[]): EnvironmentDiagnostic[] {
  const result: EnvironmentDiagnostic[] = [];
  for (const start of vars) {
    const cycle = findCycle(vars, start);
    if (!cycle) continue;
    const detail = [...cycle, start].map((variable) => variable.name).join(" → ");
    result.push({
      id: diagnosticId("circular-reference", start.scope, start.name),
      kind: "circular-reference",
      severity: "attention",
      name: start.name,
      scope: start.scope,
      detail,
    });
  }
  return result;
}

function findCycle(vars: EnvVar[], start: EnvVar): EnvVar[] | null {
  const visited = new Set<EnvVar>();
  const walk = (current: EnvVar, trail: EnvVar[]): EnvVar[] | null => {
    for (const ref of references(current.value)) {
      const next = resolveReference(vars, current, ref);
      if (!next) continue;
      if (next === start) return trail;
      if (visited.has(next)) continue;
      visited.add(next);
      const found = walk(next, [...trail, next]);
      if (found) return found;
    }
    return null;
  };
  return walk(start, [start]);
}

const PATH_ENTRY_QUOTE = /"/g;

/** PATH entries with stray or misplaced quotes, and empty `;;` segments. */
function pathShapeProblems(vars: EnvVar[]): EnvironmentDiagnostic[] {
  const result: EnvironmentDiagnostic[] = [];
  for (const variable of vars.filter(isPath)) {
    const segments = variable.value.split(";");

    for (const entry of segments) {
      const quotes = entry.match(PATH_ENTRY_QUOTE)?.length ?? 0;
      if (quotes === 0) continue;
      const trimmed = entry.trim();
      const wrapped = quotes === 2 && trimmed.startsWith('"') && trimmed.endsWith('"');
      // A quoted entry is fine for Windows itself, but a backslash right
      // before the closing quote reads as an escaped quote in cmd.exe and
      // the C runtime's argument parsing.
      if (wrapped && !trimmed.endsWith('\\"')) continue;
      const fixed = segments
        .map((segment) => (segment === entry ? segment.replace(PATH_ENTRY_QUOTE, "") : segment))
        .join(";");
      result.push({
        id: diagnosticId("malformed-path-quote", variable.scope, variable.name, entry),
        kind: "malformed-path-quote",
        severity: "attention",
        name: variable.name,
        scope: variable.scope,
        detail: entry,
        action: { kind: "set-value", value: fixed },
      });
    }

    // One trailing semicolon is common (installers append "dir;") and harmless:
    // the entry list does not show it, so it is not reported on its own.
    const checked = segments.at(-1) === "" ? segments.slice(0, -1) : segments;
    if (checked.length > 1 && checked.some((segment) => !segment.trim())) {
      result.push({
        id: diagnosticId("empty-path-segment", variable.scope, variable.name),
        kind: "empty-path-segment",
        severity: "info",
        name: variable.name,
        scope: variable.scope,
        action: {
          kind: "set-value",
          value: segments.filter((segment) => segment.trim()).join(";"),
        },
      });
    }
  }
  return result;
}

/** Personal PATH entries System PATH already has: Windows searches System
 * PATH first, so the personal copy is never reached. */
function crossScopeDuplicates(vars: EnvVar[]): EnvironmentDiagnostic[] {
  const system = vars.find((variable) => variable.scope === "System" && isPath(variable));
  const personal = vars.find((variable) => isPersonal(variable) && isPath(variable));
  if (!system || !personal) return [];
  const systemKeys = new Set(
    system.value
      .split(";")
      .filter((entry) => entry.trim())
      .map(pathKey),
  );
  const entries = personal.value.split(";");
  const reported = new Set<string>();
  return entries.flatMap((entry) => {
    const key = pathKey(entry);
    if (!entry.trim() || !systemKeys.has(key) || reported.has(key)) return [];
    reported.add(key);
    return [
      {
        id: diagnosticId("cross-scope-duplicate-path-entry", personal.scope, personal.name, entry),
        kind: "cross-scope-duplicate-path-entry" as const,
        severity: "info" as const,
        name: personal.name,
        scope: personal.scope,
        detail: entry,
        action: {
          kind: "set-value" as const,
          value: entries.filter((candidate) => pathKey(candidate) !== key).join(";"),
        },
      },
    ];
  });
}

/** setx and many installers cut values at 1,024 or 2,047 characters. */
const PATH_VALUE_LIMIT = 2047;
/** Some older programs read only this much of PATH. */
const EFFECTIVE_PATH_LIMIT = 4095;
/** A process environment block holds at most 32,767 characters; warn near it. */
const ENVIRONMENT_BLOCK_WARNING = 30000;

function sizeLimits(vars: EnvVar[]): EnvironmentDiagnostic[] {
  const result: EnvironmentDiagnostic[] = [];
  const paths = vars.filter(isPath);

  for (const variable of paths) {
    const expanded = expandWithVars(variable.value, vars).length;
    const length = Math.max(variable.value.length, expanded);
    if (length <= PATH_VALUE_LIMIT) continue;
    result.push({
      id: diagnosticId("path-too-long", variable.scope, variable.name),
      kind: "path-too-long",
      severity: "info",
      name: variable.name,
      scope: variable.scope,
      detail: String(length),
    });
  }

  const effective = effectiveEnvironment(vars);
  const expandedLength = (entry: { value: string }) => expandWithVars(entry.value, vars).length;

  const effectivePathVar = effective.find((entry) => entry.name.toUpperCase() === "PATH");
  if (effectivePathVar && effectivePathVar.source === "Merged") {
    const length = expandedLength(effectivePathVar);
    const owner = effectivePathVar.from[effectivePathVar.from.length - 1];
    if (length > EFFECTIVE_PATH_LIMIT) {
      result.push({
        id: diagnosticId("effective-path-too-long", owner.scope, owner.name),
        kind: "effective-path-too-long",
        severity: "info",
        name: owner.name,
        scope: owner.scope,
        detail: String(length),
      });
    }
  }

  // name=value\0 for each variable, plus the final \0.
  const sized = effective.map((entry) => ({ entry, length: expandedLength(entry) }));
  const total = sized.reduce((sum, { entry, length }) => sum + entry.name.length + length + 2, 1);
  if (total > ENVIRONMENT_BLOCK_WARNING) {
    const largest = sized.reduce((a, b) => (b.length > a.length ? b : a)).entry;
    const owner = largest.from[largest.from.length - 1];
    result.push({
      id: diagnosticId("environment-block-too-large", owner.scope, owner.name),
      kind: "environment-block-too-large",
      severity: "attention",
      name: owner.name,
      scope: owner.scope,
      detail: String(total),
    });
  }
  return result;
}

function sortDiagnostics(diagnostics: EnvironmentDiagnostic[]) {
  return diagnostics.sort(
    (a, b) =>
      (a.severity === b.severity ? 0 : a.severity === "attention" ? -1 : 1) ||
      a.scope.localeCompare(b.scope) ||
      a.name.localeCompare(b.name) ||
      a.kind.localeCompare(b.kind),
  );
}

export async function diagnoseEnvironment(
  vars: EnvVar[],
  unsupported: UnsupportedEnvValue[],
  validatePaths: (paths: string[]) => Promise<boolean[]>,
): Promise<EnvironmentDiagnostic[]> {
  const diagnostics: EnvironmentDiagnostic[] = [];
  const known = new Set(vars.map((variable) => variable.name.toUpperCase()));
  const systemNames = new Set(
    vars
      .filter((variable) => variable.scope === "System")
      .map((variable) => variable.name.toUpperCase()),
  );
  // "User" or "OtherUser" — whichever personal scope is currently loaded
  // (switch mode never shows both at once).
  const userNames = new Set(
    vars
      .filter((variable) => variable.scope === "User" || variable.scope === "OtherUser")
      .map((variable) => variable.name.toUpperCase()),
  );
  const pathChecks: Array<{
    variable: EnvVar;
    entry: string;
    remainingValue: string;
  }> = [];
  const tempChecks: EnvVar[] = [];

  for (const variable of vars) {
    const upperName = variable.name.toUpperCase();
    const refs = references(variable.value);

    if (variable.value.includes("\0")) {
      diagnostics.push({
        id: diagnosticId("invalid-nul", variable.scope, variable.name),
        kind: "invalid-nul",
        severity: "attention",
        name: variable.name,
        scope: variable.scope,
      });
    }

    if (WINDOWS_GENERATED.has(upperName)) {
      diagnostics.push({
        id: diagnosticId("windows-generated-override", variable.scope, variable.name),
        kind: "windows-generated-override",
        severity: "attention",
        name: variable.name,
        scope: variable.scope,
        action: { kind: "delete" },
      });
    }

    for (const ref of refs) {
      const upperRef = ref.toUpperCase();
      if (!known.has(upperRef) && !WINDOWS_BUILTIN.has(upperRef)) {
        diagnostics.push({
          id: diagnosticId("undefined-reference", variable.scope, variable.name, ref),
          kind: "undefined-reference",
          severity: "attention",
          name: variable.name,
          scope: variable.scope,
          detail: ref,
        });
      }
      if (variable.scope === "System" && userNames.has(upperRef) && !systemNames.has(upperRef)) {
        diagnostics.push({
          id: diagnosticId("system-references-user-variable", variable.scope, variable.name, ref),
          kind: "system-references-user-variable",
          severity: "info",
          name: variable.name,
          scope: variable.scope,
          detail: ref,
        });
      }
    }

    if (
      variable.valueKind === "String" &&
      refs.some((ref) => {
        const upperRef = ref.toUpperCase();
        return known.has(upperRef) || WINDOWS_BUILTIN.has(upperRef);
      })
    ) {
      diagnostics.push({
        id: diagnosticId("expandable-stored-as-string", variable.scope, variable.name),
        kind: "expandable-stored-as-string",
        severity: "attention",
        name: variable.name,
        scope: variable.scope,
        action: { kind: "set-type", valueKind: "ExpandString" },
      });
    }

    if (upperName === "PATH") {
      const entries = variable.value.split(";").filter((entry) => entry.trim());
      const seen = new Set<string>();
      const deduplicated: string[] = [];
      const duplicates = new Set<string>();
      for (const entry of entries) {
        const key = pathKey(entry);
        if (seen.has(key)) {
          duplicates.add(entry);
        } else {
          seen.add(key);
          deduplicated.push(entry);
        }
      }
      for (const entry of duplicates) {
        diagnostics.push({
          id: diagnosticId("duplicate-path-entry", variable.scope, variable.name, entry),
          kind: "duplicate-path-entry",
          severity: "info",
          name: variable.name,
          scope: variable.scope,
          detail: entry,
          action: { kind: "set-value", value: deduplicated.join(";") },
        });
      }
      const validationKeys = new Set<string>();
      for (const entry of entries) {
        const key = pathKey(entry);
        if (validationKeys.has(key)) continue;
        validationKeys.add(key);
        pathChecks.push({
          variable,
          entry,
          remainingValue: entries.filter((candidate) => pathKey(candidate) !== key).join(";"),
        });
      }
    }

    if (upperName === "TEMP" || upperName === "TMP") {
      tempChecks.push(variable);
    }
  }

  diagnostics.push(
    ...circularReferences(vars),
    ...pathShapeProblems(vars),
    ...crossScopeDuplicates(vars),
    ...sizeLimits(vars),
  );

  for (const value of unsupported) {
    diagnostics.push({
      id: diagnosticId("unsupported-registry-type", value.scope, value.name),
      kind: "unsupported-registry-type",
      severity: "attention",
      name: value.name,
      scope: value.scope,
      detail: value.registryType,
    });
  }

  const checks = [
    ...pathChecks.map((check) => check.entry),
    ...tempChecks.map((item) => item.value),
  ];
  if (checks.length > 0) {
    let results: boolean[];
    try {
      results = await validatePaths(checks);
    } catch {
      return sortDiagnostics(diagnostics);
    }
    pathChecks.forEach((check, resultIndex) => {
      if (results[resultIndex]) return;
      diagnostics.push({
        id: diagnosticId(
          "missing-path-entry",
          check.variable.scope,
          check.variable.name,
          check.entry,
        ),
        kind: "missing-path-entry",
        severity: "info",
        name: check.variable.name,
        scope: check.variable.scope,
        detail: check.entry,
        action: { kind: "set-value", value: check.remainingValue },
      });
    });
    tempChecks.forEach((variable, index) => {
      if (results[pathChecks.length + index]) return;
      diagnostics.push({
        id: diagnosticId("missing-temp-directory", variable.scope, variable.name),
        kind: "missing-temp-directory",
        severity: "attention",
        name: variable.name,
        scope: variable.scope,
        detail: variable.value,
      });
    });
  }

  return sortDiagnostics(diagnostics);
}
