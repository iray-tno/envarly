import { Paragraph, Text, View } from "@hozo/core";
import { useState } from "react";
import { useI18n } from "../../hooks/useI18n";
import { cn } from "../../lib/cn";
import type { DiffEntry } from "../../lib/diff";
import type { DeletedReference } from "../../lib/references";
import type { ApplyProgressEvent } from "../../types";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { SegmentedControl } from "../ui/SegmentedControl";
import { entryHasListValue, ValueDiff } from "../ValueDiff/ValueDiff";
import { ApplyProgress } from "./ApplyProgress";

const CRITICAL_VARS = new Set(["SYSTEMROOT", "WINDIR", "COMSPEC"]);

type ViewMode = "delta" | "full";

interface StagedModalProps {
  diff: DiffEntry[];
  busy: boolean;
  error?: string | null;
  progress: { index: number; total: number } | null;
  log: ApplyProgressEvent[];
  onApply: () => void;
  onDiscardAll: () => void;
  onClose: () => void;
  /** Deleted variables that other variables still refer to with %NAME%. */
  deletedReferences?: DeletedReference[];
  /** Variables whose apply was refused because their value had changed. */
  conflicts?: string[];
}

export function StagedModal({
  diff,
  busy,
  error,
  progress,
  log,
  onApply,
  onDiscardAll,
  onClose,
  deletedReferences = [],
  conflicts = [],
}: StagedModalProps) {
  const { t } = useI18n();
  const [viewMode, setViewMode] = useState<ViewMode>("delta");

  const criticalChanges = diff.filter((e) => CRITICAL_VARS.has(e.name.toUpperCase()));
  const hasListValues = diff.some(entryHasListValue);

  const byKind = {
    added: diff.filter((e) => e.kind === "added"),
    removed: diff.filter((e) => e.kind === "removed"),
    changed: diff.filter((e) => e.kind === "changed"),
  };

  return (
    <View className="shrink flex flex-col h-full overflow-hidden">
      {conflicts.length > 0 && (
        <View
          role="alert"
          testID="staged-conflicts"
          className="flex-row flex gap-2 px-6 py-3 bg-warn/10 border-b border-warn/30 shrink-0 text-warn"
        >
          <Icon name="warning" size={16} className="mt-0.5" />
          <View className="block shrink">
            <Paragraph className="text-xs font-semibold mb-1">
              {t("staged.conflict", { count: conflicts.length })}
            </Paragraph>
            <Paragraph className="text-xs">
              {t("staged.conflict_detail", { vars: conflicts.join(", ") })}
            </Paragraph>
          </View>
        </View>
      )}

      {criticalChanges.length > 0 && (
        <View className="flex-row flex gap-2 px-6 py-3 bg-danger/10 border-b border-danger/30 shrink-0 text-danger">
          <Icon name="warning" size={16} className="mt-0.5" />
          <View className="block shrink">
            <Paragraph className="text-xs font-semibold mb-1">
              {t("staged.critical", { count: criticalChanges.length })}
            </Paragraph>
            <Paragraph className="text-xs">
              {t("staged.critical_detail", {
                count: criticalChanges.length,
                vars: criticalChanges.map((e) => e.name).join(", "),
              })}
            </Paragraph>
          </View>
        </View>
      )}

      {deletedReferences.length > 0 && (
        <View
          testID="staged-deleted-references"
          className="flex-row flex gap-2 px-6 py-3 bg-warn/10 border-b border-warn/30 shrink-0 text-warn"
        >
          <Icon name="warning" size={16} className="mt-0.5" />
          <View className="block shrink">
            <Paragraph className="text-xs font-semibold mb-1">
              {t("staged.references_title", { count: deletedReferences.length })}
            </Paragraph>
            {deletedReferences.map((ref) => (
              <Paragraph key={`${ref.scope}:${ref.name}`} className="text-xs">
                {t("staged.references_item", {
                  name: ref.name,
                  scope: ref.scope,
                  referrers: ref.referrers.map((v) => `${v.name} (${v.scope})`).join(", "),
                })}{" "}
                {ref.fallback.kind === "scope"
                  ? t("staged.references_fallback_scope", {
                      name: ref.name,
                      scope: ref.fallback.scope,
                    })
                  : ref.fallback.kind === "windows"
                    ? t("staged.references_fallback_windows", { name: ref.name })
                    : t("staged.references_unresolved", { name: ref.name })}
              </Paragraph>
            ))}
          </View>
        </View>
      )}

      <View className="block px-6 py-4 border-b border-rim shrink-0">
        <Paragraph className="text-xs text-muted mb-3">{t("staged.broadcast")}</Paragraph>
        <View className="flex-row shrink flex items-center justify-between">
          <View className="flex-row shrink flex gap-3 text-xs">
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
          {hasListValues && (
            <SegmentedControl
              aria-label={t("staged.view_mode")}
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: "delta", label: t("staged.view_delta") },
                { value: "full", label: t("staged.view_full") },
              ]}
            />
          )}
        </View>
      </View>

      <View className="flex-1 overflow-y-auto px-6 py-4 flex flex-col gap-2">
        {diff.map((entry) => {
          const key = `${entry.scope}:${entry.name}`;
          return (
            <View
              key={key}
              className={cn(
                "block shrink",
                "rounded border px-3 py-2 text-xs",
                entry.kind === "added" && "border-success/30 bg-success/5 text-success",
                entry.kind === "removed" && "border-danger/30 bg-danger/5 text-danger",
                entry.kind === "changed" && "border-warn/30 bg-warn/5 text-warn",
              )}
            >
              <View className="flex-row shrink flex items-center gap-2 mb-1">
                <Text className="font-mono font-semibold text-fg">{entry.name}</Text>
                <Text className="text-[10px]">{entry.scope}</Text>
                <Text className="ml-auto text-[10px] font-semibold uppercase tracking-wide">
                  {t(`staged.kind_${entry.kind}`)}
                </Text>
              </View>

              <ValueDiff entry={entry} mode={viewMode === "delta" ? "changes" : "all"} />
            </View>
          );
        })}
      </View>

      <View className="px-6 py-4 border-t border-rim shrink-0 flex flex-col gap-3">
        {busy && <ApplyProgress progress={progress} log={log} />}
        {error && (
          <Paragraph className="rounded border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
            {error}
          </Paragraph>
        )}
        <View className="flex-row shrink flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="md"
            onClick={() => {
              onDiscardAll();
              onClose();
            }}
            disabled={busy}
            className="text-danger"
          >
            {t("header.discard_all")}
          </Button>
          <View className="flex-row shrink flex gap-2">
            <Button variant="ghost" size="md" onClick={onClose} disabled={busy}>
              {t("staged.cancel")}
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={(event) => {
                // The second click of a double-click must not confirm a
                // conflict that the first one has only just brought up.
                if (event.detail < 2) onApply();
              }}
              disabled={busy}
            >
              {busy ? t("staged.applying") : t("staged.apply", { count: diff.length })}
            </Button>
          </View>
        </View>
      </View>
    </View>
  );
}
