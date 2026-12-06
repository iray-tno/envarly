import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { EnvVar, VarScope } from "../../types";
import { EffectiveEnvPanel } from "./EffectiveEnvPanel";

const v = (name: string, scope: VarScope, value: string): EnvVar => ({
  name,
  scope,
  value,
  valueKind: "String",
  listSeparator: name === "PATH" ? ";" : null,
});

const userPath = v("PATH", "User", "C:\\Tools;C:\\Mine");
const systemPath = v("PATH", "System", "C:\\Windows;C:\\tools\\");
const vars = [
  v("JAVA_HOME", "User", "C:\\jdk-21"),
  v("JAVA_HOME", "System", "C:\\jdk-17"),
  v("TEMP", "System", "C:\\Temp"),
  userPath,
  systemPath,
];

describe("EffectiveEnvPanel", () => {
  it("lists each name once with the value a new process gets", () => {
    render(<EffectiveEnvPanel vars={vars} onSelectVar={vi.fn()} />);
    const rows = screen.getAllByTestId("effective-var");
    expect(rows).toHaveLength(3);
    const java = rows.find((row) => row.textContent?.includes("JAVA_HOME"));
    expect(java).toHaveTextContent("C:\\jdk-21");
    expect(java).toHaveTextContent("Overrides System: C:\\jdk-17");
    const path = rows.find((row) => row.textContent?.startsWith("PATH"));
    expect(path).toHaveTextContent("C:\\Windows;C:\\tools\\;C:\\Tools;C:\\Mine");
    expect(path).toHaveTextContent("Merged");
  });

  it("shows PATH in search order, marks duplicates, and opens the source PATH", async () => {
    const user = userEvent.setup();
    const onSelectVar = vi.fn();
    render(<EffectiveEnvPanel vars={vars} onSelectVar={onSelectVar} />);

    await user.click(screen.getByRole("radio", { name: /PATH order/ }));
    const rows = screen.getAllByTestId("effective-path-entry");
    expect(rows.map((row) => within(row).getAllByText(/C:/)[0].textContent)).toEqual([
      "C:\\Windows",
      "C:\\tools\\",
      "C:\\Tools",
      "C:\\Mine",
    ]);
    expect(rows[2]).toHaveTextContent("Duplicate of #2");

    await user.click(within(rows[3]).getByText("C:\\Mine"));
    expect(onSelectVar).toHaveBeenCalledWith(userPath);
  });

  it("filters by name or value", async () => {
    const user = userEvent.setup();
    render(<EffectiveEnvPanel vars={vars} onSelectVar={vi.fn()} />);
    await user.type(screen.getByPlaceholderText("Filter"), "temp");
    expect(screen.getAllByTestId("effective-var")).toHaveLength(1);
  });

  it("names the selected account instead of OtherUser", () => {
    render(
      <EffectiveEnvPanel
        vars={[v("GOPATH", "OtherUser", "D:\\go")]}
        personalScopeLabel="alice"
        onSelectVar={vi.fn()}
      />,
    );
    expect(screen.getByTestId("effective-var")).toHaveTextContent("alice");
  });
});
