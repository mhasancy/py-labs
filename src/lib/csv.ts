/**
 * CSV for downloads opened in spreadsheets (RFC 4180, CRLF rows). A cell that
 * starts with a formula character is prefixed with an apostrophe so a
 * spreadsheet shows it as text instead of running it (CSV injection).
 */
const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;

export function csvCell(value: string | number): string {
  let text = String(value);
  if (typeof value === "string" && FORMULA_START.test(text)) text = `'${text}`;
  return NEEDS_QUOTES.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function csvRow(values: (string | number)[]): string {
  return `${values.map(csvCell).join(",")}\r\n`;
}
