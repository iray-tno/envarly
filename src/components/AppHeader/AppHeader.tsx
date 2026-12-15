import { Header, Button as HozoButton, Text, View } from "@hozo/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useLayoutEffect, useRef, useState } from "react";
import { api } from "../../api";
import { useI18n } from "../../hooks/useI18n";
import type { ThemePreference } from "../../hooks/useTheme";
import type { LocalAccount, UpdateInfo } from "../../types";
import { Button } from "../ui/Button";
import { Dropdown } from "../ui/Dropdown";
import { Icon } from "../ui/Icon";
import { Select } from "../ui/Select";

interface AppHeaderProps {
  loading: boolean;
  stagedCount: number;
  diffCount: number;
  elevated: boolean;
  snapshotsOpen: boolean;
  theme: ThemePreference;
  onRefresh: () => void;
  onApplyStaged: () => void;
  onShowChanges: () => void;
  onImportExport: () => void;
  onCheckCommand: () => void;
  onEffectiveEnv: () => void;
  onProfiles: () => void;
  onProcessInspector: () => void;
  onToggleSnapshots: () => void;
  onThemeChange: (mode: ThemePreference) => void;
  onLicenses: () => void;
  onOpenPalette: () => void;
  updateInfo: UpdateInfo | null;
  accounts: LocalAccount[];
  selectedAccount: LocalAccount | null;
  onSelectAccount: (sid: string | null) => void;
  accountSwitchDisabled: boolean;
}

