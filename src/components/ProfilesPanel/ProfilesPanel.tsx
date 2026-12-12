import { Heading, Paragraph, Text, View } from "@hozo/core";
import { useCallback, useEffect, useState } from "react";
import { api } from "../../api";
import { useI18n } from "../../hooks/useI18n";
import { effectiveEnvironment } from "../../lib/effectiveEnv";
import { resolveSecret } from "../../lib/secrets";
import type { EnvVar, ProfileSummary, RefreshCommands } from "../../types";
import { varKey } from "../ImportExportPanel/types";
import { VarTable } from "../ImportExportPanel/VarTable";
import { Button } from "../ui/Button";
import { Select } from "../ui/Select";
import { Textarea } from "../ui/Textarea";
import { TextInput } from "../ui/TextInput";

type Shell = keyof RefreshCommands;
const shells = [
  { value: "pwsh", label: "PowerShell" },
  { value: "bash", label: "Git Bash" },
  { value: "cmd", label: "cmd" },
] as const;

type Draft = { name: string; text: string; original: string | null };

export function ProfilesPanel({ vars }: { vars: EnvVar[] }) {
  const { t } = useI18n();
  const [profiles, setProfiles] = useState<ProfileSummary[]>([]);
  const [shell, setShell] = useState<Shell>("pwsh");
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirmSecret, setConfirmSecret] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const run = useCallback(async (action: () => Promise<void>) => {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  const reload = useCallback(async () => {
    setProfiles(await api.listProfiles());
  }, []);

  useEffect(() => {
    void run(reload);
  }, [run, reload]);

  function cancel() {
    setDraft(null);
    setCreating(false);
    setConfirmSecret(false);
    setError("");
    setNotice("");
  }

  function save(current: Draft) {
    void run(async () => {
      const { name, text, original } = current;
      if (!confirmSecret && (await api.inspectProfile(text)).hasSecrets) {
        setConfirmSecret(true);
        return;
      }
      await api.saveProfile(name, text, original);
      cancel();
      setNotice(t("profiles.saved", { name }));
      await reload();
    });
  }

  function copy(name: string | null) {
    void run(async () => {
      const commands = await api.profileCommands(name);
      await navigator.clipboard.writeText(commands[shell]);
      setNotice(t("profiles.copied"));
    });
  }

  return (
    <View className="flex flex-col gap-4 p-5">
      {draft ? (
        <>
          <Paragraph className="text-sm text-muted">{t("profiles.guide")}</Paragraph>
          <Textarea
            id="profile-source"
            label={`${draft.name}.toml`}
            rows={16}
            disabled={busy}
            value={draft.text}
            spellCheck={false}
            className="w-full max-h-[45vh]"
            onChange={(e) => {
              setDraft({ ...draft, text: e.target.value });
              setConfirmSecret(false);
              setError("");
            }}
          />
          {confirmSecret && (
            <Text role="alert" className="text-sm text-warn">
              {t("profiles.secret")}
            </Text>
          )}
          <View className="flex flex-row justify-end gap-2">
            <Button variant="ghost" disabled={busy} onClick={cancel}>
              {t("new_var.cancel")}
            </Button>
            <Button
              variant={confirmSecret ? "warn" : "primary"}
              disabled={busy || draft.text === draft.original}
              onClick={() => save(draft)}
            >
              {t(confirmSecret ? "profiles.confirm" : "profiles.save")}
            </Button>
          </View>
        </>
      ) : creating ? (
        <NewProfile
          vars={vars}
          busy={busy}
          onCancel={cancel}
          onCreate={(name, values) =>
            run(async () => {
              if (profiles.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
                throw new Error(t("profiles.exists", { name }));
              }
              const text = await api.profileTemplate(name, values);
              setDraft({ name, text, original: null });
            })
          }
        />
      ) : (
        <>
          <View className="flex flex-row flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              icon="plus"
              disabled={busy}
              onClick={() => {
                cancel();
                setCreating(true);
              }}
            >
              {t("profiles.new")}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon="folder"
              disabled={busy}
              onClick={() => run(() => api.openProfile(null))}
            >
              {t("profiles.folder")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon="refresh"
              disabled={busy}
              onClick={() => run(reload)}
            >
              {t("header.refresh")}
            </Button>
          </View>
          <View className="flex flex-row flex-wrap items-center gap-3">
            <Paragraph className="text-sm text-muted flex-1 min-w-48">
              {t("profiles.hint")}
            </Paragraph>
            <Select<Shell>
              aria-label={t("profiles.shell")}
              disabled={busy}
              value={shell}
              options={shells}
              onValueChange={(value) => {
                setShell(value);
                setNotice("");
              }}
            />
            <Button
              variant="secondary"
              size="sm"
              icon="copy"
              disabled={busy}
              onClick={() => copy(null)}
            >
              {t("profiles.off")}
            </Button>
          </View>
          {notice && (
            <Text role="status" className="text-sm text-success">
              {notice}
            </Text>
          )}
          {!profiles.length && !error && (
            <Paragraph className="py-6 text-center text-sm text-muted">
              {t(busy ? "app.loading" : "profiles.empty")}
            </Paragraph>
          )}
          {profiles.map(({ name, description, error: problem }) => (
            <View
              key={name}
              className="flex flex-row flex-wrap gap-3 items-center rounded border border-rim bg-surface p-3"
            >
              <View className="flex-1 min-w-40 gap-1">
                <Heading level={3} className="font-mono text-sm font-semibold text-fg break-all">
                  {name}
                </Heading>
                {description && (
                  <Paragraph className="text-sm text-muted break-words">{description}</Paragraph>
                )}
                {problem && (
                  <Paragraph className="text-sm text-danger break-words">{problem}</Paragraph>
                )}
              </View>
              <View className="flex flex-row flex-wrap items-center gap-2">
                <Button
                  variant="ghost"
                  size="xs"
                  icon="external-link"
                  disabled={busy}
                  onClick={() => run(() => api.openProfile(name))}
                >
                  {t("profiles.open")}
                </Button>
                <Button
                  variant="secondary"
                  size="xs"
                  icon="pencil"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const text = await api.readProfile(name);
                      setDraft({ name, text, original: text });
                      setError(problem ?? "");
                    })
                  }
                >
                  {t("profiles.edit")}
                </Button>
                <Button
                  variant="secondary"
                  size="xs"
                  icon="copy"
                  disabled={busy || !!problem}
                  onClick={() => copy(name)}
                >
                  {t("profiles.use")}
                </Button>
              </View>
            </View>
          ))}
        </>
      )}
      {error && (
        <Text role="alert" className="text-sm text-danger break-words">
          {error}
        </Text>
      )}
    </View>
  );
}

