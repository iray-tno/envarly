import { View } from "@hozo/core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn, userEvent, within } from "storybook/test";
import type { EnvVar, VarScope } from "../../types";
import { EffectiveEnvPanel } from "./EffectiveEnvPanel";

const v = (name: string, scope: VarScope, value: string): EnvVar => ({
  name,
  scope,
  value,
  valueKind: "String",
  listSeparator: name === "Path" ? ";" : null,
});

const vars: EnvVar[] = [
  v("JAVA_HOME", "User", "C:\\Program Files\\Java\\jdk-21"),
  v("JAVA_HOME", "System", "C:\\Program Files\\Java\\jdk-17"),
  v("TEMP", "User", "%USERPROFILE%\\AppData\\Local\\Temp"),
  v("TEMP", "System", "%SystemRoot%\\TEMP"),
  v("ComSpec", "System", "%SystemRoot%\\system32\\cmd.exe"),
  v("GOPATH", "User", "C:\\Users\\dev\\go"),
  v(
    "Path",
    "System",
    "%SystemRoot%\\system32;%SystemRoot%;C:\\Program Files\\Git\\cmd;C:\\Program Files\\nodejs\\",
  ),
  v(
    "Path",
    "User",
    "C:\\Users\\dev\\.cargo\\bin;C:\\Program Files\\nodejs;C:\\Users\\dev\\go\\bin",
  ),
];

const meta: Meta<typeof EffectiveEnvPanel> = {
  title: "Components/EffectiveEnvPanel",
  component: EffectiveEnvPanel,
  decorators: [
    (Story) => (
      <View style={{ height: 560, maxWidth: 900, display: "flex", flexDirection: "column" }}>
        <Story />
      </View>
    ),
  ],
  args: { vars, onSelectVar: fn() },
};
export default meta;
type Story = StoryObj<typeof EffectiveEnvPanel>;

export const Variables: Story = {};

export const PathOrder: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getAllByRole("radio")[1]);
  },
};
