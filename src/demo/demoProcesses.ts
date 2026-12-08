import type { EnvSnapshot, ProcessEnvDiff, ProcessInfo, StaleProcessVar } from "../types";

/** Made-up processes for demo mode; nothing real is read. */
export const DEMO_PROCESSES: ProcessInfo[] = [
  { pid: 4120, parentPid: 1, name: "Code.exe" },
  { pid: 5316, parentPid: 4120, name: "pwsh.exe" },
];

/** Variables the demo processes got from their launcher, not the registry. */
const LAUNCHER_VARS: Record<number, Record<string, string>> = {
  4120: { VSCODE_PID: "4120" },
  5316: { VIRTUAL_ENV: "C:\\work\\api\\.venv", TERM_PROGRAM: "vscode" },
};

const DEMO_WINDOWS_PROVIDED = ["APPDATA", "LOCALAPPDATA", "USERNAME", "USERPROFILE"];

/**
 * A snapshot's variables as a new process would get them: personal values
 * win, and `Path` joins System then User. `%VAR%` references stay as written;
 * the demo has no real expansion.
 */
export function effectiveDemoValues(snapshot: EnvSnapshot): Map<string, [string, string]> {
  const result = new Map<string, [string, string]>();
  for (const [name, entry] of Object.entries(snapshot.system)) {
    result.set(name.toLowerCase(), [name, entry.value]);
  }
  for (const [name, entry] of Object.entries(snapshot.user)) {
    const key = name.toLowerCase();
    const system = result.get(key);
    const value =
      key === "path" && system ? [system[1], entry.value].filter(Boolean).join(";") : entry.value;
    result.set(key, [system?.[0] ?? name, value]);
  }
  return result;
}

const entryKey = (entry: string) =>
  entry
    .trim()
    .replace(/[\\/]+$/, "")
    .toLowerCase();

function entryChanges(process: string, registry: string): StaleProcessVar["entries"] {
  if (!process.includes(";") || !registry.includes(";")) return undefined;
  const split = (v: string) => v.split(";").filter((e) => e.trim());
  const only = (a: string[], b: string[]) => {
    const other = new Set(b.map(entryKey));
    const seen = new Set<string>();
    return a.filter((e) => {
      const key = entryKey(e);
      if (other.has(key) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
  const [p, r] = [split(process), split(registry)];
  return { registryOnly: only(r, p), processOnly: only(p, r) };
}

/**
 * A simplified `process_env::compare` for demo mode: the process holds the
 * values it `startedWith`, plus its launcher's variables.
 */
export function demoProcessDiff(
  pid: number,
  startedWith: EnvSnapshot,
  current: EnvSnapshot,
): ProcessEnvDiff {
  const process = effectiveDemoValues(startedWith);
  for (const [name, value] of Object.entries(LAUNCHER_VARS[pid] ?? {})) {
    process.set(name.toLowerCase(), [name, value]);
  }
  const registry = effectiveDemoValues(current);
  const byName = (a: [string, string], b: [string, string]) =>
    a[0].toLowerCase().localeCompare(b[0].toLowerCase());

  const stale: StaleProcessVar[] = [];
  const missing: [string, string][] = [];
  for (const [key, [name, registryValue]] of registry) {
    const processEntry = process.get(key);
    if (!processEntry) {
      missing.push([name, registryValue]);
    } else if (processEntry[1] !== registryValue) {
      const entries = entryChanges(processEntry[1], registryValue);
      const sameEntries =
        entries &&
        processEntry[1].split(";").filter(Boolean).map(entryKey).join(";") ===
          registryValue.split(";").filter(Boolean).map(entryKey).join(";");
      if (!sameEntries) {
        stale.push({ name, processValue: processEntry[1], registryValue, entries });
      }
    }
  }
  const processOnly = [...process]
    .filter(([key]) => !registry.has(key))
    .map(([, pair]) => pair)
    .sort(byName);
  stale.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  return {
    stale,
    missing: missing.sort(byName),
    processOnly,
    windowsProvided: DEMO_WINDOWS_PROVIDED,
  };
}
