import { Main, useCommandShortcut, View } from "@hozo/core";
import { useMemo, useRef, useState } from "react";
import { api } from "./api";
import { AppHeader } from "./components/AppHeader/AppHeader";
import { AppLoading } from "./components/AppLoading/AppLoading";
import { AppModals } from "./components/AppModals/AppModals";
import { CommandPalette } from "./components/CommandPalette/CommandPalette";
import { DetailPanel } from "./components/DetailPanel/DetailPanel";
import { DiagnosticsPanel } from "./components/DiagnosticsPanel/DiagnosticsPanel";
import { PathBanner } from "./components/PathBanner/PathBanner";
import { RefreshBanner } from "./components/RefreshBanner/RefreshBanner";
import { Sidebar, type SidebarHandle } from "./components/Sidebar/Sidebar";
import { SnapshotPanelDock } from "./components/SnapshotPanel/SnapshotPanelDock";
import { ThemeContext } from "./context/ThemeContext";
import { useUndo } from "./contexts/UndoContext";
import { useAccountSwitch } from "./hooks/useAccountSwitch";
import { useAppInit } from "./hooks/useAppInit";
import { useApplyStaged } from "./hooks/useApplyStaged";
import { useDiagnostics } from "./hooks/useDiagnostics";
import { useDiff } from "./hooks/useDiff";
import { useEnvVars } from "./hooks/useEnvVars";
import { useI18n } from "./hooks/useI18n";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { useLocalUndo } from "./hooks/useLocalUndo";
import { usePathStatus } from "./hooks/usePathStatus";
import { useRefreshBanner } from "./hooks/useRefreshBanner";
import { useStaged } from "./hooks/useStaged";
import { useStagingHandlers } from "./hooks/useStagingHandlers";
import { useTheme } from "./hooks/useTheme";
import { useUpdateCheck } from "./hooks/useUpdateCheck";
import { useWindowFocus } from "./hooks/useWindowFocus";
import type { DiagnosticAction, EnvironmentDiagnostic } from "./lib/environmentDiagnostics";
import { buildPaletteCommands } from "./lib/paletteCommands";
import { findDeletedReferences } from "./lib/references";
import { stagedToDiff } from "./lib/stagedToDiff";
import type { TransferMode } from "./lib/varTransfer";
import type { EnvVar, VarScope } from "./types";

type Dialog =
  | "importexport"
  | "changes"
  | "staged"
  | "licenses"
  | "newvar"
  | "checkcommand"
  | "effective"
  | "processes"
  | "profiles"
  | null;

