import { useEffect, useRef } from "react";

/** Calls `onFocus` whenever the user comes back to the window. */
export function useWindowFocus(onFocus: () => void) {
  const latest = useRef(onFocus);
  useEffect(() => {
    latest.current = onFocus;
  });
  useEffect(() => {
    const handler = () => latest.current();
    window.addEventListener("focus", handler);
    return () => window.removeEventListener("focus", handler);
  }, []);
}
