import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { api } from "../../api";
import { ProfilesPanel } from "./ProfilesPanel";

const meta = {
  title: "Components/ProfilesPanel",
  component: ProfilesPanel,
  args: {
    vars: [
      {
        name: "JAVA_HOME",
        value: "C:\\jdk",
        scope: "User",
        valueKind: "String",
        listSeparator: null,
      },
    ],
  },
  beforeEach: () => {
    const original = api.listProfiles;
    api.listProfiles = async () => [
      { name: "java21", description: "Local JDK 21", error: null },
      { name: "broken", description: null, error: "line 2: invalid table header" },
    ];
    return () => {
      api.listProfiles = original;
    };
  },
} satisfies Meta<typeof ProfilesPanel>;
export default meta;
type Story = StoryObj<typeof meta>;

export const List: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText("Local JDK 21")).toBeVisible();
    await expect(canvas.getByText("line 2: invalid table header")).toBeVisible();
  },
};
