import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CommandPalette } from "./CommandPalette";

describe("CommandPalette", () => {
  const commands = () => [
    { id: "a", label: "Refresh", group: "Actions", onSelect: vi.fn() },
    { id: "b", label: "JAVA_HOME", group: "Variables — User", onSelect: vi.fn() },
  ];

  it("narrows by the typed text and runs the command on Enter, then closes", async () => {
    const user = userEvent.setup();
    const list = commands();
    const onOpenChange = vi.fn();
    render(<CommandPalette open onOpenChange={onOpenChange} commands={list} portal={false} />);
    await user.type(screen.getByRole("combobox"), "java");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["JAVA_HOME"]);
    await user.keyboard("{Enter}");
    expect(list[1].onSelect).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("says when nothing matches", async () => {
    const user = userEvent.setup();
    render(<CommandPalette open onOpenChange={vi.fn()} commands={commands()} portal={false} />);
    await user.type(screen.getByRole("combobox"), "zzzz");
    expect(screen.getAllByText("No results").length).toBeGreaterThan(0);
    expect(screen.getByRole("dialog", { name: "Command palette" })).toBeInTheDocument();
  });

  it("renders nothing while closed", () => {
    render(
      <CommandPalette open={false} onOpenChange={vi.fn()} commands={commands()} portal={false} />,
    );
    expect(screen.queryByTestId("command-palette")).not.toBeInTheDocument();
  });
});
