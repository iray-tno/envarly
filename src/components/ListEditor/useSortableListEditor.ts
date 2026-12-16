import { useMemo, useRef, useState } from "react";
import type { ListEntry } from "./SortableListEditor";

function moveItem<T>(items: T[], from: number, to: number): T[] {
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

interface Options {
  separator: ";" | ",";
  entries: ListEntry[];
  onEntriesChange: (entries: ListEntry[]) => void;
  onBeforeChange?: () => void;
  onBrowseEntry?: (entry: ListEntry) => Promise<string | null>;
  onBrowseNewEntry?: (currentValue: string) => Promise<string | null>;
  readOnly: boolean;
}

export function useSortableListEditor({
  separator,
  entries,
  onEntriesChange,
  onBeforeChange,
  onBrowseEntry,
  onBrowseNewEntry,
  readOnly,
}: Options) {
  const [newValue, setNewValue] = useState("");
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const dupCount = useMemo(() => {
    const seen = new Set<string>();
    let count = 0;
    for (const e of entries) {
      const key = e.value.toLowerCase().trim();
      if (key === "") continue;
      if (seen.has(key)) count++;
      else seen.add(key);
    }
    return count;
  }, [entries]);

  const handleDedup = () => {
    if (readOnly) return;
    onBeforeChange?.();
    const seen = new Set<string>();
    onEntriesChange(
      entries.filter((e) => {
        const key = e.value.toLowerCase().trim();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }),
    );
  };

  const reorder = (from: number, to: number) => {
    if (readOnly) return;
    onBeforeChange?.();
    onEntriesChange(moveItem(entries, from, to));
  };

  const removeEntry = (id: string) => {
    if (readOnly) return;
    onBeforeChange?.();
    onEntriesChange(entries.filter((e) => e.id !== id));
  };

  const editEntry = (id: string, val: string) => {
    if (readOnly) return;
    onEntriesChange(entries.map((e) => (e.id === id ? { ...e, value: val, exists: null } : e)));
  };

  const browseEntry = async (entry: ListEntry) => {
    if (readOnly || !onBrowseEntry) return;
    const selected = await onBrowseEntry(entry);
    if (selected !== null) editEntry(entry.id, selected);
  };

  const browseNewEntry = async () => {
    if (readOnly || !onBrowseNewEntry) return;
    const selected = await onBrowseNewEntry(newValue);
    if (selected !== null) addEntry(selected);
  };

  const focusEntry = (index: number) => {
    inputRefs.current[index]?.focus();
    inputRefs.current[index]?.select();
  };

  const moveEntry = (id: string, dir: -1 | 1) => {
    if (readOnly) return;
    const idx = entries.findIndex((e) => e.id === id);
    if (idx === -1) return;
    const next = idx + dir;
    if (next < 0 || next >= entries.length) return;
    reorder(idx, next);
  };

  const addEntry = (raw: string) => {
    if (readOnly) return;
    const trimmed = raw.trim();
    if (!trimmed) return;
    onBeforeChange?.();
    const parts = trimmed
      .split(separator)
      .map((s) => s.trim())
      .filter(Boolean);
    onEntriesChange([
      ...entries,
      ...parts.map((value) => ({ id: `new-${Date.now()}-${value}`, value, exists: null })),
    ]);
    setNewValue("");
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text");
    if (!text.includes(separator)) return;
    e.preventDefault();
    addEntry(text);
  };

  return {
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
  };
}
