import { open } from "@tauri-apps/plugin-dialog";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../api";
import i18n from "../../i18n";
import zhCN from "../../locales/zh-CN.json";
import type { EnvVar } from "../../types";
import { applyValidation, PathEditor } from "./PathEditor";

vi.mock("../../api", () => ({
  api: {
    validatePaths: vi.fn(),
    expandPaths: vi.fn(async (paths: string[]) => paths),
    openFolder: vi.fn(async () => {}),
  },
}));

vi.mock("@tauri-apps/plugin-dialog", () => ({
  open: vi.fn(),
}));

const A = "/usr/local/bin";
const B = "/nonexistent/path";
const C = "/usr/bin";
const RAW = `${A};${B};${C}`;

describe("PathEditor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.validatePaths).mockResolvedValue([true, false, true]);
    vi.mocked(open).mockResolvedValue(null);
  });

  it("localizes path validation and row status in Simplified Chinese", async () => {
    const language = i18n.language;
    i18n.addResourceBundle("zh-CN", "translation", zhCN);
    await i18n.changeLanguage("zh-CN");
    try {
      render(<PathEditor rawValue={RAW} onChange={vi.fn()} />);
      expect(await screen.findByText("在磁盘上未找到 1 个路径")).toBeInTheDocument();
      expect(screen.getByText("在磁盘上未找到")).toBeInTheDocument();
      expect(screen.getAllByText("已存在")).toHaveLength(2);
    } finally {
      await i18n.changeLanguage(language);
    }
  });

  it("keeps inconclusive checks separate from missing paths without retrying in a loop", async () => {
    vi.mocked(api.validatePaths).mockResolvedValue([null]);
    render(<PathEditor rawValue={A} onChange={vi.fn()} />);
    expect(await screen.findByText("Could not verify this path")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText("Exists")).not.toBeInTheDocument();
    expect(api.validatePaths).toHaveBeenCalledTimes(1);
  });

  it("renders each path entry", () => {
    render(<PathEditor rawValue={RAW} onChange={vi.fn()} />);
    // Entries are rendered as controlled inputs
    expect(screen.getByDisplayValue(A)).toBeInTheDocument();
    expect(screen.getByDisplayValue(B)).toBeInTheDocument();
    expect(screen.getByDisplayValue(C)).toBeInTheDocument();
  });

  it("marks invalid paths after validation", async () => {
    render(<PathEditor rawValue={RAW} onChange={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getAllByText(/not found/).length).toBeGreaterThan(0);
    });
  });

  it("shows warning count for invalid paths", async () => {
    render(<PathEditor rawValue={RAW} onChange={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText(/1 path not found/i)).toBeInTheDocument();
    });
  });

  it("adds a new entry on Add click", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    vi.mocked(api.validatePaths).mockResolvedValue([true, true]);
    render(<PathEditor rawValue={A} onChange={onChange} />);
    await user.type(screen.getByPlaceholderText(/add new path/i), "/new/path");
    await user.click(screen.getByRole("button", { name: /^add$/i }));
    expect(onChange).toHaveBeenCalledWith(`${A};/new/path`);
  });

  it("adds a selected folder from the new entry controls", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    vi.mocked(api.validatePaths).mockResolvedValue([true, true]);
    vi.mocked(open).mockResolvedValue("/selected/new");
    render(<PathEditor rawValue={A} onChange={onChange} />);

    await user.click(screen.getByRole("button", { name: /browse folder to add/i }));

    expect(open).toHaveBeenCalledWith({
      directory: true,
      multiple: false,
      defaultPath: undefined,
    });
    expect(onChange).toHaveBeenCalledWith(`${A};/selected/new`);
  });

  it("uses the typed new entry value as the folder picker default path", async () => {
    const user = userEvent.setup();
    vi.mocked(open).mockResolvedValue(null);
    render(<PathEditor rawValue={A} onChange={vi.fn()} />);

    await user.type(screen.getByPlaceholderText(/add new path/i), "/partial");
    await user.click(screen.getByRole("button", { name: /browse folder to add/i }));

    expect(open).toHaveBeenCalledWith({
      directory: true,
      multiple: false,
      defaultPath: "/partial",
    });
  });

  it("adds entry on Enter key", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    vi.mocked(api.validatePaths).mockResolvedValue([true]);
    render(<PathEditor rawValue="" onChange={onChange} />);
    await user.type(screen.getByPlaceholderText(/add new path/i), "/my/path{Enter}");
    expect(onChange).toHaveBeenCalledWith("/my/path");
  });

  it("removes an entry when remove button is clicked", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    vi.mocked(api.validatePaths).mockResolvedValue([true, true]);
    render(<PathEditor rawValue={`${A};${C}`} onChange={onChange} />);
    const removeButtons = await screen.findAllByRole("button", { name: /^remove/i });
    await user.click(removeButtons[0]);
    expect(onChange).toHaveBeenCalledWith(C);
  });

  it("updates an entry with the selected folder path", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    vi.mocked(api.validatePaths).mockResolvedValue([true, true]);
    vi.mocked(open).mockResolvedValue("/selected/bin");
    render(<PathEditor rawValue={`${A};${C}`} onChange={onChange} />);

    await user.click(screen.getByRole("button", { name: `Browse folder for ${A}` }));

    expect(open).toHaveBeenCalledWith({
      directory: true,
      multiple: false,
      defaultPath: A,
    });
    expect(onChange).toHaveBeenCalledWith(`/selected/bin;${C}`);
  });

  it("can hide folder picker buttons for non-folder path lists", () => {
    render(<PathEditor rawValue=".COM;.EXE;.BAT" onChange={vi.fn()} allowFolderBrowse={false} />);

    expect(screen.queryByRole("button", { name: /browse folder for/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /browse folder to add/i })).not.toBeInTheDocument();
  });

  it("prevents row edits and controls when read-only", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<PathEditor rawValue={`${A};${C}`} onChange={onChange} readOnly />);

    await user.type(screen.getByDisplayValue(A), "-edited");

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: /^remove/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /browse folder for/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /browse folder to add/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /add/i })).not.toBeInTheDocument();
  });

  it("moves focus between entries with arrow keys", () => {
    vi.mocked(api.validatePaths).mockResolvedValue([true, true]);
    render(<PathEditor rawValue={`${A};${C}`} onChange={vi.fn()} />);

    const first = screen.getByDisplayValue(A);
    const second = screen.getByDisplayValue(C);
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowDown" });
    expect(second).toHaveFocus();

    fireEvent.keyDown(second, { key: "ArrowUp" });
    expect(first).toHaveFocus();
  });

  it("reorders entries with Alt and arrow keys", () => {
    const onChange = vi.fn();
    vi.mocked(api.validatePaths).mockResolvedValue([true, true]);
    render(<PathEditor rawValue={`${A};${C}`} onChange={onChange} />);

    fireEvent.keyDown(screen.getByDisplayValue(A), { key: "ArrowDown", altKey: true });

    expect(onChange).toHaveBeenCalledWith(`${C};${A}`);
  });

  it("shows unresolvable reference warning when allVars is provided and a %VAR% is unknown", () => {
    const knownVars: EnvVar[] = [
      { name: "SystemRoot", scope: "System", value: "C:\\Windows", listSeparator: null },
    ];
    vi.mocked(api.validatePaths).mockResolvedValue([false]);
    render(<PathEditor rawValue="%CustomSdk%\\bin" onChange={vi.fn()} allVars={knownVars} />);
    expect(screen.getByRole("alert", { hidden: false })).toHaveTextContent(/unresolvable/i);
    expect(screen.getByText(/%CustomSdk%/)).toBeInTheDocument();
  });

  it("does not show unresolvable reference warning when allVars is not provided", () => {
    vi.mocked(api.validatePaths).mockResolvedValue([false]);
    render(<PathEditor rawValue="%CustomSdk%\\bin" onChange={vi.fn()} />);
    expect(screen.queryByText(/unresolvable/i)).not.toBeInTheDocument();
  });

  it("does not show unresolvable reference warning when all %VAR% refs resolve", () => {
    const knownVars: EnvVar[] = [
      { name: "SystemRoot", scope: "System", value: "C:\\Windows", listSeparator: null },
    ];
    vi.mocked(api.validatePaths).mockResolvedValue([true]);
    render(<PathEditor rawValue="%SystemRoot%\\system32" onChange={vi.fn()} allVars={knownVars} />);
    expect(screen.queryByText(/unresolvable/i)).not.toBeInTheDocument();
  });
});

