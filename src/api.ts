import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { createDemoApi, loadDemoFixture } from "./demo/createDemoApi";
import type { EnvironmentDiagnostic } from "./lib/environmentDiagnostics";
import type {
  ApplyProgressEvent,
  CheckCommandResult,
  EnvConflict,
  EnvSnapshot,
  EnvValueKind,
  EnvVar,
  LocalAccount,
  ProcessEnvDiff,
  ProcessInfo,
  ProfileInspection,
  ProfileSummary,
  RefreshCommands,
  SnapshotMeta,
  StagedEnvChange,
  UnsupportedEnvValue,
  UpdateInfo,
  VarScope,
} from "./types";

export interface LaunchOptions {
  demo: boolean;
  demoFixture: string | null;
}

export interface EnvarlyApi {
  getLaunchOptions: () => Promise<LaunchOptions>;
  getEnvVars: () => Promise<EnvVar[]>;
  getUnsupportedEnvValues: () => Promise<UnsupportedEnvValue[]>;
  setEnvVar: (
    name: string,
    value: string,
    valueKind: EnvValueKind,
    scope: VarScope,
  ) => Promise<void>;
  deleteEnvVar: (name: string, scope: VarScope) => Promise<void>;
  /**
   * Writes the changes. If another program changed any of these variables since
   * the change was staged, writes nothing and resolves with those variables;
   * an empty list means everything was applied.
   */
  applyEnvChanges: (changes: StagedEnvChange[]) => Promise<EnvConflict[]>;
  createSnapshot: (label: string) => Promise<SnapshotMeta>;
  listSnapshots: () => Promise<SnapshotMeta[]>;
  renameSnapshot: (id: string, label: string) => Promise<SnapshotMeta>;
  deleteSnapshot: (id: string) => Promise<void>;
  /** The registry state the user last saw in an earlier run; `null` on the first. */
  getLastSeen: () => Promise<SnapshotMeta | null>;
  saveLastSeen: (snapshot: EnvSnapshot) => Promise<void>;
  validatePaths: (paths: string[]) => Promise<(boolean | null)[]>;
  /** Diagnoses `vars` in the backend. `pathExists` replaces the filesystem
   * check, keyed by trimmed PATH entry or TEMP value (demo mode only). */
  diagnoseEnvironment: (
    vars: EnvVar[],
    unsupported: UnsupportedEnvValue[],
    pathExists?: Record<string, boolean>,
  ) => Promise<EnvironmentDiagnostic[]>;
  /** Expands %VAR% references in each path the way the existence check does. */
  expandPaths: (paths: string[]) => Promise<string[]>;
  /** Opens an existing folder in File Explorer; the path may contain %VAR%. */
  openFolder: (path: string) => Promise<void>;
  getRegistrySnapshot: () => Promise<EnvSnapshot>;
  isElevated: () => Promise<boolean>;
  restartAsAdmin: () => Promise<void>;
  exportVars: (scope: "All" | "User" | "System", format: string) => Promise<string | null>;
  exportCustomVars: (
    vars: { name: string; value: string; valueKind: EnvValueKind; scope: string }[],
    format: string,
  ) => Promise<string | null>;
  parseImport: (content: string, format: "json" | "reg" | "dotenv") => Promise<EnvSnapshot>;
  getPathStatus: () => Promise<{
    installDir: string;
    userHasEntry: boolean;
    systemHasEntry: boolean;
    /** `null` when no other-user account is selected. */
    otherUserHasEntry: boolean | null;
  }>;
  getPathProposal: (scope: VarScope) => Promise<string | null>;
  checkCommand: (input: string) => Promise<CheckCommandResult>;
  /** One-liners that refresh an already-open terminal from the registry
   * (`envarly shell-sync`), one per shell. */
  getRefreshCommands: () => Promise<RefreshCommands>;
  listProfiles: () => Promise<ProfileSummary[]>;
  readProfile: (name: string) => Promise<string>;
  profileTemplate: (name: string, values: [string, string][]) => Promise<string>;
  inspectProfile: (text: string) => Promise<ProfileInspection>;
  saveProfile: (name: string, text: string, original: string | null) => Promise<void>;
  openProfile: (name: string | null) => Promise<void>;
  profileCommands: (name: string | null) => Promise<RefreshCommands>;
  listProcesses: () => Promise<ProcessInfo[]>;
  inspectProcess: (pid: number) => Promise<ProcessEnvDiff>;
  checkForUpdate: () => Promise<UpdateInfo | null>;
  /** Local accounts (other than the current one) that can be selected for
   * editing when running elevated. */
  listLocalAccounts: () => Promise<LocalAccount[]>;
  /** Switch the active other-user account; `null` deselects. Callers must
   * re-fetch vars/snapshot/path-status afterward — this alone doesn't. */
  selectAccount: (sid: string | null) => Promise<LocalAccount | null>;
  getSelectedAccount: () => Promise<LocalAccount | null>;
  /**
   * Subscribe to per-variable progress while `applyEnvChanges` runs. Resolves
   * once the listener is actually registered — callers must await this before
   * invoking `applyEnvChanges`, or fast applies can finish (and emit all their
   * events) before the subscription exists to hear them.
   */
  onApplyProgress: (callback: (event: ApplyProgressEvent) => void) => Promise<() => void>;
}

