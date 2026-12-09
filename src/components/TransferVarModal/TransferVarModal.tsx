import { TextInput as HozoTextInput, Paragraph, Text, View } from "@hozo/core";
import { Field, Form } from "@hozo/form";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../hooks/useI18n";
import { cn } from "../../lib/cn";
import {
  changesName,
  checkTransfer,
  duplicateName,
  otherScope,
  type TransferMode,
} from "../../lib/varTransfer";
import type { EnvVar, VarScope } from "../../types";
import { Button } from "../ui/Button";

interface Props {
  source: EnvVar;
  mode: TransferMode;
  /** The variables as shown in the app, staged edits included. */
  vars: EnvVar[];
  personalScope: VarScope;
  personalScopeLabel?: string;
  onConfirm: (targetName: string, targetScope: VarScope) => void;
  onClose: () => void;
}

/** Asks for the new name (rename, duplicate) or confirms the target scope
 * (copy, move), then stages the change. Nothing is written until Apply. */
export function TransferVarModal({
  source,
  mode,
  vars,
  personalScope,
  personalScopeLabel,
  onConfirm,
  onClose,
}: Props) {
  const { t } = useI18n();
  const editsName = changesName(mode);
  const targetScope = editsName ? source.scope : otherScope(source.scope, personalScope);
  const [name, setName] = useState(() =>
    mode === "duplicate" ? duplicateName(vars, source.name, source.scope) : source.name,
  );
  // A rename starts on the current name, which is not a valid answer yet;
  // say so only once the user has typed something.
  const [edited, setEdited] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const { problem, overwrites } = checkTransfer(vars, source, mode, name, targetScope);
  // Copy / move onto an existing variable keeps that variable's spelling, so
  // the staged set lands on it rather than looking like a new name.
  const targetName = overwrites?.name ?? name;
  const scopeLabel = (scope: VarScope) =>
    scope === "OtherUser" ? (personalScopeLabel ?? scope) : scope;

  // Same focus handling as NewVarModal: let <dialog> pick up `autofocus`.
  useEffect(() => {
    const input = nameInputRef.current;
    if (!input) return;
    input.setAttribute("autofocus", "");
    input.select();
    if (!input.closest("dialog")) input.focus();
  }, []);

  const handleSubmit = () => {
    if (problem) return;
    onConfirm(targetName, targetScope);
  };

  const showProblem = problem !== null && edited && name !== "";
  const summaryKey = `transfer.summary_${mode}` as const;

  return (
    <Form onSubmit={handleSubmit} className="px-6 py-5 flex flex-col gap-4">
      {editsName ? (
        <Field
          label={t("transfer.new_name")}
          controlId="transfer-name"
          error={
            showProblem && problem
              ? t(`transfer.problem_${problem}`, { name, scope: scopeLabel(targetScope) })
              : undefined
          }
          className="flex flex-col shrink gap-1"
          labelClassName="text-xs font-semibold text-muted uppercase tracking-wide"
          errorClassName="block text-xs text-danger"
        >
          {(control) => (
            <HozoTextInput
              nativeID={control.id}
              aria-describedby={control["aria-describedby"]}
              aria-invalid={control["aria-invalid"]}
              ref={nameInputRef}
              value={name}
              onChangeText={(text) => {
                setName(text);
                setEdited(true);
              }}
              spellCheck={false}
              className={cn(
                "px-2 py-2 bg-surface border rounded font-mono text-sm text-fg",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:border-accent",
                showProblem ? "border-danger" : "border-rim",
              )}
            />
          )}
        </Field>
      ) : (
        <View className="flex flex-row shrink gap-2 items-center text-sm">
          <Text className="text-dim">{t("transfer.target_scope")}</Text>
          <Text className="font-mono text-fg">{scopeLabel(targetScope)}</Text>
        </View>
      )}

      {problem === null && (
        <Paragraph testID="transfer-summary" className="text-sm text-muted">
          {t(summaryKey, {
            name: source.name,
            newName: targetName,
            from: scopeLabel(source.scope),
            to: scopeLabel(targetScope),
          })}
        </Paragraph>
      )}

      {overwrites && (
        <View
          testID="transfer-overwrite"
          className="flex flex-col shrink gap-1 px-3 py-2 rounded border border-warn/40 bg-warn/10 text-sm text-warn"
        >
          <Text>
            {t("transfer.overwrite_warning", {
              name: overwrites.name,
              scope: scopeLabel(targetScope),
            })}
          </Text>
          <Text className="font-mono text-xs break-all">{overwrites.value}</Text>
        </View>
      )}

      <View className="flex flex-row shrink justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          {t("transfer.cancel")}
        </Button>
        <Button
          type="submit"
          variant={overwrites ? "warn" : "primary"}
          size="sm"
          disabled={problem !== null}
        >
          {overwrites ? t("transfer.stage_overwrite") : t("transfer.stage")}
        </Button>
      </View>
    </Form>
  );
}
