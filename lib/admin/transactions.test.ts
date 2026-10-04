import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));

import { CSV_HEADERS, csvCell, escapeLike, lagosDayEndExclusive, lagosDayStart, parseTxFilters, transactionsToCsv, txFiltersToQuery, type TxRow } from "./transactions";

describe("lagos day boundaries", () => {
  it("starts a Lagos day an hour before UTC midnight", () => {
    expect(lagosDayStart("2026-10-04")?.toISOString()).toBe("2026-10-03T23:00:00.000Z");
    expect(lagosDayEndExclusive("2026-10-04")?.toISOString()).toBe("2026-10-04T23:00:00.000Z");
  });

  it("rejects things that are not real dates", () => {
    expect(lagosDayStart("2026-02-30")).toBeNull();
    expect(lagosDayStart("04/10/2026")).toBeNull();
    expect(lagosDayStart("")).toBeNull();
  });
});

describe("parseTxFilters", () => {
  it("keeps valid values and drops everything else", () => {
    const f = parseTxFilters(new URLSearchParams("q=%20abc%20&status=FAILED&type=DATA&from=2026-10-01&to=2026-10-04"));
    expect(f).toEqual({ q: "abc", status: "FAILED", type: "DATA", from: "2026-10-01", to: "2026-10-04" });

    const bad = parseTxFilters(new URLSearchParams("status=NOPE&type=%27%3B--&from=yesterday&to=2026-13-40&q="));
    expect(bad).toEqual({ q: undefined, status: undefined, type: undefined, from: undefined, to: undefined });
  });

  it("caps the search text length", () => {
    expect(parseTxFilters({ q: "x".repeat(500) }).q).toHaveLength(100);
  });

  it("round-trips through a query string", () => {
    const f = { q: "mtn data", status: "SUCCESS" as const, from: "2026-10-01" };
    expect(parseTxFilters(new URLSearchParams(txFiltersToQuery(f)))).toMatchObject(f);
    expect(txFiltersToQuery({}, { offset: "25" })).toBe("offset=25");
  });
});

describe("escapeLike", () => {
  it("stops % and _ acting as wildcards", () => {
    expect(escapeLike("100%_done\\")).toBe("100\\%\\_done\\\\");
  });
});

describe("csvCell", () => {
  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("two\nlines")).toBe('"two\nlines"');
  });

  it("leaves empty values empty", () => {
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
  });

  it("defuses spreadsheet formulas", () => {
    expect(csvCell("=HYPERLINK(\"http://evil\")")).toBe('"\'=HYPERLINK(""http://evil"")"');
    expect(csvCell("+2348012345678")).toBe("'+2348012345678");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell("-cmd|' /C calc'!A0")).toBe("'-cmd|' /C calc'!A0");
  });

  it("keeps real numbers numeric, including a negative profit", () => {
    expect(csvCell("1500.00")).toBe("1500.00");
    expect(csvCell("-50.00")).toBe("-50.00");
  });
});

describe("transactionsToCsv", () => {
  const row: TxRow = {
    id: "01H",
    createdAt: new Date("2026-10-04T10:30:00Z"),
    completedAt: null,
    type: "DATA",
    service: "MTN_DATA",
    status: "SUCCESS",
    amountKobo: 150000,
    providerCostKobo: 140000,
    profitKobo: -500,
    clientReference: "ref-1",
    providerReference: null,
    email: "ada@example.com",
    phone: "+2348012345678",
    person: "=Ada, Lovelace",
    businessName: null,
  };

  it("starts with a byte-order mark and the headers, and uses CRLF", () => {
    const csv = transactionsToCsv([row]);
    expect(csv.startsWith("\uFEFF" + CSV_HEADERS.join(","))).toBe(true);
    expect(csv.split("\r\n")).toHaveLength(3); // header, one row, trailing newline
  });

  it("writes naira (not kobo) and neutralises a hostile name", () => {
    const line = transactionsToCsv([row]).split("\r\n")[1]!;
    expect(line).toContain(",1500.00,1400.00,-5.00,");
    expect(line).toContain("\"'=Ada, Lovelace\"");
    expect(line).toContain("'+2348012345678");
  });

  it("is just headers when there are no rows", () => {
    expect(transactionsToCsv([]).split("\r\n").filter(Boolean)).toHaveLength(1);
  });
});