const normalApi: EnvarlyApi = {
  getLaunchOptions: () => invoke<LaunchOptions>("get_launch_options"),
  getEnvVars: () => invoke<EnvVar[]>("get_env_vars"),
  getUnsupportedEnvValues: () => invoke<UnsupportedEnvValue[]>("get_unsupported_env_values"),
  setEnvVar: (name, value, valueKind, scope) =>
    invoke<void>("set_env_var", { name, value, valueKind, scope }),
  deleteEnvVar: (name, scope) => invoke<void>("delete_env_var", { name, scope }),
  applyEnvChanges: (changes) => invoke<EnvConflict[]>("apply_env_changes", { changes }),
  createSnapshot: (label) => invoke<SnapshotMeta>("create_snapshot", { label }),
  listSnapshots: () => invoke<SnapshotMeta[]>("list_snapshots"),
  renameSnapshot: (id, label) => invoke<SnapshotMeta>("rename_snapshot", { id, label }),
  deleteSnapshot: (id) => invoke<void>("delete_snapshot", { id }),
  getLastSeen: () => invoke<SnapshotMeta | null>("get_last_seen"),
  saveLastSeen: (snapshot) => invoke<void>("save_last_seen", { snapshot }),
  validatePaths: (paths) => invoke<(boolean | null)[]>("validate_paths", { paths }),
  diagnoseEnvironment: (vars, unsupported, pathExists) =>
    invoke<EnvironmentDiagnostic[]>("diagnose_environment", {
      vars,
      unsupported,
      pathExists: pathExists ?? null,
    }),
  expandPaths: (paths) => invoke<string[]>("expand_paths", { paths }),
  openFolder: (path) => invoke<void>("open_folder", { path }),
  getRegistrySnapshot: () => invoke<EnvSnapshot>("get_registry_snapshot"),
  isElevated: () => invoke<boolean>("is_elevated"),
  restartAsAdmin: () => invoke<void>("restart_as_admin"),
  exportVars: (scope, format) => invoke<string | null>("export_vars", { scope, format }),
  exportCustomVars: (vars, format) => invoke<string | null>("export_custom", { vars, format }),
  parseImport: (content, format) => invoke<EnvSnapshot>("parse_import", { content, format }),
  getPathStatus: () =>
    invoke<{
      installDir: string;
      userHasEntry: boolean;
      systemHasEntry: boolean;
      otherUserHasEntry: boolean | null;
    }>("get_path_status"),
  getPathProposal: (scope) => invoke<string | null>("get_path_proposal", { scope }),
  checkCommand: (input) => invoke<CheckCommandResult>("check_command", { input }),
  getRefreshCommands: () => invoke<RefreshCommands>("get_refresh_commands"),
  listProfiles: () => invoke<ProfileSummary[]>("list_profiles"),
  readProfile: (name) => invoke<string>("read_profile", { name }),
  profileTemplate: (name, values) => invoke<string>("profile_template", { name, values }),
  inspectProfile: (text) => invoke<ProfileInspection>("inspect_profile", { text }),
  saveProfile: (name, text, original) => invoke<void>("save_profile", { name, text, original }),
  openProfile: (name) => invoke<void>("open_profile", { name }),
  profileCommands: (name) => invoke<RefreshCommands>("profile_commands", { name }),
  listProcesses: () => invoke<ProcessInfo[]>("list_processes"),
  inspectProcess: (pid) => invoke<ProcessEnvDiff>("inspect_process", { pid }),
  checkForUpdate: () => invoke<UpdateInfo | null>("check_for_update"),
  listLocalAccounts: () => invoke<LocalAccount[]>("list_local_accounts"),
  selectAccount: (sid) => invoke<LocalAccount | null>("select_account", { sid }),
  getSelectedAccount: () => invoke<LocalAccount | null>("get_selected_account"),
  onApplyProgress: async (callback) =>
    listen<ApplyProgressEvent>("apply-progress", (event) => callback(event.payload)),
};

