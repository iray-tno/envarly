import { View } from "@hozo/core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { api } from "../../api";
import type { ProcessEnvDiff, ProcessInfo } from "../../types";
import { ProcessInspector } from "./ProcessInspector";

const processes: ProcessInfo[] = [
  { pid: 4120, parentPid: 1, name: "Code.exe" },
  { pid: 5316, parentPid: 4120, name: "pwsh.exe" },
  { pid: 7012, parentPid: 1, name: "explorer.exe" },
];

const staleDiff: ProcessEnvDiff = {
  stale: [
    {
      name: "Path",
      processValue: "C:\\Windows;C:\\old\\bin",
      registryValue: "C:\\Windows;C:\\tools\\bin",
      entries: { registryOnly: ["C:\\tools\\bin"], processOnly: ["C:\\old\\bin"] },
    },
    { name: "JAVA_HOME", processValue: "C:\\jdk-17", registryValue: "C:\\jdk-21" },
    { name: "GITHUB_TOKEN", processValue: "old-demo-value", registryValue: "new-demo-value" },
  ],
  missing: [["NEW_TOOL_HOME", "C:\\tools\\new"]],
  processOnly: [["VIRTUAL_ENV", "C:\\work\\api\\.venv"]],
  windowsProvided: ["APPDATA", "LOCALAPPDATA", "USERNAME", "USERPROFILE"],
};

const currentDiff: ProcessEnvDiff = {
  stale: [],
  missing: [],
  processOnly: [],
  windowsProvided: ["APPDATA"],
};

const meta = {
  title: "Components/ProcessInspector",
  component: ProcessInspector,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => {
      api.listProcesses = async () => processes;
      return (
        <View className="w-[860px] h-[520px] bg-panel flex flex-col">
          <Story />
        </View>
      );
    },
  ],
} satisfies Meta<typeof ProcessInspector>;

export default meta;
type Story = StoryObj<typeof meta>;

// Queries use data-testid / data-name so the stories pass in every locale.
async function pick(canvasElement: HTMLElement, index: number) {
  const canvas = within(canvasElement);
  const rows = await canvas.findAllByTestId("process-row");
  await userEvent.click(rows[index]);
}

export const Empty: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(async () => expect(await canvas.findAllByTestId("process-row")).toHaveLength(3));
  },
};

export const StaleProcess: Story = {
  decorators: [
    (Story) => {
      api.inspectProcess = async () => staleDiff;
      return <Story />;
    },
  ],
  play: async ({ canvasElement }) => {
    await pick(canvasElement, 0);
    const canvas = within(canvasElement);
    expect(await canvas.findByTestId("process-outdated")).toBeInTheDocument();
    expect(canvas.getAllByTestId("process-stale")).toHaveLength(3);
    expect(canvas.getAllByTestId("process-missing")).toHaveLength(1);
    expect(canvas.getAllByTestId("process-process-only")).toHaveLength(1);
    // The token is masked until revealed.
    const token = canvas
      .getAllByTestId("process-stale")
      .find((row) => row.dataset.name === "GITHUB_TOKEN");
    expect(token).toBeDefined();
    expect(token).not.toHaveTextContent("new-demo-value");
    await userEvent.click(within(token as HTMLElement).getByRole("button"));
    expect(token).toHaveTextContent("new-demo-value");
  },
};

export const UpToDate: Story = {
  decorators: [
    (Story) => {
      api.inspectProcess = async () => currentDiff;
      return <Story />;
    },
  ],
  play: async ({ canvasElement }) => {
    await pick(canvasElement, 2);
    const canvas = within(canvasElement);
    expect(await canvas.findByTestId("process-up-to-date")).toBeInTheDocument();
  },
};

export const AccessDenied: Story = {
  decorators: [
    (Story) => {
      api.inspectProcess = async () => {
        throw "Process error: cannot open process 7012: Access is denied. (os error 5)";
      };
      return <Story />;
    },
  ],
  play: async ({ canvasElement }) => {
    await pick(canvasElement, 2);
    const canvas = within(canvasElement);
    expect(await canvas.findByTestId("process-inspect-error")).toBeInTheDocument();
  },
};

export const Filtered: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findAllByTestId("process-row");
    await userEvent.type(canvas.getByTestId("process-filter"), "pwsh");
    await waitFor(() => expect(canvas.getAllByTestId("process-row")).toHaveLength(1));
  },
};
