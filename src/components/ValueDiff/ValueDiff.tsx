import { Paragraph, Text, View } from "@hozo/core";
import { useI18n } from "../../hooks/useI18n";
import { cn } from "../../lib/cn";
import type { DiffEntry } from "../../lib/diff";
import { registryKindLabel } from "../../lib/envValueKind";
import {
  collapseUnchanged,
  diffList,
  isList,
  type ListDiffRow,
  splitList,
} from "../../lib/listDiff";

/** Unchanged entries kept next to each change when only changes are shown. */
const CONTEXT_LINES = 2;

const LINE_CLASS = {
  same: "text-muted",
  added: "text-success",
  removed: "text-danger line-through",
} as const;

const LINE_SIGN = { same: " ", added: "+", removed: "−" } as const;

export function entryValues(entry: DiffEntry): { oldValue: string; newValue: string } {
  if (entry.kind === "changed") return { oldValue: entry.oldValue, newValue: entry.newValue };
  if (entry.kind === "added") return { oldValue: "", newValue: entry.value };
  return { oldValue: entry.value, newValue: "" };
}

export function entryHasListValue(entry: DiffEntry): boolean {
  const { oldValue, newValue } = entryValues(entry);
  return isList(oldValue) || isList(newValue);
}

interface ValueDiffProps {
  entry: DiffEntry;
  /**
   * For a `;`-separated value: "changes" folds unchanged entries away from
   * the edits, "all" lists every entry.
   */
  mode?: "changes" | "all";
  /** Hide the values themselves (a secret not revealed): only what changed shows. */
  masked?: boolean;
}

const MASK = "••••••••";

/**
 * The value side of one variable's change. A `;`-separated list (PATH and
 * the like) is diffed entry by entry, in order; any other value shows its old
 * and new text.
 */
export function ValueDiff({ entry, mode = "changes", masked = false }: ValueDiffProps) {
  const values = entryValues(entry);
  const oldValue = masked && values.oldValue ? MASK : values.oldValue;
  const newValue = masked && values.newValue ? MASK : values.newValue;
  const kindChanged = entry.kind === "changed" && entry.oldValueKind !== entry.newValueKind;

  const lines =
    isList(oldValue) || isList(newValue)
      ? diffList(splitList(oldValue), splitList(newValue))
      : null;
  // A list whose entries all survive in order changed only its separators or
  // spacing: the raw text is what shows that.
  const listChanged = lines?.some((line) => line.kind !== "same") ?? false;

  return (
    <View className="flex flex-col shrink gap-1">
      {kindChanged && (
        <Paragraph className="font-mono text-[10px] text-muted">
          {registryKindLabel(entry.oldValueKind)} → {registryKindLabel(entry.newValueKind)}
        </Paragraph>
      )}
      {lines && listChanged ? (
        <View className="flex flex-col shrink gap-1 max-h-48 overflow-y-auto">
          {(mode === "changes" ? collapseUnchanged(lines, CONTEXT_LINES) : lines).map((row) => (
            <DiffLine key={row.key} row={row} />
          ))}
        </View>
      ) : (
        <>
          {oldValue && (
            <Paragraph className="font-mono text-[11px] text-danger line-through break-all">
              {oldValue}
            </Paragraph>
          )}
          {newValue && (
            <Paragraph className="font-mono text-[11px] text-success break-all">
              {newValue}
            </Paragraph>
          )}
        </>
      )}
    </View>
  );
}

function DiffLine({ row }: { row: ListDiffRow }) {
  const { t } = useI18n();
  if (row.kind === "collapsed") {
    return (
      <Paragraph className="font-mono text-[11px] text-dim">
        <Text className="select-none mr-1">⋯</Text>
        {t("value_diff.unchanged_entries", { count: row.count })}
      </Paragraph>
    );
  }
  return (
    <Paragraph className={cn("font-mono text-[11px] break-all", LINE_CLASS[row.kind])}>
      <Text className="select-none mr-1">{LINE_SIGN[row.kind]}</Text>
      {row.entry}
    </Paragraph>
  );
}
