import { Aside, List, Paragraph, Text, View } from "@hozo/core";
import {
  type Ref,
  useCallback,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useI18n } from "../../hooks/useI18n";
import { useResizableWidth } from "../../hooks/useResizableWidth";
import type { StagedChange } from "../../hooks/useStaged";
import { stagedKey } from "../../hooks/useStaged";
import { cn } from "../../lib/cn";
import { findOverride } from "../../lib/effectiveEnv";
import { resolveSecret } from "../../lib/secrets";
import type { EnvVar, VarScope } from "../../types";
import { ButtonHost } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { ResizeHandle } from "../ui/ResizeHandle";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Select } from "../ui/Select";
import { TextInput } from "../ui/TextInput";
import { SidebarRow } from "./SidebarRow";

const SIDEBAR_WIDTH = {
  storageKey: "envarly-sidebar-width",
  defaultWidth: 300,
  min: 260,
  max: 480,
} as const;

export interface SidebarHandle {
  reveal: (variable: EnvVar) => void;
}

interface Props {
  ref?: Ref<SidebarHandle>;
  vars: EnvVar[];
  selected: EnvVar | null;
  onSelect: (v: EnvVar) => void;
  onCreateNew: () => void;
  loading: boolean;
  staged: Map<string, StagedChange>;
  /** "User" normally; "OtherUser" while another account is selected — the
   * personal-scope tab swaps to show that account's variables instead of
   * the current user's (switch mode, never both at once). */
  personalScope: "User" | "OtherUser";
  /** Display label for the personal-scope tab when it's "OtherUser" (e.g.
   * the selected account's username). Ignored when personalScope is "User". */
  personalScopeLabel?: string;
}

type ScopeFilter = "All" | VarScope;
type SortOrder = "name-asc" | "name-desc" | "scope" | "staged";

