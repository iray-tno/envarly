import type { EnvSnapshot, EnvValueKind, VarScope } from "../../types";

export type Mode = "export" | "import";
export type ExportScope = "All" | "User" | "System" | "Custom";
export type ExportFormat = "json" | "reg" | "dotenv";
export type IacFormat = "ps1" | "dsc_v2" | "dsc_v3" | "ansible";
export type AnyFormat = ExportFormat | IacFormat;
export type MergeStrategy = "merge" | "replace";

export interface FlatVar {
  name: string;
  value: string;
  valueKind: EnvValueKind | null;
  scope: VarScope;
}

export function flattenSnapshot(snap: EnvSnapshot): FlatVar[] {
  const flatValue = (entry: EnvSnapshot["user"][string] | string) =>
    typeof entry === "string"
      ? { value: entry, valueKind: null }
      : {
          value: entry.value,
          valueKind: entry.kind,
        };
  return [
    ...Object.entries(snap.user).map(([name, entry]) => ({
      name,
      ...flatValue(entry),
      scope: "User" as const,
    })),
    ...Object.entries(snap.system).map(([name, entry]) => ({
      name,
      ...flatValue(entry),
      scope: "System" as const,
    })),
  ].sort((a, b) => a.name.localeCompare(b.name));
}

export function varKey(v: FlatVar) {
  return `${v.scope}:${v.name}`;
}

export const formatOptions: { value: AnyFormat; label: string }[] = [
  { value: "json", label: ".json" },
  { value: "reg", label: ".reg" },
  { value: "dotenv", label: ".env" },
  { value: "ps1", label: ".ps1" },
  { value: "dsc_v2", label: "DSC v2" },
  { value: "dsc_v3", label: "DSC v3" },
  { value: "ansible", label: "Ansible" },
];

export const formatExt: Record<AnyFormat, string> = {
  json: ".json",
  reg: ".reg",
  dotenv: ".env",
  ps1: ".ps1",
  dsc_v2: ".ps1",
  dsc_v3: ".dsc.yaml",
  ansible: ".yml",
};

export const importFormatOptions: { value: ExportFormat; label: string }[] = [
  { value: "json", label: ".json" },
  { value: "reg", label: ".reg" },
  { value: "dotenv", label: ".env" },
];

/** Picks the import format from a file name; .env files are often named
 * `.env`, `.env.local` or `production.env`. */
export function formatForFile(fileName: string): ExportFormat {
  const name = fileName.toLowerCase();
  if (name.endsWith(".reg")) return "reg";
  if (name.endsWith(".json")) return "json";
  if (name === ".env" || name.startsWith(".env.") || name.endsWith(".env")) return "dotenv";
  return "json";
}

/** Reports an outcome above the tabs; `failed` shows it as an error. */
export type OnStatus = (msg: string | null, failed?: boolean) => void;
