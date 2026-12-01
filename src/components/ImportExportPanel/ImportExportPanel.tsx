import { Heading, Paragraph, View } from "@hozo/core";
import { useState } from "react";
import { useI18n } from "../../hooks/useI18n";
import { cn } from "../../lib/cn";
import type { EnvValueKind, VarScope } from "../../types";
import { SegmentedControl } from "../ui/SegmentedControl";
import { ExportTab } from "./ExportTab";
import { ImportTab } from "./ImportTab";
import type { Mode } from "./types";

interface Props {
  onStage: (
    sets: Array<{
      name: string;
      scope: VarScope;
      value: string;
      valueKind: EnvValueKind | null;
    }>,
    deletes: Array<{ name: string; scope: VarScope }>,
  ) => void;
}

export function ImportExportPanel({ onStage }: Props) {
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>("export");
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const modeOptions: { value: Mode; label: string }[] = [
    { value: "export", label: t("modal.tab_export") },
    { value: "import", label: t("modal.tab_import") },
  ];

  const handleStatus = (msg: string | null) => {
    if (msg === null) {
      setStatus(null);
      return;
    }
    const ok = !msg.toLowerCase().includes("fail") && !msg.toLowerCase().includes("error");
    setStatus({ ok, msg });
  };

  return (
    <View className="shrink flex flex-col h-full overflow-hidden">
      <View className="block px-5 py-3 border-b border-rim shrink-0">
        <View className="flex-row shrink flex items-center gap-3">
          <Heading level={2} className="text-sm font-semibold text-fg">
            {t("modal.import_export")}
          </Heading>
          <View className="block shrink ml-auto">
            <SegmentedControl
              aria-label="Mode"
              options={modeOptions}
              value={mode}
              onChange={(m) => {
                setMode(m);
                setStatus(null);
              }}
            />
          </View>
        </View>
        {status && (
          <Paragraph className={cn("mt-2 text-xs", status.ok ? "text-success" : "text-danger")}>
            {status.msg}
          </Paragraph>
        )}
      </View>

      <View className="block flex-1 overflow-y-auto px-5 py-3">
        {mode === "export" ? (
          <ExportTab onStatus={handleStatus} />
        ) : (
          <ImportTab onStage={onStage} onStatus={handleStatus} />
        )}
      </View>
    </View>
  );
}
