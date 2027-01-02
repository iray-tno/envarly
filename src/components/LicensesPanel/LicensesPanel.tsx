import {
  Heading,
  TextInput as HozoTextInput,
  Paragraph,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Text,
  View,
} from "@hozo/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useMemo, useState } from "react";
import packageMetadata from "../../../package.json";
import licensesData from "../../assets/oss-licenses.json";
import { useI18n } from "../../hooks/useI18n";
import { cn } from "../../lib/cn";
import { ButtonHost } from "../ui/Button";
import { Icon } from "../ui/Icon";

type TopTab = "envarly" | "third-party";
type Ecosystem = "npm" | "rust";

interface LicenseEntry {
  name: string;
  version: string;
  license: string;
  repository: string;
}

const ALL: Record<Ecosystem, LicenseEntry[]> = {
  npm: licensesData.npm as LicenseEntry[],
  rust: licensesData.rust as LicenseEntry[],
};

const MIT_TEXT = `MIT License

Copyright (c) 2025-2026 iray-tno

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

const LICENSE_COLOR: Record<string, string> = {
  MIT: "text-success",
  "Apache-2.0": "text-accent",
  ISC: "text-accent",
  "BSD-2-Clause": "text-violet",
  "BSD-3-Clause": "text-violet",
  "0BSD": "text-success",
  "CC0-1.0": "text-muted",
  Unlicense: "text-muted",
};

function licenseColor(license: string): string {
  for (const [key, cls] of Object.entries(LICENSE_COLOR)) {
    if (license.includes(key)) return cls;
  }
  return "text-warn";
}

function RepoLink({ url }: { url: string }) {
  if (!url) return null;
  const display = url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  return (
    <ButtonHost
      onClick={() => openUrl(url)}
      title={display}
      className="inline-flex items-center gap-1 text-dim hover:text-accent transition-colors text-[11px] font-mono whitespace-nowrap focus:outline-none focus-visible:ring-1 focus-visible:ring-accent"
    >
      {display}
      <Icon name="external-link" size={12} />
    </ButtonHost>
  );
}

export function LicensesPanel() {
  const { t } = useI18n();
  const [tab, setTab] = useState<TopTab>("envarly");
  const [eco, setEco] = useState<Ecosystem>("npm");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return ALL[eco];
    return ALL[eco].filter(
      (p) => p.name.toLowerCase().includes(q) || p.license.toLowerCase().includes(q),
    );
  }, [eco, query]);

  return (
    <View className="flex-1 flex flex-col overflow-hidden">
      {/* Top-level tabs */}
      <View className="block px-5 pt-4 pb-0 border-b border-rim shrink-0">
        <Heading level={2} className="text-sm font-semibold text-fg mb-3">
          {t("header.licenses")}
        </Heading>
        <View className="flex-row shrink flex gap-1">
          {(
            [
              ["envarly", "Envarly"],
              [
                "third-party",
                t("licenses.third_party", { count: ALL.npm.length + ALL.rust.length }),
              ],
            ] as [TopTab, string][]
          ).map(([value, label]) => (
            <ButtonHost
              key={value}
              onClick={() => setTab(value)}
              className={cn(
                "px-3 py-2 rounded-t text-xs font-medium transition-colors -mb-px border-b",
                tab === value
                  ? "bg-canvas text-fg border-canvas"
                  : "text-muted hover:bg-hover hover:text-fg border-transparent",
              )}
            >
              {label}
            </ButtonHost>
          ))}
        </View>
      </View>

      {tab === "envarly" ? (
        <View className="flex-1 min-h-0 overflow-y-auto px-6 py-5 flex flex-col gap-4">
          <View className="flex-row shrink flex items-start justify-between gap-4">
            <View className="block shrink">
              <Paragraph className="text-sm font-semibold text-fg">Envarly</Paragraph>
              <Paragraph className="text-xs text-muted mt-0.5">
                {t("licenses.version", { version: packageMetadata.version })}
              </Paragraph>
              <Paragraph className="text-xs text-dim mt-0.5">
                MIT License · Copyright © 2025-2026 iray-tno
              </Paragraph>
            </View>
            <ButtonHost
              onClick={() => openUrl("https://github.com/iray-tno/envarly")}
              className="inline-flex items-center gap-1 text-[11px] font-mono text-dim hover:text-accent transition-colors shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-accent"
            >
              <Text>github.com/iray-tno/envarly</Text>
              <Icon name="external-link" size={12} />
            </ButtonHost>
          </View>
          <Paragraph className="rounded border border-rim bg-surface px-4 py-3 text-[11px] font-mono text-muted leading-relaxed whitespace-pre-wrap select-text">
            {MIT_TEXT}
          </Paragraph>
        </View>
      ) : (
        <>
          {/* Third-party sub-header */}
          <View className="block px-5 py-3 border-b border-rim-subtle shrink-0">
            <View className="flex-row shrink flex items-center gap-2">
              <View className="flex-row flex gap-1 shrink-0">
                {(["npm", "rust"] as Ecosystem[]).map((e) => (
                  <ButtonHost
                    key={e}
                    onClick={() => setEco(e)}
                    className={cn(
                      "px-3 py-1 rounded text-xs font-mono transition-colors",
                      eco === e ? "bg-surface text-fg" : "text-muted hover:bg-hover hover:text-fg",
                    )}
                  >
                    {e === "npm" ? `npm (${ALL.npm.length})` : `Rust (${ALL.rust.length})`}
                  </ButtonHost>
                ))}
              </View>
              <HozoTextInput
                type="search"
                accessibilityLabel={t("licenses.filter")}
                value={query}
                onChangeText={setQuery}
                placeholder={`${t("licenses.filter")}…`}
                className="flex-1 min-w-0 rounded border border-rim bg-canvas px-3 py-1 text-xs text-fg placeholder:text-dim focus:outline-none focus:border-accent"
              />
              <Text className="text-xs text-dim shrink-0">
                {filtered.length} / {ALL[eco].length}
              </Text>
            </View>
          </View>

          {/* List */}
          <View className="block flex-1 min-h-0 overflow-y-auto overflow-x-auto">
            {filtered.length === 0 ? (
              <Paragraph className="px-5 py-8 text-xs text-dim text-center">
                {t("licenses.no_match", { query })}
              </Paragraph>
            ) : (
              <Table className="text-xs border-collapse">
                <TableHeader className="sticky top-0 bg-panel z-10">
                  <TableRow className="border-b border-rim text-muted uppercase text-[10px] tracking-wide">
                    <TableHead className="px-5 py-2 text-left font-medium whitespace-nowrap">
                      {t("licenses.col_package")}
                    </TableHead>
                    <TableHead className="px-3 py-2 text-left font-medium whitespace-nowrap">
                      {t("licenses.col_version")}
                    </TableHead>
                    <TableHead className="px-3 py-2 text-left font-medium whitespace-nowrap">
                      {t("licenses.col_license")}
                    </TableHead>
                    <TableHead className="px-5 py-2 text-left font-medium whitespace-nowrap">
                      {t("licenses.col_repository")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((p) => (
                    <TableRow
                      key={`${p.name}@${p.version}`}
                      className="border-b border-rim-subtle last:border-0 hover:bg-hover transition-colors"
                    >
                      <TableCell className="px-5 py-2 font-mono font-semibold text-fg whitespace-nowrap">
                        {p.name}
                      </TableCell>
                      <TableCell className="px-3 py-2 font-mono text-dim whitespace-nowrap">
                        {p.version}
                      </TableCell>
                      <TableCell className="px-3 py-2 whitespace-nowrap">
                        <Text className={licenseColor(p.license)}>{p.license}</Text>
                      </TableCell>
                      <TableCell className="px-5 py-2">
                        <RepoLink url={p.repository} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </View>
        </>
      )}
    </View>
  );
}