interface NewProfileProps {
  vars: EnvVar[];
  busy: boolean;
  onCancel: () => void;
  onCreate: (name: string, values: [string, string][]) => void;
}

function NewProfile({ vars, busy, onCreate, onCancel }: NewProfileProps) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  // A profile has no scope. Offer each variable once, with its effective value.
  const choices = effectiveEnvironment(vars)
    .filter((v) => !/^(path$|envarly_profile)|[;=]/i.test(v.name))
    .map((v) => ({ ...v.from[v.from.length - 1], value: v.value }));
  const selected = choices.filter((v) => checked[varKey(v)]);
  return (
    <>
      <TextInput
        id="profile-name"
        label={t("profiles.name")}
        value={name}
        placeholder="java21"
        maxLength={64}
        disabled={busy}
        onChange={(e) => setName(e.target.value)}
      />
      <Paragraph className="text-sm text-muted">{t("profiles.choose")}</Paragraph>
      <VarTable
        vars={choices}
        checked={checked}
        onToggle={(key) => setChecked((prev) => ({ ...prev, [key]: !prev[key] }))}
        onToggleAll={(value) =>
          setChecked(Object.fromEntries(choices.map((v) => [varKey(v), value])))
        }
      />
      {selected.some((v) => resolveSecret(v.name, v.value)) && (
        <Text role="alert" className="text-sm text-warn">
          {t("profiles.secret")}
        </Text>
      )}
      <View className="flex flex-row justify-end gap-2">
        <Button variant="ghost" disabled={busy} onClick={onCancel}>
          {t("new_var.cancel")}
        </Button>
        <Button
          variant="primary"
          disabled={busy || !name.trim()}
          onClick={() =>
            onCreate(
              name.trim(),
              selected.map((v) => [v.name, v.value]),
            )
          }
        >
          {t("profiles.review")}
        </Button>
      </View>
    </>
  );
}
