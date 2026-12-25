import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { EnvVar } from "../types";
import { stagedKey, useStaged } from "./useStaged";

const vars: EnvVar[] = [
  {
    name: "PATH",
    scope: "User",
    value: "C:\\bin",
    valueKind: "ExpandString",
    listSeparator: ";",
  },
  {
    name: "JAVA_HOME",
    scope: "User",
    value: "C:\\jdk21",
    valueKind: "String",
    listSeparator: null,
  },
  {
    name: "WINDIR",
    scope: "System",
    value: "C:\\Windows",
    valueKind: "String",
    listSeparator: null,
  },
];

describe("stagedKey", () => {
  it("formats as Scope:name", () => {
    expect(stagedKey("PATH", "User")).toBe("User:PATH");
    expect(stagedKey("WINDIR", "System")).toBe("System:WINDIR");
  });
});

describe("useStaged — stageSet", () => {
  it("starts with an empty staged map", () => {
    const { result } = renderHook(() => useStaged(vars));
    expect(result.current.staged.size).toBe(0);
  });

  it("adds a set change with the correct originalValue and newValue", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageSet("JAVA_HOME", "User", "C:\\jdk22");
    });
    const change = result.current.staged.get("User:JAVA_HOME");
    expect(change?.kind).toBe("set");
    expect(change?.originalValue).toBe("C:\\jdk21");
    expect(change?.newValue).toBe("C:\\jdk22");
    expect(change?.newValueKind).toBe("String");
  });

  it("preserves the current type when Auto is selected", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageSet("PATH", "User", "%USERPROFILE%\\tools");
    });
    expect(result.current.staged.get("User:PATH")?.newValueKind).toBe("ExpandString");
  });

  it("allows an explicit type-only change", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageSet("JAVA_HOME", "User", "C:\\jdk21", "ExpandString");
    });
    expect(result.current.staged.get("User:JAVA_HOME")?.newValueKind).toBe("ExpandString");
  });

  it("removes the entry when new value matches the original (auto-unstage)", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageSet("JAVA_HOME", "User", "C:\\jdk22");
    });
    expect(result.current.staged.size).toBe(1);
    act(() => {
      result.current.stageSet("JAVA_HOME", "User", "C:\\jdk21");
    });
    expect(result.current.staged.size).toBe(0);
  });

  it("uses null originalValue for a brand-new variable", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageSet("NEW_VAR", "User", "hello");
    });
    const change = result.current.staged.get("User:NEW_VAR");
    expect(change?.originalValue).toBeNull();
    expect(change?.newValue).toBe("hello");
  });
});

describe("useStaged — stageDelete", () => {
  it("stages a deletion with correct originalValue", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageDelete("JAVA_HOME", "User");
    });
    const change = result.current.staged.get("User:JAVA_HOME");
    expect(change?.kind).toBe("delete");
    expect(change?.originalValue).toBe("C:\\jdk21");
    expect(change?.newValue).toBeNull();
  });

  it("is a no-op for variables not in the registry", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageDelete("DOES_NOT_EXIST", "User");
    });
    expect(result.current.staged.size).toBe(0);
  });
});

describe("useStaged — unstage / clearStaged", () => {
  it("unstage removes only the specified entry", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageSet("JAVA_HOME", "User", "C:\\jdk22");
      result.current.stageSet("WINDIR", "System", "C:\\Win11");
    });
    expect(result.current.staged.size).toBe(2);
    act(() => {
      result.current.unstage("JAVA_HOME", "User");
    });
    expect(result.current.staged.size).toBe(1);
    expect(result.current.staged.has("User:JAVA_HOME")).toBe(false);
    expect(result.current.staged.has("System:WINDIR")).toBe(true);
  });

  it("clearStaged empties the map", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageSet("JAVA_HOME", "User", "C:\\jdk22");
      result.current.stageSet("WINDIR", "System", "C:\\Win11");
    });
    act(() => {
      result.current.clearStaged();
    });
    expect(result.current.staged.size).toBe(0);
  });
});

