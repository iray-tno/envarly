import { describe, expect, it } from "vitest";
import type { EnvSnapshot } from "../types";
import { demoProcessDiff, effectiveDemoValues } from "./demoProcesses";

const v = (value: string) => ({ value, kind: null });

function snapshot(user: Record<string, string>, system: Record<string, string> = {}): EnvSnapshot {
  const wrap = (r: Record<string, string>) =>
    Object.fromEntries(Object.entries(r).map(([k, x]) => [k, v(x)]));
  return { user: wrap(user), system: wrap(system), otherUser: null };
}

describe("effectiveDemoValues", () => {
  it("prefers personal values and joins Path System first", () => {
    const values = effectiveDemoValues(
      snapshot({ Path: "C:\\user", EDITOR: "code" }, { PATH: "C:\\sys", EDITOR: "notepad" }),
    );
    expect(values.get("path")).toEqual(["PATH", "C:\\sys;C:\\user"]);
    expect(values.get("editor")?.[1]).toBe("code");
  });
});

describe("demoProcessDiff", () => {
  const started = snapshot({ Path: "C:\\a;C:\\old", JAVA_HOME: "C:\\jdk17", GONE: "x" });

  it("reports nothing but launcher variables before any change", () => {
    const diff = demoProcessDiff(4120, started, started);
    expect(diff.stale).toEqual([]);
    expect(diff.missing).toEqual([]);
    expect(diff.processOnly).toEqual([["VSCODE_PID", "4120"]]);
  });

  it("sorts changes made after start into stale, missing and process-only", () => {
    const now = snapshot({ Path: "C:\\a\\;C:\\new", JAVA_HOME: "C:\\jdk21", ADDED: "1" });
    const diff = demoProcessDiff(5316, started, now);
    expect(diff.stale.map((s) => s.name)).toEqual(["JAVA_HOME", "Path"]);
    expect(diff.stale[1].entries).toEqual({
      registryOnly: ["C:\\new"],
      processOnly: ["C:\\old"],
    });
    expect(diff.missing).toEqual([["ADDED", "1"]]);
    expect(diff.processOnly.map(([n]) => n)).toEqual(["GONE", "TERM_PROGRAM", "VIRTUAL_ENV"]);
  });

  it("ignores respelled list entries", () => {
    const now = snapshot({ Path: "c:\\A\\;C:\\old", JAVA_HOME: "C:\\jdk17", GONE: "x" });
    expect(demoProcessDiff(4120, started, now).stale).toEqual([]);
  });
});
