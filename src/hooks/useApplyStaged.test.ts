import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import type { ApplyProgressEvent, EnvConflict } from "../types";
import { useApplyStaged } from "./useApplyStaged";
import type { StagedChange } from "./useStaged";

vi.mock("../api", () => ({
  api: {
    setEnvVar: vi.fn(),
    deleteEnvVar: vi.fn(),
    applyEnvChanges: vi.fn(),
    createSnapshot: vi.fn(),
    getRegistrySnapshot: vi.fn(),
    saveLastSeen: vi.fn(),
    onApplyProgress: vi.fn(async () => () => {}),
  },
}));

function makeStaged(entries: Array<[string, StagedChange]> = []): Map<string, StagedChange> {
  return new Map(entries);
}

function makeParams(overrides: Partial<Parameters<typeof useApplyStaged>[0]> = {}) {
  return {
    staged: makeStaged(),
    clearStaged: vi.fn(),
    rebaseStaged: vi.fn(),
    refresh: vi.fn().mockResolvedValue(undefined),
    refreshPathStatus: vi.fn().mockResolvedValue(undefined),
    baselineRef: { current: null },
    setDialog: vi.fn(),
    ...overrides,
  };
}

describe("useApplyStaged", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.setEnvVar).mockResolvedValue(undefined);
    vi.mocked(api.deleteEnvVar).mockResolvedValue(undefined);
    vi.mocked(api.applyEnvChanges).mockResolvedValue([]);
    vi.mocked(api.createSnapshot).mockResolvedValue(undefined);
    vi.mocked(api.getRegistrySnapshot).mockResolvedValue({
      user: {},
      system: {},
      otherUser: null,
    });
  });

  it("stores the applied state, so the next run does not report it as a change", async () => {
    const current = {
      user: { FOO: { value: "new", kind: "String" as const } },
      system: {},
      otherUser: null,
    };
    vi.mocked(api.getRegistrySnapshot).mockResolvedValue(current);
    const { result } = renderHook(() => useApplyStaged(makeParams()));
    await act(() => result.current.handleApplyStaged());
    expect(api.saveLastSeen).toHaveBeenCalledWith(current);
  });

  it("sends all staged changes through the atomic apply command", async () => {
    const change: StagedChange = {
      kind: "set",
      name: "A",
      scope: "User",
      originalValue: null,
      originalValueKind: null,
      newValue: "1",
      newValueKind: "String",
    };
    const params = makeParams({ staged: makeStaged([["User:A", change]]) });
    const { result } = renderHook(() => useApplyStaged(params));
    await act(async () => {
      await result.current.handleApplyStaged();
    });
    expect(api.applyEnvChanges).toHaveBeenCalledWith([
      {
        changeType: "set",
        name: "A",
        value: "1",
        valueKind: "String",
        scope: "User",
        original: null,
      },
    ]);
  });

  it("calls deleteEnvVar for each delete change", async () => {
    const change: StagedChange = {
      kind: "delete",
      name: "B",
      scope: "System",
      originalValue: "old",
      originalValueKind: "String",
      newValue: null,
    };
    const params = makeParams({ staged: makeStaged([["System:B", change]]) });
    const { result } = renderHook(() => useApplyStaged(params));
    await act(async () => {
      await result.current.handleApplyStaged();
    });
    expect(api.applyEnvChanges).toHaveBeenCalledWith([
      {
        changeType: "delete",
        name: "B",
        scope: "System",
        original: { value: "old", kind: "String" },
      },
    ]);
  });

  it("does not create snapshots in the frontend because atomic apply does it", async () => {
    const params = makeParams();
    const { result } = renderHook(() => useApplyStaged(params));
    await act(async () => {
      await result.current.handleApplyStaged();
    });
    expect(api.createSnapshot).not.toHaveBeenCalled();
  });

  it("calls clearStaged and closes dialog on success", async () => {
    const params = makeParams();
    const { result } = renderHook(() => useApplyStaged(params));
    await act(async () => {
      await result.current.handleApplyStaged();
    });
    expect(params.clearStaged).toHaveBeenCalledTimes(1);
    expect(params.setDialog).toHaveBeenCalledWith(null);
  });

  it("closes the dialog only after refresh and refreshPathStatus resolve", async () => {
    const callOrder: string[] = [];
    const params = makeParams({
      refresh: vi.fn().mockImplementation(async () => {
        callOrder.push("refresh");
      }),
      refreshPathStatus: vi.fn().mockImplementation(async () => {
        callOrder.push("refreshPathStatus");
      }),
      setDialog: vi.fn().mockImplementation(() => {
        callOrder.push("setDialog");
      }),
    });
    const { result } = renderHook(() => useApplyStaged(params));

    await act(async () => {
      await result.current.handleApplyStaged();
    });

    expect(callOrder).toEqual(["refresh", "refreshPathStatus", "setDialog"]);
  });

  it("clears staged edits only after the new values are loaded", async () => {
    const callOrder: string[] = [];
    const params = makeParams({
      refresh: vi.fn().mockImplementation(async () => {
        callOrder.push("refresh");
      }),
      clearStaged: vi.fn().mockImplementation(() => {
        callOrder.push("clearStaged");
      }),
    });
    const { result } = renderHook(() => useApplyStaged(params));

    await act(async () => {
      await result.current.handleApplyStaged();
    });

    expect(callOrder).toEqual(["refresh", "clearStaged"]);
  });

  it("reports a successful apply through onApplied", async () => {
    const onApplied = vi.fn();
    const params = makeParams({ onApplied });
    const { result } = renderHook(() => useApplyStaged(params));
    await act(async () => {
      await result.current.handleApplyStaged();
    });
    expect(onApplied).toHaveBeenCalledTimes(1);
  });

  it("does not call onApplied when apply fails", async () => {
    vi.mocked(api.applyEnvChanges).mockRejectedValue("Registry error: access denied");
    const onApplied = vi.fn();
    const params = makeParams({ onApplied });
    const { result } = renderHook(() => useApplyStaged(params));
    await act(async () => {
      await result.current.handleApplyStaged();
    });
    expect(onApplied).not.toHaveBeenCalled();
  });

  it("keeps the modal open and exposes the error when apply fails", async () => {
    vi.mocked(api.applyEnvChanges).mockRejectedValue("Registry error: access denied");
    const params = makeParams();
    const { result } = renderHook(() => useApplyStaged(params));

    await act(async () => {
      await result.current.handleApplyStaged();
    });

    expect(params.clearStaged).not.toHaveBeenCalled();
    expect(params.setDialog).not.toHaveBeenCalled();
    expect(result.current.error).toBe("Registry error: access denied");
  });

  it("keeps the staged edits and the dialog when another program changed a variable", async () => {
    const conflicts: EnvConflict[] = [
      { name: "Path", scope: "User", current: { value: "A;B;C", kind: "ExpandString" } },
    ];
    vi.mocked(api.applyEnvChanges).mockResolvedValue(conflicts);
    const baseline = { user: {}, system: {}, otherUser: null };
    const onApplied = vi.fn();
    const params = makeParams({ baselineRef: { current: baseline }, onApplied });
    const { result } = renderHook(() => useApplyStaged(params));
    await act(async () => {
      await result.current.handleApplyStaged();
    });
    expect(params.rebaseStaged).toHaveBeenCalledWith(conflicts);
    expect(params.refresh).toHaveBeenCalledTimes(1);
    expect(params.clearStaged).not.toHaveBeenCalled();
    expect(params.setDialog).not.toHaveBeenCalled();
    expect(onApplied).not.toHaveBeenCalled();
    expect(params.baselineRef.current).toBe(baseline);
    expect(result.current.busy).toBe(false);
  });

  it("busy is true during apply and false after", async () => {
    let resolveFn!: (conflicts: EnvConflict[]) => void;
    vi.mocked(api.applyEnvChanges).mockReturnValue(
      new Promise<EnvConflict[]>((r) => {
        resolveFn = r;
      }),
    );
    const change: StagedChange = {
      kind: "set",
      name: "A",
      scope: "User",
      originalValue: null,
      originalValueKind: null,
      newValue: "v",
      newValueKind: "String",
    };
    const params = makeParams({ staged: makeStaged([["User:A", change]]) });
    const { result } = renderHook(() => useApplyStaged(params));

    let applyPromise: Promise<void>;
    act(() => {
      applyPromise = result.current.handleApplyStaged();
    });
    expect(result.current.busy).toBe(true);

    await act(async () => {
      resolveFn([]);
      await applyPromise;
    });
    expect(result.current.busy).toBe(false);
  });

  it("tracks progress and log from apply-progress events, then unsubscribes", async () => {
    let capturedCallback: ((event: ApplyProgressEvent) => void) | undefined;
    const unsubscribe = vi.fn();
    vi.mocked(api.onApplyProgress).mockImplementation(async (cb) => {
      capturedCallback = cb;
      return unsubscribe;
    });
    const change: StagedChange = {
      kind: "set",
      name: "A",
      scope: "User",
      originalValue: null,
      originalValueKind: null,
      newValue: "1",
      newValueKind: "String",
    };
    const params = makeParams({ staged: makeStaged([["User:A", change]]) });
    const { result } = renderHook(() => useApplyStaged(params));

    await act(async () => {
      const promise = result.current.handleApplyStaged();
      capturedCallback?.({
        index: 0,
        total: 1,
        name: "A",
        scope: "User",
        action: "set",
        success: true,
        error: null,
      });
      await promise;
    });

    expect(result.current.progress).toEqual({ index: 0, total: 1 });
    expect(result.current.log).toHaveLength(1);
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });
});
