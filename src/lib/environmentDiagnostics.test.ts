import { describe, expect, it, vi } from "vitest";
import type { EnvVar } from "../types";
import { diagnoseEnvironment } from "./environmentDiagnostics";

function env(
  name: string,
  value: string,
  scope: "User" | "System" = "User",
  valueKind: "String" | "ExpandString" = "String",
): EnvVar {
  return { name, value, scope, valueKind, listSeparator: null };
}

describe("diagnoseEnvironment", () => {
  it("returns nothing for a healthy plain variable", async () => {
    expect(await diagnoseEnvironment([env("JAVA_HOME", "C:\\jdk")], [], vi.fn())).toEqual([]);
  });

  it("suggests changing REG_SZ with a defined reference to ExpandString", async () => {
    const diagnostics = await diagnoseEnvironment(
      [env("TOOLS", "%USERPROFILE%\\tools")],
      [],
      vi.fn(),
    );
    expect(diagnostics).toContainEqual(
      expect.objectContaining({
        kind: "expandable-stored-as-string",
        action: { kind: "set-type", valueKind: "ExpandString" },
      }),
    );
  });

  it("reports undefined references", async () => {
    const diagnostics = await diagnoseEnvironment(
      [env("TOOLS", "%MISSING_SDK%\\bin", "User", "ExpandString")],
      [],
      vi.fn(),
    );
    expect(diagnostics).toContainEqual(
      expect.objectContaining({ kind: "undefined-reference", detail: "MISSING_SDK" }),
    );
  });

  it("reports Windows-generated overrides with a staged deletion", async () => {
    const diagnostics = await diagnoseEnvironment(
      [env("USERPROFILE", "D:\\Users\\me")],
      [],
      vi.fn(),
    );
    expect(diagnostics).toContainEqual(
      expect.objectContaining({
        kind: "windows-generated-override",
        action: { kind: "delete" },
      }),
    );
  });

  it("reports unsupported registry values", async () => {
    const diagnostics = await diagnoseEnvironment(
      [env("OK", "value")],
      [{ name: "BINARY", scope: "User", registryType: "REG_BINARY" }],
      vi.fn(),
    );
    expect(diagnostics).toContainEqual(
      expect.objectContaining({
        kind: "unsupported-registry-type",
        name: "BINARY",
        detail: "REG_BINARY",
      }),
    );
  });

  it("reports and offers cleanup for duplicate PATH entries", async () => {
    const validate = vi.fn().mockResolvedValue([true, true, true]);
    const diagnostics = await diagnoseEnvironment(
      [env("Path", "C:\\bin;C:\\tools;c:\\BIN", "User", "ExpandString")],
      [],
      validate,
    );
    expect(diagnostics).toContainEqual(
      expect.objectContaining({
        kind: "duplicate-path-entry",
        action: { kind: "set-value", value: "C:\\bin;C:\\tools" },
      }),
    );
  });

  it("reports missing PATH and TEMP directories", async () => {
    const validate = vi.fn().mockResolvedValue([true, false, false]);
    const diagnostics = await diagnoseEnvironment(
      [
        env("Path", "C:\\Windows;C:\\missing", "User", "ExpandString"),
        env("TEMP", "C:\\missing-temp", "User", "ExpandString"),
      ],
      [],
      validate,
    );
    expect(diagnostics.map((item) => item.kind)).toEqual(
      expect.arrayContaining(["missing-path-entry", "missing-temp-directory"]),
    );
  });

  it("reports system references to user-only variables", async () => {
    const diagnostics = await diagnoseEnvironment(
      [
        env("SDK_HOME", "C:\\sdk", "User"),
        env("TOOLS", "%SDK_HOME%\\bin", "System", "ExpandString"),
      ],
      [],
      vi.fn(),
    );
    expect(diagnostics).toContainEqual(
      expect.objectContaining({
        kind: "system-references-user-variable",
        detail: "SDK_HOME",
      }),
    );
  });

  it("keeps non-path diagnostics when path validation fails", async () => {
    const diagnostics = await diagnoseEnvironment(
      [env("USERPROFILE", "D:\\Users\\me"), env("Path", "C:\\Windows", "User", "ExpandString")],
      [],
      vi.fn().mockRejectedValue(new Error("validation unavailable")),
    );
    expect(diagnostics).toContainEqual(
      expect.objectContaining({ kind: "windows-generated-override" }),
    );
  });
});

