import type { RefObject } from "react";
import { api } from "../api";
import type { EnvSnapshot } from "../types";

/**
 * Sets the state that external changes are compared with, and stores it so the
 * next run can show what changed in between. Failing to store it only costs
 * that comparison, so it does not fail the caller.
 */
export async function setBaseline(
  ref: RefObject<EnvSnapshot | null>,
  snapshot: EnvSnapshot,
): Promise<void> {
  ref.current = snapshot;
  try {
    await api.saveLastSeen(snapshot);
  } catch (err) {
    console.error("Failed to store the last seen state", err);
  }
}
