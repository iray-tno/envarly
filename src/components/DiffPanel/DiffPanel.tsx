import { Heading, Paragraph, Text, View } from "@hozo/core";
import { useState } from "react";
import { useI18n } from "../../hooks/useI18n";
import type { DiffEntry } from "../../lib/diff";
import { Button } from "../ui/Button";
import { IconButton } from "../ui/IconButton";
import { EntryRow } from "./EntryRow";

interface Props {
  entries: DiffEntry[];
  /** When Envarly last saw the registry, if that was in an earlier run. */
  since?: string | null;
  onApply: (accepted: DiffEntry[], reverted: DiffEntry[]) => void;
  onDismiss: () => void;
  busy?: boolean;
  error?: string | null;
}

export function DiffPanel({ entries, since, onApply, onDismiss, busy, error }: Props) {
  const { t } = useI18n();
  const [accepted, setAccepted] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(entries.map((e) => [`${e.scope}:${e.name}`, true])),
  );

  const key = (e: DiffEntry) => `${e.scope}:${e.name}`;

  const toggleEntry = (e: DiffEntry) =>
    setAccepted((prev) => ({ ...prev, [key(e)]: !prev[key(e)] }));

  const toggleAll = (val: boolean) =>
    setAccepted(Object.fromEntries(entries.map((e) => [key(e), val])));

  const acceptedCount = Object.values(accepted).filter(Boolean).length;
  const allChecked = acceptedCount === entries.length;
  const noneChecked = acceptedCount === 0;

  const handleApply = () => {
    const acc = entries.filter((e) => accepted[key(e)]);
    const rev = entries.filter((e) => !accepted[key(e)]);
    onApply(acc, rev);
  };

  if (entries.length === 0) return null;

  const byKind = {
    added: entries.filter((e) => e.kind === "added"),
    removed: entries.filter((e) => e.kind === "removed"),
    changed: entries.filter((e) => e.kind === "changed"),
  };

  return (
    <View className="shrink flex flex-col h-full overflow-hidden">
      <View className="block px-5 py-4 border-b border-rim shrink-0">
        <View className="flex-row shrink flex items-center justify-between mb-1">
          <Heading level={2} className="text-sm font-semibold text-fg">
            {t("diff.title")}
          </Heading>
          <IconButton aria-label={t("common.close")} icon="x" onClick={onDismiss} />
        </View>
        <Paragraph className="text-xs text-muted mb-3">
          {since
            ? t("diff.description_since", { date: new Date(since).toLocaleString() })
            : t("diff.description")}
        </Paragraph>

        <View className="flex-row shrink flex gap-3 text-xs mb-3">
          {byKind.added.length > 0 && (
            <Text className="text-success">
              {t("staged.added", { count: byKind.added.length })}
            </Text>
          )}
          {byKind.removed.length > 0 && (
            <Text className="text-danger">
              {t("staged.removed", { count: byKind.removed.length })}
            </Text>
          )}
          {byKind.changed.length > 0 && (
            <Text className="text-warn">
              {t("staged.changed", { count: byKind.changed.length })}
            </Text>
          )}
        </View>

        <View className="flex-row shrink flex items-center gap-2">
          <Button variant="link" size="xs" onClick={() => toggleAll(true)} disabled={allChecked}>
            {t("diff.select_all")}
          </Button>
          <Text className="text-dim">·</Text>
          <Button variant="link" size="xs" onClick={() => toggleAll(false)} disabled={noneChecked}>
            {t("diff.deselect_all")}
          </Button>
          <Text className="text-dim ml-auto text-xs">
            {t("diff.selected", { accepted: acceptedCount, total: entries.length })}
          </Text>
        </View>
      </View>

      <View className="flex-1 overflow-y-auto px-5 py-3 flex flex-col gap-2">
        {entries.map((entry) => (
          <EntryRow
            key={key(entry)}
            entry={entry}
            accepted={accepted[key(entry)]}
            onToggle={() => toggleEntry(entry)}
          />
        ))}
      </View>

      <View className="flex-row px-5 py-3 border-t border-rim shrink-0 flex gap-2 justify-end">
        <View className="flex flex-1 flex-col gap-2">
          {error && (
            <Paragraph className="rounded border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {error}
            </Paragraph>
          )}
        </View>
        <View className="flex-row shrink flex gap-2">
          <Button variant="ghost" size="sm" onClick={onDismiss} disabled={busy}>
            {t("diff.dismiss")}
          </Button>
          <Button variant="primary" size="sm" onClick={handleApply} disabled={busy}>
            {busy
              ? t("diff.applying")
              : t("diff.apply", {
                  accepted: acceptedCount,
                  reverted: entries.length - acceptedCount,
                })}
          </Button>
        </View>
      </View>
    </View>
  );
}
