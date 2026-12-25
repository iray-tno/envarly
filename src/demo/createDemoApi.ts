import { invoke } from "@tauri-apps/api/core";
import type { EnvarlyApi, LaunchOptions } from "../api";
import { inferEnvValueKind } from "../lib/envValueKind";
import { expandWithVars } from "../lib/expand";
import type {
  EnvSnapshot,
  EnvVar,
  FullPathStatus,
  SnapshotMeta,
  SnapshotValue,
  VarScope,
} from "../types";
import { DEMO_PROCESSES, demoProcessDiff } from "./demoProcesses";
import bundledFixture from "./envarly-demo.json";

interface DemoFixture {
  elevated: boolean;
  installDir: string;
  pathStatus: {
    userHasEntry: boolean;
    systemHasEntry: boolean;
  };
  pathExists: Record<string, boolean>;
  baseline?: EnvSnapshot;
  current: EnvSnapshot;
  snapshots: SnapshotMeta[];
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function inferListSeparator(name: string, value: string): ";" | "," | null {
  const upper = name.toUpperCase();
  if (upper === "PATH" || upper === "PATHEXT") return ";";
  if (upper === "NO_PROXY" || upper === "NOPROXY") return ",";
  if (value.includes(";") && value.split(";").some((part) => part.includes("\\"))) return ";";
  return null;
}

function snapshotToVars(snapshot: EnvSnapshot): EnvVar[] {
  return (["User", "System"] as const).flatMap((scope) => {
    const entries = scope === "User" ? snapshot.user : snapshot.system;
    return Object.entries(entries).map(([name, entry]) => ({
      name,
      value: entry.value,
      scope,
      valueKind: entry.kind ?? inferEnvValueKind(entry.value),
      listSeparator: inferListSeparator(name, entry.value),
    }));
  });
}

function scopedRecord(snapshot: EnvSnapshot, scope: VarScope) {
  return scope === "User" ? snapshot.user : snapshot.system;
}

function normalizeValues(values: Record<string, string | SnapshotValue> = {}) {
  return Object.fromEntries(
    Object.entries(values).map(([name, entry]) => [
      name,
      typeof entry === "string" ? { value: entry, kind: null } : entry,
    ]),
  );
}

function normalizeSnapshot(snapshot: {
  user?: Record<string, string | SnapshotValue>;
  system?: Record<string, string | SnapshotValue>;
}): EnvSnapshot {
  return {
    user: normalizeValues(snapshot.user),
    system: normalizeValues(snapshot.system),
    otherUser: null,
  };
}

export async function loadDemoFixture(options: LaunchOptions): Promise<DemoFixture> {
  const load = (raw: unknown) => {
    const fixture = clone(raw) as Omit<DemoFixture, "current" | "baseline" | "snapshots"> & {
      current: Parameters<typeof normalizeSnapshot>[0];
      baseline?: Parameters<typeof normalizeSnapshot>[0];
      snapshots: Array<
        Omit<SnapshotMeta, "snapshot" | "version"> & {
          version?: number;
          snapshot: Parameters<typeof normalizeSnapshot>[0];
        }
      >;
    };
    return {
      ...fixture,
      current: normalizeSnapshot(fixture.current),
      baseline: fixture.baseline ? normalizeSnapshot(fixture.baseline) : undefined,
      snapshots: fixture.snapshots.map((snapshot) => ({
        ...snapshot,
        version: snapshot.version ?? 1,
        snapshot: normalizeSnapshot(snapshot.snapshot),
      })),
    };
  };
  if (!options.demoFixture) return load(bundledFixture);
  const content = await invoke<string>("read_demo_fixture", { path: options.demoFixture });
  return load(JSON.parse(content));
}

export function createDemoApi(
  options: LaunchOptions,
  fixture: DemoFixture,
  fallbackApi: EnvarlyApi,
): EnvarlyApi {
  const profiles = new Map<string, { name: string; text: string; description: string | null }>();
  const current = clone(fixture.current);
  // What the demo processes "started" with: changes applied in the demo show
  // up as stale in the process inspector.
  const startedWith = clone(fixture.current);
  let snapshots = clone(fixture.snapshots);
  let pendingBaseline = fixture.baseline ? clone(fixture.baseline) : null;

  const snapshot = () => clone(current);
  const pathExists = (path: string) => {
    const normalized = path.trim();
    if (normalized in fixture.pathExists) return fixture.pathExists[normalized];
    return (
      !normalized.toLowerCase().includes("missing") &&
      !normalized.toLowerCase().includes("oldtools")
    );
  };

  return {
    getLaunchOptions: async () => options,
    getEnvVars: async () => snapshotToVars(current),
    getUnsupportedEnvValues: async () => [],
    setEnvVar: async (name, value, valueKind, scope) => {
      scopedRecord(current, scope)[name] = { value, kind: valueKind };
    },
    deleteEnvVar: async (name, scope) => {
      delete scopedRecord(current, scope)[name];
    },
    applyEnvChanges: async (changes) => {
      for (const change of changes) {
        if (change.changeType === "delete") {
          delete scopedRecord(current, change.scope)[change.name];
        } else {
          scopedRecord(current, change.scope)[change.name] = {
            value: change.value,
            kind: change.valueKind,
          };
        }
      }
      return []; // no other program writes to the demo's variables
    },
    createSnapshot: async (label) => {
      const created: SnapshotMeta = {
        version: 2,
        id: `demo-${Date.now()}`,
        createdAt: new Date().toISOString(),
        label,
        snapshot: snapshot(),
      };
      snapshots = [created, ...snapshots];
      return clone(created);
    },
    listSnapshots: async () => clone(snapshots),
    renameSnapshot: async (id, label) => {
      const snapshotToRename = snapshots.find((snap) => snap.id === id);
      if (!snapshotToRename) throw new Error(`Snapshot not found: ${id}`);
      const nextLabel = label.trim();
      if (!nextLabel) throw new Error("Snapshot name cannot be empty");
      snapshotToRename.label = nextLabel;
      return clone(snapshotToRename);
    },
    deleteSnapshot: async (id) => {
      snapshots = snapshots.filter((snap) => snap.id !== id);
    },
    // Every demo starts as a first run; `baseline` drives the external changes.
    getLastSeen: async () => null,
    saveLastSeen: async () => undefined,
    validatePaths: async (paths) => paths.map(pathExists),
    // The real diagnostics, with the fixture deciding which paths exist.
    diagnoseEnvironment: async (vars, unsupported) => {
      const candidates = vars.flatMap((variable) => {
        const upper = variable.name.toUpperCase();
        if (upper === "PATH") {
          const visible =
            variable.scope === "System" ? vars.filter((v) => v.scope === "System") : vars;
          return variable.value.split(";").map((entry) => expandWithVars(entry.trim(), visible));
        }
        if (upper === "TEMP" || upper === "TMP") return [variable.value];
        return [];
      });
      const known = Object.fromEntries(
        candidates.map((path) => [path.trim(), pathExists(path)] as const),
      );
      return fallbackApi.diagnoseEnvironment(vars, unsupported, known);
    },
    expandPaths: async (paths) => {
      const lookup = new Map<string, string>();
      for (const [name, entry] of Object.entries(current.system))
        lookup.set(name.toUpperCase(), entry.value);
      for (const [name, entry] of Object.entries(current.user))
        lookup.set(name.toUpperCase(), entry.value);
      return paths.map((path) =>
        path
          .trim()
          .replace(/%([^%]+)%/g, (match, name: string) => lookup.get(name.toUpperCase()) ?? match),
      );
    },
    // Demo mode never acts on the real machine.
    openFolder: async () => {},
    getRegistrySnapshot: async () => {
      if (pendingBaseline) {
        const baseline = pendingBaseline;
        pendingBaseline = null;
        return baseline;
      }
      return snapshot();
    },
    isElevated: async () => fixture.elevated,
    restartAsAdmin: async () => undefined,
    exportVars: async (_scope, format) =>
      `C:\\Users\\Demo\\Downloads\\envarly-demo.${format === "reg" ? "reg" : "json"}`,
    exportCustomVars: async (_vars, format) =>
      `C:\\Users\\Demo\\Downloads\\envarly-demo-custom.${format === "reg" ? "reg" : "json"}`,
    parseImport: async (content, format) => {
      if (format !== "json") {
        return fallbackApi.parseImport(content, format);
      }
      return normalizeSnapshot(JSON.parse(content));
    },
    getPathStatus: async () => ({
      installDir: fixture.installDir,
      userHasEntry: fixture.pathStatus.userHasEntry,
      systemHasEntry: fixture.pathStatus.systemHasEntry,
      otherUserHasEntry: null, // demo mode has no other-user accounts
    }),
    getPathProposal: async (scope) => {
      const path = scopedRecord(current, scope).Path?.value ?? "";
      const entries = path.split(";").filter(Boolean);
      if (entries.some((entry) => entry.toLowerCase() === fixture.installDir.toLowerCase())) {
        return null;
      }
      return [fixture.installDir, ...entries].join(";");
    },
    // The real command for this executable: it only reads the registry.
    getRefreshCommands: () => fallbackApi.getRefreshCommands(),
    listProfiles: async () =>
      Array.from(profiles.values(), ({ name, description }) => ({
        name,
        description,
        error: null,
      })),
    profileTemplate: fallbackApi.profileTemplate,
    inspectProfile: fallbackApi.inspectProfile,
    profileCommands: fallbackApi.profileCommands,
    openProfile: async () => {},
    readProfile: async (name) => {
      const profile = profiles.get(name.toLowerCase());
      if (!profile) throw new Error("Unknown profile");
      return profile.text;
    },
    saveProfile: async (name, text, original) => {
      const key = name.toLowerCase();
      if ((profiles.get(key)?.text ?? null) !== original)
        throw new Error("Profile already exists or changed");
      const { description } = await fallbackApi.inspectProfile(text);
      profiles.set(key, { name, text, description });
    },
    listProcesses: async () => clone(DEMO_PROCESSES),
    inspectProcess: async (pid) => {
      if (!DEMO_PROCESSES.some((p) => p.pid === pid)) {
        throw new Error(`Process error: no process with PID ${pid}`);
      }
      return demoProcessDiff(pid, startedWith, current);
    },
    checkCommand: async (input) => {
      const unquoted = input.trim().replace(/^"(.*)"$/, "$1");
      const lastSep = Math.max(unquoted.lastIndexOf("\\"), unquoted.lastIndexOf("/"));
      const basename = lastSep >= 0 ? unquoted.slice(lastSep + 1) : unquoted;
      const fullDir = lastSep >= 0 ? unquoted.slice(0, lastSep) : null;
      const hadExtension = basename.includes(".");
      const nameOnly = (hadExtension ? basename.replace(/\.[^.]+$/, "") : basename).toLowerCase();

      const dirsWithSource: Array<{ dir: string; source: "User" | "System" }> = [
        ...(current.system.Path?.value.split(";").filter(Boolean) ?? []).map((dir) => ({
          dir,
          source: "System" as const,
        })),
        ...(current.user.Path?.value.split(";").filter(Boolean) ?? []).map((dir) => ({
          dir,
          source: "User" as const,
        })),
      ];

      // Demo heuristic (no real filesystem access): a directory "contains" the
      // command if its name hints at the tool, e.g. a "nodejs" dir matches "node".
      const hits = dirsWithSource
        .filter(({ dir }) => nameOnly && dir.toLowerCase().includes(nameOnly))
        .map(({ dir, source }) => ({
          directory: dir,
          matchedFile: hadExtension ? basename : `${basename}.EXE`,
          source,
        }));

      let fullPathStatus: FullPathStatus | null = null;
      if (fullDir) {
        const normalize = (d: string) => d.replace(/[\\/]+$/, "").toLowerCase();
        const idx = hits.findIndex((h) => normalize(h.directory) === normalize(fullDir));
        fullPathStatus =
          idx === 0
            ? { status: "active" }
            : idx > 0
              ? { status: "shadowed", shadowedBy: hits[0] }
              : { status: "notOnEffectivePath" };
      }

      return {
        input: unquoted,
        queriedName: hadExtension ? basename : `${basename}.EXE`,
        hadExtension,
        hits,
        fullPathStatus,
      };
    },
    checkForUpdate: async () => null,
    // Demo mode has no other-user accounts to switch between.
    listLocalAccounts: async () => [],
    selectAccount: async () => null,
    getSelectedAccount: async () => null,
    onApplyProgress: async () => () => {},
  };
}
