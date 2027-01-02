import { Paragraph, Text, View } from "@hozo/core";
import { FileDropzone, type HozoPickedFile as PickedFile } from "@hozo/form";
import { useState } from "react";
import { api } from "../../api";
import { useI18n } from "../../hooks/useI18n";
import { validateEnvInput } from "../../lib/envValidation";
import { resolveSecret } from "../../lib/secrets";
import { nameKey } from "../../lib/varNames";
import type { EnvValueKind, VarScope } from "../../types";
import { Button, buttonClassName } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Textarea } from "../ui/Textarea";
import {
  type ExportFormat,
  type FlatVar,
  flattenSnapshot,
  formatForFile,
  importFormatOptions,
  type MergeStrategy,
  type OnStatus,
  varKey,
} from "./types";
import { SecretBanner, VarTable } from "./VarTable";

interface ImportTabProps {
  onStage: (
    sets: Array<{
      name: string;
      scope: VarScope;
      value: string;
      valueKind: EnvValueKind | null;
    }>,
    deletes: Array<{ name: string; scope: VarScope }>,
  ) => void;
  onStatus: OnStatus;
}

export function ImportTab({ onStage, onStatus }: ImportTabProps) {
  const { t, language } = useI18n();
  const [format, setFormat] = useState<ExportFormat>("json");
  // .env has no scopes; its variables go to the scope picked here.
  const [dotenvScope, setDotenvScope] = useState<"User" | "System">("User");
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<FlatVar[] | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [strategy, setStrategy] = useState<MergeStrategy>("merge");
  const [parsing, setParsing] = useState(false);
  const [applying, setApplying] = useState(false);

  const handleFiles = async (files: PickedFile[]) => {
    const file = files[0]?.file;
    if (!file) return;
    setFormat(formatForFile(file.name));
    setText(await file.text());
    setPreview(null);
    onStatus(null);
  };

  const handleParse = async () => {
    const content = text.trim();
    if (!content) {
      onStatus(t("import.no_content"));
      return;
    }
    setParsing(true);
    onStatus(null);
    try {
      const snap = await api.parseImport(content, format);
      const vars = flattenSnapshot(snap).map((v) =>
        format === "dotenv" ? { ...v, scope: dotenvScope } : v,
      );
      if (vars.length === 0) {
        onStatus(t("import.no_vars"));
        setPreview(null);
        return;
      }
      setPreview(vars);
      setChecked(Object.fromEntries(vars.map((v) => [varKey(v), true])));
    } catch (e) {
      onStatus(t("import.parse_failed", { error: e }), true);
      setPreview(null);
    } finally {
      setParsing(false);
    }
  };

  const handleApply = async () => {
    if (!preview) return;
    const selected = preview.filter((v) => checked[varKey(v)]);
    if (selected.some((v) => validateEnvInput(v.name, v.value) !== null)) return;
    if (selected.length === 0) {
      onStatus(t("import.no_selected"));
      return;
    }
    if (
      selected.some((variable) => variable.valueKind === null) &&
      !confirm(t("import.confirm_legacy_types"))
    ) {
      return;
    }
    setApplying(true);
    onStatus(null);
    try {
      const sets = selected.map((v) => ({
        name: v.name,
        scope: v.scope,
        value: v.value,
        valueKind: v.valueKind,
      }));
      const deletes: Array<{ name: string; scope: VarScope }> = [];

      if (strategy === "replace") {
        const affectedScopes = new Set(selected.map((v) => v.scope));
        const current = await api.getRegistrySnapshot();
        const selectedKeys = new Set(selected.map((v) => `${v.scope}:${nameKey(v.name)}`));
        if (affectedScopes.has("User")) {
          for (const name of Object.keys(current.user)) {
            if (!selectedKeys.has(`User:${nameKey(name)}`)) deletes.push({ name, scope: "User" });
          }
        }
        if (affectedScopes.has("System")) {
          for (const name of Object.keys(current.system)) {
            if (!selectedKeys.has(`System:${nameKey(name)}`))
              deletes.push({ name, scope: "System" });
          }
        }
      }

      onStage(sets, deletes);
      const extra =
        strategy === "replace" && deletes.length > 0
          ? t("import.result_extra", { count: deletes.length })
          : "";
      onStatus(t("import.result", { count: selected.length, extra }));
      setPreview(null);
      setText("");
    } catch (e) {
      onStatus(t("import.stage_failed", { error: e }), true);
    } finally {
      setApplying(false);
    }
  };

  const checkedCount = preview ? preview.filter((v) => checked[varKey(v)]).length : 0;
  const secretCount = preview
    ? preview.filter((v) => checked[varKey(v)] && resolveSecret(v.name, v.value) !== null).length
    : 0;
  const noneChecked = checkedCount === 0;
  const invalidSelected =
    preview?.filter((v) => checked[varKey(v)] && validateEnvInput(v.name, v.value) !== null) ?? [];
  const hasUnresolvedTypes = preview?.some((variable) => variable.valueKind === null) ?? false;

  const affectedScopes = preview
    ? [...new Set(preview.filter((v) => checked[varKey(v)]).map((v) => v.scope))]
    : [];

  return (
    <View className="shrink flex flex-col gap-4">
      <View className="flex-row shrink flex items-center gap-3">
        {/* Opens the file picker, and takes a file dropped on it. No `accept`:
            .env files are often named .env.local or .env.production. */}
        <FileDropzone
          accessibilityLabel={t("import.choose_file")}
          onFilesSelected={handleFiles}
          className={buttonClassName("secondary")}
          activeClassName="ring-2 ring-accent"
        >
          {t("import.choose_file")}
        </FileDropzone>
        <SegmentedControl
          aria-label={t("import.format_label")}
          options={importFormatOptions}
          value={format}
          onChange={(value) => {
            setFormat(value);
            setPreview(null);
          }}
        />
        {format === "dotenv" && (
          <View className="flex flex-row items-center gap-2">
            <Text className="text-xs text-muted">{t("import.dotenv_scope")}</Text>
            <SegmentedControl
              aria-label={t("import.dotenv_scope")}
              options={[
                { value: "User", label: "User" },
                { value: "System", label: "System" },
              ]}
              value={dotenvScope}
              onChange={(value) => {
                setDotenvScope(value);
                setPreview(null);
              }}
            />
          </View>
        )}
      </View>

      <Textarea
        label={t("import.contents_label")}
        labelHidden
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setPreview(null);
        }}
        placeholder={t("import.paste_placeholder")}
        rows={5}
      />

      <Button
        variant="secondary"
        onClick={handleParse}
        disabled={parsing || !text.trim()}
        className="self-start"
      >
        {parsing ? t("import.parsing") : t("import.parse")}
      </Button>

      {preview && (
        <View className="shrink flex flex-col gap-3">
          <SecretBanner count={secretCount} />
          {invalidSelected.map((v) => (
            <Text key={varKey(v)} role="alert" className="block text-xs text-danger">
              {t("validation.variable_error", {
                name: v.name,
                error: t(`validation.${validateEnvInput(v.name, v.value)}`),
              })}
            </Text>
          ))}
          {hasUnresolvedTypes && (
            <Paragraph className="flex items-center gap-2 text-xs text-warn">
              <Icon name="warning" size={14} />
              {t("import.legacy_types")}
            </Paragraph>
          )}

          <VarTable
            vars={preview}
            checked={checked}
            onToggle={(key) => setChecked((prev) => ({ ...prev, [key]: !prev[key] }))}
            onToggleAll={(val) =>
              setChecked(Object.fromEntries((preview ?? []).map((v) => [varKey(v), val])))
            }
          />

          <View className="shrink flex flex-col gap-2">
            <Text className="text-xs font-medium text-muted uppercase tracking-wide">
              {t("import.merge_strategy")}
            </Text>
            <SegmentedControl
              aria-label={t("import.merge_strategy")}
              options={[
                { value: "merge", label: t("import.merge") },
                { value: "replace", label: t("import.replace") },
              ]}
              value={strategy}
              onChange={setStrategy}
            />
            <Paragraph className="text-xs text-dim">
              {strategy === "merge" ? t("import.merge_desc") : t("import.replace_desc")}
            </Paragraph>
          </View>

          {strategy === "replace" && affectedScopes.length > 0 && (
            <View className="flex-row shrink flex gap-2 px-3 py-2 rounded border border-danger/40 bg-danger/10 text-danger text-xs">
              <Icon name="warning" size={14} className="mt-px" />
              <Text>
                {t("import.replace_warning", {
                  scopes: new Intl.ListFormat(language).format(affectedScopes),
                })}
              </Text>
            </View>
          )}

          <Button
            variant={strategy === "replace" ? "danger" : "primary"}
            size="md"
            onClick={handleApply}
            disabled={applying || noneChecked || invalidSelected.length > 0}
            className="self-start"
          >
            {applying
              ? t("import.staging")
              : strategy === "replace"
                ? t("import.stage_replace", { count: checkedCount })
                : t("import.stage", { count: checkedCount })}
          </Button>
        </View>
      )}
    </View>
  );
}
