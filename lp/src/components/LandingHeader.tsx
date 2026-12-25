import { Header, Image, Link, Nav, Text, View } from "@hozo/core";
import { NativeSelect } from "@hozo/form";
import { GITHUB_URL, LANGUAGES, type LandingCopy, RELEASE_URL } from "../lib/lpContent";

interface LandingHeaderProps {
  copy: Pick<LandingCopy, "lang" | "canonicalPath" | "nav">;
}

export default function LandingHeader({ copy }: LandingHeaderProps) {
  return (
    <Header className="block sticky top-0 z-50 border-b border-[var(--color-border)] bg-bg/90 backdrop-blur">
      <View className="w-full mx-auto max-w-5xl px-4 sm:px-6 h-14 flex flex-row items-center justify-between">
        <Link
          href={copy.canonicalPath}
          className="inline-flex flex-row items-center gap-2 shrink-0 font-semibold text-[var(--color-text)] tracking-tight"
        >
          <Image
            src="/envarly/icon-32.png"
            alt=""
            width={22}
            height={22}
            loading="eager"
            className="w-5.5 h-5.5 rounded-md shrink-0"
          />
          <Text>Envarly</Text>
        </Link>
        <Nav className="flex flex-row shrink items-center gap-2 sm:gap-6">
          <Link
            href="#features"
            className="hidden lg:block text-sm text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors"
          >
            {copy.nav.features}
          </Link>
          <Link
            href="#cli"
            className="hidden lg:block text-sm text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors"
          >
            {copy.nav.cli}
          </Link>
          <Link
            href="#faq"
            className="hidden lg:block text-sm text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors"
          >
            {copy.nav.faq}
          </Link>
          <Link
            nativeID="nav-github"
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden lg:block text-sm text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors"
          >
            GitHub
          </Link>
          <NativeSelect
            id="lang-select"
            accessibilityLabel="Language"
            defaultValue={LANGUAGES.find((language) => language.code === copy.lang)?.path}
            options={LANGUAGES.map((language) => ({ value: language.path, label: language.label }))}
            className="max-w-28 sm:max-w-none text-sm bg-transparent border border-[var(--color-border)] rounded-md px-2 py-1 text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors"
          />
          <Link
            nativeID="nav-download"
            href={RELEASE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 whitespace-nowrap text-sm px-3 sm:px-4 py-1.5 rounded-full bg-[var(--color-accent)] text-[var(--color-bg)] font-medium hover:bg-[var(--color-accent-dim)] transition-colors"
          >
            {copy.nav.download}
          </Link>
        </Nav>
      </View>
    </Header>
  );
}
