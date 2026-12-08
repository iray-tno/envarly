import { Text, View } from "@hozo/core";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../hooks/useI18n";
import type { RefreshCommands } from "../../types";
import { Button } from "../ui/Button";

type ShellKey = keyof RefreshCommands;

const SHELLS: Array<{ key: ShellKey; label: string }> = [
  { key: "pwsh", label: "PowerShell" },
  { key: "bash", label: "Git Bash" },
  { key: "cmd", label: "cmd" },
];

interface RefreshBannerProps {
  /** The `envarly shell-sync` one-liners; `null` while they load, or if the
   * backend could not provide them (the copy buttons are then hidden). */
  commands: RefreshCommands | null;
  onDismiss: () => void;
  /** Opens the process inspector, to see which running apps still have old values. */
  onInspectProcesses?: () => void;
}

/**
 * Shown after an apply: terminals that were already open keep the
 * environment they started with, so offer a one-liner that refreshes one.
 */
export function RefreshBanner({ commands, onDismiss, onInspectProcesses }: RefreshBannerProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState<ShellKey | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const handleCopy = (key: ShellKey) => {
    if (!commands) return;
    navigator.clipboard.writeText(commands[key]).then(() => {
      setCopied(key);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(null), 2000);
    });
  };

  return (
    <View
      role="status"
      className="flex flex-row flex-wrap items-center gap-3 px-5 py-2 bg-accent/10 border-b border-accent/30 text-sm shrink-0"
    >
      <Text className="text-fg flex-1 min-w-0" data-testid="refresh-banner-message">
        {copied ? t("refresh_banner.copied") : t("refresh_banner.message")}
      </Text>
      {commands && (
        <View className="flex flex-row items-center gap-2">
          <Text className="text-muted">{t("refresh_banner.copy")}</Text>
          {SHELLS.map(({ key, label }) => (
            <Button
              key={key}
              variant="secondary"
              size="sm"
              icon={copied === key ? "check" : "copy"}
              onClick={() => handleCopy(key)}
              title={commands[key]}
              aria-label={t("refresh_banner.copy_for", { shell: label })}
              data-testid={`refresh-copy-${key}`}
            >
              {label}
            </Button>
          ))}
        </View>
      )}
      {onInspectProcesses && (
        <Button
          variant="link"
          size="sm"
          onClick={onInspectProcesses}
          data-testid="refresh-banner-inspect"
        >
          {t("refresh_banner.inspect")}
        </Button>
      )}
      <Button variant="ghost" size="sm" onClick={onDismiss} data-testid="refresh-banner-dismiss">
        {t("refresh_banner.dismiss")}
      </Button>
    </View>
  );
}
