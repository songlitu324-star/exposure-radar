import type { Report } from "@exposure-radar/core";
import { reportToMarkdown } from "@exposure-radar/core/presentation";

export function safeReportFilename(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 60);
  return cleaned || "report";
}

export function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadReportMarkdown(report: Report): void {
  downloadText(
    `exposure-radar-${safeReportFilename(report.id)}.md`,
    reportToMarkdown(report),
    "text/markdown;charset=utf-8"
  );
}

export function downloadReportJson(report: Report): void {
  downloadText(
    `exposure-radar-${safeReportFilename(report.id)}.json`,
    `${JSON.stringify(report, null, 2)}\n`,
    "application/json;charset=utf-8"
  );
}
