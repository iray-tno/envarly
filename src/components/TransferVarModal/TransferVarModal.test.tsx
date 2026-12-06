import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { EnvVar, VarScope } from "../../types";
import { TransferVarModal } from "./TransferVarModal";

const v = (name: string, scope: VarScope, value = "x"): EnvVar => ({
  name,
  scope,
  value,
  valueKind: "String",
  listSeparator: null,
});

const source = v("JAVA_HOME", "User", "C:\\jdk-21");
const vars = [source, v("JDK", "User"), v("java_home", "System", "C:\\jdk-17")];

const renderModal = (mode: "rename" | "duplicate" | "copy" | "move", onConfirm = vi.fn()) =>
  render(
    <TransferVarModal
      source={source}
      mode={mode}
      vars={vars}
      personalScope="User"
      onConfirm={onConfirm}
      onClose={vi.fn()}
    />,
  );

describe("TransferVarModal", () => {
  it("renames to the typed name in the same scope", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    renderModal("rename", onConfirm);
    const input = screen.getByLabelText("New name");
    await user.clear(input);
    await user.type(input, "JDK_HOME");
    expect(screen.getByTestId("transfer-summary")).toHaveTextContent(
      "Stages JDK_HOME with the same value and type, and deletes JAVA_HOME.",
    );
    await user.click(screen.getByRole("button", { name: "Stage" }));
    expect(onConfirm).toHaveBeenCalledWith("JDK_HOME", "User");
  });

  it("blocks a rename onto an existing name or the same name in another case", async () => {
    const user = userEvent.setup();
    renderModal("rename");
    const input = screen.getByLabelText("New name");
    await user.clear(input);
    await user.type(input, "jdk");
    expect(screen.getByText("jdk already exists in User.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Stage" })).toBeDisabled();

    await user.clear(input);
    await user.type(input, "java_home");
    expect(screen.getByText(/Choose a different name/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Stage" })).toBeDisabled();
  });

  it("starts a rename on the current name without an error, but cannot submit it", () => {
    renderModal("rename");
    expect(screen.getByLabelText("New name")).toHaveValue("JAVA_HOME");
    expect(screen.queryByText(/Choose a different name/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Stage" })).toBeDisabled();
  });

  it("suggests a free name for a duplicate", () => {
    renderModal("duplicate");
    expect(screen.getByLabelText("New name")).toHaveValue("JAVA_HOME_COPY");
  });

  it("warns before a move replaces the variable in the other scope, keeping its spelling", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    renderModal("move", onConfirm);
    expect(screen.queryByLabelText("New name")).not.toBeInTheDocument();
    expect(screen.getByTestId("transfer-overwrite")).toHaveTextContent("C:\\jdk-17");
    await user.click(screen.getByRole("button", { name: "Stage and replace" }));
    expect(onConfirm).toHaveBeenCalledWith("java_home", "System");
  });
});
