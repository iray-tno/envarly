import { fromI18next, HozoI18nProvider } from "@hozo/core";
import { type ReactNode, useMemo } from "react";
import { useTranslation } from "react-i18next";

/**
 * Has Hozo's components speak the app's language: their own strings, such as
 * what a sortable list announces, come from `hozo.*` in our locale files.
 * One that is missing there stays in Hozo's English.
 */
export function HozoMessages({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  // The i18next instance is the same object in every language, hence `language`.
  const value = useMemo(() => fromI18next(i18n), [i18n, i18n.language]);
  return <HozoI18nProvider value={value}>{children}</HozoI18nProvider>;
}
