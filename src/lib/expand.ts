import type { EnvVar } from "../types";

/**
 * Replaces each `%NAME%` with that variable's value from `vars`, the personal
 * scope (User or OtherUser) winning over System as Windows does. Names not in
 * `vars` are left as they are, for the caller to resolve further.
 */
export function expandWithVars(value: string, vars: EnvVar[]): string {
  if (!value.includes("%")) return value;
  const lookup = new Map<string, string>();
  for (const v of vars) if (v.scope === "System") lookup.set(v.name.toUpperCase(), v.value);
  for (const v of vars) if (v.scope !== "System") lookup.set(v.name.toUpperCase(), v.value);
  return value.replace(
    /%([^%]+)%/g,
    (match, name: string) => lookup.get(name.toUpperCase()) ?? match,
  );
}
