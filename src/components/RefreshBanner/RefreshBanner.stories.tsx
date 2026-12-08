import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { RefreshBanner } from "./RefreshBanner";

const commands = {
  pwsh: "& 'C:\\Program Files\\Envarly\\envarly.exe' shell-sync --shell pwsh | Out-String | Invoke-Expression",
  bash: "eval \"$('C:/Program Files/Envarly/envarly.exe' shell-sync --shell bash)\"",
  cmd: '"C:\\Program Files\\Envarly\\envarly.exe" shell-sync --shell cmd > "%TEMP%\\envarly-sync.cmd" && call "%TEMP%\\envarly-sync.cmd"',
};

const meta: Meta<typeof RefreshBanner> = {
  title: "Components/RefreshBanner",
  component: RefreshBanner,
  tags: ["autodocs"],
  args: { commands, onDismiss: fn() },
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof RefreshBanner>;

export const WithCommands: Story = {};

/** While the commands load, or if they could not be fetched. */
export const WithoutCommands: Story = {
  args: { commands: null },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByTestId("refresh-copy-pwsh")).not.toBeInTheDocument();
  },
};

export const CopiesTheChosenShellsCommand: Story = {
  play: async ({ canvasElement }) => {
    const writeText = fn().mockResolvedValue(undefined);
    const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    try {
      const canvas = within(canvasElement);
      const message = canvas.getByTestId("refresh-banner-message");
      const before = message.textContent;
      await userEvent.click(canvas.getByTestId("refresh-copy-bash"));
      await expect(writeText).toHaveBeenCalledWith(commands.bash);
      // The message switches to the "copied" confirmation.
      await waitFor(() => expect(message.textContent).not.toBe(before));
    } finally {
      if (original) Object.defineProperty(navigator, "clipboard", original);
      else Reflect.deleteProperty(navigator, "clipboard");
    }
  },
};

export const Dismiss: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByTestId("refresh-banner-dismiss"));
    await expect(args.onDismiss).toHaveBeenCalled();
  },
};

/** With the link to the process inspector. */
export const WithInspectLink: Story = {
  args: { onInspectProcesses: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByTestId("refresh-banner-inspect"));
    await expect(args.onInspectProcesses).toHaveBeenCalledOnce();
  },
};
