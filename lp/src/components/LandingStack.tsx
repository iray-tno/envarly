import { Link, Paragraph, Section, Text, View } from "@hozo/core";
import type { LandingCopy } from "../lib/lpContent";

/** Each technology's home page. A name missing here renders as plain text. */
const STACK_LINKS: Record<string, string> = {
  "Tauri v2": "https://tauri.app",
  "React 19": "https://react.dev",
  TypeScript: "https://www.typescriptlang.org",
  Hozo: "https://iray-tno.github.io/hozo/",
  "Tailwind CSS v4": "https://tailwindcss.com",
  Rust: "https://www.rust-lang.org",
};

const CHIP = "px-3 py-1.5 rounded-full border border-border text-xs text-muted";

interface LandingStackProps {
  copy: LandingCopy["stack"];
}

export default function LandingStack({ copy }: LandingStackProps) {
  return (
    <Section
      nativeID="stack"
      className="block w-full mx-auto max-w-5xl px-6 py-12 border-t border-border"
    >
      <Paragraph className="text-xs text-muted text-center mb-5 uppercase tracking-widest">
        {copy.label}
      </Paragraph>
      <View className="flex flex-row flex-wrap items-center justify-center gap-3">
        {copy.items.map((tech) =>
          STACK_LINKS[tech] ? (
            <Link
              key={tech}
              href={STACK_LINKS[tech]}
              target="_blank"
              rel="noopener noreferrer"
              className={`${CHIP} hover:text-[var(--color-text)] hover:border-[var(--color-muted)] transition-colors`}
            >
              {tech}
            </Link>
          ) : (
            <Text key={tech} className={CHIP}>
              {tech}
            </Text>
          ),
        )}
      </View>
    </Section>
  );
}
