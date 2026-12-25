import {
  Button,
  Code,
  Heading,
  Link,
  Paragraph,
  Preformatted,
  Section,
  Text,
  View,
} from "@hozo/core";
import { GITHUB_URL, type LandingCopy } from "../lib/lpContent";
import LandingIcon from "./LandingIcon";

interface LandingCliProps {
  copy: LandingCopy["cli"];
}

// Static markup only: tab switching is wired by the inline script in
// LandingPage.astro through the cli-tab-* and cli-panel-* IDs.
export default function LandingCli({ copy }: LandingCliProps) {
  const [first, second, third, fourth] = copy.tabs;
  return (
    <Section
      nativeID="cli"
      className="block w-full mx-auto max-w-5xl px-4 sm:px-6 py-16 border-t border-border/70 scroll-mt-16"
    >
      <View className="flex flex-col items-center text-center mb-10">
        <View className="inline-flex flex-row items-center gap-1.5 px-3 py-1 rounded-full border border-border bg-surface/80 text-xs text-accent font-mono mb-4">
          <LandingIcon name="terminal" size={14} className="text-accent" />
          <Text>{copy.badge}</Text>
        </View>
        <Heading level={2} className="text-2xl sm:text-3xl font-bold text-text mb-3">
          {copy.heading}
        </Heading>
        <Paragraph className="text-muted max-w-2xl">{copy.lead}</Paragraph>
      </View>

      <View className="block max-w-3xl mx-auto">
        <View className="flex flex-row flex-wrap items-center justify-center gap-2 mb-4">
          <Button
            nativeID="cli-tab-0"
            aria-pressed="true"
            data-active="true"
            className="slide-tab inline-flex flex-row items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-medium transition-colors"
          >
            <LandingIcon name="path" size={14} className="text-accent" />
            <Text>{first.label}</Text>
          </Button>
          <Button
            nativeID="cli-tab-1"
            aria-pressed="false"
            data-active="false"
            className="slide-tab inline-flex flex-row items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-medium transition-colors"
          >
            <LandingIcon name="refresh" size={14} className="text-accent" />
            <Text>{second.label}</Text>
          </Button>
          <Button
            nativeID="cli-tab-2"
            aria-pressed="false"
            data-active="false"
            className="slide-tab inline-flex flex-row items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-medium transition-colors"
          >
            <LandingIcon name="profile" size={14} className="text-accent" />
            <Text>{third.label}</Text>
          </Button>
          <Button
            nativeID="cli-tab-3"
            aria-pressed="false"
            data-active="false"
            className="slide-tab inline-flex flex-row items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-medium transition-colors"
          >
            <LandingIcon name="shield-check" size={14} className="text-accent" />
            <Text>{fourth.label}</Text>
          </Button>
        </View>

        <View className="block rounded-xl border border-border bg-surface/90 overflow-hidden shadow-[0_18px_50px_-24px_rgba(0,0,0,0.8)]">
          <View className="flex flex-row flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-border bg-bg/60">
            <View className="flex flex-row items-center gap-2">
              <LandingIcon name="terminal" size={14} className="text-accent" />
              <Text className="font-mono text-xs text-muted">envarly.exe</Text>
            </View>
            <Text className="font-mono text-[11px] text-accent px-2 py-0.5 rounded bg-accent/10 border border-accent/20">
              {copy.dryRunPill}
            </Text>
          </View>

          {copy.tabs.map((tab, index) => (
            <View
              key={tab.id}
              nativeID={`cli-panel-${index}`}
              data-active={index === 0 ? "true" : "false"}
              className="cli-panel block"
            >
              <Paragraph className="px-4 sm:px-5 pt-4 pb-2 text-xs sm:text-sm text-muted leading-relaxed">
                {tab.summary}
              </Paragraph>
              <Preformatted className="block overflow-x-auto px-4 sm:px-5 pb-5 pt-2 text-xs sm:text-sm font-mono text-text leading-relaxed">
                <Code>{tab.code}</Code>
              </Preformatted>
            </View>
          ))}
        </View>

        <View className="flex flex-row flex-wrap items-center justify-between gap-3 mt-4 text-xs text-muted">
          <Paragraph className="text-xs text-muted">{copy.note}</Paragraph>
          <Link
            nativeID="cli-docs-link"
            href={`${GITHUB_URL}/blob/main/README.md#cli`}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 text-xs font-medium text-accent hover:text-text underline underline-offset-4 transition-colors"
          >
            {copy.docsLink}
          </Link>
        </View>
      </View>
    </Section>
  );
}
