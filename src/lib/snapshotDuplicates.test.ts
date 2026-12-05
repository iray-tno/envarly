import { describe, expect, it } from "vitest";
import type { EnvSnapshot, SnapshotMeta } from "../types";
import { AUTO_SNAPSHOT_LABEL, findDuplicateSnapshots } from "./snapshotDuplicates";

const env = (path: string): EnvSnapshot => ({
  user: { PATH: { value: path, kind: "ExpandString" } },
  system: {},
  otherUser: null,
});

const snap = (
  id: string,
  createdAt: string,
  label: string,
  snapshot: EnvSnapshot,
): SnapshotMeta => ({
  version: 2,
  id,
  createdAt,
  label,
  snapshot,
});

describe("findDuplicateSnapshots", () => {
  it("reports nothing when every snapshot differs", () => {
    const list = [snap("a", "2026-01-02", "a", env("A")), snap("b", "2026-01-01", "b", env("B"))];
    expect(findDuplicateSnapshots(list).size).toBe(0);
  });

  it("keeps the oldest snapshot the user saved, even over an older automatic one", () => {
    const list = [
      snap("new-auto", "2026-01-03", AUTO_SNAPSHOT_LABEL, env("A")),
      snap("mine", "2026-01-02", "my backup", env("A")),
      snap("old-auto", "2026-01-01", AUTO_SNAPSHOT_LABEL, env("A")),
    ];
    const duplicates = findDuplicateSnapshots(list);
    expect([...duplicates.keys()].sort()).toEqual(["new-auto", "old-auto"]);
    expect(duplicates.get("new-auto")?.id).toBe("mine");
  });

  it("keeps the oldest when all identical snapshots are automatic", () => {
    const list = [
      snap("b", "2026-01-02", AUTO_SNAPSHOT_LABEL, env("A")),
      snap("a", "2026-01-01", AUTO_SNAPSHOT_LABEL, env("A")),
    ];
    expect(findDuplicateSnapshots(list).get("b")?.id).toBe("a");
  });

  it("ignores key order and treats a different registry type as a difference", () => {
    const reordered: EnvSnapshot = {
      user: { B: { value: "2", kind: "String" }, A: { value: "1", kind: "String" } },
      system: {},
      otherUser: null,
    };
    const ordered: EnvSnapshot = {
      user: { A: { value: "1", kind: "String" }, B: { value: "2", kind: "String" } },
      system: {},
      otherUser: null,
    };
    const otherKind: EnvSnapshot = {
      user: { A: { value: "1", kind: "ExpandString" }, B: { value: "2", kind: "String" } },
      system: {},
      otherUser: null,
    };
    const duplicates = findDuplicateSnapshots([
      snap("x", "2026-01-02", "x", reordered),
      snap("y", "2026-01-01", "y", ordered),
      snap("z", "2026-01-03", "z", otherKind),
    ]);
    expect([...duplicates.keys()]).toEqual(["x"]);
  });
});
