import { View } from "@hozo/core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, waitFor } from "storybook/test";
import type { StagedChange } from "../../hooks/useStaged";
import type { EnvVar } from "../../types";
import { Sidebar } from "./Sidebar";

const noStaged = new Map<string, StagedChange>();

const withStaged = new Map<string, StagedChange>([
  [
    "User:JAVA_HOME",
    {
      kind: "set",
      name: "JAVA_HOME",
      scope: "User",
      originalValue: "C:\\jdk-17",
      newValue: "C:\\Program Files\\Java\\jdk-21",
    },
  ],
  [
    "User:NODE_ENV",
    {
      kind: "delete",
      name: "NODE_ENV",
      scope: "User",
      originalValue: "development",
      newValue: null,
    },
  ],
  [
    "System:NEW_VAR",
    { kind: "set", name: "NEW_VAR", scope: "System", originalValue: null, newValue: "hello" },
  ],
]);

const SAMPLE_VARS: EnvVar[] = [
  {
    name: "PATH",
    value: "C:\\Windows\\System32;C:\\Program Files\\nodejs",
    scope: "User",
    listSeparator: ";",
  },
  {
    name: "JAVA_HOME",
    value: "C:\\Program Files\\Java\\jdk-21",
    scope: "User",
    listSeparator: null,
  },
  { name: "NODE_ENV", value: "development", scope: "User", listSeparator: null },
  { name: "WINDIR", value: "C:\\Windows", scope: "System", listSeparator: null },
  { name: "SystemRoot", value: "C:\\Windows", scope: "System", listSeparator: null },
  { name: "PROCESSOR_ARCHITECTURE", value: "AMD64", scope: "System", listSeparator: null },
];

const meta: Meta<typeof Sidebar> = {
  title: "Components/Sidebar",
  component: Sidebar,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <View style={{ height: "600px", display: "flex", flexDirection: "row" }}>
        <Story />
      </View>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof Sidebar>;

export const Default: Story = {
  render: () => {
    const [selected, setSelected] = useState<EnvVar | null>(null);
    return (
      <Sidebar
        vars={SAMPLE_VARS}
        selected={selected}
        onSelect={setSelected}
        onCreateNew={() => {}}
        loading={false}
        staged={noStaged}
        personalScope="User"
      />
    );
  },
};

/** JAVA_HOME and TEMP are set in both scopes: the User one wins (↑) and the
 * System one is dimmed (↓). PATH is combined, so it has no mark. */
export const WithOverrides: Story = {
  render: () => {
    const [selected, setSelected] = useState<EnvVar | null>(null);
    return (
      <Sidebar
        vars={[
          ...SAMPLE_VARS,
          {
            name: "JAVA_HOME",
            value: "C:\\Program Files\\Java\\jdk-17",
            scope: "System",
            listSeparator: null,
          },
          { name: "TEMP", value: "C:\\Temp", scope: "User", listSeparator: null },
          { name: "TEMP", value: "%SystemRoot%\\TEMP", scope: "System", listSeparator: null },
          { name: "PATH", value: "C:\\Windows", scope: "System", listSeparator: ";" },
        ]}
        selected={selected}
        onSelect={setSelected}
        onCreateNew={() => {}}
        loading={false}
        staged={noStaged}
        personalScope="User"
      />
    );
  },
};

export const WithStagedChanges: Story = {
  render: () => {
    const [selected, setSelected] = useState<EnvVar | null>(null);
    return (
      <Sidebar
        vars={SAMPLE_VARS}
        selected={selected}
        onSelect={setSelected}
        onCreateNew={() => {}}
        loading={false}
        staged={withStaged}
        personalScope="User"
      />
    );
  },
};

export const Loading: Story = {
  args: {
    vars: [],
    selected: null,
    onSelect: () => {},
    onCreateNew: () => {},
    loading: true,
    staged: noStaged,
    personalScope: "User",
  },
};

export const Empty: Story = {
  args: {
    vars: [],
    selected: null,
    onSelect: () => {},
    onCreateNew: () => {},
    loading: false,
    staged: noStaged,
    personalScope: "User",
  },
};

/** Forces the sidebar to its minimum resizable width (260px) to verify the
 * scope filter chips and sort control don't clip or overflow at the floor. */
export const Narrow: Story = {
  render: () => {
    localStorage.setItem("envarly-sidebar-width", "260");
    const [selected, setSelected] = useState<EnvVar | null>(null);
    return (
      <Sidebar
        vars={SAMPLE_VARS}
        selected={selected}
        onSelect={setSelected}
        onCreateNew={() => {}}
        loading={false}
        staged={noStaged}
        personalScope="User"
      />
    );
  },
  play: async ({ canvasElement }) => {
    const scopeFilter = await waitFor(() => {
      const el = canvasElement.querySelector<HTMLElement>('[role="radiogroup"]');
      expect(el).toBeTruthy();
      return el;
    });
    expect(scopeFilter?.scrollWidth).toBeLessThanOrEqual(scopeFilter?.clientWidth ?? 0);
  },
};
