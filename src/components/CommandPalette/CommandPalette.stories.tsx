import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { useI18n } from "../../hooks/useI18n";
import { buildPaletteCommands, type PaletteContext } from "../../lib/paletteCommands";
import type { EnvVar, VarScope } from "../../types";
import { CommandPalette } from "./CommandPalette";

const v = (name: string, scope: VarScope): EnvVar => ({
  name,
  scope,
  value: "",
  valueKind: "String",
  listSeparator: null,
});

const context: PaletteContext = {
  vars: [
    v("JAVA_HOME", "User"),
    v("GOPATH", "User"),
    v("Path", "User"),
    v("JAVA_HOME", "System"),
    v("Path", "System"),
    v("TEMP", "System"),
  ],
  staged: new Map([
    [
      "User:GOPATH",
      {
        kind: "set",
        name: "GOPATH",
        scope: "User",
        originalValue: "C:\\go",
        originalValueKind: "String",
        newValue: "D:\\go",
        newValueKind: "String",
      },
    ],
  ]),
  diffCount: 0,
  elevated: false,
  snapshotsOpen: false,
  theme: "dark",
  accounts: [],
  selectedAccount: null,
  onNewVar: fn(),
  onApplyStaged: fn(),
  onDiscardStaged: fn(),
  onRefresh: fn(),
  onShowChanges: fn(),
  onImportExport: fn(),
  onCheckCommand: fn(),
  onProfiles: fn(),
  onProcessInspector: fn(),
  onEffectiveEnv: fn(),
  onToggleSnapshots: fn(),
  onToggleTheme: fn(),
  onLicenses: fn(),
  onRestartAsAdmin: fn(),
  onSelectAccount: fn(),
  onSelectVar: fn(),
};

/** The palette as App builds it, labels in the current language. */
function AppPalette() {
  const { t } = useI18n();
  return <CommandPalette open onOpenChange={fn()} commands={buildPaletteCommands(context, t)} />;
}

const meta: Meta<typeof AppPalette> = {
  title: "Components/CommandPalette",
  component: AppPalette,
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof AppPalette>;

export const Open: Story = {};

/** Typing narrows actions and variables together. */
export const Filtered: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.type(await body.findByRole("combobox"), "java");
    await expect(body.getAllByRole("option")).toHaveLength(2);
  },
};