describe("applyValidation", () => {
  const entry = (value: string, exists: boolean | null = null) => ({ id: value, value, exists });

  it("matches results by path, not position, when the list changed during the check", () => {
    // Checked while the list still held the removed /missing entry; the list
    // has since lost it, so position 1 now holds /b.
    const checked = ["/a", "/missing", "/b", "/c"];
    const results = [true, false, true, true];
    const now = [entry("/a", true), entry("/b"), entry("/c")];
    expect(applyValidation(now, checked, results).map((e) => e.exists)).toEqual([true, true, true]);
  });

  it("leaves entries the check did not cover unchecked", () => {
    const next = applyValidation([entry("/a"), entry("/new")], ["/a"], [false]);
    expect(next.map((e) => e.exists)).toEqual([false, null]);
  });
});

describe("PathEditor expansion and Explorer", () => {
  const javaHome: EnvVar = {
    name: "JAVA_HOME",
    scope: "User",
    value: "C:\\jdk-21",
    listSeparator: null,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.expandPaths).mockImplementation(async (paths) =>
      paths.map((p) => p.replace("%USERPROFILE%", "C:\\Users\\me")),
    );
  });

  it("shows where %VAR% entries point, using the shown variables before Windows", async () => {
    vi.mocked(api.validatePaths).mockResolvedValue([true, true, true]);
    render(
      <PathEditor
        rawValue={"%JAVA_HOME%\\bin;%USERPROFILE%\\.cargo\\bin;C:\\Tools"}
        onChange={vi.fn()}
        allVars={[javaHome]}
      />,
    );

    expect(await screen.findByText("→ C:\\jdk-21\\bin")).toBeInTheDocument();
    expect(await screen.findByText("→ C:\\Users\\me\\.cargo\\bin")).toBeInTheDocument();
    // Only what the shown variables could not resolve goes to Windows.
    expect(api.expandPaths).toHaveBeenCalledWith(["%USERPROFILE%\\.cargo\\bin"]);
    expect(screen.queryByText(/→ C:\\Tools/)).not.toBeInTheDocument();
  });

  it("rechecks an unchanged PATH when a displayed variable changes", async () => {
    const git = { ...javaHome, name: "GIT_HOME", scope: "System" as const, value: "D:\\old" };
    const props = { rawValue: "%git_home%\\bin", onChange: vi.fn() };
    vi.mocked(api.validatePaths).mockImplementation(async (paths) =>
      paths.map((path) => path === "D:\\Git-2.56.1\\bin"),
    );
    const { rerender } = render(<PathEditor {...props} allVars={[git]} />);
    await screen.findByText("Not found on disk");
    expect(api.validatePaths).toHaveBeenCalledWith(["D:\\old\\bin"]);

    rerender(<PathEditor {...props} allVars={[{ ...git, value: "D:\\Git-2.56.1" }]} />);
    await screen.findByText("Exists");
    expect(api.validatePaths).toHaveBeenLastCalledWith(["D:\\Git-2.56.1\\bin"]);
    expect(screen.getByDisplayValue(props.rawValue)).toBeInTheDocument();
    expect(props.onChange).not.toHaveBeenCalled();
  });

  it("shows what an entry expands to, in words for a screen reader", async () => {
    vi.mocked(api.validatePaths).mockResolvedValue([true]);
    render(<PathEditor rawValue={"%JAVA_HOME%\\bin"} onChange={vi.fn()} allVars={[javaHome]} />);

    expect(await screen.findByText("Expands to C:\\jdk-21\\bin")).toBeInTheDocument();
    expect(screen.getByText("→ C:\\jdk-21\\bin")).toHaveAttribute("aria-hidden", "true");
  });

  it("offers Explorer only for entries that exist, and opens the expanded path", async () => {
    const user = userEvent.setup();
    vi.mocked(api.validatePaths).mockResolvedValue([true, false]);
    render(
      <PathEditor
        rawValue={"%JAVA_HOME%\\bin;C:\\missing"}
        onChange={vi.fn()}
        allVars={[javaHome]}
      />,
    );

    const open = await screen.findByRole("button", {
      name: "Open %JAVA_HOME%\\bin in File Explorer",
    });
    expect(
      screen.queryByRole("button", { name: "Open C:\\missing in File Explorer" }),
    ).not.toBeInTheDocument();
    await user.click(open);
    expect(api.openFolder).toHaveBeenCalledWith("C:\\jdk-21\\bin");
  });

  it("has no Explorer button or expansion for lists that are not folders", async () => {
    vi.mocked(api.validatePaths).mockResolvedValue([true]);
    render(<PathEditor rawValue=".EXE;%X%" onChange={vi.fn()} skipPathValidation />);
    await screen.findByDisplayValue(".EXE");
    expect(screen.queryByRole("button", { name: /File Explorer/ })).not.toBeInTheDocument();
    expect(api.expandPaths).not.toHaveBeenCalled();
  });
});
