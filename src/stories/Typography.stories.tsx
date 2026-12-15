import { Code, Heading, Section as HozoSection, Paragraph, Text, View } from "@hozo/core";
import type { Meta, StoryObj } from "@storybook/react-vite";

const meta: Meta = {
  title: "Design System/Typography",
  tags: ["autodocs"],
};
export default meta;

const scale = [
  { label: "text-xs", cls: "text-xs", size: "12px" },
  { label: "text-sm", cls: "text-sm", size: "14px" },
  { label: "text-base", cls: "text-base", size: "16px" },
  { label: "text-lg", cls: "text-lg", size: "18px" },
  { label: "text-xl", cls: "text-xl", size: "20px" },
];

const weights = [
  { label: "normal", cls: "font-normal" },
  { label: "medium", cls: "font-medium" },
  { label: "semibold", cls: "font-semibold" },
  { label: "bold", cls: "font-bold" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <HozoSection className="flex flex-col gap-4">
      <Heading
        level={2}
        className="text-sm font-semibold text-muted uppercase tracking-wide border-b border-rim pb-2"
      >
        {title}
      </Heading>
      {children}
    </HozoSection>
  );
}

export const Scale: StoryObj = {
  render: () => (
    <View className="flex flex-col gap-10 p-8 bg-canvas min-h-screen">
      <Section title="Font scale (sans)">
        <View className="flex flex-col gap-4">
          {scale.map((s) => (
            <View key={s.label} className="flex flex-row items-baseline gap-6">
              <Text className="text-[10px] font-mono text-dim w-20 shrink-0">
                {s.label} / {s.size}
              </Text>
              <Text className={`${s.cls} text-fg`}>
                The quick brown fox jumps over the lazy dog
              </Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title="Font scale (mono)">
        <View className="flex flex-col gap-4">
          {scale.map((s) => (
            <View key={s.label} className="flex flex-row items-baseline gap-6">
              <Text className="text-[10px] font-mono text-dim w-20 shrink-0">
                {s.label} / {s.size}
              </Text>
              <Text className={`${s.cls} font-mono text-fg`}>
                PATH=C:\Windows\System32;C:\Program Files
              </Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title="Font weight">
        <View className="flex flex-row gap-8 flex-wrap">
          {weights.map((w) => (
            <View key={w.label} className="flex flex-col gap-1">
              <Text className={`${w.cls} text-base text-fg`}>Aa</Text>
              <Text className="text-[10px] font-mono text-dim">{w.label}</Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title="Patterns in use">
        <View className="flex flex-col gap-3 p-4 bg-panel rounded border border-rim">
          <Paragraph className="text-xs font-semibold text-muted uppercase tracking-wide">
            Section label
          </Paragraph>
          <Heading level={2} className="text-sm font-semibold text-fg">
            Panel heading
          </Heading>
          <Paragraph className="text-xs text-muted">
            Descriptive body text that provides context for the user.
          </Paragraph>
          <Paragraph className="text-[10px] text-dim">Metadata / timestamp</Paragraph>
          <Code className="font-mono text-sm text-fg">MY_VARIABLE=some_value</Code>
        </View>
      </Section>
    </View>
  ),
};
