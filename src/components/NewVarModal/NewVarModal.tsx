import { TextInput as HozoTextInput, Paragraph, View } from "@hozo/core";
import { Field, Form } from "@hozo/form";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../hooks/useI18n";
import { cn } from "../../lib/cn";
import { validateEnvInput } from "../../lib/envValidation";
import { inferEnvValueKind } from "../../lib/envValueKind";
import type { EnvValueKindSelection, EnvVar, VarScope } from "../../types";
import { Button } from "../ui/Button";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Select } from "../ui/Select";

interface NewVarModalProps {
  vars: EnvVar[];
  elevated: boolean;
  /** "User" normally; "OtherUser" while another account is selected. */
  personalScope: VarScope;
  personalScopeLabel?: string;
  onStage: (name: string, scope: VarScope, value: string, valueKind: EnvValueKindSelection) => void;
  onClose: () => void;
}

const FIELD = "flex flex-col shrink gap-1";
const LABEL = "text-xs font-semibold text-muted uppercase tracking-wide";
const ERROR = "block text-xs text-danger";
const INPUT = cn(
  "px-2 py-2 bg-surface border rounded font-mono text-sm text-fg",
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:border-accent",
);

export function NewVarModal({
  vars,
  elevated,
  personalScope,
  personalScopeLabel,
  onStage,
  onClose,
}: NewVarModalProps) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [scope, setScope] = useState<VarScope>(personalScope);
  const [value, setValue] = useState("");
  const [valueKind, setValueKind] = useState<EnvValueKindSelection>("Auto");
  const nameInputRef = useRef<HTMLInputElement>(null);

  const inputError = validateEnvInput(name, value);
  const alreadyExists = name
    ? vars.some((v) => v.name.toLowerCase() === name.toLowerCase() && v.scope === scope)
    : false;
  const canSubmit = inputError === null && !alreadyExists;

  // Start in the name field. Inside a <dialog>, `showModal()` moves focus to
  // the element carrying the `autofocus` attribute (React's `autoFocus` prop
  // focuses by script and renders no attribute), and focusing it ourselves
  // first would make the field, not the opener, where focus returns on close.
  useEffect(() => {
    const input = nameInputRef.current;
    if (!input) return;
    input.setAttribute("autofocus", "");
    if (!input.closest("dialog")) input.focus();
  }, []);

  const nameError = alreadyExists
    ? t("new_var.exists", { name, scope })
    : inputError === "invalid_name"
      ? t("validation.invalid_name")
      : undefined;
  const valueError = inputError === "invalid_value" ? t("validation.invalid_value") : undefined;

  const handleSubmit = () => {
    if (!canSubmit) return;
    onStage(name, scope, value, valueKind);
  };

  return (
    <Form onSubmit={handleSubmit} className="px-6 py-5 flex flex-col gap-4">
      <Field
        label={t("new_var.name")}
        controlId="newvar-name"
        error={nameError}
        className={FIELD}
        labelClassName={LABEL}
        errorClassName={ERROR}
      >
        {(control) => (
          <HozoTextInput
            nativeID={control.id}
            aria-describedby={control["aria-describedby"]}
            aria-invalid={control["aria-invalid"]}
            ref={nameInputRef}
            value={name}
            onChangeText={setName}
            spellCheck={false}
            placeholder={t("new_var.placeholder_name")}
            className={cn(INPUT, nameError ? "border-danger" : "border-rim")}
          />
        )}
      </Field>

      <Field
        label={t("new_var.value_kind")}
        controlId="newvar-value-kind"
        className={FIELD}
        labelClassName={LABEL}
      >
        {(control) => (
          <Select
            id={control.id}
            options={[
              {
                value: "Auto",
                label: t("value_kind.auto_current", {
                  kind: t(
                    `value_kind.${inferEnvValueKind(value) === "String" ? "string" : "expand_string"}`,
                  ),
                }),
              },
              { value: "String", label: t("value_kind.string") },
              { value: "ExpandString", label: t("value_kind.expand_string") },
            ]}
            value={valueKind}
            onValueChange={setValueKind}
            containerClassName="w-full"
            className="w-full px-2 py-2 bg-surface border border-rim text-sm text-fg"
          />
        )}
      </Field>

      <View className="flex flex-col shrink gap-1">
        <Paragraph className="text-xs font-semibold text-muted uppercase tracking-wide">
          {t("new_var.scope")}
        </Paragraph>
        <SegmentedControl
          aria-label={t("new_var.scope_label")}
          options={[
            {
              value: personalScope,
              label: personalScope === "OtherUser" ? (personalScopeLabel ?? personalScope) : "User",
            },
            {
              value: "System" as VarScope,
              label: elevated ? "System" : t("new_var.system_admin"),
              disabled: !elevated,
            },
          ]}
          value={scope}
          onChange={setScope}
        />
      </View>

      <Field
        label={t("new_var.value")}
        controlId="newvar-value"
        error={valueError}
        className={FIELD}
        labelClassName={LABEL}
        errorClassName={ERROR}
      >
        {(control) => (
          <HozoTextInput
            multiline
            numberOfLines={3}
            nativeID={control.id}
            aria-describedby={control["aria-describedby"]}
            aria-invalid={control["aria-invalid"]}
            value={value}
            onChangeText={setValue}
            spellCheck={false}
            placeholder={t("new_var.placeholder_value")}
            className={cn(INPUT, "border-rim resize-none")}
          />
        )}
      </Field>

      <View className="flex flex-row shrink gap-2 justify-end pt-1">
        <Button variant="ghost" size="md" type="button" onClick={onClose}>
          {t("new_var.cancel")}
        </Button>
        <Button variant="primary" size="md" type="submit" disabled={!canSubmit}>
          {t("new_var.stage")}
        </Button>
      </View>
    </Form>
  );
}
