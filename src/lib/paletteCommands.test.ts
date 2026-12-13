import { describe, expect, it, vi } from "vitest";
import type { StagedChange } from "../hooks/useStaged";
import type { EnvVar, LocalAccount, VarScope } from "../types";
import { buildPaletteCommands, type PaletteContext } from "./paletteCommands";

const v = (name: string, scope: VarScope): EnvVar => ({
  name,
  scope,
  value: "x",
  valueKind: "String",
  listSeparator: null,
});

// Echo the key and params so assertions don't depend on a locale.
const t = (key: string, params?: Record<string, unknown>) =>
  params ? `${key}${JSON.stringify(params)}` : key;

const account = (sid: string, username: string, hasProfile = true): LocalAccount => ({
  sid,
  username,
  hasProfile,
  currentlyLoggedIn: false,
});

function context(overrides: Partial<PaletteContext> = {}): PaletteContext {
  return {
    vars: [],
    staged: new Map(),
    diffCount: 0,
    elevated: true,
    snapshotsOpen: false,
    theme: "dark",
    accounts: [],
    selectedAccount: null,
    onNewVar: vi.fn(),
    onApplyStaged: vi.fn(),
    onDiscardStaged: vi.fn(),
    onRefresh: vi.fn(),
    onShowChanges: vi.fn(),
    onImportExport: vi.fn(),
    onCheckCommand: vi.fn(),
    onProfiles: vi.fn(),
    onProcessInspector: vi.fn(),
    onEffectiveEnv: vi.fn(),
    onToggleSnapshots: vi.fn(),
    onThemeChange: vi.fn(),
    onLicenses: vi.fn(),
    onRestartAsAdmin: vi.fn(),
    onSelectAccount: vi.fn(),
    onSelectVar: vi.fn(),
    ...overrides,
  };
}

const ids = (ctx: PaletteContext) => buildPaletteCommands(ctx, t).map((c) => c.id);

describe("buildPaletteCommands", () => {
  it("offers every other theme, including returning to system", () => {
    const ctx = context({ theme: "light" });
    expect(ids(ctx)).not.toContain("action:theme:light");
    expect(ids(ctx)).toContain("action:theme:dark");
    buildPaletteCommands(ctx, t)
      .find((c) => c.id === "action:theme:system")
      ?.onSelect?.();
    expect(ctx.onThemeChange).toHaveBeenCalledWith("system");
  });

  it("opens the terminal profiles dialog from the palette", () => {
    const ctx = context();
    const command = buildPaletteCommands(ctx, t).find((c) => c.id === "action:profiles");
    command?.onSelect?.();
    expect(ctx.onProfiles).toHaveBeenCalledOnce();
  });

  it("offers apply and discard only when something is staged", () => {
    expect(ids(context())).not.toContain("action:apply");
    const staged = new Map<string, StagedChange>([
      [
        "User:A",
        {
          kind: "set",
          name: "A",
          scope: "User",
          originalValue: null,
          originalValueKind: null,
          newValue: "1",
          newValueKind: "String",
        },
      ],
    ]);
    expect(ids(context({ staged }))).toEqual(
      expect.arrayContaining(["action:apply", "action:discard"]),
    );
  });

  it("offers restarting as administrator only when not elevated", () => {
    expect(ids(context({ elevated: false }))).toContain("action:admin");
    expect(ids(context({ elevated: true }))).not.toContain("action:admin");
  });

  it("lists other accounts with a profile when elevated, and a way back", () => {
    const accounts = [
      account("S-1", "alice"),
      account("S-2", "bob", false),
      account("S-3", "carol"),
    ];
    expect(ids(context({ accounts })).filter((id) => id.startsWith("account:"))).toEqual([
      "account:S-1",
      "account:S-3",
    ]);
    expect(
      ids(context({ accounts, selectedAccount: accounts[0] })).filter((id) =>
        id.startsWith("account:"),
      ),
    ).toEqual(["account:self", "account:S-3"]);
    expect(ids(context({ accounts, elevated: false }))).not.toContain("account:S-1");
  });

  it("lists variables after the actions, personal scope first, and selects one", () => {
    const java = v("JAVA_HOME", "System");
    const ctx = context({ vars: [java, v("zeta", "User"), v("Alpha", "User")] });
    const commands = buildPaletteCommands(ctx, t);
    const vars = commands.filter((c) => c.id.startsWith("var:"));
    expect(vars.map((c) => c.label)).toEqual(["Alpha", "zeta", "JAVA_HOME"]);
    expect(commands.findIndex((c) => c.id.startsWith("var:"))).toBeGreaterThan(
      commands.findIndex((c) => c.id === "action:licenses"),
    );
    vars[2].onSelect();
    expect(ctx.onSelectVar).toHaveBeenCalledWith(java);
  });

  it("marks staged variables and names another account's group after it", () => {
    const staged = new Map<string, StagedChange>([
      [
        "OtherUser:TEMP",
        {
          kind: "delete",
          name: "TEMP",
          scope: "OtherUser",
          originalValue: "x",
          originalValueKind: "String",
          newValue: null,
        },
      ],
    ]);
    const [command] = buildPaletteCommands(
      context({
        vars: [v("TEMP", "OtherUser")],
        staged,
        selectedAccount: account("S-1", "alice"),
      }),
      t,
    ).filter((c) => c.id.startsWith("var:"));
    expect(command.label).toBe('palette.var_staged_delete{"name":"TEMP"}');
    expect(command.group).toBe('palette.group_variables{"scope":"alice"}');
  });
});
