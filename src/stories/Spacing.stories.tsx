import { Code, Heading, Paragraph, Section, Text, View } from "@hozo/core";
import type { Meta, StoryObj } from "@storybook/react-vite";

const meta: Meta = {
  title: "Design System/Spacing",
  tags: ["autodocs"],
};
export default meta;

const steps = [
  { token: "1", px: "4px" },
  { token: "2", px: "8px" },
  { token: "3", px: "12px" },
  { token: "4", px: "16px" },
  { token: "5", px: "20px" },
  { token: "6", px: "24px" },
  { token: "8", px: "32px" },
  { token: "10", px: "40px" },
  { token: "12", px: "48px" },
  { token: "16", px: "64px" },
];

const patterns = [
  { label: "Button padding", cls: "px-3 py-2", desc: "px-3 py-2" },
  { label: "Panel padding", cls: "px-5 py-4", desc: "px-5 py-4" },
  { label: "Section gap", cls: "gap-4", desc: "gap-4 (between fields)" },
  { label: "Inline chip gap", cls: "gap-1", desc: "gap-1 (badge + text)" },
];

export const Scale: StoryObj = {
  render: () => (
    <View className="flex flex-col gap-10 p-8 bg-canvas min-h-screen">
      <Section className="flex flex-col gap-4">
        <Heading
          level={2}
          className="text-sm font-semibold text-muted uppercase tracking-wide border-b border-rim pb-2"
        >
          Spacing scale
        </Heading>
        <Paragraph className="text-xs text-dim">
          Use an 8px base rhythm with a 4px half-step for compact layouts.
        </Paragraph>
        <View className="flex flex-col gap-2">
          {steps.map((s) => (
            <View key={s.token} className="flex flex-row items-center gap-4">
              <Text className="text-[10px] font-mono text-dim w-16 shrink-0">
                {s.token} / {s.px}
              </Text>
              <View className="block bg-accent/60 h-4 rounded shrink-0" style={{ width: s.px }} />
            </View>
          ))}
        </View>
      </Section>

      <Section className="flex flex-col gap-4">
        <Heading
          level={2}
          className="text-sm font-semibold text-muted uppercase tracking-wide border-b border-rim pb-2"
        >
          Common patterns
        </Heading>
        <View className="flex flex-col gap-3">
          {patterns.map((p) => (
            <View key={p.label} className="flex flex-row items-center gap-6">
              <Text className="text-xs text-muted w-36 shrink-0">{p.label}</Text>
              <View
                className={`${p.cls} bg-surface border border-rim rounded text-xs text-fg inline-flex flex-row items-center`}
              >
                <Text className="bg-accent/20 rounded">&nbsp;</Text>
              </View>
              <Code className="text-[10px] font-mono text-dim">{p.desc}</Code>
            </View>
          ))}
        </View>
      </Section>

      <Section className="flex flex-col gap-4">
        <Heading
          level={2}
          className="text-sm font-semibold text-muted uppercase tracking-wide border-b border-rim pb-2"
        >
          Border radius
        </Heading>
        <View className="flex flex-row gap-6 flex-wrap">
          {(["rounded-sm", "rounded", "rounded-md", "rounded-lg", "rounded-full"] as const).map(
            (r) => (
              <View key={r} className="flex flex-col items-center gap-2">
                <View className={`${r} block w-12 h-12 bg-accent/30 border border-accent/50`} />
                <Text className="text-[10px] font-mono text-dim">{r}</Text>
              </View>
            ),
          )}
        </View>
      </Section>
    </View>
  ),
};
