import { View } from "@hozo/core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, waitFor } from "storybook/test";
import { api } from "../../api";
import { PathEditor } from "./PathEditor";

const meta: Meta<typeof PathEditor> = {
  title: "Components/PathEditor",
  component: PathEditor,
  decorators: [
    (Story) => (
      <View className="block" style={{ maxWidth: 700, padding: 24 }}>
        <Story />
      </View>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof PathEditor>;

const SAMPLE_PATH = [
  "C:\\Windows\\System32",
  "C:\\Windows",
  "C:\\Program Files\\nodejs",
  "C:\\Users\\dev\\.cargo\\bin",
  "C:\\NonExistentPath\\bin",
].join(";");

export const Default: Story = {
  render: () => {
    const [value, setValue] = useState(SAMPLE_PATH);
    return <PathEditor rawValue={value} onChange={setValue} />;
  },
};

export const Empty: Story = {
  render: () => {
    const [value, setValue] = useState("");
    return <PathEditor rawValue={value} onChange={setValue} />;
  },
};

const EXPANDING_PATH = [
  "%JAVA_HOME%\\bin",
  "%USERPROFILE%\\.cargo\\bin",
  "C:\\Windows",
  "%OLD_SDK%\\tools",
].join(";");

export const ExpandedEntries: Story = {
  beforeEach: () => {
    const original = { ...api };
    api.validatePaths = async (paths) => paths.map((p) => !p.includes("OLD_SDK"));
    api.expandPaths = async (paths) =>
      paths.map((p) => p.replace("%USERPROFILE%", "C:\\Users\\dev"));
    api.openFolder = async () => {};
    return () => {
      Object.assign(api, original);
    };
  },
  render: () => {
    const [value, setValue] = useState(EXPANDING_PATH);
    return (
      <PathEditor
        rawValue={value}
        onChange={setValue}
        allVars={[
          {
            name: "JAVA_HOME",
            scope: "User",
            value: "C:\\Program Files\\Java\\jdk-21",
            listSeparator: null,
          },
        ]}
      />
    );
  },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(canvasElement.textContent).toContain("→ C:\\Users\\dev\\.cargo\\bin"),
    );
    expect(canvasElement.querySelectorAll('button[aria-label$="in File Explorer"]')).toHaveLength(
      3,
    );
  },
};
