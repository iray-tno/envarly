import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { type FlatVar, varKey } from "./types";
import { VarTable } from "./VarTable";

const vars: FlatVar[] = [
  { name: "A", value: "1", scope: "User", valueKind: null },
  { name: "B", value: "2", scope: "User", valueKind: null },
];

function Harness() {
  const [checked, setChecked] = useState<Record<string, boolean>>({ [varKey(vars[0])]: true });
  return (
    <VarTable
      vars={vars}
      checked={checked}
      onToggle={(key) => setChecked((c) => ({ ...c, [key]: !c[key] }))}
      onToggleAll={(val) => setChecked(Object.fromEntries(vars.map((v) => [varKey(v), val])))}
    />
  );
}

describe("VarTable", () => {
  it("shows a partly chosen list as mixed, and select-all chooses every row", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const all = screen.getByRole("checkbox", { name: "Select all" });
    expect(all).toHaveAttribute("aria-checked", "mixed");

    await user.click(all);
    expect(all).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("checkbox", { name: "B" })).toBeChecked();
  });

  it("toggles a row once whether its checkbox or the row itself is clicked", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const b = screen.getByRole("checkbox", { name: "B" });

    await user.click(b);
    expect(b).toBeChecked();

    await user.click(screen.getByText("2"));
    expect(b).not.toBeChecked();
  });
});
