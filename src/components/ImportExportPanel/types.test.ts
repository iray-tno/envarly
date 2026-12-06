import { describe, expect, it } from "vitest";
import { formatForFile } from "./types";

describe("formatForFile", () => {
  it.each([
    ["backup.reg", "reg"],
    ["backup.JSON", "json"],
    [".env", "dotenv"],
    [".env.local", "dotenv"],
    ["production.env", "dotenv"],
    ["notes.txt", "json"],
  ])("%s is read as %s", (name, format) => {
    expect(formatForFile(name)).toBe(format);
  });
});
