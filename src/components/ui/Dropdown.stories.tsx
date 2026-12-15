import { Button as HozoButton } from "@hozo/core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Dropdown } from "./Dropdown";

const meta: Meta<typeof Dropdown> = {
  title: "Components/Dropdown",
  component: Dropdown,
  parameters: { layout: "centered" },
};
export default meta;
type Story = StoryObj<typeof Dropdown>;

export const Default: Story = {
  render: () => (
    <Dropdown aria-label="More options" triggerIcon="more" triggerLabel="More options">
      <HozoButton className="flex w-full items-center rounded px-2 py-1.5 text-left text-sm text-muted hover:bg-hover hover:text-fg">
        First item
      </HozoButton>
      <HozoButton className="flex w-full items-center rounded px-2 py-1.5 text-left text-sm text-muted hover:bg-hover hover:text-fg">
        Second item
      </HozoButton>
      <HozoButton className="flex w-full items-center rounded px-2 py-1.5 text-left text-sm text-muted hover:bg-hover hover:text-fg">
        Third item
      </HozoButton>
    </Dropdown>
  ),
};

export const AlignLeft: Story = {
  render: () => (
    <Dropdown align="left" aria-label="More options" triggerIcon="more" triggerLabel="More options">
      <HozoButton className="flex w-full items-center rounded px-2 py-1.5 text-left text-sm text-muted hover:bg-hover hover:text-fg">
        Item
      </HozoButton>
    </Dropdown>
  ),
};
