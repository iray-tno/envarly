import { List, ListItem, Paragraph, Text, View } from "@hozo/core";
import { useMemo, useState } from "react";
import { useI18n } from "../../hooks/useI18n";
import { cn } from "../../lib/cn";
import {
  type EffectivePathEntry,
  type EffectiveVar,
  effectiveEnvironment,
  effectivePath,
} from "../../lib/effectiveEnv";
import type { EnvVar, VarScope } from "../../types";
import { ButtonHost } from "../ui/Button";
import { SegmentedControl } from "../ui/SegmentedControl";
import { TextInput } from "../ui/TextInput";

type Tab = "vars" | "path";

interface Props {
  /** The variables as shown in the app, staged edits included. */
  vars: EnvVar[];
  /** Label for the OtherUser scope (the selected account's name). */
  personalScopeLabel?: string;
  /** Opens a variable in the detail panel. */
  onSelectVar: (variable: EnvVar) => void;
}

/** Read-only view of what a newly started process receives. */
export function EffectiveEnvPanel({ vars, personalScopeLabel, onSelectVar }: Props) {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("vars");
  const [search, setSearch] = useState("");
  const environment = useMemo(() => effectiveEnvironment(vars), [vars]);
  const path = useMemo(() => effectivePath(vars), [vars]);
  const scopeLabel = (scope: VarScope | "Merged") =>
    scope === "OtherUser"
      ? (personalScopeLabel ?? scope)
      : scope === "Merged"
        ? t("effective.merged")
        : scope;

  const q = search.trim().toLowerCase();
  const shownVars = q
    ? environment.filter(
        (e) => e.name.toLowerCase().includes(q) || e.value.toLowerCase().includes(q),
      )
    : environment;
  const shownPath = q ? path.filter((e) => e.value.toLowerCase().includes(q)) : path;

  return (
    <View className="flex flex-col shrink h-full overflow-hidden">
      <View className="px-5 py-3 border-b border-rim shrink-0 flex flex-col gap-2">
        <Paragraph className="text-xs text-dim">{t("effective.intro")}</Paragraph>
        <View className="flex flex-row items-center gap-2">
          <SegmentedControl
            aria-label={t("effective.view")}
            options={[
              { value: "vars", label: t("effective.tab_vars"), count: environment.length },
              { value: "path", label: t("effective.tab_path"), count: path.length },
            ]}
            value={tab}
            onChange={setTab}
          />
          <TextInput
            label={t("effective.filter")}
            labelHidden
            placeholder={t("effective.filter")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1"
          />
        </View>
      </View>

      <View className="block flex-1 overflow-y-auto px-3 py-2">
        {tab === "vars" ? (
          <List aria-label={t("effective.tab_vars")} className="block shrink">
            {shownVars.map((entry) => (
              <EffectiveVarRow
                key={entry.name.toUpperCase()}
                entry={entry}
                scopeLabel={scopeLabel}
                onSelect={() => onSelectVar(entry.from[entry.from.length - 1])}
              />
            ))}
          </List>
        ) : path.length === 0 ? (
          <Paragraph className="text-sm text-dim px-2 py-4">{t("effective.no_path")}</Paragraph>
        ) : (
          <List aria-label={t("effective.tab_path")} className="block shrink">
            {shownPath.map((entry) => (
              <PathRow
                key={entry.position}
                entry={entry}
                scopeLabel={scopeLabel}
                onSelect={() => onSelectVar(entry.variable)}
              />
            ))}
          </List>
        )}
      </View>
    </View>
  );
}

function ScopeTag({ scope, label }: { scope: VarScope | "Merged"; label: string }) {
  return (
    <Text
      className={cn(
        "text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0",
        scope === "User" && "bg-accent/15 text-accent",
        scope === "System" && "bg-violet/15 text-violet",
        scope === "OtherUser" && "bg-warn/15 text-warn",
        scope === "Merged" && "bg-hover text-muted",
      )}
    >
      {label}
    </Text>
  );
}

const rowButton =
  "w-full flex flex-row items-start gap-3 px-2 py-1.5 rounded text-left hover:bg-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent";

function EffectiveVarRow({
  entry,
  scopeLabel,
  onSelect,
}: {
  entry: EffectiveVar;
  scopeLabel: (scope: VarScope | "Merged") => string;
  onSelect: () => void;
}) {
  const { t } = useI18n();
  return (
    <ListItem testID="effective-var">
      <ButtonHost onClick={onSelect} className={rowButton}>
        <Text className="w-44 shrink-0 font-mono text-sm text-fg truncate">{entry.name}</Text>
        <View className="flex flex-col flex-1 min-w-0 gap-0.5">
          <Text className="font-mono text-xs text-muted break-all">{entry.value}</Text>
          {entry.shadowed && (
            <Text className="text-[11px] text-dim">
              {t("effective.overrides", {
                scope: scopeLabel(entry.shadowed.scope),
                value: entry.shadowed.value,
              })}
            </Text>
          )}
        </View>
        <ScopeTag scope={entry.source} label={scopeLabel(entry.source)} />
      </ButtonHost>
    </ListItem>
  );
}

function PathRow({
  entry,
  scopeLabel,
  onSelect,
}: {
  entry: EffectivePathEntry;
  scopeLabel: (scope: VarScope | "Merged") => string;
  onSelect: () => void;
}) {
  const { t } = useI18n();
  const duplicate = entry.duplicateOf !== null;
  return (
    <ListItem testID="effective-path-entry">
      <ButtonHost
        onClick={onSelect}
        className={rowButton}
        title={t("effective.open_path", { scope: scopeLabel(entry.variable.scope) })}
      >
        <Text className="w-8 shrink-0 text-right font-mono text-xs text-dim">{entry.position}</Text>
        <View className="flex flex-col flex-1 min-w-0 gap-0.5">
          <Text
            className={cn(
              "font-mono text-sm break-all",
              duplicate ? "text-dim line-through" : "text-fg",
            )}
          >
            {entry.value}
          </Text>
          {duplicate && (
            <Text className="text-[11px] text-warn">
              {t("effective.duplicate_of", { position: entry.duplicateOf })}
            </Text>
          )}
        </View>
        <ScopeTag scope={entry.variable.scope} label={scopeLabel(entry.variable.scope)} />
      </ButtonHost>
    </ListItem>
  );
}
