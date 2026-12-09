import { Text, View } from "@hozo/core";
import { useI18n } from "../../hooks/useI18n";
import type { ScopeOverride } from "../../lib/effectiveEnv";
import type { EnvVar, VarScope } from "../../types";
import { ButtonHost } from "../ui/Button";

interface Props {
  scope: VarScope;
  valueLength: number;
  entriesCount: number | null;
  expandedValue: string | null;
  originalValue: string | null;
  /** Variables whose value refers to this one with %NAME%. */
  referrers?: EnvVar[];
  /** A same-named variable in the other scope that this one hides or is hidden by. */
  override?: ScopeOverride | null;
  onSelectVar?: (variable: EnvVar) => void;
}

export function DetailMetadata({
  scope,
  valueLength,
  entriesCount,
  expandedValue,
  originalValue,
  referrers = [],
  override = null,
  onSelectVar,
}: Props) {
  const { t } = useI18n();

  const rows: [string, string][] = [
    [t("detail.meta_scope"), scope],
    [t("detail.meta_length_label"), t("detail.meta_length", { count: valueLength })],
    ...(entriesCount !== null
      ? ([[t("detail.meta_entries"), String(entriesCount)]] as [string, string][])
      : []),
    ...(expandedValue !== null
      ? ([
          [
            t("detail.meta_expanded"),
            expandedValue.length > 60 ? `${expandedValue.slice(0, 60)}…` : expandedValue,
          ],
        ] as [string, string][])
      : []),
    ...(originalValue !== null
      ? ([
          [
            t("detail.meta_original"),
            originalValue.length > 40 ? `${originalValue.slice(0, 40)}…` : originalValue,
          ],
        ] as [string, string][])
      : []),
  ];

  return (
    <View className="flex flex-col gap-1 pt-2 border-t border-rim-subtle mt-1">
      {rows.map(([label, val]) => (
        <View key={label} className="flex flex-row gap-3 text-sm">
          <Text className="text-dim w-14 shrink-0">{label}</Text>
          <Text className="text-muted font-mono">{val}</Text>
        </View>
      ))}
      {override && (
        <View testID="detail-override" className="flex flex-row gap-3 text-sm">
          <Text className="text-dim w-14 shrink-0">
            {t(
              override.kind === "overrides" ? "detail.meta_overrides" : "detail.meta_overridden_by",
            )}
          </Text>
          <View className="flex flex-col shrink min-w-0 gap-0.5">
            <ButtonHost
              onClick={() => onSelectVar?.(override.other)}
              className="self-start font-mono text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
            >
              {override.other.name} <span className="text-dim text-xs">{override.other.scope}</span>
            </ButtonHost>
            <Text className="text-xs text-dim">
              {override.kind === "overrides"
                ? t("detail.override_hidden_value", { value: truncate(override.other.value, 60) })
                : t("detail.override_not_used")}
            </Text>
          </View>
        </View>
      )}
      {referrers.length > 0 && (
        <View testID="detail-referenced-by" className="flex flex-row gap-3 text-sm">
          <Text className="text-dim w-14 shrink-0">{t("detail.meta_referenced_by")}</Text>
          <View className="flex flex-row shrink flex-wrap gap-x-3 gap-y-1">
            {referrers.map((v) => (
              <ButtonHost
                key={`${v.scope}:${v.name}`}
                onClick={() => onSelectVar?.(v)}
                className="font-mono text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
              >
                {v.name} <span className="text-dim text-xs">{v.scope}</span>
              </ButtonHost>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}
