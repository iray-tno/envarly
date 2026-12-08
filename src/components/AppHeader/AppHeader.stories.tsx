import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor, within } from "storybook/test";
import { AppHeader } from "./AppHeader";

const meta: Meta<typeof AppHeader> = {
  title: "Components/AppHeader",
  component: AppHeader,
  tags: ["autodocs"],
  args: {
    loading: false,
    stagedCount: 0,
    diffCount: 0,
    elevated: false,
    snapshotsOpen: false,
    theme: "dark",
    updateInfo: null,
    accounts: [],
    selectedAccount: null,
    onSelectAccount: () => {},
    accountSwitchDisabled: false,
  },
  argTypes: {
    loading: { control: "boolean" },
    stagedCount: { control: "number" },
    diffCount: { control: "number" },
    elevated: { control: "boolean" },
    snapshotsOpen: { control: "boolean" },
    theme: { control: "radio", options: ["dark", "light"] },
  },
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof AppHeader>;

export const Default: Story = {};

export const WithStagedChanges: Story = {
  args: { stagedCount: 5 },
};

export const WithExternalChanges: Story = {
  args: { diffCount: 3 },
};

export const Elevated: Story = {
  args: { elevated: true },
};

export const SnapshotsOpen: Story = {
  args: { snapshotsOpen: true },
};

export const Loading: Story = {
  args: { loading: true },
};

export const UpdateAvailable: Story = {
  args: { updateInfo: { version: "1.3.0", url: "https://github.com/iray-tno/envarly/releases" } },
};

export const WithAccounts: Story = {
  args: {
    elevated: true,
    accounts: [
      { sid: "S-1-5-21-1", username: "alice", hasProfile: true, currentlyLoggedIn: true },
      { sid: "S-1-5-21-2", username: "bob", hasProfile: true, currentlyLoggedIn: false },
    ],
    selectedAccount: {
      sid: "S-1-5-21-1",
      username: "alice",
      hasProfile: true,
      currentlyLoggedIn: true,
    },
  },
};

/** Forces the header below the lg (1024px) breakpoint, where GitHub/Language/
 * Theme/Licenses collapse into the "more options" dropdown, to verify neither
 * the always-visible items nor the collapsed group break at this width. */
export const Narrow: Story = {
  args: {
    onImportExport: fn(),
    stagedCount: 5,
    updateInfo: { version: "1.3.0", url: "https://github.com/iray-tno/envarly/releases" },
  },
  decorators: [
    (Story) => (
      <div className="w-[820px] overflow-hidden">
        <Story />
      </div>
    ),
  ],
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = await waitFor(() => canvas.getByTestId("header-more-trigger"));
    trigger.click();
    const panel = await waitFor(() => canvas.getByRole("dialog"));
    // 7 buttons (import/export, check command, effective env, processes, GitHub,
    // theme, licenses) + the language <select>.
    const buttons = within(panel).getAllByRole("button");
    expect(buttons).toHaveLength(7);
    expect(within(panel).getByRole("combobox")).toBeVisible();
    // Import / Export is the first action in every locale.
    buttons[0].click();
    await expect(args.onImportExport).toHaveBeenCalledOnce();
  },
};

/** Wide enough (≥ the @5xl container breakpoint) that every action sits in the
 * header itself: the groups that only appear here must lay out in one row. */
export const Wide: Story = {
  args: {
    accounts: [{ sid: "S-1-5-21-2", username: "bob", hasProfile: true, currentlyLoggedIn: false }],
    updateInfo: { version: "1.3.0", url: "https://github.com/iray-tno/envarly/releases" },
  },
  decorators: [
    (Story) => (
      <div className="w-[1280px]">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.queryByTestId("header-more-trigger")).not.toBeVisible();
    // Every visible header button, in whatever locale the browser runs.
    const row = [...canvasElement.querySelectorAll("header button")]
      .filter((button) => (button as HTMLElement).offsetParent !== null)
      .map((button) => button.getBoundingClientRect());
    expect(row.length).toBeGreaterThanOrEqual(7);
    const middle = (r: DOMRect) => r.top + r.height / 2;
    for (const rect of row) {
      expect(Math.abs(middle(rect) - middle(row[0]))).toBeLessThanOrEqual(2);
    }
  },
};
