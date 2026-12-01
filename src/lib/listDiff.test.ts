import { describe, expect, it } from "vitest";
import { collapseUnchanged, diffList, isList, splitList } from "./listDiff";

const ops = (oldEntries: string[], newEntries: string[]) =>
  diffList(oldEntries, newEntries).map(
    (l) => `${{ same: " ", added: "+", removed: "-" }[l.kind]}${l.entry}`,
  );

describe("splitList / isList", () => {
  it("splits on ; and drops blanks and surrounding spaces", () => {
    expect(splitList(" C:\\a ;;C:\\b; ")).toEqual(["C:\\a", "C:\\b"]);
  });

  it("treats a value with two or more entries as a list", () => {
    expect(isList("C:\\a;C:\\b")).toBe(true);
    expect(isList("C:\\a;")).toBe(false);
    expect(isList("plain")).toBe(false);
  });
});

describe("diffList", () => {
  it("shows an insertion in place", () => {
    expect(ops(["a", "b", "c"], ["a", "x", "b", "c"])).toEqual([" a", "+x", " b", " c"]);
  });

  it("shows a removal in place, not at the top", () => {
    expect(ops(["a", "b", "c"], ["a", "c"])).toEqual([" a", "-b", " c"]);
  });

  it("shows a replacement as removal then addition", () => {
    expect(ops(["a", "b", "c"], ["a", "x", "c"])).toEqual([" a", "-b", "+x", " c"]);
  });

  it("shows a move as removed where it was and added where it is", () => {
    expect(ops(["a", "b", "c"], ["c", "a", "b"])).toEqual(["+c", " a", " b", "-c"]);
  });

  it("counts duplicate entries", () => {
    expect(ops(["a", "b"], ["a", "b", "a"])).toEqual([" a", " b", "+a"]);
    expect(ops(["a", "a", "b"], ["a", "b"])).toEqual([" a", "-a", " b"]);
  });

  it("handles an empty side", () => {
    expect(ops([], ["a", "b"])).toEqual(["+a", "+b"]);
    expect(ops(["a", "b"], [])).toEqual(["-a", "-b"]);
  });

  it("gives every line a unique key, even for duplicates", () => {
    const keys = diffList(["a", "a"], ["a", "a", "a"]).map((l) => l.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("collapseUnchanged", () => {
  const entries = Array.from({ length: 10 }, (_, i) => `p${i}`);

  it("keeps context lines around a change and folds the rest", () => {
    const next = entries.map((e) => (e === "p5" ? "x" : e));
    const rows = collapseUnchanged(diffList(entries, next), 1);
    expect(rows.map((r) => (r.kind === "collapsed" ? `…${r.count}` : r.entry))).toEqual([
      "…4",
      "p4",
      "p5",
      "x",
      "p6",
      "…3",
    ]);
  });

  it("shows a single hidden line rather than folding it", () => {
    const next = entries.map((e) => (e === "p2" ? "x" : e));
    const rows = collapseUnchanged(diffList(entries, next), 1);
    expect(rows[0]).toMatchObject({ kind: "same", entry: "p0" });
  });

  it("folds everything when nothing changed", () => {
    expect(collapseUnchanged(diffList(entries, entries), 2)).toEqual([
      { kind: "collapsed", count: 10, key: "collapsed:0" },
    ]);
  });
});
