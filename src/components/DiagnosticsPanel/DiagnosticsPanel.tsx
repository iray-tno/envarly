import { Details, Summary, Text, View } from "@hozo/core";
import { useI18n } from "../../hooks/useI18n";
import type { DiagnosticAction, EnvironmentDiagnostic } from "../../lib/environmentDiagnostics";
import type { VarScope } from "../../types";
import { Badge } from "../ui/Badge";
import { Button, ButtonHost } from "../ui/Button";
import { Icon } from "../ui/Icon";

const BADGE_VARIANT = {
  User: "user",
  System: "system",
  OtherUser: "otherUser",
} as const satisfies Record<VarScope, string>;

interface Props {
  diagnostics: EnvironmentDiagnostic[];
  elevated: boolean;
  /** Label for the OtherUser scope (the selected account's name). */
  personalScopeLabel?: string;
  onSelect: (diagnostic: EnvironmentDiagnostic) => void;
  onStageAction: (diagnostic: EnvironmentDiagnostic, action: DiagnosticAction) => void;
}

export function DiagnosticsPanel({
  diagnostics,
  elevated,
  personalScopeLabel,
  onSelect,
  onStageAction,
}: Props) {
  const { t } = useI18n();
  if (diagnostics.length === 0) return null;

  const attentionCount = diagnostics.filter(
    (diagnostic) => diagnostic.severity === "attention",
  ).length;

  return (
    <Details className="group border-b border-warn/35 bg-warn/8 shrink-0">
      <Summary className="flex flex-row items-center gap-2 px-4 py-2 cursor-pointer select-none text-xs text-warn hover:bg-warn/5">
        <Icon name="warning" size={16} />
        <Text className="font-semibold">
          {t("diagnostics.summary", {
            count: diagnostics.length,
            attention: attentionCount,
          })}
        </Text>
        <Text className="ms-auto text-dim group-open:hidden">{t("diagnostics.show")}</Text>
        <Text className="ms-auto text-dim hidden group-open:inline">{t("diagnostics.hide")}</Text>
      </Summary>

      <View className="block max-h-64 overflow-y-auto border-t border-warn/20">
        {diagnostics.map((diagnostic) => {
          const canStage = diagnostic.scope === "User" || elevated;
          const selectable = diagnostic.kind !== "unsupported-registry-type";
          const content = (
            <>
              <Badge variant={BADGE_VARIANT[diagnostic.scope]}>
                {diagnostic.scope === "OtherUser"
                  ? (personalScopeLabel ?? diagnostic.scope)
                  : diagnostic.scope}
              </Badge>
              <Text className="block min-w-0 flex-1 text-xs text-fg break-words">
                <Text className="font-mono font-semibold">{diagnostic.name}</Text>
                {" — "}
                {t(`diagnostics.kind.${diagnostic.kind}`, { detail: diagnostic.detail ?? "" })}
                {diagnostic.severity === "info" && (
                  <Text className="block text-[10px] text-dim mt-0.5">
                    {t("diagnostics.information")}
                  </Text>
                )}
              </Text>
            </>
          );
          return (
            <View
              key={diagnostic.id}
              className="flex flex-row items-center gap-3 pe-4 border-b border-rim-subtle last:border-0"
            >
              {selectable ? (
                <ButtonHost
                  onClick={() => onSelect(diagnostic)}
                  className="flex min-w-0 flex-1 flex-row items-start gap-3 px-4 py-2 text-start hover:bg-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                >
                  {content}
                </ButtonHost>
              ) : (
                <View className="flex min-w-0 flex-1 flex-row items-start gap-3 px-4 py-2">
                  {content}
                </View>
              )}
              {diagnostic.action && canStage && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onStageAction(diagnostic, diagnostic.action as DiagnosticAction)}
                >
                  {t(`diagnostics.action.${diagnostic.action.kind}`)}
                </Button>
              )}
            </View>
          );
        })}
      </View>
    </Details>
  );
}
