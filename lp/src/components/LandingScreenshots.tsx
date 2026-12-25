import { Button, Image, Paragraph, Text, View } from "@hozo/core";
import { Video } from "@hozo/media";
import type { LandingCopy } from "../lib/lpContent";
import LandingIcon from "./LandingIcon";

interface LandingScreenshotsProps {
  copy: LandingCopy["screenshots"];
}

// Static markup only: slide changes, autoplay and swipe are wired by the
// inline script in LandingPage.astro through the carousel-* and dot-* IDs.
export default function LandingScreenshots({ copy }: LandingScreenshotsProps) {
  return (
    <View className="block mx-auto">
      <View className="block rounded-2xl border border-border/90 bg-surface/70 p-2 sm:p-3 shadow-[0_24px_80px_-24px_rgba(0,0,0,0.85)]">
        <View className="block relative overflow-hidden rounded-xl">
          <View
            nativeID="carousel-track"
            className="flex flex-row transition-[transform] duration-450 ease-[cubic-bezier(.4,0,.2,1)]"
          >
            <Video
              nativeID="carousel-video"
              src="/envarly/walkthrough.mp4"
              poster="/envarly/screenshot-path-editor.png"
              accessibilityLabel={copy.videoAlt}
              width={1200}
              height={800}
              className="w-full shrink-0"
              autoPlay
              muted
              playsInline
              controls={false}
              preload="auto"
            />
            <Image
              src="/envarly/screenshot-path-editor.png"
              alt={copy.pathEditorAlt}
              width={1200}
              height={800}
              className="w-full shrink-0"
              loading="eager"
            />
            <Image
              src="/envarly/screenshot-apply-modal.png"
              alt={copy.applyModalAlt}
              width={1200}
              height={800}
              className="w-full shrink-0"
              loading="lazy"
            />
          </View>
          <Button
            nativeID="carousel-prev"
            accessibilityLabel={copy.prevLabel}
            className="absolute left-2 top-1/2 -translate-y-1/2 flex flex-row items-center justify-center w-9 h-9 rounded-full bg-surface/85 border border-border text-text hover:border-accent/60 transition-colors backdrop-blur"
          >
            <LandingIcon name="chevron-left" size={16} />
          </Button>
          <Button
            nativeID="carousel-next"
            accessibilityLabel={copy.nextLabel}
            className="absolute right-2 top-1/2 -translate-y-1/2 flex flex-row items-center justify-center w-9 h-9 rounded-full bg-surface/85 border border-border text-text hover:border-accent/60 transition-colors backdrop-blur"
          >
            <LandingIcon name="chevron-right" size={16} />
          </Button>
        </View>
      </View>

      <View className="flex flex-row flex-wrap items-center justify-center gap-2 mt-5">
        <Button
          nativeID="dot-0"
          aria-pressed="true"
          data-active="true"
          data-caption={copy.captions[0]}
          accessibilityLabel={copy.videoLabel}
          className="slide-tab inline-flex flex-row items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-colors"
        >
          <LandingIcon name="play" size={14} className="text-accent" />
          <Text>{copy.tabs[0]}</Text>
        </Button>
        <Button
          nativeID="dot-1"
          aria-pressed="false"
          data-active="false"
          data-caption={copy.captions[1]}
          accessibilityLabel={copy.firstLabel}
          className="slide-tab inline-flex flex-row items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-colors"
        >
          <LandingIcon name="image" size={14} className="text-accent" />
          <Text>{copy.tabs[1]}</Text>
        </Button>
        <Button
          nativeID="dot-2"
          aria-pressed="false"
          data-active="false"
          data-caption={copy.captions[2]}
          accessibilityLabel={copy.secondLabel}
          className="slide-tab inline-flex flex-row items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-colors"
        >
          <LandingIcon name="image" size={14} className="text-accent" />
          <Text>{copy.tabs[2]}</Text>
        </Button>
      </View>
      <Paragraph
        nativeID="carousel-caption"
        className="text-xs sm:text-sm text-muted mt-3 max-w-xl mx-auto"
      >
        {copy.captions[0]}
      </Paragraph>
    </View>
  );
}
