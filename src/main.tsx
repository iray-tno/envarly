import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary/ErrorBoundary";
import { HozoMessages } from "./components/ui/HozoMessages";
import { UndoProvider } from "./contexts/UndoContext";
import "./i18n";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <HozoMessages>
        <UndoProvider>
          <App />
        </UndoProvider>
      </HozoMessages>
    </ErrorBoundary>
  </React.StrictMode>,
);
