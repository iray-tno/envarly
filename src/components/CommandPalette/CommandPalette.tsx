import {
  type Command,
  type HozoI18n,
  HozoI18nProvider,
  CommandPalette as PalettePrimitive,
  useHozoI18n,
} from "@hozo/core";
import { type ReactNode, useMemo } from "react";
import { useI18n } from "../../hooks/useI18n";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  commands: readonly Command[];
  /** False is for tests. */
  portal?: boolean;
}

const HOZO_KEYS: Record<string, string> = {
  "hozo.commandPalette.label": "palette.label",
  "hozo.commandPalette.empty": "palette.empty",
  "hozo.commandPalette.oneResult": "palette.one_result",
  "hozo.commandPalette.results": "palette.results",
};

/** Hozo's own palette strings, in the app's language. */
function PaletteMessages({ children }: { children: ReactNode }) {
  const parent = useHozoI18n();
  const { t, language } = useI18n();
  const value = useMemo<HozoI18n>(
    () => ({
      ...parent,
      locale: language,
      translate: (key, params, fallback) => {
        const own = HOZO_KEYS[key];
        // As `n`, not `count`: Hozo already picks one/many by key, and
        // i18next would otherwise look for plural forms of its own.
        if (own) return t(own, { n: params.count });
        return parent.translate?.(key, params, fallback) ?? fallback;
      },
    }),
    [parent, t, language],
  );
  return <HozoI18nProvider value={value}>{children}</HozoI18nProvider>;
}

export function CommandPalette({ open, onOpenChange, commands, portal }: Props) {
  const { t } = useI18n();
  return (
    <PaletteMessages>
      <PalettePrimitive
        open={open}
        onOpenChange={onOpenChange}
        commands={commands}
        portal={portal}
        placeholder={t("palette.placeholder")}
        testID="command-palette"
        className="fixed inset-0 z-50 flex items-start justify-center px-6 pt-[12vh]"
        scrimClassName="absolute inset-0 bg-canvas/70 backdrop-blur-sm"
        panelClassName="relative z-10 flex w-full max-w-xl flex-col overflow-hidden rounded-lg border border-rim bg-panel shadow-xl"
        inputClassName="w-full border-b border-rim bg-transparent px-4 py-3 text-sm text-fg placeholder:text-muted focus:outline-none"
        listClassName="max-h-[50vh] overflow-y-auto py-1"
        groupHeadingClassName="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-dim"
        itemClassName="flex cursor-pointer flex-row items-center gap-2 px-4 py-1.5 text-sm text-muted aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        activeItemClassName="bg-hover text-fg"
        shortcutClassName="ml-auto text-xs text-dim"
        emptyClassName="px-4 py-6 text-center text-sm text-dim"
      />
    </PaletteMessages>
  );
}
