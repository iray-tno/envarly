import { useCallback, useRef, useState } from "react";
import { api } from "../api";
import { setBaseline } from "../lib/baseline";
import type { DiffEntry } from "../lib/diff";
import { applyAccepted, computeDiff } from "../lib/diff";
import type { EnvSnapshot, VarScope } from "../types";

type SetDialog = (d: "importexport" | "changes" | "staged" | "licenses" | "newvar" | null) => void;

interface CheckOptions {
  /** When the baseline is from an earlier run: the time it was stored. */
  since?: string;
  /** Only update `diffEntries` (the header shows their number), without opening the dialog. */
  quiet?: boolean;
  /** Another account was selected: its variables are new to Envarly, not changed. */
  accountSwitched?: boolean;
}

interface UseDiffResult {
  diffEntries: DiffEntry[];
  /** Set while `diffEntries` are changes made since an earlier run. */
  diffSince: string | null;
  baselineRef: React.RefObject<EnvSnapshot | null>;
  checkForExternalChanges: (options?: CheckOptions) => Promise<void>;
  handleDiffApply: (accepted: DiffEntry[], reverted: DiffEntry[]) => Promise<void>;
  handleDiffDismiss: () => void;
  applyBusy: boolean;
  applyError: string | null;
}

export function useDiff(refresh: () => Promise<void>, setDialog: SetDialog): UseDiffResult {
  const baselineRef = useRef<EnvSnapshot | null>(null);
  const [diffEntries, setDiffEntries] = useState<DiffEntry[]>([]);
  const [diffSince, setDiffSince] = useState<string | null>(null);
  const [applyBusy, setApplyBusy] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  const checkForExternalChanges = useCallback(
    async ({ since, quiet = false, accountSwitched = false }: CheckOptions = {}) => {
      if (!baselineRef.current) return;
      try {
        const current = await api.getRegistrySnapshot();
        if (accountSwitched)
          baselineRef.current = { ...baselineRef.current, otherUser: current.otherUser };
        const entries = computeDiff(baselineRef.current, current);
        setDiffEntries(entries);
        setDiffSince(since ?? null);
        if (entries.length === 0) await setBaseline(baselineRef, current);
        else if (!quiet) setDialog("changes");
      } catch {}
    },
    [setDialog],
  );

  const handleDiffApply = useCallback(
    async (accepted: DiffEntry[], reverted: DiffEntry[]) => {
      setApplyBusy(true);
      setApplyError(null);
      try {
        for (const entry of reverted) {
          const scope = entry.scope as VarScope;
          if (entry.kind === "added") await api.deleteEnvVar(entry.name, scope);
          else if (entry.kind === "removed" && entry.valueKind)
            await api.setEnvVar(entry.name, entry.value, entry.valueKind, scope);
          else if (entry.kind === "changed" && entry.oldValueKind)
            await api.setEnvVar(entry.name, entry.oldValue, entry.oldValueKind, scope);
        }
        if (baselineRef.current)
          await setBaseline(baselineRef, applyAccepted(baselineRef.current, accepted));
        setDiffEntries([]);
        await refresh();
        setDialog(null);
      } catch (err) {
        console.error("Failed to apply diff", err);
        setApplyError(String(err));
      } finally {
        setApplyBusy(false);
      }
    },
    [refresh, setDialog],
  );

  const handleDiffDismiss = useCallback(() => {
    if (baselineRef.current)
      void setBaseline(baselineRef, applyAccepted(baselineRef.current, diffEntries));
    setDiffEntries([]);
    setApplyError(null);
    setDialog(null);
    // A quiet check does not reload the list, so it may still show old values.
    void refresh();
  }, [diffEntries, refresh, setDialog]);

  return {
    diffEntries,
    diffSince,
    baselineRef,
    checkForExternalChanges,
    handleDiffApply,
    handleDiffDismiss,
    applyBusy,
    applyError,
  };
}
