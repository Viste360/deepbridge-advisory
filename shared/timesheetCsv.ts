export type TimesheetStatus = "draft" | "submitted" | "approved" | "returned";

export interface CsvTimesheet {
  consultantName: string;
  assignmentTitle: string;
  weekStart: string;
  entries: { date: string; hours: number; notes: string }[];
  status: TimesheetStatus;
  reviewNote: string;
}

export const statusLabels: Record<TimesheetStatus, string> = {
  draft: "Draft",
  submitted: "Awaiting review",
  approved: "Approved",
  returned: "Changes requested",
};

// Spreadsheet programs must treat user-entered text as text, including formulas.
function csvCell(value: string | number) {
  const text = String(value);
  const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function timesheetsCsv(timesheets: CsvTimesheet[]) {
  const rows: Array<Array<string | number>> = [["Consultant", "Project", "Week commencing", "Date", "Hours", "Work notes", "Status", "Review note"]];
  for (const sheet of timesheets) {
    for (const entry of sheet.entries) {
      rows.push([sheet.consultantName, sheet.assignmentTitle, sheet.weekStart, entry.date, entry.hours, entry.notes, statusLabels[sheet.status], sheet.reviewNote]);
    }
  }
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
