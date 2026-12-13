import type { Command } from "@hozo/core";
import { type StagedChange, stagedKey } from "../hooks/useStaged";
import type { ThemePreference } from "../hooks/useTheme";
import type { EnvVar, LocalAccount, VarScope } from "../types";

type Translate = (key: string, params?: Record<string, unknown>) => string;

export interface PaletteContext {
  vars: EnvVar[];
  staged: Map<string, StagedChange>;
  diffCount: number;
  elevated: boolean;
  snapshotsOpen: boolean;
  theme: ThemePreference;
  accounts: LocalAccount[];
  selectedAccount: LocalAccount | null;
  onNewVar: () => void;
  onApplyStaged: () => void;
  onDiscardStaged: () => void;
  onRefresh: () => void;
  onShowChanges: () => void;
  onImportExport: () => void;
  onCheckCommand: () => void;
  onProfiles: () => void;
  onProcessInspector: () => void;
  onEffectiveEnv: () => void;
  onToggleSnapshots: () => void;
  onThemeChange: (theme: ThemePreference) => void;
  onLicenses: () => void;
  onRestartAsAdmin: () => void;
  onSelectAccount: (sid: string | null) => void;
  onSelectVar: (variable: EnvVar) => void;
}

const SCOPE_ORDER: Record<VarScope, number> = { User: 0, OtherUser: 0, System: 1 };

/**
 * The palette's commands: actions first, then every variable grouped by scope.
 * Commands that cannot run right now (nothing staged, already elevated) are
 * left out rather than disabled, so the list holds only what can be done.
 */
export function buildPaletteCommands(ctx: PaletteContext, t: Translate): Command[] {
  const actions = t("palette.group_actions");
  const commands: Command[] = [];
  const add = (id: string, label: string, onSelect: () => void, keywords?: string[]) =>
    commands.push({ id: `action:${id}`, label, group: actions, onSelect, keywords });

  const stagedCount = ctx.staged.size;
  if (stagedCount > 0) {
    add("apply", t("header.apply_staged", { count: stagedCount }), ctx.onApplyStaged, [
      "save",
      "commit",
    ]);
    add("discard", t("palette.discard_staged"), ctx.onDiscardStaged, ["clear", "reset"]);
  }
  if (ctx.diffCount > 0) {
    add("changes", t("header.external_changes", { count: ctx.diffCount }), ctx.onShowChanges);
  }
  add("new", t("palette.new_variable"), ctx.onNewVar, ["add", "create"]);
  add("refresh", t("header.refresh"), ctx.onRefresh, ["reload"]);
  add("effective", t("header.effective_env"), ctx.onEffectiveEnv, ["path", "merged"]);
  add("check", t("header.check_command"), ctx.onCheckCommand, ["which", "where"]);
  add("profiles", t("profiles.title"), ctx.onProfiles, ["profiles", "terminal", "shell", "toml"]);
  add("processes", t("header.process_inspector"), ctx.onProcessInspector, [
    "process",
    "running",
    "stale",
  ]);
  add("importexport", t("header.import_export"), ctx.onImportExport, ["backup"]);
  add(
    "snapshots",
    ctx.snapshotsOpen ? t("palette.hide_snapshots") : t("palette.show_snapshots"),
    ctx.onToggleSnapshots,
    ["history", "restore"],
  );
  for (const mode of ["system", "light", "dark"] as const) {
    if (ctx.theme !== mode) {
      add(`theme:${mode}`, t(`header.${mode}_mode`), () => ctx.onThemeChange(mode), [
        "theme",
        mode,
      ]);
    }
  }
  if (!ctx.elevated) {
    add("admin", t("header.run_as_admin"), ctx.onRestartAsAdmin, ["elevate", "system"]);
  }
  if (ctx.elevated) {
    const accountsLocked = stagedCount > 0;
    if (ctx.selectedAccount) {
      commands.push({
        id: "account:self",
        label: t("palette.switch_account", { name: t("account_picker.my_variables") }),
        group: actions,
        disabled: accountsLocked,
        onSelect: () => ctx.onSelectAccount(null),
      });
    }
    for (const account of ctx.accounts) {
      if (!account.hasProfile || account.sid === ctx.selectedAccount?.sid) continue;
      commands.push({
        id: `account:${account.sid}`,
        label: t("palette.switch_account", { name: account.username }),
        group: actions,
        disabled: accountsLocked,
        keywords: ["user", "account"],
        onSelect: () => ctx.onSelectAccount(account.sid),
      });
    }
  }
  add("licenses", t("header.licenses"), ctx.onLicenses);

  const scopeLabel = (scope: VarScope) =>
    scope === "OtherUser" ? (ctx.selectedAccount?.username ?? scope) : scope;
  const vars = [...ctx.vars].sort(
    (a, b) =>
      SCOPE_ORDER[a.scope] - SCOPE_ORDER[b.scope] ||
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );
  for (const variable of vars) {
    const change = ctx.staged.get(stagedKey(variable.name, variable.scope));
    const label = change
      ? t(change.kind === "delete" ? "palette.var_staged_delete" : "palette.var_staged", {
          name: variable.name,
        })
      : variable.name;
    commands.push({
      id: `var:${variable.scope}:${variable.name}`,
      label,
      group: t("palette.group_variables", { scope: scopeLabel(variable.scope) }),
      onSelect: () => ctx.onSelectVar(variable),
    });
  }
  return commands;
}
