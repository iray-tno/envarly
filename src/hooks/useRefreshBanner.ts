import { useCallback, useState } from "react";
import { api } from "../api";
import type { RefreshCommands } from "../types";

/**
 * The banner offered after an apply, with the `envarly shell-sync` one-liners
 * that refresh an already-open terminal. The commands are fetched the first
 * time the banner is shown; if that fails, the banner shows without them.
 */
export function useRefreshBanner() {
  const [open, setOpen] = useState(false);
  const [commands, setCommands] = useState<RefreshCommands | null>(null);

  const show = useCallback(() => {
    setOpen(true);
    if (commands) return;
    api
      .getRefreshCommands()
      .then(setCommands)
      .catch((err) => console.error("Failed to get terminal refresh commands", err));
  }, [commands]);

  const dismiss = useCallback(() => setOpen(false), []);

  return { open, commands, show, dismiss };
}
