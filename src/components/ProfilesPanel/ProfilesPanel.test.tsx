import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../../api";
import type { EnvVar } from "../../types";
import { ProfilesPanel } from "./ProfilesPanel";

const variable = (name: string, value: string, scope: EnvVar["scope"] = "User"): EnvVar => ({
  name,
  value,
  scope,
  valueKind: "String",
  listSeparator: null,
});

afterEach(() => vi.restoreAllMocks());

describe("Terminal profiles", () => {
  it("copies only selected variables, warns before plaintext writes and resets confirmation on edit", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "listProfiles").mockResolvedValue([]);
    const template = vi.spyOn(api, "profileTemplate").mockResolvedValue("[set]\nTOKEN = 'abc'");
    vi.spyOn(api, "inspectProfile").mockResolvedValue({ description: null, hasSecrets: true });
    const save = vi.spyOn(api, "saveProfile").mockResolvedValue();
    render(
      <ProfilesPanel
        vars={[
          variable("TOKEN", "abc"),
          variable("TOKEN", "old", "System"),
          variable("HOME", "x"),
          variable("Path", "x"),
          variable("ENVARLY_PROFILE", "test"),
        ]}
      />,
    );
    await user.click(await screen.findByText("New profile"));
    await user.type(screen.getByLabelText("Profile name"), "tools");
    expect(screen.queryByText("abc")).toBeNull();
    expect(screen.queryByText("Path")).toBeNull();
    expect(screen.queryByText("ENVARLY_PROFILE")).toBeNull();
    await user.click(screen.getByRole("checkbox", { name: "TOKEN" }));
    expect(screen.getByRole("alert")).toHaveTextContent("secrets");
    await user.click(screen.getByText("Edit TOML"));
    expect(template).toHaveBeenCalledWith("tools", [["TOKEN", "abc"]]);
    await user.click(await screen.findByText("Save profile"));
    expect(await screen.findByText("Save as plain text")).toBeVisible();
    expect(save).not.toHaveBeenCalled();
    const edited = "[set]\nTOKEN = 'changed'";
    fireEvent.change(screen.getByLabelText("tools.toml"), { target: { value: edited } });
    await user.click(screen.getByText("Save profile"));
    expect(save).not.toHaveBeenCalled();
    await user.click(await screen.findByText("Save as plain text"));
    expect(save).toHaveBeenCalledWith("tools", edited, null);
    expect(await screen.findByRole("status")).toHaveTextContent("Saved tools.toml");
  });

  it("allows repairing a broken file, keeping the editor open if it changed on disk", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "listProfiles").mockResolvedValue([
      { name: "bad", description: null, error: "line 1: invalid" },
    ]);
    vi.spyOn(api, "readProfile").mockResolvedValue("[set");
    vi.spyOn(api, "inspectProfile").mockResolvedValue({ description: null, hasSecrets: false });
    const save = vi.spyOn(api, "saveProfile").mockRejectedValue("changed on disk");
    render(<ProfilesPanel vars={[]} />);
    expect(await screen.findByText("line 1: invalid")).toBeVisible();
    expect(screen.getByRole("button", { name: "Copy use" })).toBeDisabled();
    await user.click(screen.getByText("Edit"));
    const editor = await screen.findByLabelText("bad.toml");
    fireEvent.change(editor, { target: { value: "[set]" } });
    await user.click(screen.getByText("Save profile"));
    expect(await screen.findByRole("alert")).toHaveTextContent("changed on disk");
    expect(editor).toHaveValue("[set]");
    expect(save).toHaveBeenCalledWith("bad", "[set]", "[set");
  });

  it("copies use and off for the selected shell and opens the file or directory", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "listProfiles").mockResolvedValue([
      { name: "work", description: "My tools", error: null },
    ]);
    const open = vi.spyOn(api, "openProfile").mockResolvedValue();
    vi.spyOn(api, "profileCommands").mockImplementation(async (name) => ({
      pwsh: "ps",
      bash: `sh ${name ?? "off"}`,
      cmd: "cmd",
    }));
    render(<ProfilesPanel vars={[]} />);
    expect(await screen.findByText("My tools")).toBeVisible();
    await user.selectOptions(screen.getByRole("combobox"), "bash");
    await user.click(screen.getByText("Copy use"));
    await waitFor(async () => expect(await navigator.clipboard.readText()).toBe("sh work"));
    await user.click(screen.getByText("Copy off"));
    await waitFor(async () => expect(await navigator.clipboard.readText()).toBe("sh off"));
    await user.click(screen.getByText("Open in editor"));
    await user.click(screen.getByText("Open folder"));
    expect(open.mock.calls).toEqual([["work"], [null]]);
  });
});
