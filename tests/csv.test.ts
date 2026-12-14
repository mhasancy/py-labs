import { describe, expect, it } from "vite-plus/test";
import { csvCell, csvRow } from "../src/lib/csv";

describe("csv", () => {
  it("leaves plain text and numbers alone", () => {
    expect(csvCell("Asha")).toBe("Asha");
    expect(csvCell(12)).toBe("12");
  });

  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell('a,"b"\nc')).toBe('"a,""b""\nc"');
  });

  it("neutralises cells a spreadsheet would read as a formula", () => {
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("-1")).toBe("'-1");
    expect(csvCell("@cmd")).toBe("'@cmd");
    expect(csvCell("\tx")).toBe("'\tx");
    expect(csvCell("\rx")).toBe("\"'\rx\"");
    expect(csvCell('=HYPERLINK("x","y")')).toBe('"\'=HYPERLINK(""x"",""y"")"');
  });

  it("joins a row with commas and ends it with CRLF", () => {
    expect(csvRow(["Asha", 3, "a,b"])).toBe('Asha,3,"a,b"\r\n');
  });
});