export function AppHeader({
  loading,
  stagedCount,
  diffCount,
  elevated,
  snapshotsOpen,
  theme,
  onRefresh,
  onApplyStaged,
  onShowChanges,
  onImportExport,
  onCheckCommand,
  onEffectiveEnv,
  onProfiles,
  onProcessInspector,
  onToggleSnapshots,
  onThemeChange,
  onLicenses,
  onOpenPalette,
  updateInfo,
  accounts,
  selectedAccount,
  onSelectAccount,
  accountSwitchDisabled,
}: AppHeaderProps) {
  const { t, language, setLanguage } = useI18n();
  // Accounts without a profile have no Environment key to load — offering
  // them here would be a guaranteed-to-fail dead end.
  const selectableAccounts = accounts.filter((a) => a.hasProfile);
  const accountOptions = [
    { value: "", label: t("account_picker.my_variables") },
    ...selectableAccounts.map((a) => ({ value: a.sid, label: a.username })),
  ];
  const languageOptions = [
    { value: "en", label: "English" },
    { value: "ja", label: "日本語" },
    { value: "zh-CN", label: "简体中文" },
    { value: "ru", label: "Русский" },
    { value: "ko", label: "한국어" },
    { value: "vi", label: "Tiếng Việt" },
  ] as const;

  const layout = useHeaderLayout();

  const actions = [
    { label: "header.import_export", run: onImportExport },
    { label: "header.check_command", run: onCheckCommand },
    { label: "profiles.menu", run: onProfiles },
    { label: "header.effective_env", run: onEffectiveEnv },
    { label: "header.process_inspector", run: onProcessInspector },
  ];
  const themePicker = (
    <Select
      aria-label={t("header.theme")}
      title={t("header.theme")}
      value={theme}
      options={(["system", "light", "dark"] as const).map((value) => ({
        value,
        label: t(`header.theme_${value}`),
      }))}
      onValueChange={onThemeChange}
      density="compact"
      className="text-xs"
    />
  );

  // `measuring`: an invisible copy, which must not duplicate test IDs.
  const row = (level: HeaderLevel, measuring = false) => {
    const inline = level === "full";
    const minimal = level === "minimal";
    const count = typeof level === "number" ? level : inline ? actions.length : 0;
    return (
      <>
        <View
          className="flex flex-row shrink items-center gap-1"
          style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}
        >
          <Button variant="ghost" size="sm" icon="refresh" onClick={onRefresh} disabled={loading}>
            {t("header.refresh")}
          </Button>

          {stagedCount > 0 && (
            <Button
              variant="primary"
              size="sm"
              onClick={onApplyStaged}
              className="shrink-0"
              title={t("header.apply_staged", { count: stagedCount })}
            >
              {t("header.staged_count", { count: stagedCount })}
            </Button>
          )}

          {diffCount > 0 && (
            <Button variant="warn" size="sm" icon="warning" onClick={onShowChanges}>
              {t("header.external_changes", { count: diffCount })}
            </Button>
          )}

          <Button
            variant={snapshotsOpen ? "secondary" : "ghost"}
            size="sm"
            onClick={onToggleSnapshots}
          >
            {t("header.snapshots")}
          </Button>

          {count > 0 && (
            <View
              ref={measuring ? layout.actionsRef : undefined}
              className="flex flex-row items-center gap-1"
            >
              {actions.slice(0, count).map(({ label, run }) => (
                <Button key={label} variant="ghost" size="sm" onClick={run}>
                  {t(label)}
                </Button>
              ))}
            </View>
          )}
        </View>

        <View
          className="ml-auto flex flex-row shrink items-center gap-2"
          style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}
        >
          {!minimal && (
            <Button
              variant="ghost"
              size="xs"
              onClick={onOpenPalette}
              aria-label={t("palette.open")}
              title={t("palette.open")}
              className="font-mono text-dim"
            >
              Ctrl+K
            </Button>
          )}
          {!elevated && (
            <Button
              variant="warn"
              size="sm"
              icon="shield"
              onClick={() => api.restartAsAdmin()}
              title={t("header.run_as_admin_title")}
              aria-label={minimal ? t("header.run_as_admin") : undefined}
            >
              {minimal ? undefined : t("header.run_as_admin")}
            </Button>
          )}
          {elevated && (
            <Text className="inline-flex items-center gap-1 text-xs text-success">
              <Icon name="shield" size={14} />
              {t("header.administrator")}
            </Text>
          )}
          {updateInfo && !minimal && (
            <Button
              variant="ghost"
              size="xs"
              icon="info"
              onClick={() => openUrl(updateInfo.url)}
              title={t("header.update_available_title")}
              className="text-accent"
            >
              {t("header.update_available", { version: updateInfo.version })}
            </Button>
          )}
          {inline && (
            <View className="shrink flex flex-row items-center gap-2">
              {selectableAccounts.length > 0 && (
                <Select
                  aria-label={t("account_picker.aria_label")}
                  value={selectedAccount?.sid ?? ""}
                  onValueChange={(v) => onSelectAccount(v || null)}
                  options={accountOptions}
                  density="compact"
                  className="text-xs"
                  disabled={accountSwitchDisabled}
                  title={accountSwitchDisabled ? t("account_picker.disabled_hint") : undefined}
                />
              )}
              <View className="flex-row shrink flex items-center gap-1 text-xs text-dim">
                <Icon name="globe" size={14} className="text-dim" />
                <Select
                  aria-label="Language"
                  value={language}
                  onValueChange={setLanguage}
                  options={languageOptions}
                  density="compact"
                  className="text-xs"
                />
              </View>
              <View className="flex-row items-center gap-1 text-xs text-dim">
                <Text>{t("header.theme")}</Text>
                {themePicker}
              </View>
              <Button
                variant="ghost"
                size="xs"
                icon="external-link"
                iconPosition="right"
                onClick={() => openUrl("https://github.com/iray-tno/envarly")}
                title="View on GitHub"
              >
                GitHub
              </Button>
              <Button variant="ghost" size="xs" onClick={onLicenses} className="text-dim">
                {t("header.licenses")}
              </Button>
            </View>
          )}

          {!inline && (
            <View className="block shrink">
              <Dropdown
                align="right"
                aria-label={t("header.more_options")}
                triggerIcon="more"
                triggerLabel={t("header.more_options")}
                triggerTitle={t("header.more_options")}
                triggerTestId={measuring ? undefined : "header-more-trigger"}
              >
                {minimal && updateInfo && (
                  <HozoButton
                    onPress={() => openUrl(updateInfo.url)}
                    className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-accent hover:bg-hover"
                  >
                    <Icon name="info" size={14} />
                    {t("header.update_available", { version: updateInfo.version })}
                  </HozoButton>
                )}
                {minimal && (
                  <HozoButton
                    onPress={onOpenPalette}
                    className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-muted hover:bg-hover hover:text-fg"
                  >
                    {t("palette.open")}
                    <Text className="ml-auto font-mono text-xs text-dim">Ctrl+K</Text>
                  </HozoButton>
                )}
                {selectableAccounts.length > 0 && (
                  <View className="flex-row shrink flex items-center gap-2 px-2 py-1.5">
                    <Select
                      aria-label={t("account_picker.aria_label")}
                      value={selectedAccount?.sid ?? ""}
                      onValueChange={(v) => onSelectAccount(v || null)}
                      options={accountOptions}
                      density="compact"
                      containerClassName="flex-1"
                      className="w-full"
                      disabled={accountSwitchDisabled}
                      title={accountSwitchDisabled ? t("account_picker.disabled_hint") : undefined}
                    />
                  </View>
                )}
                {actions.slice(count).map(({ label, run }) => (
                  <HozoButton
                    key={label}
                    onPress={run}
                    className="flex w-full items-center rounded px-2 py-1.5 text-left text-sm text-muted hover:bg-hover hover:text-fg"
                  >
                    {t(label)}
                  </HozoButton>
                ))}
                <View className="flex-row shrink flex items-center gap-2 px-2 py-1.5">
                  <Icon name="globe" size={14} className="text-dim shrink-0" />
                  <Select
                    aria-label="Language"
                    value={language}
                    onValueChange={setLanguage}
                    options={languageOptions}
                    density="compact"
                    containerClassName="flex-1"
                    className="w-full"
                  />
                </View>
                <View className="flex-row items-center justify-between gap-2 px-2 py-1.5">
                  <Text className="text-sm text-muted">{t("header.theme")}</Text>
                  {themePicker}
                </View>
                <HozoButton
                  onPress={() => openUrl("https://github.com/iray-tno/envarly")}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-muted hover:bg-hover hover:text-fg"
                >
                  <Icon name="external-link" size={14} />
                  GitHub
                </HozoButton>
                <HozoButton
                  onPress={onLicenses}
                  className="flex w-full items-center rounded px-2 py-1.5 text-left text-sm text-muted hover:bg-hover hover:text-fg"
                >
                  {t("header.licenses")}
                </HozoButton>
              </Dropdown>
            </View>
          )}
        </View>
      </>
    );
  };

  return (
    <Header
      className="relative flex flex-row items-center gap-2 h-13 px-5 bg-panel border-b border-rim shrink-0"
      style={{ WebkitAppRegion: "drag" } as React.CSSProperties}
    >
      {row(layout.level)}
      {/* The full and compact layouts, invisible and inert, to measure the width
          each needs: it depends on the locale and on which optional buttons are
          showing, so no fixed breakpoint fits every case (#316). useHeaderLayout
          makes the box inert. */}
      <View
        ref={layout.boxRef}
        className="pointer-events-none invisible absolute inset-0 overflow-hidden"
      >
        <View ref={layout.fullRef} className={MEASURE_ROW}>
          {row("full", true)}
        </View>
        <View ref={layout.compactRef} className={MEASURE_ROW}>
          {row(0, true)}
        </View>
      </View>
    </Header>
  );
}

