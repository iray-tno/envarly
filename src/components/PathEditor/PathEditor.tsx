import { View } from "@hozo/core";
import { open } from "@tauri-apps/plugin-dialog";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../api";
import { useI18n } from "../../hooks/useI18n";
import { expandWithVars } from "../../lib/expand";
import { lintPathValue } from "../../lib/lint";
import type { EnvVar } from "../../types";
import type { ListEntry } from "../ListEditor/SortableListEditor";
import { SortableListEditor } from "../ListEditor/SortableListEditor";

export type PathEntry = ListEntry;

/**
 * Marks entries with the existence results for `paths`, matching by value.
 * The list can change while a check is in flight (applying a change briefly
 * shows the old value, then the reloaded one), so matching by position would
 * pin a result on the wrong row. Entries the check did not cover stay
 * unchecked and get checked next.
 */
export function applyValidation(
  entries: ListEntry[],
  paths: string[],
  results: (boolean | null)[],
  targets: string[] = paths,
): ListEntry[] {
  const byPath = new Map(
    paths.map((path, i) => [
      path,
      { exists: results[i] ?? ("unknown" as const), checkedPath: targets[i] },
    ]),
  );
  return entries.map((e) => (byPath.has(e.value) ? { ...e, ...byPath.get(e.value) } : e));
}

interface Props {
  rawValue: string;
  onChange: (newValue: string) => void;
  readOnly?: boolean;
  /** When provided, enables lint warnings for unresolvable %VAR% references. */
  allVars?: EnvVar[];
  /** Skip filesystem existence checks (e.g. for PATHEXT whose entries are extensions, not paths). */
  skipPathValidation?: boolean;
  /** Show folder picker buttons for entries. Disable for path-like lists that are not folders. */
  allowFolderBrowse?: boolean;
  /** Called before structural changes (drag, add, remove) so parent can snapshot state for undo. */
  onBeforeReorder?: () => void;
}