describe("diagnoseEnvironment — references and PATH shape", () => {
  const allExist = vi.fn(async (paths: string[]) => paths.map(() => true));
  const kinds = async (vars: EnvVar[], kind: string) =>
    (await diagnoseEnvironment(vars, [], allExist)).filter((d) => d.kind === kind);

  it("reports each variable on a reference cycle", async () => {
    const found = await kinds(
      [env("A", "%B%\\x", "User", "ExpandString"), env("B", "%A%", "User", "ExpandString")],
      "circular-reference",
    );
    expect(found.map((d) => [d.name, d.detail])).toEqual([
      ["A", "A → B → A"],
      ["B", "B → A → B"],
    ]);
  });

  it("reports a variable that refers to itself", async () => {
    const found = await kinds(
      [env("FOO", "%FOO%;bar", "System", "ExpandString")],
      "circular-reference",
    );
    expect(found).toHaveLength(1);
  });

  it("does not report a user PATH that extends System PATH with %PATH%", async () => {
    const found = await kinds(
      [
        env("PATH", "%PATH%;C:\\mine", "User", "ExpandString"),
        env("PATH", "C:\\Windows", "System", "ExpandString"),
      ],
      "circular-reference",
    );
    expect(found).toEqual([]);
  });

  it("flags stray quotes and a backslash before the closing quote, and stages the unquoted entry", async () => {
    const found = await kinds(
      [env("PATH", 'C:\\ok;"C:\\Program Files\\Tool\\";"C:\\fine";C:\\half"', "User")],
      "malformed-path-quote",
    );
    expect(found.map((d) => d.detail)).toEqual(['"C:\\Program Files\\Tool\\"', 'C:\\half"']);
    expect(found[0].action).toEqual({
      kind: "set-value",
      value: 'C:\\ok;C:\\Program Files\\Tool\\;"C:\\fine";C:\\half"',
    });
  });

  it("reports empty segments once and stages the list without them", async () => {
    const found = await kinds([env("PATH", ";C:\\a;; ;C:\\b;", "User")], "empty-path-segment");
    expect(found).toHaveLength(1);
    expect(found[0].action).toEqual({ kind: "set-value", value: "C:\\a;C:\\b" });
  });

  it("does not report a single trailing semicolon on its own", async () => {
    expect(await kinds([env("PATH", "C:\\a;C:\\b;", "User")], "empty-path-segment")).toEqual([]);
    expect(await kinds([env("PATH", "C:\\a;", "User")], "empty-path-segment")).toEqual([]);
    const doubled = await kinds([env("PATH", "C:\\a;C:\\b;;", "User")], "empty-path-segment");
    expect(doubled).toHaveLength(1);
    expect(doubled[0].action).toEqual({ kind: "set-value", value: "C:\\a;C:\\b" });
  });

  it("reports user PATH entries System PATH already has, removing only that entry", async () => {
    const found = await kinds(
      [
        env("Path", "C:\\Tools\\;C:\\Mine;c:\\other", "User"),
        env("Path", "C:\\tools;C:\\Other", "System"),
      ],
      "cross-scope-duplicate-path-entry",
    );
    expect(found.map((d) => [d.scope, d.detail])).toEqual([
      ["User", "C:\\Tools\\"],
      ["User", "c:\\other"],
    ]);
    expect(found[0].action).toEqual({ kind: "set-value", value: "C:\\Mine;c:\\other" });
  });
});

describe("diagnoseEnvironment — size limits", () => {
  const allExist = vi.fn(async (paths: string[]) => paths.map(() => true));
  const kinds = async (vars: EnvVar[], kind: string) =>
    (await diagnoseEnvironment(vars, [], allExist)).filter((d) => d.kind === kind);
  const longPath = (count: number, prefix: string) =>
    Array.from({ length: count }, (_, i) => `C:\\${prefix}${String(i).padStart(4, "0")}`).join(";");

  it("reports a PATH value over 2,047 characters, counting its expansion", async () => {
    const found = await kinds(
      [env("PATH", "%BIG%", "User", "ExpandString"), env("BIG", "x".repeat(2100), "User")],
      "path-too-long",
    );
    expect(found).toEqual([expect.objectContaining({ name: "PATH", detail: "2100" })]);
  });

  it("reports System and user PATH that together expand past 4,095 characters", async () => {
    const system = longPath(250, "s"); // 250 entries × 9 chars
    const user = longPath(250, "u");
    const found = await kinds(
      [env("PATH", system, "System"), env("PATH", user, "User")],
      "effective-path-too-long",
    );
    expect(found).toEqual([
      expect.objectContaining({
        scope: "User",
        detail: String(system.length + 1 + user.length),
      }),
    ]);
  });

  it("warns when the whole environment nears 32,767 characters, naming the largest variable", async () => {
    const found = await kinds(
      [env("HUGE", "x".repeat(30000), "User"), env("SMALL", "y", "System")],
      "environment-block-too-large",
    );
    expect(found).toEqual([expect.objectContaining({ name: "HUGE", severity: "attention" })]);
  });
});
