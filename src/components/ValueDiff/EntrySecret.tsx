import { Text } from "@hozo/core";
import { useState } from "react";
import { useI18n } from "../../hooks/useI18n";
import type { DiffEntry } from "../../lib/diff";
import { resolveSecret, type SecretInfo } from "../../lib/secrets";
import { Icon } from "../ui/Icon";
import { entryValues } from "./ValueDiff";
import { ButtonHost } from "../ui/Button";

/**
 * Whether a changed variable holds a secret, and whether its values are
 * revealed. Secrets start masked; pass `masked` to `ValueDiff`.
 */
export function useEntrySecret(entry: DiffEntry) {
  const { oldValue, newValue } = entryValues(entry);
  const secret = resolveSecret(entry.name, newValue || oldValue);
  const [revealed, setRevealed] = useState(false);
  return {
    secret,
    revealed,
    masked: Boolean(secret) && !revealed,
    toggle: () => setRevealed((r) => !r),
  };
}

/** The service a secret belongs to, flagged next to the variable name. */
export function SecretBadge({ secret }: { secret: SecretInfo }) {
  return (
    <Text className="inline-flex shrink-0 items-center gap-1 text-[9px] font-medium text-warn">
      <Icon name="warning" size={12} />
      {secret.service}
    </Text>
  );
}

export function RevealToggle({ revealed, onToggle }: { revealed: boolean; onToggle: () => void }) {
  const { t } = useI18n();
  return (
    <ButtonHost
      onClick={onToggle}
      className="shrink-0 text-[10px] text-dim hover:text-muted transition-colors"
    >
      {t(revealed ? "value_diff.hide" : "value_diff.show")}
    </ButtonHost>
  );
}
