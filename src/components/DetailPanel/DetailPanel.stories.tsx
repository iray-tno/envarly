import { View } from "@hozo/core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import type { StagedChange } from "../../hooks/useStaged";
import { DetailPanel } from "./DetailPanel";

const noStaged = new Map<string, StagedChange>();

const stagedSet = new Map<string, StagedChange>([
  [
    "User:JAVA_HOME",
    {
      kind: "set",
      name: "JAVA_HOME",
      scope: "User",
      originalValue: "C:\\Program Files\\Java\\jdk-17",
      originalValueKind: "String",
      newValue: "C:\\Program Files\\Java\\jdk-21",
      newValueKind: "String",
    },
  ],
]);

const stagedDelete = new Map<string, StagedChange>([
  [
    "User:JAVA_HOME",
    {
      kind: "delete",
      name: "JAVA_HOME",
      scope: "User",
      originalValue: "C:\\Program Files\\Java\\jdk-21",
      originalValueKind: "String",
      newValue: null,
    },
  ],
]);

const meta: Meta<typeof DetailPanel> = {
  title: "Components/DetailPanel",
  component: DetailPanel,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <View
        style={{
          height: "600px",
          display: "flex",
          flexDirection: "row",
          flex: 1,
          overflow: "hidden",
        }}
      >
        <Story />
      </View>
    ),
  ],
  args: {
    staged: noStaged,
    allVars: [],
    elevated: false,
    userPathInEnv: true,
    systemPathInEnv: true,
    onStage: fn(),
    onStageDelete: fn(),
    onUnstage: fn(),
    onStageAddToPath: fn(),
    onRegisterLocalUndo: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof DetailPanel>;

export const Empty: Story = {
  args: { variable: null },
};

export const SimpleVariable: Story = {
  args: {
    variable: {
      name: "JAVA_HOME",
      value: "C:\\Program Files\\Java\\jdk-21",
      scope: "User",
      valueKind: "String",
      listSeparator: null,
    },
  },
};

const javaHome = {
  name: "JAVA_HOME",
  value: "C:\\Program Files\\Java\\jdk-21",
  scope: "User" as const,
  valueKind: "String" as const,
  listSeparator: null,
};

export const ReferencedByOthers: Story = {
  args: {
    variable: javaHome,
    allVars: [
      javaHome,
      {
        name: "PATH",
        value: "%JAVA_HOME%\\bin;C:\\Tools",
        scope: "User",
        valueKind: "ExpandString",
        listSeparator: ";",
      },
      {
        name: "MAVEN_OPTS",
        value: "-Djava.home=%JAVA_HOME%",
        scope: "System",
        valueKind: "ExpandString",
        listSeparator: null,
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const row = canvasElement.querySelector('[data-testid="detail-referenced-by"]');
    await expect(row?.querySelectorAll("button")).toHaveLength(2);
  },
};

export const PathVariable: Story = {
  args: {
    variable: {
      name: "PATH",
      value: [
        "C:\\Windows\\System32",
        "C:\\Windows",
        "C:\\Program Files\\nodejs",
        "C:\\Users\\dev\\.cargo\\bin",
      ].join(";"),
      scope: "User",
      valueKind: "ExpandString",
      listSeparator: ";",
    },
  },
};

export const SystemVariable: Story = {
  args: {
    variable: {
      name: "PROCESSOR_ARCHITECTURE",
      value: "AMD64",
      scope: "System",
      listSeparator: null,
    },
  },
};

export const StagedModified: Story = {
  args: {
    staged: stagedSet,
    variable: {
      name: "JAVA_HOME",
      value: "C:\\Program Files\\Java\\jdk-21",
      scope: "User",
      listSeparator: null,
    },
  },
};

export const StagedDeleted: Story = {
  args: {
    staged: stagedDelete,
    variable: {
      name: "JAVA_HOME",
      value: "C:\\Program Files\\Java\\jdk-21",
      scope: "User",
      listSeparator: null,
    },
  },
};

const userJava = {
  name: "JAVA_HOME",
  value: "C:\\Program Files\\Java\\jdk-21",
  scope: "User" as const,
  valueKind: "String" as const,
  listSeparator: null,
};
const systemJava = {
  ...userJava,
  scope: "System" as const,
  value: "C:\\Program Files\\Java\\jdk-17",
};

export const OverridesSystem: Story = {
  args: { variable: userJava, allVars: [userJava, systemJava] },
};

export const OverriddenByUser: Story = {
  args: { variable: systemJava, allVars: [userJava, systemJava] },
};
