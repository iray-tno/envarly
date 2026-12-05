import { describe, expect, it } from "vitest";
import type { EnvVar, VarScope } from "../types";
import { findDeletedReferences, findReferrers, referencedNames } from "./references";

const v = (name: string, value: string, scope: VarScope = "User"): EnvVar => ({
  name,
  value,
  scope,
  listSeparator: null,
});

describe("referencedNames", () => {
  it("collects every %NAME% reference, upper-cased", () => {
    expect([...referencedNames("%java_home%\\bin;%Path%;C:\\tools")]).toEqual([
      "JAVA_HOME",
      "PATH",
    ]);
  });
});

describe("findReferrers", () => {
  it("matches case-insensitively and leaves out the variable itself", () => {
    const vars = [
      v("JAVA_HOME", "C:\\jdk"),
      v("PATH", "%Java_Home%\\bin;%PATH%"),
      v("MAVEN_OPTS", "-Xmx1g"),
    ];
    expect(findReferrers(vars, "java_home").map((x) => x.name)).toEqual(["PATH"]);
    expect(findReferrers(vars, "PATH")).toEqual([]);
  });
});

describe("findDeletedReferences", () => {
  it("reports an unresolved reference when nothing else defines the name", () => {
    const vars = [v("JAVA_HOME", "C:\\jdk"), v("PATH", "%JAVA_HOME%\\bin")];
    const [ref] = findDeletedReferences(vars, [{ name: "JAVA_HOME", scope: "User" }]);
    expect(ref.referrers.map((x) => x.name)).toEqual(["PATH"]);
    expect(ref.fallback).toEqual({ kind: "unresolved" });
  });

  it("falls back to the same name in another scope", () => {
    const vars = [
      v("JAVA_HOME", "C:\\jdk-user", "User"),
      v("JAVA_HOME", "C:\\jdk-system", "System"),
      v("PATH", "%JAVA_HOME%\\bin"),
    ];
    const [ref] = findDeletedReferences(vars, [{ name: "JAVA_HOME", scope: "User" }]);
    expect(ref.fallback).toEqual({ kind: "scope", scope: "System" });
  });

  it("falls back to the value Windows provides for built-in names", () => {
    const vars = [v("USERPROFILE", "D:\\me"), v("CARGO_HOME", "%USERPROFILE%\\.cargo")];
    const [ref] = findDeletedReferences(vars, [{ name: "USERPROFILE", scope: "User" }]);
    expect(ref.fallback).toEqual({ kind: "windows" });
  });

  it("ignores deletions nothing refers to, and referrers that are deleted too", () => {
    const vars = [v("A", "1"), v("B", "%A%"), v("C", "3")];
    expect(
      findDeletedReferences(vars, [
        { name: "A", scope: "User" },
        { name: "B", scope: "User" },
        { name: "C", scope: "User" },
      ]),
    ).toEqual([]);
  });
});
