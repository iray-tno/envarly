import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type ListEntry, SortableListEditor } from "./SortableListEditor";

// Two entries share a value, as a PATH can: rows are told apart by id.
const ENTRIES: ListEntry[] = [
  { id: "a", value: "C:\\one" },
  { id: "b", value: "C:\\two" },
  { id: "c", value: "C:\\one" },
];

const onBeforeChange = vi.fn();
let ids: string[];

function Harness({ readOnly = false }: { readOnly?: boolean }) {
  const [entries, setEntries] = useState(ENTRIES);
  ids = entries.map((e) => e.id);
  return (
    <SortableListEditor
      separator=";"
      entries={entries}
      onEntriesChange={setEntries}
      onBeforeChange={onBeforeChange}
      readOnly={readOnly}
    />
  );
}

const handles = () => screen.getAllByRole("button", { name: /^Reorder / });
const fields = () => screen.getAllByRole("textbox", { name: /^Entry: / });

describe("SortableListEditor reordering", () => {
  beforeEach(() => onBeforeChange.mockClear());

  it("moves a row with the handle: pick up, move, drop", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    handles()[0].focus();
    await user.keyboard(" {ArrowDown}{ArrowDown}");
    expect(ids).toEqual(["a", "b", "c"]);
    await user.keyboard(" ");
    expect(ids).toEqual(["b", "c", "a"]);
    expect(onBeforeChange).toHaveBeenCalledTimes(1);
    expect(handles()[2]).toHaveFocus();
  });

  it("puts a picked up row back on Escape", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    handles()[0].focus();
    await user.keyboard(" {ArrowDown}{Escape}");
    expect(ids).toEqual(["a", "b", "c"]);
    expect(onBeforeChange).not.toHaveBeenCalled();
  });

  it("moves a row with Alt+arrow in its text field, and keeps focus there", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(fields()[2]);
    await user.keyboard("{Alt>}{ArrowUp}{/Alt}");
    expect(ids).toEqual(["a", "c", "b"]);
    expect(onBeforeChange).toHaveBeenCalledTimes(1);
    expect(fields()[1]).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(fields()[0]).toHaveFocus();
  });

  it("cannot be reordered when read-only", async () => {
    const user = userEvent.setup();
    render(<Harness readOnly />);
    for (const handle of handles()) expect(handle).toBeDisabled();
    await user.click(fields()[0]);
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    expect(ids).toEqual(["a", "b", "c"]);
  });
});
