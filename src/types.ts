export type VarScope = "User" | "System" | "OtherUser";
export type EnvValueKind = "String" | "ExpandString";
export type EnvValueKindSelection = "Auto" | EnvValueKind;

export interface SnapshotValue {
  value: string;
  /** Null only when reading a legacy snapshot or JSON export. */
  kind: EnvValueKind | null;
}

export interface EnvVar {
  name: string;
  value: string;
  scope: VarScope;
  valueKind: EnvValueKind;
  /** ";" = PATH-style, "," = NO_PROXY-style, null = plain value */
  listSeparator: ";" | "," | null;
}

export interface UnsupportedEnvValue {
  name: string;
  scope: VarScope;
  registryType: string;
}

export interface EnvSnapshot {
  user: Record<string, SnapshotValue>;
  system: Record<string, SnapshotValue>;
  /** Present only when an other-user account was active when this was taken. */
  otherUser: Record<string, SnapshotValue> | null;
}

/** A local Windows account, other than the current one, that can be selected
 * for editing when running elevated. */
export interface LocalAccount {
  sid: string;
  username: string;
  hasProfile: boolean;
  currentlyLoggedIn: boolean;
}

export interface SnapshotMeta {
  version: number;
  id: string;
  createdAt: string;
  label: string;
  snapshot: EnvSnapshot;
}

export interface UpdateInfo {
  version: string;
  url: string;
}

export interface ApplyProgressEvent {
  index: number;
  total: number;
  name: string;
  scope: VarScope;
  action: "set" | "delete";
  success: boolean;
  error: string | null;
}

export type EnvChange =
  | {
      changeType: "set";
      name: string;
      value: string;
      valueKind: EnvValueKind;
      scope: VarScope;
    }
  | {
      changeType: "delete";
      name: string;
      scope: VarScope;
    };

/** A change with the registry value it was based on; null if the variable did not exist. */
export type StagedEnvChange = EnvChange & { original: SnapshotValue | null };

/** A staged change whose variable no longer has the value it was based on. */
export interface EnvConflict {
  name: string;
  scope: VarScope;
  /** What the registry holds now; null if the variable does not exist. */
  current: SnapshotValue | null;
}

export interface CommandHit {
  directory: string;
  matchedFile: string;
  source: "User" | "System";
}

export type FullPathStatus =
  | { status: "active" }
  | { status: "shadowed"; shadowedBy: CommandHit }
  | { status: "notOnEffectivePath" };

/** `envarly shell-sync` one-liners for an already-open terminal. */
export interface RefreshCommands {
  pwsh: string;
  bash: string;
  cmd: string;
}

/** A running process, from `list_processes`. */
export interface ProcessInfo {
  pid: number;
  parentPid: number;
  name: string;
}

/** A variable whose registry value changed after the process started. */
export interface StaleProcessVar {
  name: string;
  processValue: string;
  registryValue: string;
  /** For `;` lists: entries only one side has (both empty if only the order changed). */
  entries?: { registryOnly: string[]; processOnly: string[] };
}

/** How a running process's environment differs from the registry, from `inspect_process`. */
export interface ProcessEnvDiff {
  stale: StaleProcessVar[];
  /** In the registry but not the process: added after it started. */
  missing: [string, string][];
  /** Only in the process: set by it or whatever launched it, or deleted from the registry since. */
  processOnly: [string, string][];
  /** Names Windows provides to every process; listed for completeness only. */
  windowsProvided: string[];
}

export interface CheckCommandResult {
  input: string;
  queriedName: string;
  hadExtension: boolean;
  hits: CommandHit[];
  fullPathStatus: FullPathStatus | null;
}

export interface ProfileSummary {
  name: string;
  description: string | null;
  error: string | null;
}

export interface ProfileInspection {
  description: string | null;
  hasSecrets: boolean;
}
