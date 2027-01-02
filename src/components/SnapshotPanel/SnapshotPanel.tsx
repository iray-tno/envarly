import { Heading, List, ListItem, Paragraph, Text, View } from "@hozo/core";
import { useI18n } from "../../hooks/useI18n";
import { cn } from "../../lib/cn";
import type { EnvSnapshot } from "../../types";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { TextInput } from "../ui/TextInput";
import { SnapshotCard } from "./SnapshotCard";
import { SnapshotCompare } from "./SnapshotCompare";
import { SnapshotPreview } from "./SnapshotPreview";
import { useSnapshotPanel } from "./useSnapshotPanel";

interface Props {
  onStageSnapshot: (snap: EnvSnapshot) => void;
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export function SnapshotPanel({ onStageSnapshot }: Props) {
  const { t } = useI18n();
  const {
    snapshots,
    label,
    setLabel,
    busy,
    status,
    previewing,
    previewDiff,
    loadingPreview,
    confirmDeleteId,
    setConfirmDeleteId,
    editingId,
    setEditingId,
    editingLabel,
    setEditingLabel,
    renamingId,
    comparingFrom,
    compareResult,
    duplicates,
    confirmingCleanup,
    setConfirmingCleanup,
    cleaning,
    handleCleanDuplicates,
    handleCreate,
    handlePreview,
    closePreview,
    handleRestore,
    handleDelete,
    handleStartRename,
    handleCancelRename,
    handleRename,
    handleStartCompare,
    handlePickCompareTarget,
    handleCancelCompare,
  } = useSnapshotPanel(onStageSnapshot);

  return (
    <>
      {/* mr-2 (with no explicit width, so it shrinks to absorb the margin) gives the
          scrollbar the same breathing room from the edge as the sidebar's list. */}
      <View
        testID="snapshot-panel-scroll"
        className="shrink h-full min-h-0 mr-2 px-5 py-5 flex flex-col gap-4 overflow-y-auto"
      >
        <View className="block shrink">
          <Heading level={2} className="text-sm font-semibold text-fg mb-1">
            {t("snapshot.title")}
          </Heading>
          <Paragraph className="text-xs text-muted">{t("snapshot.description")}</Paragraph>
        </View>

        <View className="flex-row shrink flex gap-2">
          <View className="block flex-1 min-w-0">
            <TextInput
              label={t("snapshot.new_label")}
              labelHidden
              placeholder={t("snapshot.label_placeholder")}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              className="w-full"
            />
          </View>
          <Button
            variant="primary"
            size="sm"
            onClick={handleCreate}
            disabled={busy}
            // border-transparent matches TextInput's 1px border so both controls share the same height
            className="shrink-0 whitespace-nowrap border border-transparent"
          >
            {busy && !previewing ? t("snapshot.saving") : t("snapshot.save")}
          </Button>
        </View>

        {status && (
          <Paragraph
            className={cn("text-xs", status.kind === "error" ? "text-danger" : "text-success")}
          >
            {status.message}
          </Paragraph>
        )}

        <View className="shrink flex flex-col gap-2">
          {comparingFrom && (
            <View className="flex-row shrink flex items-center justify-between px-2 py-2 rounded border border-accent/30 bg-accent/10 text-accent text-xs">
              <Text>{t("snapshot.comparing_hint", { label: comparingFrom.label })}</Text>
              <Button variant="link" size="xs" onClick={handleCancelCompare}>
                {t("snapshot.cancel")}
              </Button>
            </View>
          )}
          {duplicates.size > 0 && !comparingFrom && (
            <View
              testID="snapshot-duplicates"
              className="shrink flex flex-col gap-2 px-3 py-2 rounded border border-warn/30 bg-warn/5 text-xs"
            >
              {confirmingCleanup ? (
                <>
                  <Paragraph className="text-fg">
                    {t("snapshot.confirm_clean", { count: duplicates.size })}
                  </Paragraph>
                  <List className="block shrink flex flex-col gap-1 text-muted">
                    {snapshots
                      .filter((snap) => duplicates.has(snap.id))
                      .map((snap) => (
                        <ListItem key={snap.id} className="list-item shrink break-words">
                          {snap.label} ({formatDate(snap.createdAt)})
                        </ListItem>
                      ))}
                  </List>
                  <View className="flex-row shrink flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => setConfirmingCleanup(false)}
                      disabled={cleaning}
                    >
                      {t("snapshot.cancel")}
                    </Button>
                    <Button
                      variant="danger"
                      size="xs"
                      onClick={() => void handleCleanDuplicates()}
                      disabled={cleaning}
                    >
                      {t("snapshot.delete")}
                    </Button>
                  </View>
                </>
              ) : (
                <View className="flex-row shrink flex items-center justify-between gap-2">
                  <Text className="min-w-0 text-warn">
                    {t("snapshot.duplicates_found", { count: duplicates.size })}
                  </Text>
                  <Button
                    variant="secondary"
                    size="xs"
                    className="shrink-0"
                    onClick={() => setConfirmingCleanup(true)}
                  >
                    {t("snapshot.clean_duplicates")}
                  </Button>
                </View>
              )}
            </View>
          )}
          {snapshots.length === 0 && (
            <Paragraph className="text-center text-dim text-xs py-6">
              {t("snapshot.no_snapshots")}
            </Paragraph>
          )}
          {snapshots.map((s) => (
            <SnapshotCard
              key={s.id}
              snap={s}
              duplicateOf={duplicates.get(s.id)}
              isComparingSource={comparingFrom?.id === s.id}
              comparingFrom={comparingFrom}
              confirmDeleteId={confirmDeleteId}
              editingId={editingId}
              editingLabel={editingLabel}
              renamingId={renamingId}
              loadingPreview={loadingPreview}
              canCompare={snapshots.length >= 2}
              formatDate={formatDate}
              onSetEditingLabel={setEditingLabel}
              onRename={handleRename}
              onCancelRename={handleCancelRename}
              onPreview={() => handlePreview(s)}
              onStartCompare={() => handleStartCompare(s)}
              onPickCompareTarget={() => handlePickCompareTarget(s)}
              onStartRename={() => handleStartRename(s)}
              onStartDelete={() => {
                setEditingId(null);
                setConfirmDeleteId(s.id);
              }}
              onDelete={() => handleDelete(s.id)}
              onCancelDelete={() => setConfirmDeleteId(null)}
            />
          ))}
        </View>
      </View>

      <Modal
        open={previewing !== null}
        onClose={closePreview}
        title={t("snapshot_preview.title")}
        size="xl"
        flex
      >
        {previewing && (
          <View className="block flex-1 min-h-0 px-6 py-5">
            <SnapshotPreview
              snap={previewing}
              diff={previewDiff}
              onRestore={handleRestore}
              onCancel={closePreview}
            />
          </View>
        )}
      </Modal>

      <Modal
        open={compareResult !== null}
        onClose={handleCancelCompare}
        title={t("snapshot_compare.title")}
        size="xl"
        flex
      >
        {compareResult && (
          <View className="block flex-1 min-h-0 px-6 py-5">
            <SnapshotCompare
              from={compareResult.from}
              to={compareResult.to}
              diff={compareResult.diff}
            />
          </View>
        )}
      </Modal>
    </>
  );
}
