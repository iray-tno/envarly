import { List, ListItem, Paragraph, Text, View } from "@hozo/core";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../../api";
import { useI18n } from "../../hooks/useI18n";
import { resolveSecret } from "../../lib/secrets";
import type { ProcessEnvDiff, ProcessInfo, StaleProcessVar } from "../../types";
import { ButtonHost } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { IconButton } from "../ui/IconButton";
import { TextInput } from "../ui/TextInput";
import { RevealToggle, SecretBadge } from "../ValueDiff/EntrySecret";

const MASK = "••••••••";

/**
 * Read-only view of a running process's environment compared with the
 * registry: which changes the process has not picked up yet. Nothing here
 * writes, to the process or the registry.
 */
export function ProcessInspector() {
  const { t } = useI18n();
  const [processes, setProcesses] = useState<ProcessInfo[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<ProcessInfo | null>(null);
  const [diff, setDiff] = useState<ProcessEnvDiff | null>(null);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [inspecting, setInspecting] = useState(false);

  const loadProcesses = useCallback(async () => {
    setListError(null);
    try {
      setProcesses(await api.listProcesses());
    } catch (e) {
      setListError(String(e));
    }
  }, []);

  useEffect(() => {
    loadProcesses();
  }, [loadProcesses]);

  const inspect = async (process: ProcessInfo) => {
    setSelected(process);
    setDiff(null);
    setInspectError(null);
    setInspecting(true);
    try {
      setDiff(await api.inspectProcess(process.pid));
    } catch (e) {
      setInspectError(String(e));
    } finally {
      setInspecting(false);
    }
  };

  const visible = useMemo(() => {
    const query = filter.trim().toLowerCase();
    if (!processes || !query) return processes ?? [];
    return processes.filter((p) => p.name.toLowerCase().includes(query) || String(p.pid) === query);
  }, [processes, filter]);

  return (
    <View className="flex flex-row shrink h-full overflow-hidden">
      <View className="w-64 shrink-0 border-e border-rim flex flex-col overflow-hidden">
        <View className="px-3 py-2 border-b border-rim flex flex-row items-center gap-1 shrink-0">
          <TextInput
            label={t("process_inspector.filter")}
            labelHidden
            placeholder={t("process_inspector.filter_placeholder")}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            data-testid="process-filter"
            className="flex-1"
          />
          <IconButton
            icon="refresh"
            onClick={loadProcesses}
            aria-label={t("process_inspector.reload")}
            title={t("process_inspector.reload")}
          />
        </View>
        <View className="flex-1 overflow-y-auto py-1">
          {listError && <Paragraph className="px-3 text-xs text-danger">{listError}</Paragraph>}
          {!listError && processes === null && (
            <Paragraph className="px-3 text-xs text-dim">
              {t("process_inspector.loading")}
            </Paragraph>
          )}
          {processes !== null && visible.length === 0 && (
            <Paragraph className="px-3 text-xs text-dim">
              {t("process_inspector.no_match")}
            </Paragraph>
          )}
          <List className="flex flex-col">
            {visible.map((p) => (
              <ListItem key={p.pid}>
                <ButtonHost
                  data-testid="process-row"
                  aria-current={selected?.pid === p.pid ? "true" : undefined}
                  onClick={() => inspect(p)}
                  className={
                    "flex w-full items-center gap-2 px-3 py-1 text-start text-xs hover:bg-hover " +
                    (selected?.pid === p.pid ? "bg-hover text-fg" : "text-muted")
                  }
                >
                  <Text className="truncate">{p.name}</Text>
                  <Text className="ms-auto shrink-0 font-mono text-[10px] text-dim">{p.pid}</Text>
                </ButtonHost>
              </ListItem>
            ))}
          </List>
        </View>
      </View>

      <View className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
        {!selected && (
          <Paragraph className="text-sm text-dim">{t("process_inspector.empty_state")}</Paragraph>
        )}
        {selected && (
          <Text className="text-sm font-medium text-fg">
            {t("process_inspector.heading", { name: selected.name, pid: selected.pid })}
          </Text>
        )}
        {inspecting && (
          <Paragraph className="text-sm text-dim">{t("process_inspector.reading")}</Paragraph>
        )}
        {inspectError && (
          <Paragraph testID="process-inspect-error" className="text-sm text-danger">
            {inspectError}
          </Paragraph>
        )}
        {diff && <DiffView diff={diff} />}
      </View>
    </View>
  );
}

function DiffView({ diff }: { diff: ProcessEnvDiff }) {
  const { t } = useI18n();
  const current = diff.stale.length === 0 && diff.missing.length === 0;
  return (
    <View className="flex flex-col shrink gap-4">
      {current ? (
        <View
          testID="process-up-to-date"
          className="flex flex-row shrink items-center gap-2 text-sm text-success"
        >
          <Icon name="check" size={16} />
          <Text>{t("process_inspector.up_to_date")}</Text>
        </View>
      ) : (
        <View
          testID="process-outdated"
          className="flex flex-row shrink items-center gap-2 text-sm text-warn"
        >
          <Icon name="warning" size={16} />
          <Text>{t("process_inspector.outdated")}</Text>
        </View>
      )}

      {diff.stale.length > 0 && (
        <Section title={t("process_inspector.stale")} hint={t("process_inspector.stale_hint")}>
          {diff.stale.map((s) => (
            <StaleRow key={s.name} stale={s} />
          ))}
        </Section>
      )}
      {diff.missing.length > 0 && (
        <Section title={t("process_inspector.missing")} hint={t("process_inspector.missing_hint")}>
          {diff.missing.map(([name, value]) => (
            <ValueRow key={name} kind="missing" name={name} value={value} />
          ))}
        </Section>
      )}
      {diff.processOnly.length > 0 && (
        <Section
          title={t("process_inspector.process_only")}
          hint={t("process_inspector.process_only_hint")}
        >
          {diff.processOnly.map(([name, value]) => (
            <ValueRow key={name} kind="process-only" name={name} value={value} />
          ))}
        </Section>
      )}
      {diff.windowsProvided.length > 0 && (
        <Paragraph className="text-xs text-dim">
          {t("process_inspector.windows_provided", {
            count: diff.windowsProvided.length,
            names: diff.windowsProvided.slice(0, 3).join(", "),
          })}
        </Paragraph>
      )}
    </View>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <View className="flex flex-col shrink gap-2">
      <View className="flex flex-col shrink">
        <Text className="text-xs font-semibold uppercase tracking-wide text-muted">{title}</Text>
        <Text className="text-xs text-dim">{hint}</Text>
      </View>
      <List className="flex flex-col gap-1">{children}</List>
    </View>
  );
}

function useSecret(name: string, ...values: string[]) {
  const secret = values.map((v) => resolveSecret(name, v)).find(Boolean) ?? null;
  const [revealed, setRevealed] = useState(false);
  return {
    secret,
    revealed,
    masked: Boolean(secret) && !revealed,
    toggle: () => setRevealed((r) => !r),
  };
}

function NameLine({ name, secret }: { name: string; secret: ReturnType<typeof useSecret> }) {
  return (
    <View className="flex flex-row shrink items-center gap-2">
      <Text className="font-mono text-xs font-medium text-fg break-all">{name}</Text>
      {secret.secret && <SecretBadge secret={secret.secret} />}
      {secret.secret && <RevealToggle revealed={secret.revealed} onToggle={secret.toggle} />}
    </View>
  );
}

const rowCls = "flex flex-col gap-1 px-3 py-2 rounded border border-rim bg-panel";

function StaleRow({ stale }: { stale: StaleProcessVar }) {
  const { t } = useI18n();
  const secret = useSecret(stale.name, stale.registryValue, stale.processValue);
  const show = (v: string) => (secret.masked && v ? MASK : v);
  const entries = !secret.masked ? stale.entries : undefined;
  return (
    <ListItem testID="process-stale" data-name={stale.name} className={rowCls}>
      <NameLine name={stale.name} secret={secret} />
      {entries ? (
        <View className="flex flex-col shrink font-mono text-xs">
          {entries.registryOnly.length === 0 && entries.processOnly.length === 0 && (
            <Text className="text-dim">{t("process_inspector.reordered")}</Text>
          )}
          {entries.registryOnly.map((e) => (
            <Text key={`+${e}`} className="text-success break-all">
              + {e} <Text className="text-dim">{t("process_inspector.registry_only")}</Text>
            </Text>
          ))}
          {entries.processOnly.map((e) => (
            <Text key={`-${e}`} className="text-danger break-all">
              − {e} <Text className="text-dim">{t("process_inspector.in_process_only")}</Text>
            </Text>
          ))}
        </View>
      ) : (
        <View className="flex flex-col shrink font-mono text-xs">
          <Text className="text-success break-all">
            {t("process_inspector.registry_value")} {show(stale.registryValue)}
          </Text>
          <Text className="text-danger break-all">
            {t("process_inspector.process_value")} {show(stale.processValue)}
          </Text>
        </View>
      )}
    </ListItem>
  );
}

function ValueRow({
  kind,
  name,
  value,
}: {
  kind: "missing" | "process-only";
  name: string;
  value: string;
}) {
  const secret = useSecret(name, value);
  return (
    <ListItem testID={`process-${kind}`} data-name={name} className={rowCls}>
      <NameLine name={name} secret={secret} />
      <Text className="font-mono text-xs text-muted break-all">
        {secret.masked && value ? MASK : value}
      </Text>
    </ListItem>
  );
}
