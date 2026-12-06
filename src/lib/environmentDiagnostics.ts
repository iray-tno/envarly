/**
 * Types for the environment diagnostics the backend computes
 * (`src-tauri/src/diagnostics.rs`, reached through `api.diagnoseEnvironment`).
 * The panel localises each diagnostic by `kind`.
 */
import type { EnvValueKind, VarScope } from "../types";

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

/** Variables Windows provides itself, so a reference to them resolves without
 * a registry value. Keep in sync with `WINDOWS_BUILTIN` in `diagnostics.rs`. */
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