describe("useStaged — effectiveVars", () => {
  it("reflects staged set changes in the merged view", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageSet("JAVA_HOME", "User", "C:\\jdk22");
    });
    const javaHome = result.current.effectiveVars.find((v) => v.name === "JAVA_HOME");
    expect(javaHome?.value).toBe("C:\\jdk22");
  });

  it("keeps staged-deleted vars visible (for sidebar D marker)", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageDelete("JAVA_HOME", "User");
    });
    const names = result.current.effectiveVars.map((v) => v.name);
    expect(names).toContain("JAVA_HOME");
  });

  it("includes brand-new staged vars not yet in the registry", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageSet("NEW_VAR", "User", "hello");
    });
    const names = result.current.effectiveVars.map((v) => v.name);
    expect(names).toContain("NEW_VAR");
  });

  it("is sorted by scope then name", () => {
    const { result } = renderHook(() => useStaged(vars));
    const keys = result.current.effectiveVars.map((v) => `${v.scope}:${v.name}`);
    expect(keys).toEqual([...keys].sort());
  });

  it("infers semicolon separator for PATH and PATHEXT names", () => {
    const { result } = renderHook(() => useStaged([]));
    act(() => {
      result.current.stageSet("PATHEXT", "User", ".COM;.EXE");
    });
    const pathext = result.current.effectiveVars.find((v) => v.name === "PATHEXT");
    expect(pathext?.listSeparator).toBe(";");
  });
});

describe("useStaged — stageImport", () => {
  it("stages multiple set changes at once", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageImport([
        { name: "JAVA_HOME", scope: "User", value: "C:\\jdk22", valueKind: "String" },
        { name: "NEW_VAR", scope: "User", value: "new", valueKind: "String" },
      ]);
    });
    expect(result.current.staged.size).toBe(2);
    expect(result.current.staged.get("User:JAVA_HOME")?.newValue).toBe("C:\\jdk22");
    expect(result.current.staged.get("User:NEW_VAR")?.newValue).toBe("new");
  });

  it("skips entries whose value matches the original (no-op diff)", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageImport([
        { name: "JAVA_HOME", scope: "User", value: "C:\\jdk21", valueKind: "String" },
      ]);
    });
    expect(result.current.staged.size).toBe(0);
  });

  it("stages deletes when provided alongside sets", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageImport(
        [{ name: "JAVA_HOME", scope: "User", value: "C:\\jdk22", valueKind: "String" }],
        [{ name: "WINDIR", scope: "System" }],
      );
    });
    expect(result.current.staged.get("User:JAVA_HOME")?.kind).toBe("set");
    expect(result.current.staged.get("System:WINDIR")?.kind).toBe("delete");
  });
});

describe("useStaged — stageTransfer", () => {
  it("stages the new name and deletes the old one for a rename", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageTransfer(
        { name: "JDK_HOME", scope: "User", value: "C:\\jdk21", valueKind: "String" },
        { name: "JAVA_HOME", scope: "User" },
      );
    });
    expect(result.current.staged.get("User:JDK_HOME")).toMatchObject({
      kind: "set",
      originalValue: null,
      newValue: "C:\\jdk21",
    });
    expect(result.current.staged.get("User:JAVA_HOME")?.kind).toBe("delete");
  });

  it("keeps the registry type when moving to another scope", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageTransfer(
        { name: "PATH", scope: "System", value: "C:\\bin", valueKind: "ExpandString" },
        null,
      );
    });
    expect(result.current.staged.get("System:PATH")).toMatchObject({
      newValue: "C:\\bin",
      newValueKind: "ExpandString",
    });
  });

  it("unstages a source that was only a staged addition", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageSet("DRAFT", "User", "x");
    });
    act(() => {
      result.current.stageTransfer(
        { name: "FINAL", scope: "User", value: "x", valueKind: "String" },
        { name: "DRAFT", scope: "User" },
      );
    });
    expect(result.current.staged.has("User:DRAFT")).toBe(false);
    expect(result.current.staged.get("User:FINAL")?.kind).toBe("set");
  });
});

