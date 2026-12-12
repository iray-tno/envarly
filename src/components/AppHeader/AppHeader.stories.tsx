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

/** Narrower than even the compact layout needs with these buttons showing, so
 * the "minimal" layout is used: the secondary actions, the update notice and
 * the palette entry collapse into the "more options" dropdown. Verifies that
 * neither the always-visible items nor the collapsed group break here. */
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
    // Whether this is the compact or the minimal layout depends on the fonts the
    // browser has, so read it from the header: minimal drops the Ctrl+K hint.
    const minimal = !visibleHeaderButtonElements(canvasElement).some(
      (button) => button.textContent === "Ctrl+K",
    );
    trigger.click();
    const panel = await waitFor(() => canvas.getByRole("dialog"));
    // 8 buttons (import/export, check command, effective env, profiles, processes, GitHub,
    // theme, licenses) + the language <select>; minimal adds the update notice
    // and the command palette before them.
    const buttons = within(panel).getAllByRole("button");
    const moved = minimal ? 2 : 0;
    expect(buttons).toHaveLength(8 + moved);
    expect(within(panel).getByRole("combobox")).toBeVisible();
    // Import / Export is the first of the secondary actions in every locale.
    buttons[moved].click();
    // And nothing in the header itself overlaps.
    expectNoOverlap(visibleHeaderButtons(canvasElement));
    await expect(args.onImportExport).toHaveBeenCalledOnce();
  },
};

/** The header buttons a user can see: not the invisible copy that measures
 * the one-row layout. */
function visibleHeaderButtonElements(canvasElement: HTMLElement) {
  return [...canvasElement.querySelectorAll<HTMLElement>("header button")]
    .filter((button) => !button.closest('[aria-hidden="true"]'))
    .filter((button) => button.offsetParent !== null);
}

function visibleHeaderButtons(canvasElement: HTMLElement) {
  return visibleHeaderButtonElements(canvasElement).map((button) => button.getBoundingClientRect());
}

function expectNoOverlap(rects: DOMRect[]) {
  for (const [i, a] of rects.entries()) {
    for (const b of rects.slice(i + 1)) {
      const overlaps =
        a.left < b.right - 1 &&
        b.left < a.right - 1 &&
        a.top < b.bottom - 1 &&
        b.top < a.bottom - 1;
      expect(overlaps).toBe(false);
    }
  }
}

/** Wide enough for every locale (the longest needs about 1850px with every
 * optional button showing) that every action sits in the header itself: the
 * groups that only appear here must lay out in one row without overlapping. */
export const Wide: Story = {
  args: {
    accounts: [{ sid: "S-1-5-21-2", username: "bob", hasProfile: true, currentlyLoggedIn: false }],
    updateInfo: { version: "1.3.0", url: "https://github.com/iray-tno/envarly/releases" },
  },
  decorators: [
    (Story) => (
      <div className="w-[1920px]">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.queryByTestId("header-more-trigger")).not.toBeInTheDocument();
    // Every visible header button, in whatever locale the browser runs.
    const row = visibleHeaderButtons(canvasElement);
    expectNoOverlap(row);
    expect(row.length).toBeGreaterThanOrEqual(7);
    const middle = (r: DOMRect) => r.top + r.height / 2;
    for (const rect of row) {
      expect(Math.abs(middle(rect) - middle(row[0]))).toBeLessThanOrEqual(2);
    }
  },
};

/** Between the narrow and the one-row layouts, where #316 overlapped: the one
 * row does not fit, so the secondary actions collapse and nothing overlaps. */
export const InBetween: Story = {
  args: {
    stagedCount: 12,
    diffCount: 3,
    accounts: [{ sid: "S-1-5-21-2", username: "bob", hasProfile: true, currentlyLoggedIn: false }],
    updateInfo: { version: "1.3.0", url: "https://github.com/iray-tno/envarly/releases" },
  },
  decorators: [
    (Story) => (
      <div className="w-[1100px]">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByTestId("header-more-trigger")).toBeVisible());
    expectNoOverlap(visibleHeaderButtons(canvasElement));
  },
};
