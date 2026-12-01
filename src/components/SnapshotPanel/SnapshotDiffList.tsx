import { Text, View } from "@hozo/core";
import { useState } from "react";
import { cn } from "../../lib/cn";
import type { DiffEntry } from "../../lib/diff";
import { resolveSecret } from "../../lib/secrets";
import { Icon } from "../ui/Icon";
import { entryValues, ValueDiff } from "../ValueDiff/ValueDiff";

const KIND_SIGN = { added: "+", removed: "−", changed: "~" } as const;

const KIND_CARD = {
  added: "border-success/30 bg-success/5",
  removed: "border-danger/30 bg-danger/5",
  changed: "border-warn/30 bg-warn/5",
} as const;

const KIND_TEXT = { added: "text-success", removed: "text-danger", changed: "text-warn" } as const;

function SnapshotDiffCard({ entry }: { entry: DiffEntry }) {
  const { oldValue, newValue } = entryValues(entry);
  const secret = resolveSecret(entry.name, newValue || oldValue);
  const [revealed, setRevealed] = useState(false);

  return (
    <View
      className={cn("flex flex-col shrink-0 gap-1 rounded border px-3 py-2", KIND_CARD[entry.kind])}
    >
      <View className="flex flex-row shrink items-center gap-2 text-xs">
        <Text className={cn("w-3 font-mono font-bold shrink-0", KIND_TEXT[entry.kind])}>
          {KIND_SIGN[entry.kind]}
        </Text>
        <Text className="min-w-0 font-mono font-semibold text-fg break-all">{entry.name}</Text>
        {secret && (
          <Text className="inline-flex shrink-0 items-center gap-1 text-[9px] font-medium text-warn">
            <Icon name="warning" size={12} />
            {secret.service}
          </Text>
        )}
        <Text className="ml-auto shrink-0 text-[10px] text-muted">{entry.scope}</Text>
        {secret && (
          <button
            type="button"
            onClick={() => setRevealed((r) => !r)}
            className="shrink-0 text-[10px] text-dim hover:text-muted transition-colors"
          >
            {revealed ? "hide" : "show"}
          </button>
        )}
      </View>
      <ValueDiff entry={entry} masked={Boolean(secret) && !revealed} />
    </View>
  );
}

/**
 * The differences between two environments, one card per variable. Values
 * wrap instead of running off to the side, and `;`-separated lists show as
 * an ordered entry diff, so a long PATH reads top to bottom.
 */
export function SnapshotDiffList({ diff }: { diff: DiffEntry[] }) {
  const added = diff.filter((e) => e.kind === "added").length;
  const removed = diff.filter((e) => e.kind === "removed").length;
  const changed = diff.filter((e) => e.kind === "changed").length;

  return (
    <View className="flex min-h-0 flex-1 flex-col gap-2">
      <View className="flex flex-row shrink-0 gap-3 text-xs">
        {added > 0 && <Text className="text-success">+{added} added</Text>}
        {removed > 0 && <Text className="text-danger">−{removed} removed</Text>}
        {changed > 0 && <Text className="text-warn">~{changed} changed</Text>}
      </View>

      <section
        data-testid="snapshot-diff-scroll"
        aria-label="Snapshot differences"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: Scrollable content must be keyboard reachable.
        tabIndex={0}
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overflow-x-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        {diff.map((entry) => (
          <SnapshotDiffCard key={`${entry.scope}:${entry.name}`} entry={entry} />
        ))}
      </section>
    </View>
  );
}
