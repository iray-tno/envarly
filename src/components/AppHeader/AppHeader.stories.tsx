import { View } from "@hozo/core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import i18n from "../../i18n";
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
    theme: "system",
    onThemeChange: fn(),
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
    theme: { control: "radio", options: ["system", "light", "dark"] },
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

/** Check the overflow controls even when the optional buttons take up space. */
export const Narrow: Story = {
  args: {
    onImportExport: fn(),
    stagedCount: 5,
    updateInfo: { version: "1.3.0", url: "https://github.com/iray-tno/envarly/releases" },
  },
  decorators: [
    (Story) => (
      <View className="block w-[820px] overflow-hidden">
        <Story />
      </View>
    ),
  ],
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = await waitFor(() => canvas.getByTestId("header-more-trigger"));
    expectNoOverlap(visibleHeaderButtons(canvasElement));
    trigger.click();
    const panel = await waitFor(() => canvas.getByRole("dialog"));
    const picker = within(panel).getByRole("combobox", { name: i18n.t("header.theme") });
    expect(picker).toHaveValue("system");
    await userEvent.selectOptions(picker, "dark");
    expect(args.onThemeChange).toHaveBeenCalledWith("dark");
    const action = canvas.getByRole("button", { name: i18n.t("header.import_export") });
    action.click();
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

/** Even the longest locale fits with the optional controls. */
export const Wide: Story = {
  args: {
    accounts: [{ sid: "S-1-5-21-2", username: "bob", hasProfile: true, currentlyLoggedIn: false }],
    updateInfo: { version: "1.3.0", url: "https://github.com/iray-tno/envarly/releases" },
  },
  decorators: [
    (Story) => (
      <View className="block w-[2400px]">
        <Story />
      </View>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.queryByTestId("header-more-trigger")).not.toBeInTheDocument();
    expect(canvas.getByRole("button", { name: i18n.t("header.process_inspector") })).toBeVisible();
    expect(canvas.getByRole("combobox", { name: i18n.t("header.theme") })).toHaveValue("system");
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
      <View className="block w-[1100px]">
        <Story />
      </View>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByTestId("header-more-trigger")).toBeVisible());
    expectNoOverlap(visibleHeaderButtons(canvasElement));
  },
};

/** Resize the actual header until only part of the priority list fits. */
export const Progressive: Story = {
  args: { elevated: true, onCheckCommand: fn() },
  decorators: [
    (Story) => (
      <View testID="resizable-header" className="block" style={{ width: 2400 }}>
        <Story />
      </View>
    ),
  ],
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const container = canvas.getByTestId("resizable-header");
    const labels = [
      "header.import_export",
      "header.check_command",
      "profiles.menu",
      "header.effective_env",
      "header.process_inspector",
    ].map((key) => i18n.t(key));
    const visible = () => labels.filter((name) => canvas.queryByRole("button", { name }));
    const widths = labels.map(
      (name) => canvas.getByRole("button", { name }).getBoundingClientRect().width,
    );
    container.style.width = "900px";
    await waitFor(() => canvas.getByTestId("header-more-trigger"));
    const before = visible();
    expect(before).toEqual(labels.slice(0, before.length));
    expect(before.length).toBeGreaterThan(0);
    expectNoOverlap(visibleHeaderButtons(canvasElement));
    container.style.width = `${900 + Math.ceil(widths[before.length] ?? 0) + 8}px`;
    if (before.length < labels.length) {
      await waitFor(() => expect(visible().length).toBeGreaterThan(before.length));
    }
    expectNoOverlap(visibleHeaderButtons(canvasElement));
    const trigger = canvas.queryByTestId("header-more-trigger");
    if (trigger) {
      trigger.click();
      await waitFor(() => canvas.getByRole("dialog"));
      for (const name of labels) expect(canvas.getAllByRole("button", { name })).toHaveLength(1);
    }
    canvas.getByRole("button", { name: labels[1] }).click();
    expect(args.onCheckCommand).toHaveBeenCalledOnce();
  },
};
