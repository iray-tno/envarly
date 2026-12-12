import { Header, Button as HozoButton, Text, View } from "@hozo/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useLayoutEffect, useRef, useState } from "react";
import { api } from "../../api";
import { useI18n } from "../../hooks/useI18n";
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
  theme: "dark" | "light";
  onRefresh: () => void;
  onApplyStaged: () => void;
  onShowChanges: () => void;
  onImportExport: () => void;
  onCheckCommand: () => void;
  onEffectiveEnv: () => void;
  onProfiles: () => void;
  onProcessInspector: () => void;
  onToggleSnapshots: () => void;
  onToggleTheme: () => void;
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
  onToggleTheme,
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

  // "full": every action sits in the header itself. "compact": the secondary
  // actions collapse into the "more options" menu. "minimal": so do the
  // palette hint and the update notice, and "Run as administrator" keeps only
  // its icon, for narrow windows with many optional buttons showing.
  // `measuring`: an invisible copy, which must not duplicate test IDs.
  const row = (level: HeaderLevel, measuring = false) => {
    const inline = level === "full";
    const minimal = level === "minimal";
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

          {inline && (
            <View className="shrink flex flex-row items-center gap-1">
              <Button variant="ghost" size="sm" onClick={onImportExport}>
                {t("header.import_export")}
              </Button>

              <Button variant="ghost" size="sm" onClick={onCheckCommand}>
                {t("header.check_command")}
              </Button>

              <Button variant="ghost" size="sm" onClick={onProfiles}>
                {t("profiles.menu")}
              </Button>

              <Button variant="ghost" size="sm" onClick={onEffectiveEnv}>
                {t("header.effective_env")}
              </Button>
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
              <Button
                variant="ghost"
                size="xs"
                icon={theme === "dark" ? "sun" : "moon"}
                onClick={onToggleTheme}
                aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              />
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
                <HozoButton
                  onPress={onImportExport}
                  className="flex w-full items-center rounded px-2 py-1.5 text-left text-sm text-muted hover:bg-hover hover:text-fg"
                >
                  {t("header.import_export")}
                </HozoButton>
                <HozoButton
                  onPress={onCheckCommand}
                  className="flex w-full items-center rounded px-2 py-1.5 text-left text-sm text-muted hover:bg-hover hover:text-fg"
                >
                  {t("header.check_command")}
                </HozoButton>
                <HozoButton
                  onPress={onEffectiveEnv}
                  className="flex w-full items-center rounded px-2 py-1.5 text-left text-sm text-muted hover:bg-hover hover:text-fg"
                >
                  {t("header.effective_env")}
                </HozoButton>
                <HozoButton
                  onPress={onProfiles}
                  className="flex w-full items-center rounded px-2 py-1.5 text-left text-sm text-muted hover:bg-hover hover:text-fg"
                >
                  {t("profiles.menu")}
                </HozoButton>
                <HozoButton
                  onPress={onProcessInspector}
                  className="flex w-full items-center rounded px-2 py-1.5 text-left text-sm text-muted hover:bg-hover hover:text-fg"
                >
                  {t("header.process_inspector")}
                </HozoButton>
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
                <HozoButton
                  onPress={onToggleTheme}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-muted hover:bg-hover hover:text-fg"
                >
                  <Icon name={theme === "dark" ? "sun" : "moon"} size={14} />
                  {theme === "dark" ? t("header.light_mode") : t("header.dark_mode")}
                </HozoButton>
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
          showing, so no fixed breakpoint fits every case (#316). */}
      <div
        ref={layout.boxRef}
        aria-hidden="true"
        inert
        className="pointer-events-none invisible absolute inset-0 overflow-hidden"
      >
        <div ref={layout.fullRef} className={MEASURE_ROW}>
          {row("full", true)}
        </div>
        <div ref={layout.compactRef} className={MEASURE_ROW}>
          {row("compact", true)}
        </div>
      </div>
    </Header>
  );
}

type HeaderLevel = "full" | "compact" | "minimal";

const MEASURE_ROW = "absolute left-0 top-0 flex h-full w-max flex-row items-center gap-2 px-5";

/** The widest layout whose measured width (`fullRef`, `compactRef`) fits in
 * the header (`boxRef`); "minimal" when neither does. */
function useHeaderLayout() {
  const boxRef = useRef<HTMLDivElement>(null);
  const fullRef = useRef<HTMLDivElement>(null);
  const compactRef = useRef<HTMLDivElement>(null);
  const [level, setLevel] = useState<HeaderLevel>("full");

  useLayoutEffect(() => {
    const [box, full, compact] = [boxRef.current, fullRef.current, compactRef.current];
    if (!box || !full || !compact) return;
    const measure = () => {
      const room = box.clientWidth;
      setLevel(
        full.offsetWidth <= room ? "full" : compact.offsetWidth <= room ? "compact" : "minimal",
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    for (const el of [box, full, compact]) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { level, boxRef, fullRef, compactRef };
}
