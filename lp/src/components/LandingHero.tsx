import { Heading, Link, Paragraph, Section, Text, View } from "@hozo/core";
import { GITHUB_URL, type LandingCopy, RELEASE_URL } from "../lib/lpContent";
import LandingIcon from "./LandingIcon";
import LandingInstall from "./LandingInstall";
import LandingScreenshots from "./LandingScreenshots";

interface LandingHeroProps {
  copy: Pick<LandingCopy, "hero" | "install" | "screenshots">;
}

export default function LandingHero({ copy }: LandingHeroProps) {
  const { hero, install, screenshots } = copy;
  return (
    <Section className="block hero-backdrop">
      <View className="block mx-auto max-w-5xl px-4 sm:px-6 pt-16 sm:pt-24 pb-16 text-center">
        <View className="inline-flex flex-row flex-wrap items-center justify-center gap-x-2 gap-y-0.5 max-w-full px-3.5 py-1 rounded-full border border-border bg-surface/80 text-xs text-muted mb-6">
          <Text className="w-1.5 h-1.5 rounded-full bg-accent inline-block shrink-0" />
          <Text className="font-semibold text-text">Envarly</Text>
          <Text className="text-border">·</Text>
          <Text>{hero.eyebrow}</Text>
        </View>
        <Heading
          level={1}
          className="text-3xl sm:text-5xl font-bold tracking-tight text-text leading-[1.15] max-w-3xl mx-auto mb-5"
        >
          {hero.headline}
        </Heading>
        <Paragraph className="text-lg sm:text-xl text-muted max-w-2xl mx-auto mb-9 leading-relaxed">
          {hero.lead}
        </Paragraph>
        <View className="flex flex-col sm:flex-row items-center justify-center gap-3.5 mb-14">
          <Link
            nativeID="hero-download"
            href={RELEASE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-row items-center justify-center gap-2 px-6 py-3 rounded-lg bg-accent text-bg font-semibold text-sm hover:bg-accent-dim transition-colors shadow-[0_10px_30px_-10px_rgba(109,156,248,0.65)]"
          >
            <LandingIcon name="download" size={16} />
            <Text>{hero.download}</Text>
          </Link>
          <Link
            nativeID="hero-github"
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="px-6 py-3 rounded-lg border border-border bg-surface/60 text-muted font-medium text-sm hover:border-accent hover:text-text transition-colors"
          >
            {hero.github}
          </Link>
        </View>
        <LandingInstall copy={install} />
        <View
          nativeID="hero-trust"
          className="flex flex-row flex-wrap items-center justify-center gap-x-6 gap-y-2.5 -mt-8 mb-12 text-xs text-muted"
        >
          {hero.trust.map((item) => (
            <View key={item.label} className="inline-flex flex-row items-center gap-1.5">
              <LandingIcon name={item.icon} size={14} className="text-accent" />
              <Text>{item.label}</Text>
            </View>
          ))}
        </View>
        <LandingScreenshots copy={screenshots} />
      </View>
    </Section>
  );
}
