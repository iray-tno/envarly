import { useEffect, useState } from "react";
import { useI18n } from "../../hooks/useI18n";
import type { ListEntry } from "./SortableListEditor";
import { SortableListEditor } from "./SortableListEditor";

interface Props {
  separator: ";" | ",";
  rawValue: string;
  onChange: (newValue: string) => void;
  readOnly?: boolean;
}

export function ListEditor({ separator, rawValue, onChange, readOnly = false }: Props) {
  const { t } = useI18n();
  const [entries, setEntries] = useState<ListEntry[]>([]);

  useEffect(() => {
    setEntries((prev) => {
      const current = prev.map((e) => e.value).join(separator);
      if (current === rawValue) return prev;
      const parts = rawValue.split(separator).filter((p) => p.trim().length > 0);
      return parts.map((value, i) => ({ id: `${i}-${value}`, value }));
    });
  }, [rawValue, separator]);

  const handleEntriesChange = (next: ListEntry[]) => {
    setEntries(next);
    onChange(next.map((e) => e.value).join(separator));
  };

  return (
    <SortableListEditor
      separator={separator}
      entries={entries}
      onEntriesChange={handleEntriesChange}
      readOnly={readOnly}
      addPlaceholder={t(separator === "," ? "list_editor.add_entry" : "list_editor.add_path")}
    />
  );
}
