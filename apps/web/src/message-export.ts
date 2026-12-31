import type { MessageReport } from "@exposure-radar/core/message";
import { messageReportToMarkdown } from "@exposure-radar/core/message";
import { downloadText, safeReportFilename } from "./export";

export function downloadMessageMarkdown(report: MessageReport): void {
  downloadText(
    `exposure-radar-message-${safeReportFilename(report.id)}.md`,
    messageReportToMarkdown(report),
    "text/markdown;charset=utf-8"
  );
}

export function downloadMessageJson(report: MessageReport): void {
  downloadText(
    `exposure-radar-message-${safeReportFilename(report.id)}.json`,
    `${JSON.stringify(report, null, 2)}\n`,
    "application/json;charset=utf-8"
  );
}
