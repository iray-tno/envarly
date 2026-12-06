import { describe, expect, it } from "vitest";
import type { EnvVar, VarScope } from "../types";
import { checkTransfer, duplicateName, otherScope } from "./varTransfer";

const v = (name: string, scope: VarScope, value = "x"): EnvVar => ({
  name,
  scope,
  value,
  valueKind: "String",
  listSeparator: null,
});

const source = v("JAVA_HOME", "User", "C:\\jdk");
const vars = [source, v("JDK", "User"), v("java_home", "System", "C:\\old")];

describe("checkTransfer", () => {
  it("accepts a free new name", () => {
    expect(checkTransfer(vars, source, "rename", "JDK_HOME", "User")).toEqual({
      problem: null,
      overwrites: null,
    });
  });

  it("rejects the same name, in any case, for rename and duplicate", () => {
    expect(checkTransfer(vars, source, "rename", "java_home", "User").problem).toBe("same_name");
    expect(checkTransfer(vars, source, "duplicate", "JAVA_HOME", "User").problem).toBe("same_name");
  });

  it("rejects a name another variable in the scope already uses", () => {
    expect(checkTransfer(vars, source, "rename", "jdk", "User").problem).toBe("exists");
  });

  it("rejects names Windows does not allow", () => {
    expect(checkTransfer(vars, source, "duplicate", "A=B", "User").problem).toBe("invalid_name");
    expect(checkTransfer(vars, source, "rename", "", "User").problem).toBe("invalid_name");
  });

  it("allows copy and move over an existing variable but reports it", () => {
    const result = checkTransfer(vars, source, "move", "JAVA_HOME", "System");
    expect(result.problem).toBeNull();
    expect(result.overwrites).toBe(vars[2]);
  });
});

describe("otherScope", () => {
  it("pairs the personal scope with System", () => {
    expect(otherScope("User", "User")).toBe("System");
    expect(otherScope("OtherUser", "OtherUser")).toBe("System");
    expect(otherScope("System", "OtherUser")).toBe("OtherUser");
  });
});

describe("duplicateName", () => {
  it("adds _COPY, then a number until the name is free in that scope", () => {
    expect(duplicateName(vars, "JDK", "User")).toBe("JDK_COPY");
    const taken = [...vars, v("JDK_COPY", "User"), v("jdk_copy2", "User")];
    expect(duplicateName(taken, "JDK", "User")).toBe("JDK_COPY3");
    expect(duplicateName(taken, "JDK", "System")).toBe("JDK_COPY");
  });
});
