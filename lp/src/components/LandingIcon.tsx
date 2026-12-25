import { Icon as HozoIcon, type IconNode } from "@hozo/svg";

/** Stroked icons on a 16-unit grid, matching the desktop app's icon language. */
export const landingIconShapes = {
  // Primary 4 feature icons
  diff: [
    ["path", { d: "M4.5 5.2h4M6.5 3.2v4" }],
    ["path", { d: "M7.5 11.2h4" }],
    ["path", { d: "M2.5 2.5h11a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z" }],
  ],
  key: [
    ["circle", { cx: "5.5", cy: "8", r: "2.8" }],
    ["path", { d: "M8.3 8h5.7M11.5 8v2.2M13.5 8v1.6" }],
  ],
  "external-change": [
    ["path", { d: "M3 5.5h10M10.5 3 13 5.5 10.5 8" }],
    ["path", { d: "M13 10.5H3M5.5 8 3 10.5 5.5 13" }],
  ],
  snapshot: [
    ["path", { d: "M2.5 5.5a1.2 1.2 0 0 1 1.2-1.2h1.6l1-1.3h3.4l1 1.3h1.6a1.2 1.2 0 0 1 1.2 1.2v6a1.2 1.2 0 0 1-1.2 1.2H3.7a1.2 1.2 0 0 1-1.2-1.2z" }],
    ["circle", { cx: "8", cy: "8.4", r: "2.1" }],
  ],

  // Secondary 10 feature icons
  path: [
    ["path", { d: "M5.5 4h8M5.5 8h8M5.5 12h8" }],
    ["path", { d: "M2.5 4h.01M2.5 8h.01M2.5 12h.01" }],
  ],
  guidance: [
    ["circle", { cx: "8", cy: "8", r: "6" }],
    ["path", { d: "M8 7.5v3.7" }],
    ["path", { d: "M8 4.8h.01" }],
  ],
  undo: [
    ["path", { d: "M5 6.5 2.5 9 5 11.5" }],
    ["path", { d: "M3 9h6.5a3.5 3.5 0 1 0 0-7H7" }],
  ],
  progress: [
    ["path", { d: "M2.5 4.5h11M2.5 8h7.5M2.5 11.5h5" }],
    ["path", { d: "m10.5 11 1.4 1.4 2.6-2.8" }],
  ],
  transfer: [
    ["path", { d: "M5.5 13V3M3 5.5 5.5 3 8 5.5" }],
    ["path", { d: "M10.5 3v10M8 10.5 10.5 13 13 10.5" }],
  ],
  resize: [
    ["path", { d: "M8 2.5v11" }],
    ["path", { d: "M4.5 5.5 2 8l2.5 2.5M11.5 5.5 14 8l-2.5 2.5" }],
  ],
  search: [
    ["circle", { cx: "7", cy: "7", r: "4.5" }],
    ["path", { d: "m10.4 10.4 3.1 3.1" }],
  ],
  terminal: [
    ["rect", { x: "2", y: "3", width: "12", height: "10", rx: "1.5" }],
    ["path", { d: "m4.8 6.3 2 1.7-2 1.7M8.2 9.7h3" }],
  ],
  refresh: [
    ["path", { d: "M12.5 7A4.5 4.5 0 0 0 4.8 4.3L3.5 5.6" }],
    ["path", { d: "M3.5 2.5v3.1h3.1" }],
    ["path", { d: "M3.5 9A4.5 4.5 0 0 0 11.2 11.7l1.3-1.3" }],
    ["path", { d: "M12.5 13.5v-3.1H9.4" }],
  ],
  profile: [
    ["path", { d: "M2.5 5h11M2.5 11h11" }],
    ["circle", { cx: "5.5", cy: "5", r: "1.6" }],
    ["circle", { cx: "10.5", cy: "11", r: "1.6" }],
  ],

  // UI & Trust bar icons
  "shield-check": [
    ["path", { d: "M8 2 12.8 3.8v3.7c0 3.1-2 5.4-4.8 6.5-2.8-1.1-4.8-3.4-4.8-6.5V3.8z" }],
    ["path", { d: "m5.8 8 1.5 1.6 3-3.2" }],
  ],
  lock: [
    ["rect", { x: "3.2", y: "7.2", width: "9.6", height: "6.5", rx: "1.3" }],
    ["path", { d: "M5.3 7.2V5.3a2.7 2.7 0 0 1 5.4 0v1.9" }],
  ],
  code: [
    ["path", { d: "M5.5 4.5 2.2 8l3.3 3.5" }],
    ["path", { d: "M10.5 4.5 13.8 8l-3.3 3.5" }],
    ["path", { d: "m9 3.5-2 9" }],
  ],
  windows: [
    ["rect", { x: "2.3", y: "2.3", width: "4.8", height: "4.8", rx: "0.7" }],
    ["rect", { x: "8.9", y: "2.3", width: "4.8", height: "4.8", rx: "0.7" }],
    ["rect", { x: "2.3", y: "8.9", width: "4.8", height: "4.8", rx: "0.7" }],
    ["rect", { x: "8.9", y: "8.9", width: "4.8", height: "4.8", rx: "0.7" }],
  ],
  download: [
    ["path", { d: "M8 2.5v7.8M5 7.6 8 10.6l3-3" }],
    ["path", { d: "M2.8 12.8h10.4" }],
  ],
  play: [
    ["path", { d: "M5.2 3.5 12.6 8l-7.4 4.5z" }],
  ],
  image: [
    ["rect", { x: "2.2", y: "3", width: "11.6", height: "10", rx: "1.4" }],
    ["circle", { cx: "5.7", cy: "6.3", r: "1" }],
    ["path", { d: "m3 11.4 3.2-3.2 2.4 2.4 1.8-1.8 2.8 2.6" }],
  ],
  "chevron-left": [["path", { d: "M10 3.5 5.5 8 10 12.5" }]],
  "chevron-right": [["path", { d: "M6 3.5 10.5 8 6 12.5" }]],
  "chevron-down": [["path", { d: "M3.5 6 8 10.5 12.5 6" }]],
  command: [
    ["path", { d: "M6 6h4v4H6z" }],
    ["path", { d: "M6 6V4.5a1.5 1.5 0 1 0-1.5 1.5H6z" }],
    ["path", { d: "M10 6V4.5a1.5 1.5 0 1 1 1.5 1.5H10z" }],
    ["path", { d: "M6 10v1.5A1.5 1.5 0 1 1 4.5 10H6z" }],
    ["path", { d: "M10 10v1.5a1.5 1.5 0 1 0 1.5-1.5H10z" }],
  ],
  pencil: [
    [
      "path",
      { d: "m3 13 .8-3.2 6.9-6.9a1.2 1.2 0 0 1 1.7 0l.7.7a1.2 1.2 0 0 1 0 1.7l-6.9 6.9L3 13Z" },
    ],
    ["path", { d: "m9.8 3.8 2.4 2.4" }],
  ],
  check: [["path", { d: "m3.8 8.3 2.8 2.8 5.6-6.2" }]],
  x: [
    ["path", { d: "M4.5 4.5 11.5 11.5" }],
    ["path", { d: "M11.5 4.5 4.5 11.5" }],
  ],
  minus: [["path", { d: "M3.8 8h8.4" }]],
} as const satisfies Record<string, IconNode>;

export type LandingIconName = keyof typeof landingIconShapes;

export type FeatureIconName =
  | "diff"
  | "key"
  | "external-change"
  | "snapshot"
  | "path"
  | "guidance"
  | "undo"
  | "progress"
  | "transfer"
  | "resize"
  | "search"
  | "terminal"
  | "refresh"
  | "profile"
  | "command"
  | "shield-check";

export type TrustIconName = "shield-check" | "lock" | "code" | "windows";
export type WorkflowIconName = "pencil" | "diff" | "refresh";

interface LandingIconProps {
  name: LandingIconName;
  size?: 14 | 16 | 18 | 20;
  className?: string;
}

export default function LandingIcon({ name, size = 16, className }: LandingIconProps) {
  return (
    <HozoIcon
      icon={landingIconShapes[name]}
      viewBox="0 0 16 16"
      size={size}
      strokeWidth={1.65}
      className={className ? `inline-block shrink-0 ${className}` : "inline-block shrink-0"}
    />
  );
}
