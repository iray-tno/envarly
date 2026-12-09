import { TextInput as HozoTextInput, Paragraph, Text, View } from "@hozo/core";
import { Form } from "@hozo/form";
import { useEffect, useRef } from "react";
import { useI18n } from "../../hooks/useI18n";
import { cn } from "../../lib/cn";
import type { SnapshotMeta } from "../../types";
import { Button } from "../ui/Button";
import { IconButton } from "../ui/IconButton";

interface Props {
  snap: SnapshotMeta;
  /** The identical snapshot that is kept when duplicates are cleaned up. */
  duplicateOf?: SnapshotMeta;
  isComparingSource: boolean;
  comparingFrom: SnapshotMeta | null;
  confirmDeleteId: string | null;
  editingId: string | null;
  editingLabel: string;
  renamingId: string | null;
  loadingPreview: boolean;
  canCompare: boolean;
  formatDate: (iso: string) => string;
  onSetEditingLabel: (label: string) => void;
  onRename: (id: string) => void;
  onCancelRename: () => void;
  onPreview: () => void;
  onStartCompare: () => void;
  onPickCompareTarget: () => void;
  onStartRename: () => void;
  onStartDelete: () => void;
  onDelete: () => void;
  onCancelDelete: () => void;
}

export function SnapshotCard({
  snap,
  duplicateOf,
  isComparingSource,
  comparingFrom,
  confirmDeleteId,
  editingId,
  editingLabel,
  renamingId,
  loadingPreview,
  canCompare,
  formatDate,
  onSetEditingLabel,
  onRename,
  onCancelRename,
  onPreview,
  onStartCompare,
  onPickCompareTarget,
  onStartRename,
  onStartDelete,
  onDelete,
  onCancelDelete,
}: Props) {
  const { t } = useI18n();
  const renameInputRef = useRef<HTMLInputElement>(null);
  const isEditing = editingId === snap.id;
  const isConfirmingDelete = confirmDeleteId === snap.id;

  useEffect(() => {
    if (!isEditing) return;
    renameInputRef.current?.focus();
    renameInputRef.current?.select();
  }, [isEditing]);

  // Escape cancels the rename. A native listener, because a compiled Hozo
  // TextInput attaches `onKeyPress` to `keypress`, which Escape never fires,
  // and takes no `onKeyDown` (iray-tno/hozo#2660).
  useEffect(() => {
    const input = renameInputRef.current;
    if (!isEditing || !input) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      onCancelRename();
    };
    input.addEventListener("keydown", onKeyDown);
    return () => input.removeEventListener("keydown", onKeyDown);
  }, [isEditing, onCancelRename]);

  return (
    <div
      data-snapshot-id={snap.id}
      className={cn(
        "flex flex-col gap-2 px-4 py-2 bg-panel border rounded",
        isComparingSource ? "border-accent/40 bg-accent/5" : "border-rim",
      )}
    >
      {isEditing ? (
        <Form className="flex flex-row items-center gap-1" onSubmit={() => onRename(snap.id)}>
          <HozoTextInput
            ref={renameInputRef}
            accessibilityLabel={t("snapshot.rename_label")}
            value={editingLabel}
            onChangeText={onSetEditingLabel}
            className="h-8 min-w-0 flex-1 rounded border border-rim bg-surface px-2 text-sm text-fg focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
          <IconButton
            aria-label={t("snapshot.save_rename")}
            icon="check"
            type="submit"
            disabled={!editingLabel.trim() || renamingId === snap.id}
            title={t("snapshot.save_rename")}
          />
          <IconButton
            aria-label={t("snapshot.cancel_rename")}
            icon="x"
            onClick={onCancelRename}
            disabled={renamingId === snap.id}
            title={t("snapshot.cancel_rename")}
          />
        </Form>
      ) : (
        <p className="text-sm font-medium leading-snug text-fg break-words" title={snap.label}>
          {snap.label}
        </p>
      )}

      <View className="block shrink">
        <Paragraph className="text-[11px] text-dim">{formatDate(snap.createdAt)}</Paragraph>
        {duplicateOf && (
          <Paragraph className="text-[11px] text-warn">
            {t("snapshot.duplicate_of", {
              label: duplicateOf.label,
              date: formatDate(duplicateOf.createdAt),
            })}
          </Paragraph>
        )}
      </View>

      {!isEditing && (
        <View className="flex-row shrink flex min-h-8 flex-wrap items-center gap-1">
          {comparingFrom ? (
            !isComparingSource && (
              <Button variant="secondary" size="xs" onClick={onPickCompareTarget}>
                {t("snapshot.compare_with")}
              </Button>
            )
          ) : isConfirmingDelete ? (
            <>
              <Text className="min-w-0 flex-1 text-xs text-danger">
                {t("snapshot.confirm_delete")}
              </Text>
              <Button variant="danger" size="xs" onClick={onDelete}>
                {t("snapshot.delete")}
              </Button>
              <Button variant="ghost" size="xs" onClick={onCancelDelete}>
                {t("snapshot.cancel")}
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" size="xs" onClick={onPreview} disabled={loadingPreview}>
                {loadingPreview ? "…" : t("snapshot.preview")}
              </Button>
              <Button
                variant="ghost"
                size="xs"
                onClick={onStartCompare}
                disabled={!canCompare}
                title={!canCompare ? t("snapshot.need_two") : undefined}
              >
                {t("snapshot.compare")}
              </Button>
              <Text className="ml-auto flex items-center gap-1">
                <IconButton
                  aria-label={t("snapshot.rename")}
                  icon="pencil"
                  onClick={onStartRename}
                  title={t("snapshot.rename")}
                />
                <IconButton
                  aria-label={t("snapshot.delete_action")}
                  icon="trash"
                  variant="danger"
                  onClick={onStartDelete}
                  title={t("snapshot.delete_action")}
                />
              </Text>
            </>
          )}
        </View>
      )}
    </div>
  );
}
