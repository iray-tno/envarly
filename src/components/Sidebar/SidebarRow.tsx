import { Button as HozoButton, ListItem, Text } from "@hozo/core";
import type { StagedChange } from "../../hooks/useStaged";
import { useI18n } from "../../hooks/useI18n";
import { cn } from "../../lib/cn";
import type { ScopeOverride } from "../../lib/effectiveEnv";
import type { SecretInfo } from "../../lib/secrets";
import type { EnvVar } from "../../types";
import { ButtonHost } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { Tooltip } from "../ui/Tooltip";

interface Props {
  entryKey: string;
  v: EnvVar;
  isSelected: boolean;
  isFirstWhenNoneSelected: boolean;
  secret: SecretInfo | null;
  stagedChange: StagedChange | undefined;
  copiedKey: string | null;
  /** Set when a same-named variable in the other scope hides this one, or is hidden by it. */
  override?: ScopeOverride | null;
  overrideLabel?: string;
  onSelect: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  onCopy: () => void;
  registerRef: (el: HTMLElement | null) => void;
}

export function SidebarRow({
  entryKey,
  v,
  isSelected,
  isFirstWhenNoneSelected,
  secret,
  stagedChange,
  copiedKey,
  override = null,
  overrideLabel,
  onSelect,
  onKeyDown,
  onCopy,
  registerRef,
}: Props) {
  const { t } = useI18n();
  const isDelete = stagedChange?.kind === "delete";
  const isSet = stagedChange?.kind === "set";
  const isNew = isSet && stagedChange.originalValue === null;

  return (
    // The row press is for the mouse, so the scope badge stays clickable. A press
    // on either button is that button's.
    <ListItem
      onPress={onSelect}
      className={cn(
        "group flex flex-row items-center gap-1 mx-2 w-[calc(100%-1rem)] rounded transition-colors",
        isSelected ? "bg-surface text-fg" : "text-muted hover:bg-hover hover:text-fg",
      )}
    >
      <HozoButton
        ref={registerRef}
        onPress={onSelect}
        aria-current={isSelected ? "true" : undefined}
        tabIndex={isSelected || isFirstWhenNoneSelected ? 0 : -1}
        onKeyDown={onKeyDown}
        className={cn(
          "flex min-w-0 flex-1 items-center gap-2 py-2 pl-4 text-left rounded",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset",
        )}
      >
        <Text
          className={cn(
            "flex-1 font-mono text-sm truncate",
            isDelete && "line-through",
            override?.kind === "overridden" && !isSelected && "text-dim",
          )}
        >
          {v.name}
        </Text>
        {override && (
          <Tooltip content={overrideLabel}>
            <Text
              testID={`sidebar-override-${override.kind}`}
              className="text-[10px] leading-none text-dim shrink-0"
            >
              <Text aria-hidden>{override.kind === "overrides" ? "↑" : "↓"}</Text>
              <Text className="sr-only">{overrideLabel}</Text>
            </Text>
          </Tooltip>
        )}
        {secret && !isDelete && (
          <Tooltip content={secret.label}>
            <Text className="text-[9px] font-medium text-warn shrink-0 max-w-[44px] truncate">
              {secret.service}
            </Text>
          </Tooltip>
        )}
        {isDelete && <Text className="text-[9px] font-bold text-danger shrink-0">D</Text>}
        {isNew && <Text className="text-[9px] font-bold text-success shrink-0">A</Text>}
        {isSet && !isNew && <Text className="text-[9px] font-bold text-warn shrink-0">M</Text>}
      </HozoButton>
      <ButtonHost
        onClick={onCopy}
        aria-label={t("sidebar.copy_value_of", { name: v.name })}
        title={t("sidebar.copy_value")}
        className={cn(
          "shrink-0 text-[10px] p-1 rounded transition-all",
          "opacity-0 group-hover:opacity-100 focus:opacity-100",
          copiedKey === entryKey ? "text-success" : "text-dim hover:text-muted",
        )}
      >
        <Icon name={copiedKey === entryKey ? "check" : "copy"} size={12} />
      </ButtonHost>
      <Text
        className={cn(
          "text-[10px] font-semibold w-4 h-4 rounded flex items-center justify-center shrink-0 mr-4",
          v.scope === "User" && "bg-accent/15 text-accent",
          v.scope === "System" && "bg-violet/15 text-violet",
          v.scope === "OtherUser" && "bg-warn/15 text-warn",
        )}
      >
        {v.scope[0]}
      </Text>
    </ListItem>
  );
}
