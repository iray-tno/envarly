import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import i18n from "../../i18n";
import type { DiffEntry } from "../../lib/diff";
import { StagedModal } from "./StagedModal";

const added: DiffEntry = { kind: "added", name: "NEW_VAR", scope: "User", value: "hello" };
const removed: DiffEntry = { kind: "removed", name: "OLD_VAR", scope: "User", value: "bye" };
const changed: DiffEntry = {
  kind: "changed",
  name: "PATH",
  scope: "User",
  oldValue: "C:\\old",
  newValue: "C:\\old;C:\\new",
};
const critical: DiffEntry = {
  kind: "changed",
  name: "SYSTEMROOT",
  scope: "System",
  oldValue: "C:\\Windows",
  newValue: "D:\\Windows",
};
const pathChange: DiffEntry = {
  kind: "changed",
  name: "PATH",
  scope: "System",
  oldValue: "C:\\Windows\\System32;C:\\Program Files\\Git\\bin",
  newValue: "C:\\Windows\\System32;C:\\Program Files\\Git\\bin;C:\\Users\\dev\\.cargo\\bin",
};

const meta: Meta<typeof StagedModal> = {
  title: "Components/StagedModal",
  component: StagedModal,
  tags: ["autodocs"],
  args: { busy: false, progress: null, log: [] },
  argTypes: { busy: { control: "boolean" } },
};
export default meta;
type Story = StoryObj<typeof StagedModal>;

export const MixedChanges: Story = {
  args: { diff: [added, removed, changed] },
};

export const PathListChange: Story = {
  args: { diff: [pathChange] },
};

export const CriticalVar: Story = {
  args: { diff: [critical, added] },
};

export const Busy: Story = {
  args: {
    diff: [added, changed],
    busy: true,
    progress: { index: 1, total: 2 },
    log: [
      {
        index: 0,
        total: 2,
        name: "NEW_VAR",
        scope: "User",
        action: "set",
        success: true,
        error: null,
      },
      {
        index: 1,
        total: 2,
        name: "PATH",
        scope: "User",
        action: "set",
        success: false,
        error: "registry verification failed",
      },
    ],
  },
};

const javaHomeRemoved: DiffEntry = {
  kind: "removed",
  name: "JAVA_HOME",
  scope: "User",
  value: "C:\\Program Files\\Java\\jdk-21",
};

export const DeletedReferences: Story = {
  args: {
    diff: [javaHomeRemoved],
    deletedReferences: [
      {
        name: "JAVA_HOME",
        scope: "User",
        referrers: [
          {
            name: "PATH",
            scope: "User",
            value: "%JAVA_HOME%\\bin;C:\\Tools",
            listSeparator: ";",
          },
          {
            name: "MAVEN_OPTS",
            scope: "User",
            value: "-Djava.home=%JAVA_HOME%",
            listSeparator: null,
          },
        ],
        fallback: { kind: "unresolved" },
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const banner = canvasElement.querySelector('[data-testid="staged-deleted-references"]');
    await expect(banner?.textContent).toContain("PATH (User), MAVEN_OPTS (User)");
    await expect(banner?.textContent).toContain("%JAVA_HOME%");
  },
};

/** Another program appended C:\\NewTool while a reordered PATH was staged. */
export const ChangedByAnotherProgram: Story = {
  args: {
    diff: [
      {
        kind: "changed",
        name: "Path",
        scope: "User",
        oldValue: "C:\\A;C:\\B;C:\\NewTool",
        oldValueKind: "ExpandString",
        newValue: "C:\\B;C:\\A",
        newValueKind: "ExpandString",
      },
    ],
    conflicts: ["Path"],
    onApply: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("alert").textContent).toContain("Path");
    await expect(canvas.getByText(/NewTool/)).toBeVisible();
    // A double-click applies once: its second click must not confirm a conflict.
    await userEvent.dblClick(canvas.getByRole("button", { name: i18n.t("staged.apply", { count: 1 }) }));
    await expect(args.onApply).toHaveBeenCalledTimes(1);
  },
};