// A number is the count of priority actions that fit alongside the overflow menu.
type HeaderLevel = "full" | number | "minimal";

const MEASURE_ROW = "absolute left-0 top-0 flex h-full w-max flex-row items-center gap-2 px-5";

function useHeaderLayout() {
  const boxRef = useRef<HTMLDivElement>(null);
  const fullRef = useRef<HTMLDivElement>(null);
  const compactRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const [level, setLevel] = useState<HeaderLevel>("full");

  useLayoutEffect(() => {
    const [box, full, compact] = [boxRef.current, fullRef.current, compactRef.current];
    const actions = actionsRef.current;
    if (!box || !full || !compact || !actions) return;
    // Keep the measuring copies out of the tab order and the accessibility
    // tree. Set here, before the first paint, because Hozo's View takes no
    // `inert` (iray-tno/hozo#2783).
    box.inert = true;
    box.setAttribute("aria-hidden", "true");
    const buttons = [...actions.querySelectorAll("button")];
    const measure = () => {
      const room = box.getBoundingClientRect().width;
      if (full.getBoundingClientRect().width <= room) return setLevel("full");
      const spare = room - compact.getBoundingClientRect().width;
      if (spare < 0) return setLevel("minimal");
      // The compact row already reserves the menu. Measure each prefix of
      // actions in the full row, including the gap after Snapshots.
      const start =
        actions.getBoundingClientRect().left -
        Number.parseFloat(getComputedStyle(actions).columnGap);
      const count = buttons.filter(
        (button) => button.getBoundingClientRect().right - start <= spare,
      ).length;
      setLevel(count);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    for (const el of [box, full, compact, ...buttons]) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { level, boxRef, fullRef, compactRef, actionsRef };
}
