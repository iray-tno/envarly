import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import i18n from "i18next";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import ja from "../../locales/ja.json";
import { SortableListEditor } from "../ListEditor/SortableListEditor";
import { HozoMessages } from "./HozoMessages";

const ENTRIES = [
  { id: "a", value: "C:\\one" },
  { id: "b", value: "C:\\two" },
];

const editor = (
  <HozoMessages>
    <SortableListEditor separator=";" entries={ENTRIES} onEntriesChange={vi.fn()} />
  </HozoMessages>
);

describe("HozoMessages", () => {
  beforeAll(() => {
    i18n.addResourceBundle("ja", "translation", ja);
  });
  afterEach(async () => {
    await act(() => i18n.changeLanguage("en"));
  });

  it("announces a picked up row in the app's language", async () => {
    await i18n.changeLanguage("ja");
    render(editor);
    screen.getByRole("button", { name: "C:\\one を並べ替え" }).focus();
    await userEvent.keyboard(" ");
    expect(await screen.findByText("C:\\one を持ち上げました。2 件中 1 番目")).toBeInTheDocument();
  });

  it("follows a language change", async () => {
    render(editor);
    expect(screen.getByText(/^Press Space or Enter to pick up/)).toBeInTheDocument();
    await act(() => i18n.changeLanguage("ja"));
    expect(screen.getByText(/^Space または Enter で持ち上げ/)).toBeInTheDocument();
  });
});