export default function App() {
  const { t } = useI18n();
  const { theme, preference, setPreference } = useTheme();
  const { vars, loading, error, refresh } = useEnvVars();
  const sidebarRef = useRef<SidebarHandle>(null);
  const [selected, setSelected] = useState<EnvVar | null>(null);
  const [elevated, setElevated] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [snapshotsOpen, setSnapshotsOpen] = useState(false);
  const [transfer, setTransfer] = useState<{ source: EnvVar; mode: TransferMode } | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const diagnostics = useDiagnostics(vars);

  const {
    staged,
    effectiveVars,
    stageSet,
    stageDelete,
    stageImport,
    stageSnapshot,
    stageTransfer,
    unstage,
    rebaseStaged,
    clearStaged,
    restoreStaged,
  } = useStaged(vars);

  const { push, undo, redo } = useUndo();
  const { localUndoRef, handleRegisterLocalUndo } = useLocalUndo();

  const {
    userPathInEnv,
    systemPathInEnv,
    otherUserPathInEnv,
    pathBannerDismissed,
    refreshPathStatus,
    handleStageAddToPath,
    handleDismissPathBanner,
  } = usePathStatus(staged, stageSet);

  const {
    diffEntries,
    diffSince,
    baselineRef,
    checkForExternalChanges,
    handleDiffApply,
    handleDiffDismiss,
    applyBusy,
    applyError,
  } = useDiff(refresh, setDialog);

  const { handleRefresh, initializing } = useAppInit({
    baselineRef,
    setElevated,
    refreshPathStatus,
    refresh,
    checkForExternalChanges,
  });

  // Only the header tells: a dialog or a reload could get in the way of typing.
  useWindowFocus(() => {
    if (!initializing && dialog === null && transfer === null)
      void checkForExternalChanges({ quiet: true });
  });

  const { accounts, selectedAccount, handleSelectAccount, accountSwitchError } = useAccountSwitch({
    elevated,
    hasStagedChanges: staged.size > 0,
    refresh: async () => {
      await refresh();
      await checkForExternalChanges({ accountSwitched: true });
      await refreshPathStatus();
    },
  });
  const personalScope = selectedAccount ? "OtherUser" : "User";

  // When another account is selected, its PATH status takes priority for banner hints,
  // following the same active scope resolution as the sidebar personal scope.
  const pathBannerScope: VarScope | null = selectedAccount
    ? otherUserPathInEnv === false
      ? "OtherUser"
      : null
    : elevated
      ? !systemPathInEnv
        ? "System"
        : null
      : !userPathInEnv
        ? "User"
        : null;

  useKeyboardShortcuts(undo, redo, localUndoRef);
  // Ctrl+K opens the palette; not over another dialog, which owns the keyboard.
  useCommandShortcut(() => setPaletteOpen(true), {
    enabled: !initializing && dialog === null && transfer === null,
  });

  const updateInfo = useUpdateCheck();

  const {
    handleStage,
    handleStageDelete,
    handleUnstage,
    handleClearStaged,
    handleStageImport,
    handleStageSnapshot,
    handleNewVarStage,
    handleStageTransfer,
  } = useStagingHandlers({
    staged,
    stageSet,
    stageDelete,
    stageImport,
    stageSnapshot,
    stageTransfer,
    unstage,
    clearStaged,
    restoreStaged,
    push,
    setDialog,
    setSelected,
    setSnapshotsOpen,
  });

  const refreshBanner = useRefreshBanner();

  const {
    handleApplyStaged,
    busy: stagedBusy,
    error: stagedError,
    progress: stagedProgress,
    log: stagedLog,
  } = useApplyStaged({
    staged,
    clearStaged,
    rebaseStaged,
    refresh,
    refreshPathStatus,
    baselineRef,
    setDialog,
    onApplied: refreshBanner.show,
  });

  const effectiveSelected = useMemo<EnvVar | null>(() => {
    if (!selected) return null;
    return (
      effectiveVars.find((v) => v.name === selected.name && v.scope === selected.scope) ?? null
    );
  }, [selected, effectiveVars]);

  const stagedDiff = useMemo(() => stagedToDiff(staged), [staged]);
  const deletedReferences = useMemo(
    () =>
      findDeletedReferences(
        effectiveVars,
        [...staged.values()].filter((change) => change.kind === "delete"),
      ),
    [effectiveVars, staged],
  );

  const handleDiagnosticAction = (diagnostic: EnvironmentDiagnostic, action: DiagnosticAction) => {
    const variable = vars.find(
      (item) => item.name === diagnostic.name && item.scope === diagnostic.scope,
    );
    if (action.kind === "delete") {
      handleStageDelete(diagnostic.name, diagnostic.scope);
    } else if (action.kind === "set-value") {
      handleStage(diagnostic.name, diagnostic.scope, action.value);
    } else if (variable) {
      handleStage(variable.name, variable.scope, variable.value, action.valueKind);
    }
  };

  const paletteCommands = paletteOpen
    ? buildPaletteCommands(
        {
          vars: effectiveVars,
          staged,
          diffCount: diffEntries.length,
          elevated,
          snapshotsOpen,
          theme: preference,
          accounts,
          selectedAccount,
          onNewVar: () => setDialog("newvar"),
          onApplyStaged: () => setDialog("staged"),
          onDiscardStaged: handleClearStaged,
          onRefresh: handleRefresh,
          onShowChanges: () => setDialog("changes"),
          onImportExport: () => setDialog("importexport"),
          onCheckCommand: () => setDialog("checkcommand"),
          onEffectiveEnv: () => setDialog("effective"),
          onProfiles: () => setDialog("profiles"),
          onProcessInspector: () => setDialog("processes"),
          onToggleSnapshots: () => setSnapshotsOpen((o) => !o),
          onThemeChange: setPreference,
          onLicenses: () => setDialog("licenses"),
          onRestartAsAdmin: () => api.restartAsAdmin(),
          onSelectAccount: handleSelectAccount,
          onSelectVar: setSelected,
        },
        t,
      )
    : [];

  if (initializing) {
    return (
      <ThemeContext.Provider value={theme}>
        <AppLoading />
      </ThemeContext.Provider>
    );
  }

  return (
    <ThemeContext.Provider value={theme}>
      <View className="flex flex-col h-screen overflow-hidden">
        <AppHeader
          loading={loading}
          stagedCount={staged.size}
          diffCount={diffEntries.length}
          elevated={elevated}
          snapshotsOpen={snapshotsOpen}
          theme={preference}
          onRefresh={handleRefresh}
          onApplyStaged={() => setDialog("staged")}
          onShowChanges={() => setDialog("changes")}
          onImportExport={() => setDialog("importexport")}
          onCheckCommand={() => setDialog("checkcommand")}
          onEffectiveEnv={() => setDialog("effective")}
          onProfiles={() => setDialog("profiles")}
          onProcessInspector={() => setDialog("processes")}
          onToggleSnapshots={() => setSnapshotsOpen((o) => !o)}
          onThemeChange={setPreference}
          onLicenses={() => setDialog("licenses")}
          onOpenPalette={() => setPaletteOpen(true)}
          updateInfo={updateInfo}
          accounts={accounts}
          selectedAccount={selectedAccount}
          onSelectAccount={handleSelectAccount}
          accountSwitchDisabled={staged.size > 0}
        />

        {pathBannerScope && !pathBannerDismissed && (
          <PathBanner
            scopeLabel={
              pathBannerScope === "OtherUser"
                ? (selectedAccount?.username ?? pathBannerScope)
                : pathBannerScope
            }
            onStageAddToPath={() => handleStageAddToPath(pathBannerScope)}
            onDismiss={handleDismissPathBanner}
          />
        )}

        {refreshBanner.open && (
          <RefreshBanner
            commands={refreshBanner.commands}
            onDismiss={refreshBanner.dismiss}
            onInspectProcesses={() => setDialog("processes")}
          />
        )}

        <DiagnosticsPanel
          diagnostics={diagnostics}
          elevated={elevated}
          personalScopeLabel={selectedAccount?.username}
          onSelect={(diagnostic) => {
            const variable = effectiveVars.find(
              (v) => v.scope === diagnostic.scope && v.name === diagnostic.name,
            );
            if (variable) sidebarRef.current?.reveal(variable);
          }}
          onStageAction={handleDiagnosticAction}
        />

        {error && (
          <View className="block px-4 py-2 bg-danger/15 border-b border-danger text-danger text-sm shrink-0">
            {t("app.registry_error", { error })}
          </View>
        )}

        {accountSwitchError && (
          <View className="block px-4 py-2 bg-danger/15 border-b border-danger text-danger text-sm shrink-0">
            {t("app.account_switch_error", { error: accountSwitchError })}
          </View>
        )}

        <Main className="flex flex-row flex-1 min-h-0 overflow-hidden">
          <Sidebar
            ref={sidebarRef}
            vars={effectiveVars}
            selected={selected}
            onSelect={setSelected}
            onCreateNew={() => setDialog("newvar")}
            loading={loading}
            staged={staged}
            personalScope={personalScope}
            personalScopeLabel={selectedAccount?.username}
          />

          <View className="flex flex-row flex-1 overflow-hidden">
            <DetailPanel
              variable={effectiveSelected}
              allVars={effectiveVars}
              elevated={elevated}
              userPathInEnv={userPathInEnv}
              systemPathInEnv={systemPathInEnv}
              staged={staged}
              onStage={handleStage}
              onStageDelete={handleStageDelete}
              onUnstage={handleUnstage}
              onStageAddToPath={handleStageAddToPath}
              onRegisterLocalUndo={handleRegisterLocalUndo}
              onSelectVar={setSelected}
              personalScope={personalScope}
              personalScopeLabel={selectedAccount?.username}
              onTransfer={(source, mode) => setTransfer({ source, mode })}
            />
          </View>

          <SnapshotPanelDock
            open={snapshotsOpen}
            onClose={() => setSnapshotsOpen(false)}
            onStageSnapshot={handleStageSnapshot}
          />
        </Main>

        <AppModals
          dialog={dialog}
          setDialog={setDialog}
          staged={staged}
          stagedDiff={stagedDiff}
          deletedReferences={deletedReferences}
          stagedBusy={stagedBusy}
          stagedError={stagedError}
          stagedProgress={stagedProgress}
          stagedLog={stagedLog}
          onApplyStaged={handleApplyStaged}
          onDiscardAll={handleClearStaged}
          diffEntries={diffEntries}
          diffSince={diffSince}
          applyBusy={applyBusy}
          applyError={applyError}
          onDiffApply={handleDiffApply}
          onDiffDismiss={handleDiffDismiss}
          onStageImport={handleStageImport}
          effectiveVars={effectiveVars}
          elevated={elevated}
          personalScope={personalScope}
          personalScopeLabel={selectedAccount?.username}
          onNewVarStage={handleNewVarStage}
          transfer={transfer}
          onTransferConfirm={(name, scope) => {
            if (transfer) handleStageTransfer(transfer.source, transfer.mode, name, scope);
            setTransfer(null);
          }}
          onTransferClose={() => setTransfer(null)}
          onSelectVar={(v) => {
            setSelected(v);
            setDialog(null);
          }}
        />

        <CommandPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          commands={paletteCommands}
        />
      </View>
    </ThemeContext.Provider>
  );
}