describe("useStaged — rebaseStaged", () => {
  const conflict = {
    name: "PATH",
    scope: "User" as const,
    current: { value: "C:\\bin;C:\\new", kind: "String" as const },
  };

  it("keeps the staged value and bases it on what the registry holds now", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => {
      result.current.stageSet("PATH", "User", "C:\\mine");
      result.current.stageSet("JAVA_HOME", "User", "C:\\jdk25");
    });
    const untouched = result.current.staged.get("User:JAVA_HOME");
    act(() => result.current.rebaseStaged([conflict]));
    expect(result.current.staged.get("User:PATH")).toMatchObject({
      originalValue: "C:\\bin;C:\\new",
      originalValueKind: "String",
      newValue: "C:\\mine",
      conflicted: true,
    });
    expect(result.current.staged.get("User:JAVA_HOME")).toBe(untouched);
  });

  it("turns an edit into an addition when the variable is gone", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => result.current.stageSet("PATH", "User", "C:\\mine"));
    act(() => result.current.rebaseStaged([{ ...conflict, current: null }]));
    expect(result.current.staged.get("User:PATH")).toMatchObject({
      originalValue: null,
      originalValueKind: null,
    });
  });

  it("rebases a deletion, and editing the variable again clears the mark", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => result.current.stageDelete("PATH", "User"));
    act(() => result.current.rebaseStaged([conflict]));
    expect(result.current.staged.get("User:PATH")).toMatchObject({
      kind: "delete",
      originalValue: "C:\\bin;C:\\new",
      conflicted: true,
    });
    act(() => result.current.stageSet("PATH", "User", "C:\\mine"));
    expect(result.current.staged.get("User:PATH")).not.toHaveProperty("conflicted");
  });
});

// Windows names are case-insensitive: "Path" and the registry's "PATH" are one variable.
describe("useStaged — names that differ only in case", () => {
  const pathValue = { value: "C:\\new", kind: "ExpandString" as const };

  it("import overwrites the existing variable instead of adding a second one", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() =>
      result.current.stageImport([
        { name: "Path", scope: "User", value: "C:\\new", valueKind: "ExpandString" },
        { name: "java_home", scope: "User", value: "C:\\jdk21", valueKind: "String" },
      ]),
    );
    expect([...result.current.staged.values()]).toEqual([
      expect.objectContaining({ kind: "set", name: "PATH", originalValue: "C:\\bin" }),
    ]);
    expect(result.current.effectiveVars).toHaveLength(vars.length);
  });

  it("restoring a snapshot sets the variable and does not delete it", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() =>
      result.current.stageSnapshot({
        user: { Path: pathValue, Java_Home: { value: "C:\\jdk21", kind: "String" } },
        system: { windir: { value: "C:\\Windows", kind: "String" } },
        otherUser: null,
      }),
    );
    expect([...result.current.staged.values()]).toEqual([
      expect.objectContaining({ kind: "set", name: "PATH", newValue: "C:\\new" }),
    ]);
  });

  it("stageSet and a later import change the same staged variable", () => {
    const { result } = renderHook(() => useStaged(vars));
    act(() => result.current.stageSet("path", "User", "C:\\one"));
    act(() => result.current.stageSet("NewVar", "User", "1"));
    act(() =>
      result.current.stageImport([
        { name: "NEWVAR", scope: "User", value: "2", valueKind: "String" },
      ]),
    );
    expect([...result.current.staged.values()].map((c) => [c.name, c.newValue])).toEqual([
      ["PATH", "C:\\one"],
      ["NewVar", "2"],
    ]);
  });
});
