import { View } from "@hozo/core";
import { useI18n } from "../../hooks/useI18n";
import type { StagedChange } from "../../hooks/useStaged";
import type { DiffEntry } from "../../lib/diff";
import type { DeletedReference } from "../../lib/references";
import type { TransferMode } from "../../lib/varTransfer";
import type {
  ApplyProgressEvent,
  EnvValueKind,
  EnvValueKindSelection,
  EnvVar,
  VarScope,
} from "../../types";
import { CheckCommandPanel } from "../CheckCommandPanel/CheckCommandPanel";
import { DiffPanel } from "../DiffPanel/DiffPanel";
import { EffectiveEnvPanel } from "../EffectiveEnvPanel/EffectiveEnvPanel";
import { ImportExportPanel } from "../ImportExportPanel/ImportExportPanel";
import { LicensesPanel } from "../LicensesPanel/LicensesPanel";
import { NewVarModal } from "../NewVarModal/NewVarModal";
import { ProcessInspector } from "../ProcessInspector/ProcessInspector";
import { ProfilesPanel } from "../ProfilesPanel/ProfilesPanel";
import { StagedModal } from "../StagedModal/StagedModal";
import { TransferVarModal } from "../TransferVarModal/TransferVarModal";
import { Modal } from "../ui/Modal";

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

interface Props {
  dialog: Dialog;
  setDialog: (d: Dialog) => void;
  staged: Map<string, StagedChange>;
  stagedDiff: DiffEntry[];
  deletedReferences: DeletedReference[];
  stagedBusy: boolean;
  stagedError: string | null;
  stagedProgress: { index: number; total: number } | null;
  stagedLog: ApplyProgressEvent[];
  onApplyStaged: () => Promise<void>;
  onDiscardAll: () => void;
  diffEntries: DiffEntry[];
  diffSince: string | null;
  applyBusy: boolean;
  applyError: string | null;
  onDiffApply: (accepted: DiffEntry[], reverted: DiffEntry[]) => Promise<void>;
  onDiffDismiss: () => void;
  onStageImport: (
    sets: Array<{
      name: string;
      scope: VarScope;
      value: string;
      valueKind: EnvValueKind | null;
    }>,
    deletes?: Array<{ name: string; scope: VarScope }>,
  ) => void;
  effectiveVars: EnvVar[];
  elevated: boolean;
  personalScope: VarScope;
  personalScopeLabel?: string;
  onNewVarStage: (
    name: string,
    scope: VarScope,
    value: string,
    valueKind: EnvValueKindSelection,
  ) => void;
  onSelectVar: (variable: EnvVar) => void;
  transfer: { source: EnvVar; mode: TransferMode } | null;
  onTransferConfirm: (targetName: string, targetScope: VarScope) => void;
  onTransferClose: () => void;
}

export function AppModals({
  dialog,
  setDialog,
  staged,
  stagedDiff,
  deletedReferences,
  stagedBusy,
  stagedError,
  stagedProgress,
  stagedLog,
  onApplyStaged,
  onDiscardAll,
  diffEntries,
  diffSince,
  applyBusy,
  applyError,
  onDiffApply,
  onDiffDismiss,
  onStageImport,
  effectiveVars,
  elevated,
  personalScope,
  personalScopeLabel,
  onNewVarStage,
  onSelectVar,
  transfer,
  onTransferConfirm,
  onTransferClose,
}: Props) {
  const { t } = useI18n();

  return (
    <>
      <Modal
        open={dialog === "importexport"}
        onClose={() => setDialog(null)}
        title={t("modal.import_export")}
        size="xl"
      >
        <ImportExportPanel onStage={onStageImport} />
      </Modal>

      <Modal
        open={dialog === "checkcommand"}
        onClose={() => setDialog(null)}
        title={t("modal.check_command")}
        size="lg"
      >
        <CheckCommandPanel />
      </Modal>

      <Modal
        open={dialog === "profiles"}
        onClose={() => setDialog(null)}
        title={t("profiles.title")}
        size="xl"
      >
        <ProfilesPanel vars={effectiveVars} />
      </Modal>

      <Modal
        open={dialog === "processes"}
        onClose={() => setDialog(null)}
        title={t("modal.process_inspector")}
        size="xl"
      >
        <ProcessInspector />
      </Modal>

      <Modal
        open={dialog === "effective"}
        onClose={() => setDialog(null)}
        title={t("modal.effective_env")}
        size="xl"
      >
        <EffectiveEnvPanel
          vars={effectiveVars}
          personalScopeLabel={personalScopeLabel}
          onSelectVar={onSelectVar}
        />
      </Modal>

      <Modal
        open={dialog === "staged"}
        onClose={() => setDialog(null)}
        title={t("modal.apply_staged", { count: staged.size })}
        size="xl"
      >
        <StagedModal
          diff={stagedDiff}
          conflicts={[...staged.values()].filter((c) => c.conflicted).map((c) => c.name)}
          deletedReferences={deletedReferences}
          busy={stagedBusy}
          error={stagedError}
          progress={stagedProgress}
          log={stagedLog}
          onApply={onApplyStaged}
          onDiscardAll={onDiscardAll}
          onClose={() => setDialog(null)}
        />
      </Modal>

      <Modal
        open={dialog === "changes"}
        onClose={onDiffDismiss}
        title={t("modal.external_changes", { count: diffEntries.length })}
        size="xl"
      >
        <View className="block px-6 py-5">
          <DiffPanel
            entries={diffEntries}
            since={diffSince}
            onApply={onDiffApply}
            onDismiss={onDiffDismiss}
            busy={applyBusy}
            error={applyError}
          />
        </View>
      </Modal>

      <Modal
        open={dialog === "newvar"}
        onClose={() => setDialog(null)}
        title={t("modal.new_var")}
        size="md"
      >
        <NewVarModal
          vars={effectiveVars}
          elevated={elevated}
          personalScope={personalScope}
          personalScopeLabel={personalScopeLabel}
          onStage={onNewVarStage}
          onClose={() => setDialog(null)}
        />
      </Modal>

      <Modal
        open={transfer !== null}
        onClose={onTransferClose}
        title={transfer ? t(`transfer.title_${transfer.mode}`, { name: transfer.source.name }) : ""}
        size="md"
      >
        {transfer && (
          <TransferVarModal
            key={`${transfer.mode}:${transfer.source.scope}:${transfer.source.name}`}
            source={transfer.source}
            mode={transfer.mode}
            vars={effectiveVars}
            personalScope={personalScope}
            personalScopeLabel={personalScopeLabel}
            onConfirm={onTransferConfirm}
            onClose={onTransferClose}
          />
        )}
      </Modal>

      <Modal
        open={dialog === "licenses"}
        onClose={() => setDialog(null)}
        title={t("modal.licenses")}
        size="2xl"
        flex
      >
        <LicensesPanel />
      </Modal>
    </>
  );
}
