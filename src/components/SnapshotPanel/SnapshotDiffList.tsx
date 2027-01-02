import { ScrollView, Text, View } from "@hozo/core";
import { useI18n } from "../../hooks/useI18n";
import { cn } from "../../lib/cn";
import type { DiffEntry } from "../../lib/diff";
import { RevealToggle, SecretBadge, useEntrySecret } from "../ValueDiff/EntrySecret";
import { ValueDiff } from "../ValueDiff/ValueDiff";

const KIND_SIGN = { added: "+", removed: "−", changed: "~" } as const;

const KIND_CARD = {
  added: "border-success/30 bg-success/5",
  removed: "border-danger/30 bg-danger/5",
  changed: "border-warn/30 bg-warn/5",
} as const;

const KIND_TEXT = { added: "text-success", removed: "text-danger", changed: "text-warn" } as const;

function SnapshotDiffCard({ entry }: { entry: DiffEntry }) {
  const { secret, revealed, masked, toggle } = useEntrySecret(entry);

  return (
    <View
      className={cn("flex flex-col shrink-0 gap-1 rounded border px-3 py-2", KIND_CARD[entry.kind])}
    >
      <View className="flex flex-row shrink items-center gap-2 text-xs">
        <Text className={cn("w-3 font-mono font-bold shrink-0", KIND_TEXT[entry.kind])}>
          {KIND_SIGN[entry.kind]}
        </Text>
        <Text className="min-w-0 font-mono font-semibold text-fg break-all">{entry.name}</Text>
        {secret && <SecretBadge secret={secret} />}
        <Text className="ml-auto shrink-0 text-[10px] text-muted">{entry.scope}</Text>
        {secret && <RevealToggle revealed={revealed} onToggle={toggle} />}
      </View>
      <ValueDiff entry={entry} masked={masked} />
    </View>
  );
}

/**
 * The differences between two environments, one card per variable. Values
 * wrap instead of running off to the side, and `;`-separated lists show as
 * an ordered entry diff, so a long PATH reads top to bottom.
 */
export function SnapshotDiffList({ diff }: { diff: DiffEntry[] }) {
  const { t } = useI18n();
  const added = diff.filter((e) => e.kind === "added").length;
  const removed = diff.filter((e) => e.kind === "removed").length;
  const changed = diff.filter((e) => e.kind === "changed").length;

  return (
    <View className="flex min-h-0 flex-1 flex-col gap-2">
      <View className="flex flex-row shrink-0 gap-3 text-xs">
        {added > 0 && <Text className="text-success">{t("staged.added", { count: added })}</Text>}
        {removed > 0 && (
          <Text className="text-danger">{t("staged.removed", { count: removed })}</Text>
        )}
        {changed > 0 && (
          <Text className="text-warn">{t("staged.changed", { count: changed })}</Text>
        )}
      </View>

      <ScrollView
        testID="snapshot-diff-scroll"
        role="region"
        accessibilityLabel={t("snapshot.differences")}
        // Scrollable content must be keyboard reachable.
        tabIndex={0}
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overflow-x-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        {diff.map((entry) => (
          <SnapshotDiffCard key={`${entry.scope}:${entry.name}`} entry={entry} />
        ))}
      </ScrollView>
    </View>
  );
}
