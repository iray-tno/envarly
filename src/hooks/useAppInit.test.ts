import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import { useAppInit } from "./useAppInit";

vi.mock("../api", () => ({
  api: {
    getRegistrySnapshot: vi.fn(),
    getLastSeen: vi.fn(),
    saveLastSeen: vi.fn(),
    isElevated: vi.fn(),
  },
}));

function makeParams(overrides: Partial<Parameters<typeof useAppInit>[0]> = {}) {
  return {
    baselineRef: { current: null },
    setElevated: vi.fn(),
    refreshPathStatus: vi.fn().mockResolvedValue(undefined),
    refresh: vi.fn().mockResolvedValue(undefined),
    checkForExternalChanges: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe("useAppInit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.getLastSeen).mockResolvedValue(null);
    vi.mocked(api.saveLastSeen).mockResolvedValue(undefined);
    vi.mocked(api.getRegistrySnapshot).mockResolvedValue({ user: {}, system: {} });
    vi.mocked(api.isElevated).mockResolvedValue(false);
  });

  it("calls getRegistrySnapshot and stores result in baselineRef on mount", async () => {
    const snapshot = { user: { FOO: "bar" }, system: {} };
    vi.mocked(api.getRegistrySnapshot).mockResolvedValue(snapshot);
    const params = makeParams();
    renderHook(() => useAppInit(params));
    await waitFor(() => expect(api.getRegistrySnapshot).toHaveBeenCalledTimes(1));
    expect(params.baselineRef.current).toEqual(snapshot);
    expect(api.saveLastSeen).toHaveBeenCalledWith(snapshot);
    expect(params.checkForExternalChanges).not.toHaveBeenCalled();
  });

  it("compares with the state an earlier run last saw", async () => {
    const seen = { user: { FOO: { value: "old", kind: "String" as const } }, system: {} };
    const createdAt = "2026-12-20T09:00:00Z";
    vi.mocked(api.getLastSeen).mockResolvedValue({
      version: 2,
      id: "last-seen",
      createdAt,
      label: "",
      snapshot: seen,
    });
    const params = makeParams();
    renderHook(() => useAppInit(params));
    await waitFor(() =>
      expect(params.checkForExternalChanges).toHaveBeenCalledWith({ since: createdAt }),
    );
    expect(params.baselineRef.current).toEqual(seen);
    // Nothing is acknowledged yet: closing the app now must show it again next time.
    expect(api.saveLastSeen).not.toHaveBeenCalled();
  });

  it("starts from the current state when the last seen one cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(api.getLastSeen).mockRejectedValue(new Error("broken file"));
    const params = makeParams();
    renderHook(() => useAppInit(params));
    await waitFor(() => expect(params.baselineRef.current).toEqual({ user: {}, system: {} }));
  });

  it("calls isElevated and passes result to setElevated on mount", async () => {
    vi.mocked(api.isElevated).mockResolvedValue(true);
    const params = makeParams();
    renderHook(() => useAppInit(params));
    await waitFor(() => expect(params.setElevated).toHaveBeenCalledWith(true));
  });

  it("calls refreshPathStatus and refresh on mount", async () => {
    const params = makeParams();
    renderHook(() => useAppInit(params));
    await waitFor(() => expect(params.refresh).toHaveBeenCalled());
    expect(params.refreshPathStatus).toHaveBeenCalledTimes(1);
  });

  it("handleRefresh calls refresh and checkForExternalChanges", async () => {
    const params = makeParams();
    const { result } = renderHook(() => useAppInit(params));
    await act(async () => {
      await result.current.handleRefresh();
    });
    expect(params.refresh).toHaveBeenCalled();
    expect(params.checkForExternalChanges).toHaveBeenCalledTimes(1);
  });

  it("continues mount sequence even if getRegistrySnapshot throws", async () => {
    vi.mocked(api.getRegistrySnapshot).mockRejectedValue(new Error("fail"));
    const params = makeParams();
    renderHook(() => useAppInit(params));
    await waitFor(() => expect(params.refresh).toHaveBeenCalled());
    expect(params.setElevated).toHaveBeenCalled();
  });

  it("initializing is true until refresh resolves, then false", async () => {
    const params = makeParams();
    const { result } = renderHook(() => useAppInit(params));
    expect(result.current.initializing).toBe(true);
    await waitFor(() => expect(result.current.initializing).toBe(false));
  });
});
