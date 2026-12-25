import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useWindowFocus } from "./useWindowFocus";

it("calls the latest callback on focus, until unmounted", () => {
  const first = vi.fn();
  const second = vi.fn();
  const { rerender, unmount } = renderHook(({ cb }) => useWindowFocus(cb), {
    initialProps: { cb: first },
  });
  rerender({ cb: second });
  window.dispatchEvent(new Event("focus"));
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);

  unmount();
  window.dispatchEvent(new Event("focus"));
  expect(second).toHaveBeenCalledTimes(1);
});
