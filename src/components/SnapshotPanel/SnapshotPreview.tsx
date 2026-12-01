import { Paragraph, View } from "@hozo/core";
import { useI18n } from "../../hooks/useI18n";
import type { DiffEntry } from "../../lib/diff";
import type { SnapshotMeta } from "../../types";
import { Button } from "../ui/Button";
import { SnapshotDiffList } from "./SnapshotDiffList";

interface SnapshotPreviewProps {
  snap: SnapshotMeta;
  diff: DiffEntry[];
  onRestore: () => void;
  onCancel: () => void;
}

export function SnapshotPreview({ snap, diff, onRestore, onCancel }: SnapshotPreviewProps) {
  const { t } = useI18n();
  return (
    <View className="shrink flex h-full min-h-0 flex-col gap-4">
      <View className="block shrink-0 min-w-0">
        <Paragraph className="text-sm font-semibold text-fg break-words">{snap.label}</Paragraph>
        <Paragraph className="text-[11px] text-dim">
          {new Date(snap.createdAt).toLocaleString()}
        </Paragraph>
      </View>

      {diff.length === 0 ? (
        <Paragraph className="text-xs text-dim py-4 text-center">
          {t("snapshot_preview.no_diff")}
        </Paragraph>
      ) : (
        <SnapshotDiffList diff={diff} />
      )}

      <View className="flex-row flex shrink-0 gap-2 border-t border-rim pt-4">
        <Button variant={diff.length === 0 ? "secondary" : "primary"} size="md" onClick={onRestore}>
          {diff.length === 0 ? t("snapshot_preview.no_changes") : t("snapshot_preview.restore")}
        </Button>
        <Button variant="ghost" size="md" onClick={onCancel}>
          {t("snapshot_preview.cancel")}
        </Button>
      </View>
    </View>
  );
}
