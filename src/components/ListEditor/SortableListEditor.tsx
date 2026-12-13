import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { List, ListItem, Text, View } from "@hozo/core";
import { useI18n } from "../../hooks/useI18n";
import { cn } from "../../lib/cn";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { IconButton } from "../ui/IconButton";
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
  inputRef: (el: HTMLInputElement | null) => void;
  rowRef: (el: HTMLLIElement | null) => void;
  keyboardOffset?: number;
  readOnly: boolean;
  onRemove: () => void;
  onEdit: (val: string) => void;
  onBrowse?: () => void;
  /** Opens the entry's folder; the button shows only for entries that exist. */
  onOpen?: () => void;
  onFocusEntry: (index: number) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  reducedMotion: boolean;
}

function SortableRow({
  index,
  entry,
  inputRef,
  rowRef,
  keyboardOffset,
  readOnly,
  onRemove,
  onEdit,
  onBrowse,
  onOpen,
  onFocusEntry,
  onMoveUp,
  onMoveDown,
  reducedMotion,
}: RowProps) {
  const { t } = useI18n();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: entry.id,
    transition: reducedMotion
      ? null
      : {
          duration: 160,
          easing: "cubic-bezier(0.2, 0, 0, 1)",
        },
  });

  return (
    <li
      ref={(el) => {
        setNodeRef(el);
        rowRef(el);
      }}
      style={{
        transform:
          keyboardOffset === undefined
            ? CSS.Transform.toString(transform)
            : `translateY(${keyboardOffset}px)`,
        transition:
          keyboardOffset === undefined
            ? transition
            : keyboardOffset === 0
              ? "transform 160ms cubic-bezier(0.2, 0, 0, 1)"
              : "none",
      }}
      className={cn(
        "motion-sortable-row flex items-center border-b border-rim-subtle last:border-0 transition-colors",
        "focus-within:ring-2 focus-within:ring-accent focus-within:ring-inset",
        isDragging ? "opacity-50 bg-hover" : "bg-canvas",
        entry.exists === false && "bg-danger/5",
      )}
    >
      <button
        type="button"
        {...(readOnly ? {} : attributes)}
        {...(readOnly ? {} : listeners)}
        aria-label="Drag to reorder"
        title="Drag to reorder"
        disabled={readOnly}
        className={cn(
          "w-8 flex items-center justify-center shrink-0 self-stretch text-dim",
          readOnly ? "cursor-default opacity-40" : "cursor-grab active:cursor-grabbing",
          "select-none",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent",
        )}
      >
        <Icon name="grip" size={16} />
      </button>

      <View className="block flex-1 min-w-0 py-2 pr-2">
        <input
          ref={inputRef}
          aria-label={`Entry: ${entry.value}`}
          value={entry.value}
          onChange={(e) => onEdit(e.target.value)}
          onKeyDown={(e) => {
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
          title="Alt+↑/↓ to reorder"
          className={cn(
            "w-full bg-transparent font-mono text-[11px] text-fg focus:outline-none",
            readOnly && "cursor-default",
          )}
        />
        {entry.expanded && entry.expanded !== entry.value && (
          <Text
            className="block truncate font-mono text-[10px] text-dim"
            accessibilityLabel={`Expands to ${entry.expanded}`}
          >
            → {entry.expanded}
          </Text>
        )}
      </View>

      {entry.exists !== undefined && (
        <View className="w-6 flex flex-row items-center justify-center shrink-0 text-xs">
          {entry.exists === "unknown" && (
            <span title={t("path_editor.unknown")}>
              <Icon name="info" size={14} />
            </span>
          )}
          {entry.exists === false && (
            <span title={t("path_editor.not_found")}>
              <Icon name="x" size={14} className="text-danger" />
            </span>
          )}
          {entry.exists === true && (
            <span title={t("path_editor.exists")}>
              <Icon name="check" size={14} className="text-success" />
            </span>
          )}
        </View>
      )}

      {onOpen && (
        <View className="w-7 flex flex-row items-center justify-center shrink-0">
          {entry.exists === true && (
            <IconButton
              icon="external-link"
              aria-label={`Open ${entry.value} in File Explorer`}
              title="Open in File Explorer"
              onClick={onOpen}
            />
          )}
        </View>
      )}

      {onBrowse && (
        <View className="w-7 flex flex-row items-center justify-center shrink-0">
          <IconButton
            icon="folder"
            aria-label={`Browse folder for ${entry.value}`}
            title="Browse for folder"
            onClick={onBrowse}
          />
        </View>
      )}

      {!readOnly && (
        <View className="w-7 flex flex-row items-center justify-center shrink-0">
          <IconButton
            icon="x"
            aria-label={`Remove ${entry.value}`}
            variant="danger"
            onClick={onRemove}
          />
        </View>
      )}
    </li>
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
  addPlaceholder = "Add entry…",
}: Props) {
  const {
    newValue,
    setNewValue,
    inputRefs,
    rowRefs,
    keyboardOffsets,
    dupCount,
    reducedMotion,
    handleDedup,
    handleDragEnd,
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

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  return (
    <View className="flex flex-col shrink gap-2">
      {!readOnly && dupCount > 0 && (
        <View className="flex flex-row items-center justify-between px-2 py-2 rounded border border-warn/30 bg-warn/10 text-warn text-xs">
          <Text>
            {dupCount} duplicate {dupCount === 1 ? "entry" : "entries"}
          </Text>
          <Button variant="link" size="xs" onClick={handleDedup}>
            Remove
          </Button>
        </View>
      )}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={entries.map((e) => e.id)} strategy={verticalListSortingStrategy}>
          <List
            ordered
            accessibilityLabel="List entries"
            className="block shrink border border-rim rounded overflow-hidden"
          >
            {entries.map((entry, index) => (
              <SortableRow
                key={entry.id}
                index={index}
                entry={entry}
                inputRef={(el) => {
                  inputRefs.current[index] = el;
                }}
                rowRef={(el) => {
                  if (el) rowRefs.current.set(entry.id, el);
                  else rowRefs.current.delete(entry.id);
                }}
                keyboardOffset={keyboardOffsets.get(entry.id)}
                readOnly={readOnly}
                onRemove={() => removeEntry(entry.id)}
                onEdit={(val) => editEntry(entry.id, val)}
                onBrowse={onBrowseEntry ? () => void browseEntry(entry) : undefined}
                onOpen={onOpenEntry ? () => onOpenEntry(entry) : undefined}
                onFocusEntry={focusEntry}
                onMoveUp={() => moveEntry(entry.id, -1)}
                onMoveDown={() => moveEntry(entry.id, 1)}
                reducedMotion={reducedMotion}
              />
            ))}
            {entries.length === 0 && (
              <ListItem className="list-item shrink px-4 py-3 text-xs text-dim text-center">
                No entries
              </ListItem>
            )}
          </List>
        </SortableContext>
      </DndContext>

      {!readOnly && (
        <View className="flex flex-row shrink gap-2">
          <View className="relative flex flex-row flex-1">
            <input
              aria-label="New entry"
              className={cn(
                "h-full min-h-10 w-full px-2 py-2 bg-surface border border-rim rounded font-mono text-xs text-fg",
                onBrowseNewEntry && "pr-9",
                "placeholder:text-muted transition-colors",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-canvas focus:border-accent",
              )}
              placeholder={addPlaceholder}
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addEntry(newValue)}
              onPaste={handlePaste}
            />
            {onBrowseNewEntry && (
              <IconButton
                icon="folder"
                aria-label="Browse folder to add"
                title="Browse folder to add"
                onClick={() => void browseNewEntry()}
                className="absolute right-1.5 top-1/2 -translate-y-1/2"
              />
            )}
          </View>
          <Button variant="primary" icon="plus" onClick={() => addEntry(newValue)}>
            Add
          </Button>
        </View>
      )}
    </View>
  );
}
