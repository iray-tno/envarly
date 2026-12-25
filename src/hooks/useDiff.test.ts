import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import type { DiffEntry } from "../lib/diff";
import { useDiff } from "./useDiff";

vi.mock("../api", () => ({
  api: {
    getRegistrySnapshot: vi.fn(),
    saveLastSeen: vi.fn(),
    setEnvVar: vi.fn(),
    deleteEnvVar: vi.fn(),
  },
}));

describe("useDiff", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.setEnvVar).mockResolvedValue(undefined);
    vi.mocked(api.deleteEnvVar).mockResolvedValue(undefined);
    vi.mocked(api.saveLastSeen).mockResolvedValue(undefined);
  });

  const before = { user: {}, system: {} };
  const after = { user: { FOO: { value: "bar", kind: "String" as const } }, system: {} };

  it("a quiet check updates the entries without opening the dialog", async () => {
    const setDialog = vi.fn();
    const { result } = renderHook(() => useDiff(vi.fn(), setDialog));
    result.current.baselineRef.current = before;
    vi.mocked(api.getRegistrySnapshot).mockResolvedValue(after);

    await act(() => result.current.checkForExternalChanges({ quiet: true }));

    expect(result.current.diffEntries).toHaveLength(1);
    expect(setDialog).not.toHaveBeenCalled();
  });

  it("stores what the user has seen, but not changes still waiting for review", async () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useDiff(refresh, vi.fn()));
    result.current.baselineRef.current = before;
    vi.mocked(api.getRegistrySnapshot).mockResolvedValue(after);

    await act(() => result.current.checkForExternalChanges({ since: "2026-12-20T09:00:00Z" }));
    expect(result.current.diffSince).toBe("2026-12-20T09:00:00Z");
    expect(api.saveLastSeen).not.toHaveBeenCalled();

    act(() => result.current.handleDiffDismiss());
    expect(vi.mocked(api.saveLastSeen).mock.calls[0][0]).toMatchObject(after);
    // A quiet check left the list as it was, so it is reloaded now.
    expect(refresh).toHaveBeenCalledTimes(1);

    await act(() => result.current.checkForExternalChanges());
    expect(result.current.diffEntries).toEqual([]);
    expect(result.current.diffSince).toBeNull();
    expect(api.saveLastSeen).toHaveBeenLastCalledWith(after);
  });

  it("does not report the variables of a newly selected account as changes", async () => {
    const { result } = renderHook(() => useDiff(vi.fn(), vi.fn()));
    const account = (value: string) => ({
      ...before,
      otherUser: { FOO: { value, kind: "String" as const } },
    });
    result.current.baselineRef.current = account("first account");
    vi.mocked(api.getRegistrySnapshot).mockResolvedValue(account("second account"));
    await act(() => result.current.checkForExternalChanges({ accountSwitched: true }));
    expect(result.current.diffEntries).toEqual([]);

    vi.mocked(api.getRegistrySnapshot).mockResolvedValue(account("changed by an installer"));
    await act(() => result.current.checkForExternalChanges());
    expect(result.current.diffEntries).toMatchObject([
      { kind: "changed", scope: "OtherUser", oldValue: "second account" },
    ]);
  });

  it("stores a reverted change under its old value", async () => {
    const { result } = renderHook(() => useDiff(vi.fn().mockResolvedValue(undefined), vi.fn()));
    result.current.baselineRef.current = before;
    const added: DiffEntry = {
      kind: "added",
      name: "FOO",
      scope: "User",
      value: "bar",
      valueKind: "String",
    };
    await act(() => result.current.handleDiffApply([], [added]));
    expect(vi.mocked(api.saveLastSeen).mock.calls[0][0]).toMatchObject(before);
  });

  it("closes the dialog only after refresh resolves", async () => {
    const callOrder: string[] = [];
    const refresh = vi.fn().mockImplementation(async () => {
      callOrder.push("refresh");
    });
    const setDialog = vi.fn().mockImplementation(() => {
      callOrder.push("setDialog");
    });
    const { result } = renderHook(() => useDiff(refresh, setDialog));

    await act(async () => {
      await result.current.handleDiffApply([], []);
    });

    expect(callOrder).toEqual(["refresh", "setDialog"]);
    expect(setDialog).toHaveBeenCalledWith(null);
  });

  it("reverts added entries by deleting them", async () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    const setDialog = vi.fn();
    const { result } = renderHook(() => useDiff(refresh, setDialog));

    const added: DiffEntry = {
      kind: "added",
      name: "NEW_VAR",
      scope: "User",
      value: "x",
      valueKind: "String",
    };
    await act(async () => {
      await result.current.handleDiffApply([], [added]);
    });

    expect(api.deleteEnvVar).toHaveBeenCalledWith("NEW_VAR", "User");
  });

  it("reverts removed entries by restoring the old value", async () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    const setDialog = vi.fn();
    const { result } = renderHook(() => useDiff(refresh, setDialog));

    const removed: DiffEntry = {
      kind: "removed",
      name: "OLD_VAR",
      scope: "System",
      value: "gone",
      valueKind: "String",
    };
    await act(async () => {
      await result.current.handleDiffApply([], [removed]);
    });

    expect(api.setEnvVar).toHaveBeenCalledWith("OLD_VAR", "gone", "String", "System");
  });

  it("keeps the dialog open and exposes the error when reverting fails", async () => {
    vi.mocked(api.deleteEnvVar).mockRejectedValue(new Error("access denied"));
    const refresh = vi.fn().mockResolvedValue(undefined);
    const setDialog = vi.fn();
    const { result } = renderHook(() => useDiff(refresh, setDialog));

    const added: DiffEntry = {
      kind: "added",
      name: "NEW_VAR",
      scope: "User",
      value: "x",
      valueKind: "String",
    };
    await act(async () => {
      await result.current.handleDiffApply([], [added]);
    });

    expect(setDialog).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    expect(result.current.applyError).toBe("Error: access denied");
  });

  it("checkForExternalChanges populates diffEntries when the registry differs from baseline", async () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    const setDialog = vi.fn();
    const { result } = renderHook(() => useDiff(refresh, setDialog));

    result.current.baselineRef.current = { user: {}, system: {} };
    vi.mocked(api.getRegistrySnapshot).mockResolvedValue({
      user: { FOO: { value: "bar", kind: "String" } },
      system: {},
    });

    await act(async () => {
      await result.current.checkForExternalChanges();
    });

    expect(result.current.diffEntries).toEqual([
      { kind: "added", name: "FOO", scope: "User", value: "bar", valueKind: "String" },
    ]);
    expect(setDialog).toHaveBeenCalledWith("changes");
  });

  it("handleDiffDismiss clears diff entries and error, and closes the dialog", async () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    const setDialog = vi.fn();
    const { result } = renderHook(() => useDiff(refresh, setDialog));

    result.current.baselineRef.current = { user: {}, system: {} };
    vi.mocked(api.getRegistrySnapshot).mockResolvedValue({
      user: { FOO: { value: "bar", kind: "String" } },
      system: {},
    });
    await act(async () => {
      await result.current.checkForExternalChanges();
    });
    expect(result.current.diffEntries.length).toBe(1);

    act(() => {
      result.current.handleDiffDismiss();
    });

    expect(result.current.diffEntries).toEqual([]);
    expect(result.current.applyError).toBeNull();
    expect(setDialog).toHaveBeenCalledWith(null);
  });
});
