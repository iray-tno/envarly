import { ErrorBoundary as HozoErrorBoundary } from "@hozo/core";
import type { ReactNode } from "react";

// English only: the boundary sits outside everything that could fail, i18n included.
const labels = {
  title: "Envarly crashed",
  message: "Please restart the app. If this keeps happening, copy the details below and report it.",
};

/**
 * Without this, an uncaught render error anywhere in the tree unmounts the
 * whole app and leaves a blank white window with no way to diagnose it.
 * Hozo's default fallback is bare DOM, so it survives a failure in Hozo itself.
 */
export function ErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <HozoErrorBoundary
      labels={labels}
      // In the installed app too: the message asks the user to report them.
      details
      onError={(error, info) => console.error("Uncaught render error", error, info)}
    >
      {children}
    </HozoErrorBoundary>
  );
}
