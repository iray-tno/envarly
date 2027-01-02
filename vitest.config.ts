import path from "node:path";
import { fileURLToPath } from "node:url";
import { hozo } from "@hozo/vite";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig, defineProject } from "vitest/config";
import { hozoOptions } from "./hozo.config.mjs";

const dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [hozo(hozoOptions), tailwindcss(), react()],
  test: {
    projects: [
      defineProject({
        extends: true,
        test: {
          name: "unit",
          environment: "jsdom",
          globals: true,
          include: ["src/**/*.test.{ts,tsx}"],
          setupFiles: ["./src/test/setup.ts"],
        },
      }),
      defineProject({
        extends: true,
        plugins: [
          storybookTest({
            configDir: path.join(dirname, ".storybook"),
            storybookScript: "npm run storybook -- --no-open",
          }),
        ],
        test: {
          name: "storybook",
          browser: {
            enabled: true,
            // Stories look things up by their English names, whatever the machine speaks.
            provider: playwright({ contextOptions: { locale: "en-US" } }),
            headless: true,
            instances: [{ browser: "chromium" }],
          },
        },
      }),
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      exclude: ["src/test/**", "**/*.stories.*", "src/main.tsx"],
    },
  },
});