export function PathEditor({
  rawValue,
  onChange,
  readOnly = false,
  allVars,
  skipPathValidation = false,
  allowFolderBrowse = true,
  onBeforeReorder,
}: Props) {
  const { t } = useI18n();
  const [entries, setEntries] = useState<ListEntry[]>([]);
  // Linting operates on `lintedValue`, updated on blur or when external changes occur while unfocused.
  const [lintedValue, setLintedValue] = useState(rawValue);
  const hasFocusRef = useRef(false);

  // Synchronize `lintedValue` when `rawValue` changes externally (e.g., switching variables).
  useEffect(() => {
    if (!hasFocusRef.current) setLintedValue(rawValue);
  }, [rawValue]);

  // Parse `rawValue` into entry objects, preserving item identity across undo operations.
  useEffect(() => {
    setEntries((prev) => {
      const current = prev.map((e) => e.value).join(";");
      if (current === rawValue) return prev;
      const parts = rawValue.split(";").filter((p) => p.trim().length > 0);
      // Re-use stable IDs by matching previous values (for reordering) or indices (for text updates).
      const pool = prev.map((e, i) => ({ e, i, used: false }));
      return parts.map((value, i) => {
        const byVal = pool.find((p) => !p.used && p.e.value === value);
        if (byVal) {
          byVal.used = true;
          return byVal.e;
        }
        const byIdx = pool.find((p) => !p.used && p.i === i);
        if (byIdx) {
          byIdx.used = true;
          return { ...byIdx.e, value, exists: null };
        }
        return { id: `${i}-${value}-${Date.now()}`, value, exists: null };
      });
    });
  }, [rawValue]);

  // Where each %VAR% entry points: first through the variables shown here
  // (so staged edits count), then through Windows for what is left, such as
  // %USERPROFILE% or %SystemRoot%.
  const preExpanded = useMemo(() => {
    const vars = allVars ?? [];
    return new Map(
      entries
        .filter((e) => !skipPathValidation && e.value.includes("%"))
        .map((e) => [e.value, expandWithVars(e.value.trim(), vars)] as const),
    );
  }, [entries, allVars, skipPathValidation]);
  // Check the same target we display, but keep the raw entry as the edit identity.
  useEffect(() => {
    if (skipPathValidation || entries.length === 0) return;
    const paths = entries.map((e) => e.value);
    const targets = paths.map((path) => preExpanded.get(path) ?? path);
    if (entries.every((e, i) => e.exists != null && e.checkedPath === targets[i])) return;
    let cancelled = false;
    api
      .validatePaths(targets)
      .then((results) => {
        if (!cancelled) setEntries((prev) => applyValidation(prev, paths, results, targets));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [skipPathValidation, entries, preExpanded]);

  const [windowsExpanded, setWindowsExpanded] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    const pending = [...new Set(preExpanded.values())].filter(
      (path) => path.includes("%") && !windowsExpanded.has(path),
    );
    if (pending.length === 0) return;
    let cancelled = false;
    api
      .expandPaths(pending)
      .then((results) => {
        if (cancelled) return;
        setWindowsExpanded(
          (prev) => new Map([...prev, ...pending.map((path, i) => [path, results[i]] as const)]),
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [preExpanded, windowsExpanded]);

  const viewEntries = useMemo(
    () =>
      entries.map((e) => {
        const pre = preExpanded.get(e.value);
        const exists = e.checkedPath === (pre ?? e.value) ? e.exists : null;
        return {
          ...e,
          exists,
          expanded: pre === undefined ? null : (windowsExpanded.get(pre) ?? pre),
        };
      }),
    [entries, preExpanded, windowsExpanded],
  );

  const handleOpenEntry = (entry: ListEntry) => {
    api
      .openFolder(preExpanded.get(entry.value) ?? entry.value.trim())
      .catch((e) => console.error("Failed to open folder", e));
  };

  const handleEntriesChange = (next: ListEntry[]) => {
    setEntries(next);
    onChange(next.map((e) => e.value).join(";"));
  };

  const handleBrowseEntry = async (entry: ListEntry) => {
    const selected = await open({
      directory: true,
      multiple: false,
      defaultPath: entry.value.trim() || undefined,
    });
    return typeof selected === "string" ? selected : null;
  };

  const handleBrowseNewEntry = async (currentValue: string) => {
    const selected = await open({
      directory: true,
      multiple: false,
      defaultPath: currentValue.trim() || undefined,
    });
    return typeof selected === "string" ? selected : null;
  };

  const invalidCount = viewEntries.filter((e) => e.exists === false).length;

  const { unresolvedRefs, hasWhitespace } = useMemo(() => {
    if (!allVars) return { unresolvedRefs: [], hasWhitespace: false };
    const diags = lintPathValue(lintedValue, allVars);
    return {
      unresolvedRefs: [
        ...new Set(diags.filter((d) => d.kind === "unresolved-ref").map((d) => d.varName)),
      ],
      hasWhitespace: diags.some((d) => d.kind === "whitespace"),
    };
  }, [lintedValue, allVars]);

  return (
    <fieldset
      className="flex flex-col gap-2 min-w-0 border-0 p-0 m-0"
      onFocus={() => {
        hasFocusRef.current = true;
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          hasFocusRef.current = false;
          setLintedValue(rawValue);
        }
      }}
    >
      {hasWhitespace && (
        <View
          className="px-2 py-2 rounded border border-warn/30 bg-warn/10 text-warn text-xs"
          role="alert"
        >
          {t("path_editor.whitespace")}
        </View>
      )}
      {unresolvedRefs.length > 0 && (
        <View
          className="px-2 py-2 rounded border border-warn/30 bg-warn/10 text-warn text-xs"
          role="alert"
        >
          {t("path_editor.unresolved", {
            count: unresolvedRefs.length,
            refs: unresolvedRefs.map((v) => `%${v}%`).join(", "),
          })}
        </View>
      )}
      {invalidCount > 0 && (
        <View
          className="px-2 py-2 rounded border border-warn/30 bg-warn/10 text-warn text-xs"
          role="alert"
        >
          {t("path_editor.missing", { count: invalidCount })}
        </View>
      )}
      <SortableListEditor
        separator=";"
        entries={viewEntries}
        onEntriesChange={handleEntriesChange}
        onBeforeChange={onBeforeReorder}
        onBrowseEntry={readOnly || !allowFolderBrowse ? undefined : handleBrowseEntry}
        onBrowseNewEntry={readOnly || !allowFolderBrowse ? undefined : handleBrowseNewEntry}
        onOpenEntry={skipPathValidation || !allowFolderBrowse ? undefined : handleOpenEntry}
        readOnly={readOnly}
        addPlaceholder={t("path_editor.add")}
      />
    </fieldset>
  );
}
