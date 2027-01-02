import { TextInput as HozoTextInput, Text, View } from "@hozo/core";
import { SortableHandle, SortableList } from "@hozo/patterns";
import type { Ref } from "react";
import { useI18n } from "../../hooks/useI18n";
import { cn } from "../../lib/cn";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { IconButton } from "../ui/IconButton";
import { Tooltip } from "../ui/Tooltip";
import { useSortableListEditor } from "./useSortableListEditor";

export interface ListEntry {
  id: string;
  value: string;
  /** Optional: true = exists on disk, false = missing, unknown = check failed, null/undefined = unchecked */
  exists?: boolean | "unknown" | null;
  /** Expanded target the disk status belongs to, which may change independently of the entry. */
  checkedPath?: string;
  /** Optional: the entry with %VAR% references expanded, when that differs from the value. */
  expanded?: string | null;
}

interface RowProps {
  index: number;
  entry: ListEntry;
  dragging: boolean;
  inputRef: (el: HTMLInputElement | null) => void;
  readOnly: boolean;
  onRemove: () => void;
  onEdit: (val: string) => void;
  onBrowse?: () => void;
  /** Opens the entry's folder; the button shows only for entries that exist. */
  onOpen?: () => void;
  onFocusEntry: (index: number) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

function DiskStatus({
  label,
  icon,
  className,
}: {
  label: string;
  icon: "info" | "x" | "check";
  className?: string;
}) {
  return (
    <Tooltip content={label}>
      <Text className="inline-flex">
        <Icon name={icon} size={14} className={className} />
        <Text className="sr-only">{label}</Text>
      </Text>
    </Tooltip>
  );
}

function EntryRow({
  index,
  entry,
  dragging,
  inputRef,
  readOnly,
  onRemove,
  onEdit,
  onBrowse,
  onOpen,
  onFocusEntry,
  onMoveUp,
  onMoveDown,
}: RowProps) {
  const { t } = useI18n();

  return (
    <View
      className={cn(
        "flex flex-row items-center transition-colors",
        "focus-within:ring-2 focus-within:ring-accent focus-within:ring-inset",
        dragging ? "opacity-50 bg-hover" : "bg-canvas",
        entry.exists === false && "bg-danger/5",
      )}
    >
      <SortableHandle
        accessibilityLabel={t("list_editor.reorder", { entry: entry.value })}
        className={cn(
          "w-8 flex items-center justify-center shrink-0 self-stretch text-dim",
          "disabled:opacity-40",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent",
        )}
      >
        <Icon name="grip" size={16} />
      </SortableHandle>

      <View className="block flex-1 min-w-0 py-2 pr-2">
        <HozoTextInput
          ref={inputRef as Ref<HTMLInputElement | HTMLTextAreaElement>}
          accessibilityLabel={t("list_editor.entry", { entry: entry.value })}
          value={entry.value}
          onChangeText={onEdit}
          onKeyPress={(e) => {
            if (readOnly) return;
            if (e.altKey && e.key === "ArrowUp") {
              e.preventDefault();
              onMoveUp();
              return;
            }
            if (e.altKey && e.key === "ArrowDown") {
              e.preventDefault();
              onMoveDown();
              return;
            }
            if (!e.altKey && e.key === "ArrowUp") {
              e.preventDefault();
              onFocusEntry(index - 1);
            }
            if (!e.altKey && e.key === "ArrowDown") {
              e.preventDefault();
              onFocusEntry(index + 1);
            }
          }}
          readOnly={readOnly}
          spellCheck={false}
          title={t("list_editor.reorder_hint")}
          className={cn(
            "w-full bg-transparent font-mono text-[11px] text-fg focus:outline-none",
            readOnly && "cursor-default",
          )}
        />
        {entry.expanded && entry.expanded !== entry.value && (
          <Text className="block truncate font-mono text-[10px] text-dim">
            <Text aria-hidden>→ {entry.expanded}</Text>
            <Text className="sr-only">
              {t("list_editor.expands_to", { value: entry.expanded })}
            </Text>
          </Text>
        )}
      </View>

      {entry.exists !== undefined && (
        <View className="w-6 flex flex-row items-center justify-center shrink-0 text-xs">
          {entry.exists === "unknown" && (
            <DiskStatus label={t("path_editor.unknown")} icon="info" />
          )}
          {entry.exists === false && (
            <DiskStatus label={t("path_editor.not_found")} icon="x" className="text-danger" />
          )}
          {entry.exists === true && (
            <DiskStatus label={t("path_editor.exists")} icon="check" className="text-success" />
          )}
        </View>
      )}

      {onOpen && (
        <View className="w-7 flex flex-row items-center justify-center shrink-0">
          {entry.exists === true && (
            <IconButton
              icon="external-link"
              aria-label={t("list_editor.open_entry", { entry: entry.value })}
              title={t("list_editor.open")}
              onClick={onOpen}
            />
          )}
        </View>
      )}

      {onBrowse && (
        <View className="w-7 flex flex-row items-center justify-center shrink-0">
          <IconButton
            icon="folder"
            aria-label={t("list_editor.browse_entry", { entry: entry.value })}
            title={t("list_editor.browse")}
            onClick={onBrowse}
          />
        </View>
      )}

      {!readOnly && (
        <View className="w-7 flex flex-row items-center justify-center shrink-0">
          <IconButton
            icon="x"
            aria-label={t("list_editor.remove_entry", { entry: entry.value })}
            variant="danger"
            onClick={onRemove}
          />
        </View>
      )}
    </View>
  );
}

interface Props {
  separator: ";" | ",";
  entries: ListEntry[];
  onEntriesChange: (entries: ListEntry[]) => void;
  /** Called before structural changes (drag, remove, add) so callers can snapshot state. */
  onBeforeChange?: () => void;
  onBrowseEntry?: (entry: ListEntry) => Promise<string | null>;
  /** Opens an existing entry's folder in File Explorer. */
  onOpenEntry?: (entry: ListEntry) => void;
  onBrowseNewEntry?: (currentValue: string) => Promise<string | null>;
  readOnly?: boolean;
  addPlaceholder?: string;
}

export function SortableListEditor({
  separator,
  entries,
  onEntriesChange,
  onBeforeChange,
  onBrowseEntry,
  onOpenEntry,
  onBrowseNewEntry,
  readOnly = false,
  addPlaceholder,
}: Props) {
  const { t } = useI18n();
  const {
    newValue,
    setNewValue,
    inputRefs,
    dupCount,
    handleDedup,
    reorder,
    removeEntry,
    editEntry,
    browseEntry,
    browseNewEntry,
    focusEntry,
    moveEntry,
    addEntry,
    handlePaste,
  } = useSortableListEditor({
    separator,
    entries,
    onEntriesChange,
    onBeforeChange,
    onBrowseEntry,
    onBrowseNewEntry,
    readOnly,
  });

  return (
    <View className="flex flex-col shrink gap-2">
      {!readOnly && dupCount > 0 && (
        <View className="flex flex-row items-center justify-between px-2 py-2 rounded border border-warn/30 bg-warn/10 text-warn text-xs">
          <Text>{t("list_editor.duplicates", { count: dupCount })}</Text>
          <Button variant="link" size="xs" onClick={handleDedup}>
            {t("list_editor.remove")}
          </Button>
        </View>
      )}
      {entries.length === 0 ? (
        <Text className="block border border-rim rounded px-4 py-3 text-xs text-dim text-center">
          {t("list_editor.empty")}
        </Text>
      ) : (
        <SortableList
          items={entries}
          keyExtractor={(entry) => entry.id}
          itemLabel={(entry) => entry.value}
          accessibilityLabel={t("list_editor.list")}
          ordered
          disabled={readOnly}
          onReorder={({ from, to }) => reorder(from, to)}
          className="border border-rim rounded overflow-hidden"
          itemClassName="border-b border-rim-subtle last:border-0"
          renderItem={({ item: entry, index, dragging }) => (
            <EntryRow
              index={index}
              entry={entry}
              dragging={dragging}
              inputRef={(el) => {
                inputRefs.current[index] = el;
              }}
              readOnly={readOnly}
              onRemove={() => removeEntry(entry.id)}
              onEdit={(val) => editEntry(entry.id, val)}
              onBrowse={onBrowseEntry ? () => void browseEntry(entry) : undefined}
              onOpen={onOpenEntry ? () => onOpenEntry(entry) : undefined}
              onFocusEntry={focusEntry}
              onMoveUp={() => moveEntry(entry.id, -1)}
              onMoveDown={() => moveEntry(entry.id, 1)}
            />
          )}
        />
      )}

      {!readOnly && (
        <View className="flex flex-row shrink gap-2">
          <View className="relative flex flex-row flex-1">
            <HozoTextInput
              accessibilityLabel={t("list_editor.new_entry")}
              className={cn(
                "h-full min-h-10 w-full px-2 py-2 bg-surface border border-rim rounded font-mono text-xs text-fg",
                onBrowseNewEntry && "pr-9",
                "placeholder:text-muted transition-colors",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-canvas focus:border-accent",
              )}
              placeholder={addPlaceholder ?? t("list_editor.add_entry")}
              value={newValue}
              onChangeText={setNewValue}
              onKeyPress={(e) => e.key === "Enter" && addEntry(newValue)}
              onPaste={handlePaste}
            />
            {onBrowseNewEntry && (
              <IconButton
                icon="folder"
                aria-label={t("list_editor.browse_new")}
                title={t("list_editor.browse_new")}
                onClick={() => void browseNewEntry()}
                className="absolute right-1.5 top-1/2 -translate-y-1/2"
              />
            )}
          </View>
          <Button variant="primary" icon="plus" onClick={() => addEntry(newValue)}>
            {t("list_editor.add")}
          </Button>
        </View>
      )}
    </View>
  );
}
