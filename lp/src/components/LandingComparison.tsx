import {
  Heading,
  Paragraph,
  Section,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Text,
  View,
} from "@hozo/core";
import type { LandingCopy } from "../lib/lpContent";
import LandingIcon from "./LandingIcon";

interface LandingComparisonProps {
  copy: LandingCopy["comparison"];
}

export default function LandingComparison({ copy }: LandingComparisonProps) {
  return (
    <Section
      nativeID="compare"
      className="block w-full mx-auto max-w-5xl px-6 py-16 border-t border-border/70"
    >
      <Heading level={2} className="text-2xl sm:text-3xl font-bold text-text text-center mb-3">
        {copy.heading}
      </Heading>
      <Paragraph className="text-muted text-center max-w-2xl mx-auto mb-10">{copy.lead}</Paragraph>
      <View
        nativeID="compare-scroll"
        className="block rounded-xl border border-border bg-surface/80 overflow-x-auto"
      >
        {/* Each heading sets text-start itself: browsers centre a <th> that would inherit it. */}
        <Table className="w-full min-w-[580px] border-collapse">
          <TableHeader>
            <TableRow className="border-b border-border bg-surface">
              <TableHead
                scope="col"
                className="px-4 sm:px-5 py-3.5 text-start text-xs font-semibold text-muted uppercase tracking-wider w-[28%]"
              >
                {copy.columns.capability}
              </TableHead>
              <TableHead
                scope="col"
                className="px-4 sm:px-5 py-3.5 text-start text-xs font-semibold text-muted uppercase tracking-wider w-[34%]"
              >
                {copy.columns.windows}
              </TableHead>
              <TableHead
                scope="col"
                className="px-4 sm:px-5 py-3.5 text-start text-xs font-semibold text-accent uppercase tracking-wider bg-accent/8 w-[38%]"
              >
                {copy.columns.envarly}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {copy.rows.map((row) => (
              <TableRow key={row.capability} className="border-b border-border/70 last:border-b-0">
                <TableHead
                  scope="row"
                  className="px-4 sm:px-5 py-3.5 text-start text-xs sm:text-sm font-medium text-text align-top"
                >
                  {row.capability}
                </TableHead>
                <TableCell className="px-4 sm:px-5 py-3.5 text-xs sm:text-sm text-muted align-top">
                  <View className="flex-row items-start gap-2">
                    <LandingIcon
                      name={row.windowsState === "none" ? "x" : "minus"}
                      size={14}
                      className="text-muted/70 mt-0.5"
                    />
                    <Text className="leading-relaxed">{row.windows}</Text>
                  </View>
                </TableCell>
                <TableCell className="px-4 sm:px-5 py-3.5 text-xs sm:text-sm text-text bg-accent/8 align-top">
                  <View className="flex-row items-start gap-2">
                    <LandingIcon name="check" size={14} className="text-accent mt-0.5" />
                    <Text className="leading-relaxed">{row.envarly}</Text>
                  </View>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </View>
    </Section>
  );
}
