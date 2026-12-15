import { View } from "@hozo/core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import type { DiffEntry } from "../../lib/diff";
import { ValueDiff } from "./ValueDiff";

const PATH = [
  "C:\\Windows\\system32",
  "C:\\Windows",
  "C:\\Windows\\System32\\Wbem",
  "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\",
  "C:\\Program Files\\Git\\cmd",
  "C:\\Program Files\\nodejs\\",
  "C:\\Program Files\\Docker\\Docker\\resources\\bin",
  "C:\\Users\\dev\\AppData\\Local\\Microsoft\\WindowsApps",
  "C:\\Users\\dev\\.cargo\\bin",
  "C:\\Users\\dev\\AppData\\Local\\Programs\\Microsoft VS Code\\bin",
];

function pathChange(next: string[]): DiffEntry {
  return {
    kind: "changed",
    name: "PATH",
    scope: "User",
    oldValue: PATH.join(";"),
    oldValueKind: "ExpandString",
    newValue: next.join(";"),
    newValueKind: "ExpandString",
  };
}

/** Each rendered line as "<sign><entry>", folds as "…". */
function lines(canvasElement: HTMLElement) {
  return [...canvasElement.querySelectorAll("p")].map((p) => p.textContent ?? "");
}

const meta: Meta<typeof ValueDiff> = {
  title: "Components/ValueDiff",
  component: ValueDiff,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <View className="block w-[480px] rounded border border-rim p-3">
        <Story />
      </View>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof ValueDiff>;

export const PathInsert: Story = {
  args: { entry: pathChange([...PATH.slice(0, 5), "C:\\tools\\bin", ...PATH.slice(5)]) },
  play: async ({ canvasElement }) => {
    expect(lines(canvasElement)).toEqual([
      expect.stringMatching(/^⋯/),
      " C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\",
      " C:\\Program Files\\Git\\cmd",
      "+C:\\tools\\bin",
      " C:\\Program Files\\nodejs\\",
      " C:\\Program Files\\Docker\\Docker\\resources\\bin",
      expect.stringMatching(/^⋯/),
    ]);
  },
};

export const PathRemove: Story = {
  args: { entry: pathChange(PATH.filter((e) => !e.includes("Docker"))) },
};

/** Moving an entry changes which one wins, so it shows where it left and arrived. */
export const PathReorder: Story = {
  args: { entry: pathChange([PATH[8], ...PATH.slice(0, 8), PATH[9]]) },
  play: async ({ canvasElement }) => {
    const all = lines(canvasElement);
    expect(all[0]).toBe("+C:\\Users\\dev\\.cargo\\bin");
    expect(all).toContain("−C:\\Users\\dev\\.cargo\\bin");
  },
};

export const PathAllEntries: Story = {
  args: { ...PathInsert.args, mode: "all" },
  play: async ({ canvasElement }) => {
    expect(lines(canvasElement)).toHaveLength(PATH.length + 1);
    await expect(within(canvasElement).queryByText(/unchanged/)).not.toBeInTheDocument();
  },
};

export const PathAdded: Story = {
  args: {
    entry: {
      kind: "added",
      name: "PATH",
      scope: "User",
      value: PATH.slice(0, 3).join(";"),
      valueKind: "ExpandString",
    },
  },
};

export const SeparatorOnly: Story = {
  args: { entry: pathChange([...PATH, ""]) },
  play: async ({ canvasElement }) => {
    // Same entries in the same order: the raw old and new text is shown.
    expect(lines(canvasElement)).toEqual([PATH.join(";"), `${PATH.join(";")};`]);
  },
};

export const Scalar: Story = {
  args: {
    entry: {
      kind: "changed",
      name: "JAVA_HOME",
      scope: "System",
      oldValue: "C:\\Program Files\\Java\\jdk-17",
      oldValueKind: "String",
      newValue: "%ProgramFiles%\\Java\\jdk-21",
      newValueKind: "ExpandString",
    },
  },
};
