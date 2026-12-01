import { Paragraph, View } from "@hozo/core";
import { useI18n } from "../../hooks/useI18n";
import type { DiffEntry } from "../../lib/diff";
import type { SnapshotMeta } from "../../types";
import { SnapshotDiffList } from "./SnapshotDiffList";

interface SnapshotCompareProps {
  from: SnapshotMeta;
  to: SnapshotMeta;
  diff: DiffEntry[];
}

export function SnapshotCompare({ from, to, diff }: SnapshotCompareProps) {
  const { t } = useI18n();
  return (
    <View className="shrink flex h-full min-h-0 flex-col gap-4">
      <View className="block shrink-0 min-w-0">
        <Paragraph className="text-[10px] text-dim uppercase tracking-wide mb-0.5">
          {t("snapshot_compare.heading")}
        </Paragraph>
        <Paragraph className="text-sm font-semibold text-fg break-words">{from.label}</Paragraph>
        <Paragraph className="text-[11px] text-dim break-words">
          {t("snapshot_compare.to_label", { label: to.label })}
        </Paragraph>
      </View>

      {diff.length === 0 ? (
        <Paragraph className="text-xs text-dim py-4 text-center">
          {t("snapshot_compare.no_diff")}
        </Paragraph>
      ) : (
        <SnapshotDiffList diff={diff} />
      )}
    </View>
  );
}
