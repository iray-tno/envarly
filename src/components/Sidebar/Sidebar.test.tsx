import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { StagedChange } from "../../hooks/useStaged";
import type { EnvVar } from "../../types";
import { Sidebar, type SidebarHandle } from "./Sidebar";

const noStaged = new Map<string, StagedChange>();

const makeVar = (name: string, scope: "User" | "System"): EnvVar => ({
  name,
  value: "some-value",
  scope,
  listSeparator: null,
});

const vars: EnvVar[] = [
  makeVar("JAVA_HOME", "User"),
  makeVar("PATH", "User"),
  makeVar("WINDIR", "System"),
  makeVar("SystemRoot", "System"),
];

describe("Sidebar", () => {
  it("renders all variables by default", () => {
    render(
      <Sidebar
        vars={vars}
        selected={null}
        onSelect={vi.fn()}
        onCreateNew={vi.fn()}
        loading={false}
        staged={noStaged}
        personalScope="User"
      />,
    );
    for (const v of vars) {
      expect(screen.getByText(v.name)).toBeInTheDocument();
    }
  });

  it("reveals and focuses the requested scope even through active filters", async () => {
    const ref = createRef<SidebarHandle>();
    const target = makeVar("PATH", "System");
    function Harness() {
      const [selected, setSelected] = useState<EnvVar | null>(null);
      return (
        <Sidebar
          ref={ref}
          selected={selected}
          onSelect={setSelected}
          vars={[...vars, target]}
          onCreateNew={vi.fn()}
          loading={false}
          staged={noStaged}
          personalScope="User"
        />
      );
    }
    render(<Harness />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /^user/i }));
    await user.type(screen.getByPlaceholderText("Search variables..."), "JAVA");
    act(() => ref.current?.reveal(target));
    const button = screen.getByText("PATH").closest("button");
    expect(button).toHaveAttribute("aria-current", "true");
    expect(button).toHaveFocus();
    expect(screen.getByRole("radio", { name: /^system/i })).toBeChecked();
  });

  it("filters by search query", async () => {
    const user = userEvent.setup();
    render(
      <Sidebar
        vars={vars}
        selected={null}
        onSelect={vi.fn()}
        onCreateNew={vi.fn()}
        loading={false}
        staged={noStaged}
        personalScope="User"
      />,
    );
    await user.type(screen.getByPlaceholderText("Search variables..."), "JAVA");
    expect(screen.getByText("JAVA_HOME")).toBeInTheDocument();
    expect(screen.queryByText("PATH")).not.toBeInTheDocument();
  });

  it("filters by User scope", async () => {
    const user = userEvent.setup();
    render(
      <Sidebar
        vars={vars}
        selected={null}
        onSelect={vi.fn()}
        onCreateNew={vi.fn()}
        loading={false}
        staged={noStaged}
        personalScope="User"
      />,
    );
    await user.click(screen.getByRole("radio", { name: /^user/i }));
    expect(screen.getByText("JAVA_HOME")).toBeInTheDocument();
    expect(screen.queryByText("WINDIR")).not.toBeInTheDocument();
  });

  it("calls onSelect when a variable is clicked", async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(
      <Sidebar
        vars={vars}
        selected={null}
        onSelect={onSelect}
        onCreateNew={vi.fn()}
        loading={false}
        staged={noStaged}
        personalScope="User"
      />,
    );
    await user.click(screen.getByText("JAVA_HOME"));
    expect(onSelect).toHaveBeenCalledWith(vars[0]);
  });

  it("selects once from the name and from the rest of the row, and copying does not select", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const onSelect = vi.fn();
    render(
      <Sidebar
        vars={vars}
        selected={null}
        onSelect={onSelect}
        onCreateNew={vi.fn()}
        loading={false}
        staged={noStaged}
        personalScope="User"
      />,
    );
    const name = screen.getByText("JAVA_HOME");
    await user.click(name);
    expect(onSelect).toHaveBeenCalledTimes(1);
    const row = name.closest("li") as HTMLElement;
    await user.click(within(row).getByText("U"));
    expect(onSelect).toHaveBeenCalledTimes(2);
    await user.click(screen.getByRole("button", { name: "Copy value of JAVA_HOME" }));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it("selects and focuses the next variable with the arrow keys", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const names = [...vars].sort((a, b) => a.name.localeCompare(b.name));
    render(
      <Sidebar
        vars={vars}
        selected={names[0]}
        onSelect={onSelect}
        onCreateNew={vi.fn()}
        loading={false}
        staged={noStaged}
        personalScope="User"
      />,
    );
    const button = (name: string) => screen.getByText(name).closest("button") as HTMLElement;
    expect(button(names[0].name)).toHaveAttribute("aria-current", "true");
    expect(button(names[0].name)).toHaveAttribute("tabindex", "0");
    expect(button(names[1].name)).toHaveAttribute("tabindex", "-1");
    button(names[0].name).focus();
    await user.keyboard("{ArrowDown}");
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(names[1]);
    expect(button(names[1].name)).toHaveFocus();
  });

  it("shows loading state", () => {
    render(
      <Sidebar
        vars={[]}
        selected={null}
        onSelect={vi.fn()}
        onCreateNew={vi.fn()}
        loading={true}
        staged={noStaged}
        personalScope="User"
      />,
    );
    expect(screen.getByText("Loading…")).toBeInTheDocument();
  });

  it("shows empty state when no match", async () => {
    const user = userEvent.setup();
    render(
      <Sidebar
        vars={vars}
        selected={null}
        onSelect={vi.fn()}
        onCreateNew={vi.fn()}
        loading={false}
        staged={noStaged}
        personalScope="User"
      />,
    );
    await user.type(screen.getByPlaceholderText("Search variables..."), "ZZZNOMATCH");
    expect(screen.getByText("No variables found")).toBeInTheDocument();
  });

  it("displays scope counts in tabs", () => {
    render(
      <Sidebar
        vars={vars}
        selected={null}
        onSelect={vi.fn()}
        onCreateNew={vi.fn()}
        loading={false}
        staged={noStaged}
        personalScope="User"
      />,
    );
    // All=4, User=2, System=2 — no secret chip when secretCount=0
    const badges = screen.getAllByText(/^\d+$/);
    expect(badges.map((b) => b.textContent)).toEqual(["4", "2", "2"]);
  });

  it("detects secrets from value pattern even with a generic name", async () => {
    const user = userEvent.setup();
    const valueSecretVars: EnvVar[] = [
      {
        name: "MY_KEY",
        value: "ghp_abcdefghijklmnopqrstuvwxyz123456",
        scope: "User",
        listSeparator: null,
      },
      { name: "NORMAL_VAR", value: "hello", scope: "User", listSeparator: null },
    ];
    render(
      <Sidebar
        vars={valueSecretVars}
        selected={null}
        onSelect={vi.fn()}
        onCreateNew={vi.fn()}
        loading={false}
        staged={noStaged}
        personalScope="User"
      />,
    );
    // "GitHub" service badge should appear next to MY_KEY
    await user.hover(screen.getByText("GitHub"));
    expect(await screen.findByRole("tooltip")).toHaveTextContent("GitHub Personal Access Token");
  });

  it("filters to secret variables only via secrets chip", async () => {
    const secretVars: EnvVar[] = [
      makeVar("AWS_SECRET_ACCESS_KEY", "User"),
      makeVar("GITHUB_TOKEN", "System"),
      makeVar("JAVA_HOME", "User"),
    ];
    const user = userEvent.setup();
    render(
      <Sidebar
        vars={secretVars}
        selected={null}
        onSelect={vi.fn()}
        onCreateNew={vi.fn()}
        loading={false}
        staged={noStaged}
        personalScope="User"
      />,
    );
    await user.click(screen.getByRole("button", { name: /secrets/i }));
    expect(screen.getByText("AWS_SECRET_ACCESS_KEY")).toBeInTheDocument();
    expect(screen.getByText("GITHUB_TOKEN")).toBeInTheDocument();
    expect(screen.queryByText("JAVA_HOME")).not.toBeInTheDocument();
  });

  it("swaps the personal-scope tab to the selected account while in switch mode", () => {
    const otherUserVars: EnvVar[] = [
      { name: "THEIR_VAR", value: "v", scope: "OtherUser", listSeparator: null },
      makeVar("WINDIR", "System"),
    ];
    render(
      <Sidebar
        vars={otherUserVars}
        selected={null}
        onSelect={vi.fn()}
        onCreateNew={vi.fn()}
        loading={false}
        staged={noStaged}
        personalScope="OtherUser"
        personalScopeLabel="alice"
      />,
    );
    expect(screen.getByRole("radio", { name: /alice/i })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /^user/i })).not.toBeInTheDocument();
  });

  it("marks a name set in both scopes, but not PATH", () => {
    render(
      <Sidebar
        vars={[...vars, makeVar("JAVA_HOME", "System"), makeVar("PATH", "System")]}
        selected={null}
        onSelect={vi.fn()}
        onCreateNew={vi.fn()}
        loading={false}
        staged={noStaged}
        personalScope="User"
      />,
    );
    expect(screen.getByTestId("sidebar-override-overrides")).toHaveTextContent(
      "Overrides the System variable",
    );
    expect(screen.getByTestId("sidebar-override-overridden")).toHaveTextContent(
      "Overridden by the User variable",
    );
    expect(screen.getAllByTestId(/sidebar-override-/)).toHaveLength(2);
  });
});
