import {
  Code,
  Details,
  Heading,
  Link,
  Paragraph,
  Preformatted,
  Section,
  Summary,
  View,
} from "@hozo/core";
import { GITHUB_URL, type LandingCopy } from "../lib/lpContent";
import LandingIcon from "./LandingIcon";

interface LandingFaqProps {
  copy: LandingCopy["faq"];
}

export default function LandingFaq({ copy }: LandingFaqProps) {
  return (
    <Section
      nativeID="faq"
      className="block w-full mx-auto max-w-3xl px-4 sm:px-6 py-16 scroll-mt-16"
    >
      <Heading level={2} className="text-2xl sm:text-3xl font-bold text-text text-center mb-10">
        {copy.heading}
      </Heading>
      <View className="block border-t border-border">
        {copy.items.map((item, index) => (
          <Details
            key={item.id}
            nativeID={`faq-${item.id}`}
            open={index === 0}
            className="faq-item block min-w-0 scroll-mt-20 border-b border-border"
          >
            <Summary className="faq-summary flex flex-row items-center justify-between gap-4 py-5 cursor-pointer select-none text-text hover:text-accent transition-colors">
              <Heading level={3} className="text-base font-semibold text-inherit">
                {item.question}
              </Heading>
              <LandingIcon
                name="chevron-down"
                size={16}
                className="faq-chevron text-muted transition-transform duration-200"
              />
            </Summary>
            <View className="block pb-6">
              <Paragraph className="text-sm text-muted leading-relaxed">{item.answer}</Paragraph>
              {item.id === "cli" && (
                <>
                  <Paragraph className="text-sm text-muted leading-relaxed mt-3">
                    {copy.cliSetup}
                  </Paragraph>
                  <Preformatted className="block overflow-x-auto border border-border rounded-lg bg-surface p-4 my-4 text-sm text-text">
                    <Code>{"envarly --help\nenvarly list --scope user"}</Code>
                  </Preformatted>
                  <Link
                    href={`${GITHUB_URL}/blob/main/README.md#cli`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-accent underline underline-offset-4 hover:text-text"
                  >
                    {copy.cliDocs}
                  </Link>
                </>
              )}
            </View>
          </Details>
        ))}
      </View>
    </Section>
  );
}
