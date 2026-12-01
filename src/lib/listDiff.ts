/** One entry of a `;`-separated value, as a line of an ordered diff. */
export interface ListDiffLine {
  kind: "same" | "added" | "removed";
  entry: string;
  /** Stable React key: unique within one diff, even for duplicate entries. */
  key: string;
}

/** A run of unchanged entries folded away, or a line that is shown. */
export type ListDiffRow = ListDiffLine | { kind: "collapsed"; count: number; key: string };

export function splitList(value: string): string[] {
  return value
    .split(";")
    .map((e) => e.trim())
    .filter(Boolean);
}

export function isList(value: string): boolean {
  return value.includes(";") && splitList(value).length > 1;
}

/**
 * Line diff of two entry lists, in order, like `diff` on one entry per line:
 * a longest common subsequence stays "same", and in each changed stretch the
 * removed entries come before the added ones. A moved entry shows as removed
 * where it was and added where it is now, since order is what PATH resolves by.
 */
export function diffList(oldEntries: string[], newEntries: string[]): ListDiffLine[] {
  // Trim the common head and tail first: most edits touch a few entries, and
  // this keeps the quadratic table to the part that actually differs.
  let head = 0;
  while (
    head < oldEntries.length &&
    head < newEntries.length &&
    oldEntries[head] === newEntries[head]
  ) {
    head++;
  }
  let tail = 0;
  while (
    tail < oldEntries.length - head &&
    tail < newEntries.length - head &&
    oldEntries[oldEntries.length - 1 - tail] === newEntries[newEntries.length - 1 - tail]
  ) {
    tail++;
  }
  const a = oldEntries.slice(head, oldEntries.length - tail);
  const b = newEntries.slice(head, newEntries.length - tail);

  // lcs[i][j] = LCS length of a[i..] and b[j..].
  const lcs = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const ops: Omit<ListDiffLine, "key">[] = oldEntries
    .slice(0, head)
    .map((entry) => ({ kind: "same" as const, entry }));
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      ops.push({ kind: "same", entry: a[i] });
      i++;
      j++;
    } else if (j >= b.length || (i < a.length && lcs[i + 1][j] >= lcs[i][j + 1])) {
      ops.push({ kind: "removed", entry: a[i] });
      i++;
    } else {
      ops.push({ kind: "added", entry: b[j] });
      j++;
    }
  }
  for (const entry of oldEntries.slice(oldEntries.length - tail)) {
    ops.push({ kind: "same", entry });
  }

  return ops.map((op, index) => ({ ...op, key: `${index}:${op.kind}:${op.entry}` }));
}

/**
 * Fold runs of unchanged lines, keeping `context` lines next to each change,
 * the way a unified diff shows hunks. A fold that would hide a single line
 * shows that line instead.
 */
export function collapseUnchanged(lines: ListDiffLine[], context: number): ListDiffRow[] {
  const keep = lines.map((line) => line.kind !== "same");
  lines.forEach((line, index) => {
    if (line.kind === "same") return;
    for (let k = Math.max(0, index - context); k <= index + context && k < lines.length; k++) {
      keep[k] = true;
    }
  });

  const rows: ListDiffRow[] = [];
  let index = 0;
  while (index < lines.length) {
    if (keep[index]) {
      rows.push(lines[index]);
      index++;
      continue;
    }
    const start = index;
    while (index < lines.length && !keep[index]) index++;
    if (index - start === 1) rows.push(lines[start]);
    else rows.push({ kind: "collapsed", count: index - start, key: `collapsed:${start}` });
  }
  return rows;
}
