import { View } from "@hozo/core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import type { EnvVar, VarScope } from "../../types";
import { TransferVarModal } from "./TransferVarModal";

const v = (name: string, scope: VarScope, value: string): EnvVar => ({
  name,
  scope,
  value,
  valueKind: "String",
  listSeparator: null,
});

const source = v("JAVA_HOME", "User", "C:\\Program Files\\Java\\jdk-21");
const vars = [source, v("JAVA_HOME", "System", "C:\\Program Files\\Java\\jdk-17")];

const meta: Meta<typeof TransferVarModal> = {
  title: "Components/TransferVarModal",
  component: TransferVarModal,
  decorators: [
    (Story) => (
      <View className="block" style={{ maxWidth: 520 }}>
        <Story />
      </View>
    ),
  ],
  args: {
    source,
    vars,
    personalScope: "User",
    onConfirm: fn(),
    onClose: fn(),
  },
};
export default meta;
type Story = StoryObj<typeof TransferVarModal>;

export const Rename: Story = { args: { mode: "rename" } };

export const Duplicate: Story = { args: { mode: "duplicate" } };

export const CopyToSystem: Story = { args: { mode: "copy", vars: [source] } };

/** System already has JAVA_HOME: the move replaces it, so the dialog shows
 * the value that will be lost and the button says so. */
export const MoveReplacing: Story = { args: { mode: "move" } };
