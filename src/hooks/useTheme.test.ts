import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useTheme } from "./useTheme";

describe("useTheme", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = "";
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.className = "";
  });

  it("tracks OS changes, respects an override and can resume following the OS", () => {
    const media = Object.assign(new EventTarget(), { matches: true });
    const mock = vi.spyOn(window, "matchMedia").mockReturnValue(media as unknown as MediaQueryList);
    const change = (matches: boolean) =>
      act(() => {
        media.matches = matches;
        media.dispatchEvent(new Event("change"));
      });
    try {
      const { result, unmount } = renderHook(() => useTheme());
      expect(result.current.preference).toBe("system");
      expect(result.current.theme).toBe("dark");
      change(false);
      expect(result.current.theme).toBe("light");
      expect(localStorage.getItem("envarly-theme")).toBe("system");
      act(() => result.current.setPreference("light"));
      change(true);
      expect(result.current.theme).toBe("light");
      act(() => result.current.setPreference("system"));
      expect(result.current.theme).toBe("dark");
      unmount();
      change(false);
      const restored = renderHook(() => useTheme());
      expect(restored.result.current.preference).toBe("system");
      expect(restored.result.current.theme).toBe("light");
      restored.unmount();
    } finally {
      mock.mockRestore();
    }
  });

  it("reads initial theme from localStorage", () => {
    localStorage.setItem("envarly-theme", "light");
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe("light");
  });

  it("switches from dark to light", () => {
    localStorage.setItem("envarly-theme", "dark");
    const { result } = renderHook(() => useTheme());
    act(() => {
      result.current.setPreference("light");
    });
    expect(result.current.theme).toBe("light");
  });

  it("switches from light to dark", () => {
    localStorage.setItem("envarly-theme", "light");
    const { result } = renderHook(() => useTheme());
    act(() => {
      result.current.setPreference("dark");
    });
    expect(result.current.theme).toBe("dark");
  });

  it("persists theme to localStorage on selection", () => {
    localStorage.setItem("envarly-theme", "dark");
    const { result } = renderHook(() => useTheme());
    act(() => {
      result.current.setPreference("light");
    });
    expect(localStorage.getItem("envarly-theme")).toBe("light");
  });

  it("sets correct class on documentElement", () => {
    localStorage.setItem("envarly-theme", "dark");
    const { result } = renderHook(() => useTheme());
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    act(() => {
      result.current.setPreference("light");
    });
    expect(document.documentElement.classList.contains("light")).toBe(true);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});
