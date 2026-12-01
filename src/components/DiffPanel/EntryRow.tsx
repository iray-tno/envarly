import { Text, View } from "@hozo/core";
import { cn } from "../../lib/cn";
import type { DiffEntry } from "../../lib/diff";
import { RevealToggle, SecretBadge, useEntrySecret } from "../ValueDiff/EntrySecret";
import { ValueDiff } from "../ValueDiff/ValueDiff";

const KIND_LABEL: Record<DiffEntry["kind"], string> = {
  added: "Added",
  removed: "Removed",
  changed: "Changed",
};

const KIND_COLORS: Record<DiffEntry["kind"], string> = {
  added: "text-success border-success/30 bg-success/5",
  removed: "text-danger border-danger/30 bg-danger/5",
  changed: "text-warn border-warn/30 bg-warn/5",
};

const KIND_DOT: Record<DiffEntry["kind"], string> = {
  added: "bg-success",
  removed: "bg-danger",
  changed: "bg-warn",
};

interface EntryRowProps {
  entry: DiffEntry;
  accepted: boolean;
  onToggle: () => void;
}

export function EntryRow({ entry, accepted, onToggle }: EntryRowProps) {
  const { secret, revealed, masked, toggle } = useEntrySecret(entry);
  return (
    <View
      className={cn(
        "block shrink-0 rounded border transition-opacity",
        KIND_COLORS[entry.kind],
        !accepted && "border-dashed",
      )}
    >
      <View className="flex flex-row shrink items-center gap-2 px-3 py-2">
        <input
          type="checkbox"
          checked={accepted}
          onChange={onToggle}
          className="shrink-0 accent-accent w-3.5 h-3.5 cursor-pointer"
          aria-label={`${entry.kind} ${entry.name}`}
        />
        <Text className={cn("w-1.5 h-1.5 rounded-full shrink-0", KIND_DOT[entry.kind])} />
        <Text className="font-mono text-xs font-semibold text-fg truncate flex-1">
          {entry.name}
        </Text>
        {secret && <SecretBadge secret={secret} />}
        <Text className="text-[10px] uppercase tracking-wide font-semibold shrink-0">
          {entry.scope}
        </Text>
        <Text
          className={cn(
            "text-[10px] uppercase tracking-wide font-semibold shrink-0 px-2 py-1 rounded",
            KIND_COLORS[entry.kind],
          )}
        >
          {KIND_LABEL[entry.kind]}
        </Text>
        {secret && <RevealToggle revealed={revealed} onToggle={toggle} />}
      </View>

      <View className="block shrink px-3 pb-2">
        <ValueDiff entry={entry} masked={masked} />
      </View>
    </View>
  );
}
