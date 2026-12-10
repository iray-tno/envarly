import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Text,
  View,
} from "@hozo/core";
import { useI18n } from "../../hooks/useI18n";
import { cn } from "../../lib/cn";
import { resolveSecret } from "../../lib/secrets";
import { Button } from "../ui/Button";
import { Checkbox } from "../ui/Checkbox";
import { Icon } from "../ui/Icon";
import { Tooltip } from "../ui/Tooltip";
import { type FlatVar, varKey } from "./types";

export function SecretBanner({ count }: { count: number }) {
  const { t } = useI18n();
  if (count === 0) return null;
  return (
    <View className="flex-row shrink flex gap-2 px-3 py-2 rounded border border-warn/40 bg-warn/10 text-warn text-xs">
      <Icon name="warning" size={14} className="mt-px" />
      <Text>{t("var_table.secret", { count })}</Text>
    </View>
  );
}

interface VarTableProps {
  vars: FlatVar[];
  checked: Record<string, boolean>;
  onToggle: (key: string) => void;
  onToggleAll: (val: boolean) => void;
}

export function VarTable({ vars, checked, onToggle, onToggleAll }: VarTableProps) {
  const { t } = useI18n();
  const checkedCount = vars.filter((v) => checked[varKey(v)]).length;
  const allChecked = checkedCount === vars.length;
  const noneChecked = checkedCount === 0;

  return (
    <View className="shrink flex flex-col gap-2">
      <View className="flex-row shrink flex items-center gap-3 text-xs text-muted">
        <Text>{t("var_table.count", { count: vars.length })}</Text>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onToggleAll(true)}
          disabled={allChecked}
          className="px-2 py-1"
        >
          {t("var_table.select_all")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onToggleAll(false)}
          disabled={noneChecked}
          className="px-2 py-1"
        >
          {t("var_table.deselect_all")}
        </Button>
        <Text className="ml-auto font-medium text-fg">
          {t("var_table.selected", { count: checkedCount })}
        </Text>
      </View>

      <View className="block shrink rounded border border-rim overflow-hidden max-h-72 overflow-y-auto">
        <Table className="w-full text-xs">
          <TableHeader>
            <TableRow className="border-b border-rim bg-surface text-muted uppercase text-[10px] tracking-wide">
              <TableHead className="w-8 px-2 py-2 text-center">
                <Checkbox
                  checked={allChecked ? true : noneChecked ? false : "mixed"}
                  onChange={onToggleAll}
                  aria-label="Select all"
                />
              </TableHead>
              <TableHead className="px-3 py-2 text-left">{t("var_table.col_name")}</TableHead>
              <TableHead className="px-3 py-2 text-left">{t("var_table.col_scope")}</TableHead>
              <TableHead className="px-3 py-2 text-left">{t("var_table.col_value")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {vars.map((v) => {
              const key = varKey(v);
              const secret = resolveSecret(v.name, v.value);
              return (
                // A native row: Hozo's TableRow takes no press handler yet
                // (iray-tno/hozo#2681).
                <tr
                  key={key}
                  onClick={(e) => {
                    // The checkbox toggles the row itself; don't toggle it twice.
                    if ((e.target as Element).closest('[role="checkbox"]')) return;
                    onToggle(key);
                  }}
                  className={cn(
                    "border-b border-rim-subtle last:border-0 cursor-pointer transition-colors",
                    checked[key]
                      ? "bg-canvas hover:bg-hover"
                      : "bg-canvas opacity-40 hover:opacity-60",
                  )}
                >
                  <TableCell className="px-2 py-2 text-center">
                    <Checkbox
                      checked={!!checked[key]}
                      onChange={() => onToggle(key)}
                      aria-label={v.name}
                    />
                  </TableCell>
                  <TableCell className="px-3 py-2 font-mono font-semibold text-fg">
                    <Text className="flex items-center gap-1">
                      {v.name}
                      {secret && (
                        <Tooltip content={secret.label}>
                          <span className="inline-flex items-center gap-1 text-warn text-[10px] font-medium shrink-0">
                            <Icon name="warning" size={12} />
                            {secret.service}
                          </span>
                        </Tooltip>
                      )}
                    </Text>
                  </TableCell>
                  <TableCell className="px-3 py-2 text-muted">{v.scope}</TableCell>
                  <TableCell className="px-3 py-2 font-mono text-muted truncate max-w-xs">
                    {secret ? "••••••••" : v.value}
                  </TableCell>
                </tr>
              );
            })}
          </TableBody>
        </Table>
      </View>
    </View>
  );
}
