import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { DiagnosticsPanel } from "./DiagnosticsPanel";

const meta: Meta<typeof DiagnosticsPanel> = {
  title: "Components/DiagnosticsPanel",
  component: DiagnosticsPanel,
  parameters: { layout: "fullscreen" },
  args: {
    elevated: true,
    onSelect: fn(),
    onStageAction: fn(),
    diagnostics: [
      {
        id: "type:User:TOOLS",
        kind: "expandable-stored-as-string",
        severity: "attention",
        name: "TOOLS",
        scope: "User",
        action: { kind: "set-type", valueKind: "ExpandString" },
      },
      {
        id: "missing:System:Path",
        kind: "missing-path-entry",
        severity: "info",
        name: "Path",
        scope: "System",
        detail: "C:\\OldTools",
        action: { kind: "set-value", value: "C:\\Windows\\System32" },
      },
    ],
  },
};

export default meta;
type Story = StoryObj<typeof DiagnosticsPanel>;

export const Default: Story = {};

/** The reference, PATH-shape and size checks. */
export const PathAndSizeChecks: Story = {
  args: {
    diagnostics: [
      {
        id: "circular:User:A",
        kind: "circular-reference",
        severity: "attention",
        name: "SDK_ROOT",
        scope: "User",
        detail: "SDK_ROOT → SDK_BIN → SDK_ROOT",
      },
      {
        id: "quote:User:Path",
        kind: "malformed-path-quote",
        severity: "attention",
        name: "Path",
        scope: "User",
        detail: '"C:\\Program Files\\Tool\\"',
        action: { kind: "set-value", value: "C:\\Program Files\\Tool\\" },
      },
      {
        id: "empty:User:Path",
        kind: "empty-path-segment",
        severity: "info",
        name: "Path",
        scope: "User",
        action: { kind: "set-value", value: "C:\\a;C:\\b" },
      },
      {
        id: "cross:User:Path",
        kind: "cross-scope-duplicate-path-entry",
        severity: "info",
        name: "Path",
        scope: "User",
        detail: "C:\\Program Files\\Git\\cmd",
        action: { kind: "set-value", value: "C:\\Users\\dev\\.cargo\\bin" },
      },
      {
        id: "long:System:Path",
        kind: "path-too-long",
        severity: "info",
        name: "Path",
        scope: "System",
        detail: "2310",
      },
      {
        id: "effective:User:Path",
        kind: "effective-path-too-long",
        severity: "info",
        name: "Path",
        scope: "User",
        detail: "4388",
      },
    ],
  },
};
