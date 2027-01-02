import { describe, expect, it } from "vitest";
import i18n from "../i18n";
import { LANGUAGES, matchLanguage } from "./languages";

const locales = import.meta.glob<Record<string, unknown>>("../locales/*.json", {
  eager: true,
  import: "default",
});

function flatten(node: Record<string, unknown>, prefix = ""): Map<string, string> {
  const result = new Map<string, string>();
  for (const [key, value] of Object.entries(node)) {
    if (typeof value === "string") result.set(prefix + key, value);
    else
      for (const [k, v] of flatten(value as Record<string, unknown>, `${prefix}${key}.`))
        result.set(k, v);
  }
  return result;
}

const placeholders = (text: string) => (text.match(/\{\{\w+\}\}/g) ?? []).sort();
// Languages differ in which plural forms they have (Russian adds _few and _many).
const pluralBase = (key: string) => key.replace(/_(zero|one|two|few|many|other)$/, "");

describe("matchLanguage", () => {
  it.each([
    ["en-GB", "en"],
    ["ja-JP", "ja"],
    ["zh", "zh-CN"],
    ["zh-CN", "zh-CN"],
    ["zh-SG", "zh-CN"],
    ["zh-TW", "zh-TW"],
    ["zh-HK", "zh-TW"],
    ["zh-MO", "zh-TW"],
    ["zh-Hant", "zh-TW"],
    ["zh-Hant-HK", "zh-TW"],
    ["zh-Hans-HK", "zh-CN"],
    ["pt-BR", "pt-BR"],
    ["pt-PT", "pt-BR"],
    ["es-MX", "es"],
    ["hi-IN", "hi"],
    ["fr-FR", "en"],
    ["", "en"],
  ])("maps %s to %s", (locale, expected) => {
    expect(matchLanguage(locale)).toBe(expected);
  });
});

describe("document language", () => {
  it("follows the UI language", async () => {
    const before = i18n.language;
    await i18n.changeLanguage("zh-TW");
    expect(document.documentElement.lang).toBe("zh-TW");
    await i18n.changeLanguage(before);
    expect(document.documentElement.lang).toBe(before);
  });
});

describe("locale files", () => {
  const en = flatten(locales["../locales/en.json"]);
  const enBases = new Set([...en.keys()].map(pluralBase));

  it("has one file and one registered resource per language", () => {
    const expected = LANGUAGES.map(({ value }) => value).sort();
    expect(
      Object.keys(locales)
        .map((path) => path.replace(/^.*\/|\.json$/g, ""))
        .sort(),
    ).toEqual(expected);
    expect(expected.filter((value) => !i18n.hasResourceBundle(value, "translation"))).toEqual([]);
  });

  it.each(LANGUAGES.filter(({ value }) => value !== "en").map(({ value }) => value))(
    "%s has the same keys and placeholders as English",
    (value) => {
      const strings = flatten(locales[`../locales/${value}.json`]);
      const bases = new Set([...strings.keys()].map(pluralBase));
      expect([...enBases].filter((key) => !bases.has(key))).toEqual([]);
      expect([...bases].filter((key) => !enBases.has(key))).toEqual([]);

      // A singular form may leave the number out ("this duplicate") or, where it
      // also covers 21, 31, … as in Russian, has to keep it.
      const mismatched = [...strings].filter(([key, text]) => {
        const references = [en.get(key), en.get(`${pluralBase(key)}_other`)];
        return !references.some(
          (reference) =>
            reference !== undefined && placeholders(reference).join() === placeholders(text).join(),
        );
      });
      expect(mismatched).toEqual([]);
    },
  );
});
