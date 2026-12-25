import { Heading, Paragraph, Section, Text, View } from "@hozo/core";
import type { LandingCopy } from "../lib/lpContent";
import LandingIcon from "./LandingIcon";

interface LandingWorkflowProps {
  copy: LandingCopy["workflow"];
}

export default function LandingWorkflow({ copy }: LandingWorkflowProps) {
  return (
    <Section
      nativeID="workflow"
      className="block w-full mx-auto max-w-5xl px-6 py-16 border-t border-border/70"
    >
      <Heading level={2} className="text-2xl sm:text-3xl font-bold text-text text-center mb-3">
        {copy.heading}
      </Heading>
      <Paragraph className="text-muted text-center max-w-2xl mx-auto mb-12">{copy.lead}</Paragraph>
      <View className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {copy.steps.map((step, index) => (
          <View
            key={step.title}
            className="block p-6 rounded-xl border border-border bg-surface/80"
          >
            <View className="flex-row items-center justify-between mb-4">
              <View className="w-10 h-10 rounded-lg border border-accent/25 bg-accent/10 text-accent flex-row items-center justify-center">
                <LandingIcon name={step.icon} size={18} />
              </View>
              <Text className="font-mono text-xs font-semibold text-accent/80">
                {`0${index + 1}`}
              </Text>
            </View>
            <Heading level={3} className="text-base font-semibold text-text mb-2">
              {step.title}
            </Heading>
            <Paragraph className="text-xs sm:text-sm text-muted leading-relaxed">
              {step.desc}
            </Paragraph>
          </View>
        ))}
      </View>
    </Section>
  );
}