let apiPromise: Promise<EnvarlyApi> | null = null;

/** get_launch_options should resolve almost instantly; this bounds how long a
 * stuck IPC call can block every other command in the app behind `getApi()`. */
const LAUNCH_OPTIONS_TIMEOUT_MS = 3000;

export function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

async function getApi(): Promise<EnvarlyApi> {
  if (!isTauri()) {
    throw new Error("Tauri runtime unavailable. Start Envarly with `npm run dev`.");
  }
  if (!apiPromise) {
    apiPromise = withTimeout(normalApi.getLaunchOptions(), LAUNCH_OPTIONS_TIMEOUT_MS, {
      demo: false,
      demoFixture: null,
    }).then(async (options) => {
      if (!options.demo) return normalApi;
      return createDemoApi(options, await loadDemoFixture(options), normalApi);
    });
  }
  return apiPromise;
}

export const api: EnvarlyApi = {
  getLaunchOptions: async () => (await getApi()).getLaunchOptions(),
  getEnvVars: async () => (await getApi()).getEnvVars(),
  getUnsupportedEnvValues: async () => (await getApi()).getUnsupportedEnvValues(),
  setEnvVar: async (name, value, valueKind, scope) =>
    (await getApi()).setEnvVar(name, value, valueKind, scope),
  deleteEnvVar: async (name, scope) => (await getApi()).deleteEnvVar(name, scope),
  applyEnvChanges: async (changes) => (await getApi()).applyEnvChanges(changes),
  createSnapshot: async (label) => (await getApi()).createSnapshot(label),
  listSnapshots: async () => (await getApi()).listSnapshots(),
  renameSnapshot: async (id, label) => (await getApi()).renameSnapshot(id, label),
  deleteSnapshot: async (id) => (await getApi()).deleteSnapshot(id),
  getLastSeen: async () => (await getApi()).getLastSeen(),
  saveLastSeen: async (snapshot) => (await getApi()).saveLastSeen(snapshot),
  validatePaths: async (paths) => (await getApi()).validatePaths(paths),
  diagnoseEnvironment: async (vars, unsupported, pathExists) =>
    (await getApi()).diagnoseEnvironment(vars, unsupported, pathExists),
  expandPaths: async (paths) => (await getApi()).expandPaths(paths),
  openFolder: async (path) => (await getApi()).openFolder(path),
  getRegistrySnapshot: async () => (await getApi()).getRegistrySnapshot(),
  isElevated: async () => (await getApi()).isElevated(),
  restartAsAdmin: async () => (await getApi()).restartAsAdmin(),
  exportVars: async (scope, format) => (await getApi()).exportVars(scope, format),
  exportCustomVars: async (vars, format) => (await getApi()).exportCustomVars(vars, format),
  parseImport: async (content, format) => (await getApi()).parseImport(content, format),
  getPathStatus: async () => (await getApi()).getPathStatus(),
  getPathProposal: async (scope) => (await getApi()).getPathProposal(scope),
  checkCommand: async (input) => (await getApi()).checkCommand(input),
  getRefreshCommands: async () => (await getApi()).getRefreshCommands(),
  listProfiles: async () => (await getApi()).listProfiles(),
  readProfile: async (name) => (await getApi()).readProfile(name),
  profileTemplate: async (name, values) => (await getApi()).profileTemplate(name, values),
  inspectProfile: async (text) => (await getApi()).inspectProfile(text),
  saveProfile: async (name, text, original) => (await getApi()).saveProfile(name, text, original),
  openProfile: async (name) => (await getApi()).openProfile(name),
  profileCommands: async (name) => (await getApi()).profileCommands(name),
  listProcesses: async () => (await getApi()).listProcesses(),
  inspectProcess: async (pid) => (await getApi()).inspectProcess(pid),
  checkForUpdate: async () => (await getApi()).checkForUpdate(),
  listLocalAccounts: async () => (await getApi()).listLocalAccounts(),
  selectAccount: async (sid) => (await getApi()).selectAccount(sid),
  getSelectedAccount: async () => (await getApi()).getSelectedAccount(),
  onApplyProgress: async (callback) => (await getApi()).onApplyProgress(callback),
};
