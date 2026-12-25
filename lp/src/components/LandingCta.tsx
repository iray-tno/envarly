import { Button, Code, Heading, Link, Paragraph, Section, Text, View } from "@hozo/core";
import { GITHUB_URL, type LandingCopy, RELEASE_URL, WINGET_COMMAND } from "../lib/lpContent";
import LandingIcon from "./LandingIcon";

interface LandingCtaProps {
  copy: Pick<LandingCopy, "cta" | "hero" | "install">;
}

// Static markup only: the WinGet copy button and analytics links are wired
// by the inline scripts in LandingPage.astro through bottom-* IDs.
export default function LandingCta({ copy }: LandingCtaProps) {
  const { cta, hero, install } = copy;
  return (
    <Section nativeID="cta" className="block w-full mx-auto max-w-5xl px-4 sm:px-6 py-16">
      <View className="cta-card block rounded-2xl border border-accent/30 bg-surface/85 px-4 sm:px-10 py-10 sm:py-12 text-center">
        <Heading level={2} className="text-2xl sm:text-3xl font-bold text-text mb-3">
          {cta.heading}
        </Heading>
        <Paragraph className="text-sm sm:text-base text-muted max-w-2xl mx-auto mb-8 leading-relaxed">
          {cta.lead}
        </Paragraph>
        <View className="flex flex-col sm:flex-row items-center justify-center gap-3.5 mb-6">
          <Link
            nativeID="bottom-download"
            href={RELEASE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-row items-center justify-center gap-2 px-6 py-3 rounded-lg bg-accent text-bg font-semibold text-sm hover:bg-accent-dim transition-colors shadow-[0_10px_30px_-10px_rgba(109,156,248,0.65)]"
          >
            <LandingIcon name="download" size={16} />
            <Text>{hero.download}</Text>
          </Link>
          <Link
            nativeID="bottom-github"
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="px-6 py-3 rounded-lg border border-border bg-bg/60 text-muted font-medium text-sm hover:border-accent hover:text-text transition-colors"
          >
            {hero.github}
          </Link>
        </View>
        <View className="flex flex-col sm:flex-row items-center justify-center gap-2 text-sm">
          <Text className="text-muted">{install.label}</Text>
          <View
            nativeID="bottom-winget-pill"
            className="flex flex-row items-center gap-1 max-w-full pl-3 pr-1 py-1 rounded-lg border border-border bg-bg/70 transition-colors"
          >
            <Code
              nativeID="bottom-winget-command"
              className="block font-mono text-xs text-text min-w-0 overflow-x-auto whitespace-nowrap"
            >
              {WINGET_COMMAND}
            </Code>
            <Button
              nativeID="bottom-winget-copy"
              data-copy-label={install.copy}
              data-copied-label={install.copied}
              className="grid shrink-0 px-2 py-1 rounded-md text-xs text-muted hover:text-text hover:bg-border/40 transition-colors"
            >
              <Text className="invisible col-start-1 row-start-1 whitespace-nowrap">
                {install.copy}
              </Text>
              <Text className="invisible col-start-1 row-start-1 whitespace-nowrap">
                {install.copied}
              </Text>
              <Text
                nativeID="bottom-winget-copy-label"
                className="col-start-1 row-start-1 whitespace-nowrap"
              >
                {install.copy}
              </Text>
            </Button>
          </View>
        </View>
      </View>
    </Section>
  );
}
