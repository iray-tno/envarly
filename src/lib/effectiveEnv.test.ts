import { describe, expect, it } from "vitest";
import type { EnvVar, VarScope } from "../types";
import { effectiveEnvironment, effectivePath, findOverride } from "./effectiveEnv";

const v = (name: string, scope: VarScope, value: string): EnvVar => ({
  name,
  scope,
  value,
  valueKind: "String",
  listSeparator: name.toUpperCase() === "PATH" ? ";" : null,
});

describe("findOverride", () => {
  const userJava = v("JAVA_HOME", "User", "C:\\jdk-21");
  const systemJava = v("java_home", "System", "C:\\jdk-17");
  const vars = [userJava, systemJava, v("TEMP", "User", "C:\\t")];

  it("pairs a personal variable with the System one it hides, ignoring case", () => {
    expect(findOverride(vars, userJava)).toEqual({ kind: "overrides", other: systemJava });
    expect(findOverride(vars, systemJava)).toEqual({ kind: "overridden", other: userJava });
  });

  it("treats an OtherUser variable like a User one", () => {
    const other = v("JAVA_HOME", "OtherUser", "D:\\jdk");
    expect(findOverride([other, systemJava], systemJava)).toEqual({
      kind: "overridden",
      other,
    });
  });

  it("reports nothing for a name set in one scope only", () => {
    expect(findOverride(vars, vars[2])).toBeNull();
  });

  it("never reports PATH, which is combined rather than overridden", () => {
    const paths = [v("Path", "User", "C:\\u"), v("PATH", "System", "C:\\s")];
    expect(findOverride(paths, paths[0])).toBeNull();
    expect(findOverride(paths, paths[1])).toBeNull();
  });
});

describe("effectiveEnvironment", () => {
  it("uses the personal value over System and keeps the hidden one", () => {
    const system = v("JAVA_HOME", "System", "C:\\jdk-17");
    const [only] = effectiveEnvironment([system, v("JAVA_HOME", "User", "C:\\jdk-21")]);
    expect(only).toMatchObject({ value: "C:\\jdk-21", source: "User", shadowed: system });
  });

  it("joins System PATH and then personal PATH", () => {
    const result = effectiveEnvironment([
      v("Path", "User", "C:\\u1;C:\\u2"),
      v("Path", "System", "C:\\s1;"),
    ]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      name: "Path",
      value: "C:\\s1;C:\\u1;C:\\u2",
      source: "Merged",
    });
    expect(result[0].from.map((x) => x.scope)).toEqual(["System", "User"]);
  });

  it("keeps a PATH set in one scope as it is", () => {
    const [only] = effectiveEnvironment([v("PATH", "System", "C:\\s")]);
    expect(only).toMatchObject({ value: "C:\\s", source: "System", shadowed: null });
  });

  it("sorts by name, ignoring case", () => {
    const names = effectiveEnvironment([
      v("b", "User", "1"),
      v("A", "System", "2"),
      v("c", "System", "3"),
    ]).map((e) => e.name);
    expect(names).toEqual(["A", "b", "c"]);
  });
});

describe("effectivePath", () => {
  it("lists System entries before personal ones and skips empty entries", () => {
    const entries = effectivePath([
      v("PATH", "User", "C:\\u;;"),
      v("Path", "System", "C:\\s1; ;C:\\s2"),
      v("JAVA_HOME", "System", "C:\\jdk"),
    ]);
    expect(entries.map((e) => [e.position, e.value, e.variable.scope])).toEqual([
      [1, "C:\\s1", "System"],
      [2, "C:\\s2", "System"],
      [3, "C:\\u", "User"],
    ]);
  });

  it("marks later entries for the same folder, ignoring case, quotes and a trailing backslash", () => {
    const entries = effectivePath([
      v("PATH", "System", "C:\\Tools\\;C:\\Other"),
      v("PATH", "User", '"c:\\tools";C:\\Mine;C:\\other'),
    ]);
    expect(entries.map((e) => e.duplicateOf)).toEqual([null, null, 1, null, 2]);
  });
});

describe("LIBPATH and OS2LIBPATH", () => {
  const vars = [
    v("LIBPATH", "System", "C:\\syslib"),
    v("libpath", "User", "C:\\mylib"),
    v("OS2LIBPATH", "System", "C:\\os2"),
    v("OS2LIBPATH", "User", "C:\\myos2"),
    v("PATH", "System", "C:\\Windows"),
  ];

  it("combines them like PATH instead of overriding", () => {
    expect(findOverride(vars, vars[1])).toBeNull();
    const merged = effectiveEnvironment(vars).filter((e) => e.source === "Merged");
    expect(merged.map((e) => [e.name, e.value])).toEqual([
      ["LIBPATH", "C:\\syslib;C:\\mylib"],
      ["OS2LIBPATH", "C:\\os2;C:\\myos2"],
    ]);
  });

  it("keeps them out of the PATH search order", () => {
    expect(effectivePath(vars).map((e) => e.value)).toEqual(["C:\\Windows"]);
  });
});