export function Sidebar({
  ref,
  vars,
  selected,
  onSelect,
  onCreateNew,
  loading,
  staged,
  personalScope,
  personalScopeLabel,
}: Props) {
  const { t } = useI18n();
  const scopeTabs = useMemo(() => ["All", personalScope, "System"] as const, [personalScope]);
  const { width, splitterProps } = useResizableWidth(SIDEBAR_WIDTH);
  const asideId = useId();
  const [search, setSearch] = useState("");
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>("All");
  const [secretsOnly, setSecretsOnly] = useState(false);
  const itemRefs = useRef<Map<string, HTMLElement>>(new Map());
  const [revealKey, setRevealKey] = useState<string | null>(null);

  useImperativeHandle(ref, () => ({
    reveal(variable) {
      const { name, scope, value } = variable;
      const query = search.toLowerCase();
      if (!name.toLowerCase().includes(query) && !value.toLowerCase().includes(query))
        setSearch("");
      if (scopeFilter !== "All" && scopeFilter !== scope) setScopeFilter(scope);
      if (!resolveSecret(name, value)) setSecretsOnly(false);
      onSelect(variable);
      setRevealKey(stagedKey(name, scope));
    },
  }));

  // Wait for any filter changes to mount the row before moving focus.
  useLayoutEffect(() => {
    if (!revealKey) return;
    const row = itemRefs.current.get(revealKey);
    row?.focus({ preventScroll: true });
    row?.scrollIntoView?.({ block: "nearest" });
    setRevealKey(null);
  }, [revealKey]);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleCopy = (value: string, rowKey: string) => {
    navigator.clipboard.writeText(value).then(() => {
      setCopiedKey(rowKey);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1500);
    });
  };

  const [sortBy, setSortBy] = useState<SortOrder>("name-asc");

  const filtered = useMemo(
    () =>
      vars.filter((v) => {
        if (secretsOnly && !resolveSecret(v.name, v.value)) return false;
        if (scopeFilter !== "All" && v.scope !== scopeFilter) return false;
        const q = search.toLowerCase();
        return !q || v.name.toLowerCase().includes(q) || v.value.toLowerCase().includes(q);
      }),
    [vars, search, scopeFilter, secretsOnly],
  );

  const sorted = useMemo(() => {
    const arr = [...filtered];
    const byName = (a: EnvVar, b: EnvVar) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    switch (sortBy) {
      case "name-asc":
        return arr.sort(byName);
      case "name-desc":
        return arr.sort((a, b) => byName(b, a));
      case "scope":
        return arr.sort((a, b) => a.scope.localeCompare(b.scope) || byName(a, b));
      case "staged":
        return arr.sort((a, b) => {
          const aS = staged.has(stagedKey(a.name, a.scope)) ? 0 : 1;
          const bS = staged.has(stagedKey(b.name, b.scope)) ? 0 : 1;
          return aS - bS || byName(a, b);
        });
    }
  }, [filtered, sortBy, staged]);

  const overrides = useMemo(
    () => new Map(vars.map((v) => [stagedKey(v.name, v.scope), findOverride(vars, v)] as const)),
    [vars],
  );
  const overrideLabel = (override: ReturnType<typeof findOverride> | undefined) =>
    override
      ? t(override.kind === "overrides" ? "sidebar.overrides" : "sidebar.overridden", {
          scope:
            override.other.scope === "OtherUser"
              ? (personalScopeLabel ?? "OtherUser")
              : override.other.scope,
        })
      : undefined;

  const countFor = (scope: VarScope) => vars.filter((v) => v.scope === scope).length;
  const secretCount = vars.filter((v) => resolveSecret(v.name, v.value) !== null).length;

  const scopeOptions = scopeTabs.map((s) => ({
    value: s,
    label: s === "All" ? t("common.all") : s === "OtherUser" ? (personalScopeLabel ?? s) : s,
    count: s === "All" ? vars.length : countFor(s),
  }));
  const sortOptions = [
    { value: "name-asc", label: t("sidebar.sort_name_asc") },
    { value: "name-desc", label: t("sidebar.sort_name_desc") },
    { value: "scope", label: t("sidebar.sort_scope") },
    { value: "staged", label: t("sidebar.sort_staged") },
  ] satisfies Array<{ value: SortOrder; label: string }>;

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
      e.preventDefault();

      const currentIdx = selected
        ? sorted.findIndex((v) => v.name === selected.name && v.scope === selected.scope)
        : -1;

      let nextIdx: number;
      if (e.key === "ArrowDown") nextIdx = currentIdx < sorted.length - 1 ? currentIdx + 1 : 0;
      else if (e.key === "ArrowUp") nextIdx = currentIdx > 0 ? currentIdx - 1 : sorted.length - 1;
      else if (e.key === "Home") nextIdx = 0;
      else nextIdx = sorted.length - 1;

      const next = sorted[nextIdx];
      if (!next) return;
      onSelect(next);
      const btn = itemRefs.current.get(`${next.scope}:${next.name}`);
      btn?.focus();
      btn?.scrollIntoView({ block: "nearest" });
    },
    [sorted, selected, onSelect],
  );

  return (
    <Aside
      nativeID={asideId}
      style={{ width }}
      className="relative shrink-0 flex flex-col bg-panel border-r border-rim overflow-hidden"
    >
      <View className="block shrink px-3 pt-3 pb-2">
        <TextInput
          label={t("sidebar.search_label")}
          labelHidden
          type="text"
          placeholder={t("sidebar.search_placeholder")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full"
        />
      </View>

      <View className="block shrink px-3 pb-2">
        <SegmentedControl
          aria-label={t("sidebar.scope_filter_label")}
          options={scopeOptions}
          value={scopeFilter}
          onChange={setScopeFilter}
          stretch
          className="w-full"
        />
      </View>

      <View className="px-3 pb-2 flex flex-row shrink items-center justify-between">
        {secretCount > 0 ? (
          <ButtonHost
            onClick={() => setSecretsOnly((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-medium transition-colors",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
              secretsOnly
                ? "bg-warn/20 text-warn border border-warn/40"
                : "bg-warn/10 text-warn border border-warn/40 hover:bg-warn/15 hover:text-warn",
            )}
          >
            <Icon name="warning" size={12} />
            <Text>{t("sidebar.secret", { count: secretCount })}</Text>
            {secretsOnly && <Icon name="x" size={12} className="opacity-60" />}
          </ButtonHost>
        ) : (
          <Text />
        )}
        <Select
          aria-label={t("sidebar.sort_label")}
          value={sortBy}
          onValueChange={setSortBy}
          options={sortOptions}
          density="compact"
          className="text-[10px]"
        />
      </View>

      {/* mr-2 keeps the scrollbar clear of the resize handle's hit area at the right edge */}
      <View className="block flex-1 overflow-y-auto py-1 mr-2">
        {loading && (
          <Paragraph className="text-center text-dim text-sm py-8">
            {t("sidebar.loading")}
          </Paragraph>
        )}
        {!loading && sorted.length === 0 && (
          <Paragraph className="text-center text-dim text-sm py-8">{t("sidebar.empty")}</Paragraph>
        )}
        {sorted.length > 0 && (
          <List aria-label={t("sidebar.list_label")} className="block shrink">
            {sorted.map((v) => {
              const key = stagedKey(v.name, v.scope);
              const isSelected = selected?.name === v.name && selected?.scope === v.scope;
              return (
                <SidebarRow
                  key={key}
                  entryKey={key}
                  v={v}
                  isSelected={isSelected}
                  isFirstWhenNoneSelected={!selected && sorted[0] === v}
                  secret={resolveSecret(v.name, v.value)}
                  stagedChange={staged.get(key)}
                  copiedKey={copiedKey}
                  override={overrides.get(key)}
                  overrideLabel={overrideLabel(overrides.get(key))}
                  onSelect={() => onSelect(v)}
                  onKeyDown={handleKeyDown}
                  onCopy={() => handleCopy(v.value, key)}
                  registerRef={(el) => {
                    if (el) itemRefs.current.set(key, el);
                    else itemRefs.current.delete(key);
                  }}
                />
              );
            })}
          </List>
        )}
      </View>

      {/* Footer: new variable */}
      <View className="block px-3 py-2 border-t border-rim shrink-0">
        <ButtonHost
          onClick={onCreateNew}
          className="w-full inline-flex items-center gap-1 text-left text-xs text-dim hover:text-muted px-2 py-2 rounded hover:bg-hover transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Icon name="plus" size={12} />
          {t("sidebar.new_var")}
        </ButtonHost>
      </View>

      <ResizeHandle
        edge="right"
        controls={asideId}
        aria-label={t("sidebar.resize")}
        splitterProps={splitterProps}
      />
    </Aside>
  );
}
