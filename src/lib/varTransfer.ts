import type { EnvVar, VarScope } from "../types";
import { validateEnvInput } from "./envValidation";

/**
 * Rename, duplicate, copy and move: each stages a set of the source's value
 * under a new name or scope, and rename / move also delete the source.
 */
export type TransferMode = "rename" | "duplicate" | "copy" | "move";

export const removesSource = (mode: TransferMode) => mode === "rename" || mode === "move";
/** Rename and duplicate keep the scope and pick a new name; copy and move
 * keep the name and pick the other scope. */
export const changesName = (mode: TransferMode) => mode === "rename" || mode === "duplicate";

/** The scope a copy or move goes to: System for a personal variable, the
 * personal scope for a System one. */
export function otherScope(scope: VarScope, personalScope: VarScope): VarScope {
  return scope === "System" ? personalScope : "System";
}

const sameName = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();

export type TransferProblem =
  /** Not a valid variable name. */
  | "invalid_name"
  /** The new name is the old one, maybe in another case. Windows names are
   * case-insensitive, so set + delete would delete the result. */
  | "same_name"
  /** A rename or duplicate would replace an existing variable. */
  | "exists";

export interface TransferCheck {
  problem: TransferProblem | null;
  /** For copy / move: the variable in the target scope that will be overwritten. */
  overwrites: EnvVar | null;
}

export function checkTransfer(
  vars: EnvVar[],
  source: EnvVar,
  mode: TransferMode,
  targetName: string,
  targetScope: VarScope,
): TransferCheck {
  const inputError = validateEnvInput(targetName, source.value);
  if (inputError === "empty_name" || inputError === "invalid_name") {
    return { problem: "invalid_name", overwrites: null };
  }
  if (changesName(mode) && sameName(targetName, source.name)) {
    return { problem: "same_name", overwrites: null };
  }
  const existing =
    vars.find((v) => v.scope === targetScope && sameName(v.name, targetName)) ?? null;
  if (existing && changesName(mode)) return { problem: "exists", overwrites: null };
  return { problem: null, overwrites: existing };
}

/** A name for a duplicate that no variable in `scope` uses yet:
 * NAME_COPY, then NAME_COPY2, NAME_COPY3, … */
export function duplicateName(vars: EnvVar[], name: string, scope: VarScope): string {
  const taken = new Set(vars.filter((v) => v.scope === scope).map((v) => v.name.toUpperCase()));
  const base = `${name}_COPY`;
  if (!taken.has(base.toUpperCase())) return base;
  for (let n = 2; ; n++) {
    if (!taken.has(`${base}${n}`.toUpperCase())) return `${base}${n}`;
  }
}
