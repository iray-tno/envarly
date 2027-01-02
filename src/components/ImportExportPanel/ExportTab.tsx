import { Paragraph, Text, View } from "@hozo/core";
import { useEffect, useState } from "react";
import { api } from "../../api";
import { useI18n } from "../../hooks/useI18n";
import { resolveSecret, type SecretInfo } from "../../lib/secrets";
import type { EnvVar } from "../../types";
import { Button } from "../ui/Button";
import { SegmentedControl } from "../ui/SegmentedControl";
import { ExportConfirm } from "./ExportConfirm";
import {
  type AnyFormat,
  type ExportScope,
  type FlatVar,
  formatExt,
  formatOptions,
  type OnStatus,
  varKey,
} from "./types";
import { SecretBanner, VarTable } from "./VarTable";

interface ExportTabProps {
  onStatus: OnStatus;
}

export function ExportTab({ onStatus }: ExportTabProps) {
  const { t } = useI18n();
  const [scope, setScope] = useState<ExportScope>("All");
  const [format, setFormat] = useState<AnyFormat>("json");
  const [busy, setBusy] = useState(false);
  const [allVars, setAllVars] = useState<FlatVar[] | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [loadingVars, setLoadingVars] = useState(false);
  const [pendingExport, setPendingExport] = useState(false);
  const [pendingSecretServices, setPendingSecretServices] = useState<string[]>([]);
  const [checkingSecrets, setCheckingSecrets] = useState(false);

  useEffect(() => {
    if (scope !== "Custom") return;
    if (allVars !== null) return;
    setLoadingVars(true);
    api
      .getEnvVars()
      .then((vars: EnvVar[]) => {
        const flat: FlatVar[] = vars.map((v) => ({
          name: v.name,
          value: v.value,
          valueKind: v.valueKind,
          scope: v.scope,
        }));
        setAllVars(flat);
        setChecked(Object.fromEntries(flat.map((v) => [varKey(v), true])));
      })
      .catch(() => onStatus(t("export.failed_load"), true))
      .finally(() => setLoadingVars(false));
  }, [scope, allVars, onStatus, t]);

  const handleScopeChange = (s: ExportScope) => {
    setScope(s);
    if (s !== "Custom") setAllVars(null);
    setPendingExport(false);
    setPendingSecretServices([]);
    onStatus(null);
  };

  const selectedCustomVars = allVars?.filter((v) => checked[varKey(v)]) ?? [];
  const secretCount =
    scope === "Custom"
      ? selectedCustomVars.filter((v) => resolveSecret(v.name, v.value) !== null).length
      : 0;

  const doExport = async () => {
    setPendingExport(false);
    setBusy(true);
    onStatus(null);
    try {
      let savedPath: string | null;
      if (scope === "Custom") {
        savedPath = await api.exportCustomVars(
          selectedCustomVars.flatMap((variable) =>
            variable.valueKind ? [{ ...variable, valueKind: variable.valueKind }] : [],
          ),
          format,
        );
      } else {
        savedPath = await api.exportVars(scope, format);
      }
      onStatus(savedPath ? t("export.saved", { path: savedPath }) : null);
    } catch (e) {
      onStatus(t("export.failed", { error: e }), true);
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async () => {
    if (scope === "Custom") {
      if (secretCount > 0) {
        const services = [
          ...new Set(
            selectedCustomVars
              .map((v) => resolveSecret(v.name, v.value))
              .filter((s): s is SecretInfo => s !== null)
              .map((s) => s.service),
          ),
        ];
        setPendingSecretServices(services);
        setPendingExport(true);
      } else {
        void doExport();
      }
      return;
    }

    setCheckingSecrets(true);
    try {
      const vars: EnvVar[] = await api.getEnvVars();
      const flat = vars.filter((v) => scope === "All" || v.scope === scope);
      const services = [
        ...new Set(
          flat
            .map((v) => resolveSecret(v.name, v.value))
            .filter((s): s is SecretInfo => s !== null)
            .map((s) => s.service),
        ),
      ];
      if (services.length > 0) {
        setPendingSecretServices(services);
        setPendingExport(true);
      } else {
        void doExport();
      }
    } catch {
      void doExport();
    } finally {
      setCheckingSecrets(false);
    }
  };

  const canExport = scope !== "Custom" || selectedCustomVars.length > 0;
  const ext = formatExt[format];
  const scopeOptions: { value: ExportScope; label: string }[] = [
    { value: "All", label: t("common.all") },
    { value: "User", label: "User" },
    { value: "System", label: "System" },
    { value: "Custom", label: t("export.custom_scope") },
  ];

  return (
    <View className="shrink flex flex-col gap-5">
      <View className="shrink flex flex-col gap-2">
        <Text className="text-xs font-medium text-muted uppercase tracking-wide">
          {t("export.scope_label")}
        </Text>
        <SegmentedControl
          aria-label={t("export.scope_label")}
          options={scopeOptions}
          value={scope}
          onChange={handleScopeChange}
        />
      </View>

      <View className="shrink flex flex-col gap-2">
        <Text className="text-xs font-medium text-muted uppercase tracking-wide">
          {t("export.format_label")}
        </Text>
        <SegmentedControl
          aria-label={t("export.format_label")}
          options={formatOptions}
          value={format}
          onChange={setFormat}
          className="flex-wrap"
        />
        <Paragraph className="text-xs text-dim">{t(`export.about_${format}`)}</Paragraph>
      </View>

      {scope === "Custom" && (
        <View className="shrink flex flex-col gap-3">
          {loadingVars && <Paragraph className="text-xs text-dim">{t("export.loading")}</Paragraph>}
          {allVars && (
            <>
              <SecretBanner count={secretCount} />
              <VarTable
                vars={allVars}
                checked={checked}
                onToggle={(key) => setChecked((prev) => ({ ...prev, [key]: !prev[key] }))}
                onToggleAll={(val) =>
                  setChecked(Object.fromEntries((allVars ?? []).map((v) => [varKey(v), val])))
                }
              />
            </>
          )}
        </View>
      )}

      {pendingExport ? (
        <ExportConfirm
          secretServices={pendingSecretServices}
          onConfirm={() => void doExport()}
          onCancel={() => {
            setPendingExport(false);
            setPendingSecretServices([]);
          }}
        />
      ) : (
        <Button
          variant="primary"
          size="md"
          onClick={() => void handleExport()}
          disabled={busy || !canExport || checkingSecrets}
          className="self-start"
        >
          {checkingSecrets
            ? t("export.checking")
            : busy
              ? t("export.exporting")
              : scope === "Custom"
                ? t("export.custom_btn", { count: selectedCustomVars.length, ext })
                : t("export.scope_btn", { scope: scope === "All" ? t("common.all") : scope, ext })}
        </Button>
      )}
    </View>
  );
}
