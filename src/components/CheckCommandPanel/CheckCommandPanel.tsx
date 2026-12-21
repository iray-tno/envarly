import { List, ListItem, Paragraph, Text, View } from "@hozo/core";
import { useState } from "react";
import { api } from "../../api";
import { useI18n } from "../../hooks/useI18n";
import { cn } from "../../lib/cn";
import type { CheckCommandResult, CommandHit } from "../../types";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { TextInput } from "../ui/TextInput";

export function CheckCommandPanel() {
  const { t } = useI18n();
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckCommandResult | null>(null);

  const runCheck = async () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    try {
      setResult(await api.checkCommand(trimmed));
    } catch (e) {
      setError(String(e));
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className="flex flex-col shrink h-full overflow-hidden">
      <View className="px-5 py-3 border-b border-rim shrink-0 flex flex-row items-center gap-2">
        <TextInput
          label={t("check_command.input_label")}
          labelHidden
          placeholder={t("check_command.placeholder")}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") runCheck();
          }}
          data-testid="check-command-input"
          className="flex-1"
        />
        <Button
          variant="primary"
          size="sm"
          onClick={runCheck}
          disabled={loading || !input.trim()}
          data-testid="check-command-submit"
          className="shrink-0 whitespace-nowrap border border-transparent"
        >
          {loading ? t("check_command.checking") : t("check_command.check")}
        </Button>
      </View>

      <View className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-3">
        {error && <Paragraph className="text-sm text-danger">{error}</Paragraph>}
        {!error && !result && (
          <Paragraph className="text-sm text-dim">{t("check_command.empty_state")}</Paragraph>
        )}
        {!error && result && <CheckCommandResultView result={result} />}
      </View>
    </View>
  );
}

function CheckCommandResultView({ result }: { result: CheckCommandResult }) {
  const { t } = useI18n();

  if (result.hits.length === 0) {
    return (
      <View
        testID="check-command-not-found"
        className="flex flex-row shrink items-center gap-2 text-sm text-danger"
      >
        <Icon name="x" size={16} />
        <Text>{t("check_command.not_found")}</Text>
      </View>
    );
  }

  return (
    <View className="flex flex-col shrink gap-3">
      <List className="flex flex-col gap-2">
        {result.hits.map((hit, index) => (
          <HitRow key={`${hit.source}:${hit.directory}`} hit={hit} isActive={index === 0} />
        ))}
      </List>

      {result.fullPathStatus && (
        <View
          testID="check-command-full-path-status"
          data-status={result.fullPathStatus.status}
          className={cn(
            "text-xs px-3 py-2 rounded border",
            result.fullPathStatus.status === "active"
              ? "border-success/40 bg-success/10 text-success"
              : result.fullPathStatus.status === "shadowed"
                ? "border-warn/40 bg-warn/10 text-warn"
                : "border-rim bg-hover text-muted",
          )}
        >
          {result.fullPathStatus.status === "active" && t("check_command.full_path_active")}
          {result.fullPathStatus.status === "shadowed" &&
            t("check_command.full_path_shadowed", {
              directory: result.fullPathStatus.shadowedBy.directory,
              file: result.fullPathStatus.shadowedBy.matchedFile,
            })}
          {result.fullPathStatus.status === "notOnEffectivePath" &&
            t("check_command.full_path_not_on_path", {
              directory: result.hits[0].directory,
              file: result.hits[0].matchedFile,
              name: result.queriedName,
            })}
        </View>
      )}
    </View>
  );
}

function HitRow({ hit, isActive }: { hit: CommandHit; isActive: boolean }) {
  const { t } = useI18n();
  return (
    <ListItem
      testID="check-command-hit"
      data-status={isActive ? "active" : "shadowed"}
      className="flex flex-row items-center gap-2 px-3 py-2 rounded border border-rim bg-panel text-sm"
    >
      <Icon
        name={isActive ? "check" : "warning"}
        size={16}
        className={isActive ? "text-success shrink-0" : "text-warn shrink-0"}
      />
      <Text className="font-mono text-xs text-fg break-all">
        {hit.directory}\{hit.matchedFile}
      </Text>
      <Text className="ml-auto flex items-center gap-2 shrink-0">
        <Text className={isActive ? "text-xs text-success" : "text-xs text-warn"}>
          {isActive ? t("check_command.active") : t("check_command.shadowed")}
        </Text>
        <Badge variant={hit.source === "User" ? "user" : "system"}>{hit.source}</Badge>
      </Text>
    </ListItem>
  );
}
