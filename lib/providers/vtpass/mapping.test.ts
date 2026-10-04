import { describe, expect, it } from "vitest";
import { ulid } from "ulid";
import {
  classifyPurchase,
  classifyRequery,
  extractReceipt,
  isKnownDisco,
  nairaToKobo,
  providerCostKoboOf,
  requestIdFor,
} from "./mapping";

const delivered = (extra: Record<string, unknown> = {}) => ({
  code: "000",
  response_description: "TRANSACTION SUCCESSFUL",
  content: { transactions: { status: "delivered", total_amount: 19.3 } },
  ...extra,
});

describe("requestIdFor", () => {
  it("starts with a 12-digit Africa/Lagos (UTC+1) timestamp and is 12+ chars", () => {
    // 2026-10-04T23:30:00Z is 2026-10-05 00:30 in Lagos — the date must roll over.
    const ref = `AIRTIME-${ulid(Date.UTC(2026, 9, 4, 23, 30, 0))}`;
    const id = requestIdFor(ref);
    expect(id.slice(0, 12)).toBe("202610050030");
    expect(id.length).toBeGreaterThanOrEqual(12);
    expect(/^[0-9A-Za-z]+$/.test(id)).toBe(true);
  });

  it("is deterministic, so a requery can rebuild it from the clientReference alone", () => {
    const ref = `CABLE-${ulid()}`;
    expect(requestIdFor(ref)).toBe(requestIdFor(ref));
  });

  it("still returns a valid id for a reference that is not a ULID", () => {
    expect(requestIdFor("healthcheck").length).toBeGreaterThanOrEqual(12);
  });
});

describe("classifyPurchase", () => {
  it("delivered is SUCCESS", () => {
    expect(classifyPurchase(delivered()).state).toBe("SUCCESS");
  });

  it("code 000 with pending/initiated is PENDING, never SUCCESS", () => {
    for (const status of ["pending", "initiated", "something-new"]) {
      expect(classifyPurchase({ code: "000", content: { transactions: { status } } }).state).toBe("PENDING");
    }
  });

  it("code 000 with a failed/reversed status is FAILED", () => {
    expect(classifyPurchase({ code: "000", content: { transactions: { status: "reversed" } } }).state).toBe("FAILED");
  });

  it("processing and ambiguous codes stay PENDING so we requery instead of guessing", () => {
    for (const code of ["099", "089", "014", "083", "999", ""]) {
      expect(classifyPurchase({ code }).state).toBe("PENDING");
    }
  });

  it("'not processed / not charged' codes are FAILED", () => {
    for (const code of ["016", "091", "040", "018", "013", "017", "019", "087", "030"]) {
      expect(classifyPurchase({ code }).state).toBe("FAILED");
    }
  });

  it("a response with no code at all is PENDING", () => {
    expect(classifyPurchase({}).state).toBe("PENDING");
  });
});

describe("classifyRequery", () => {
  it("delivered is SUCCESS", () => {
    expect(classifyRequery(delivered()).state).toBe("SUCCESS");
  });

  it("015 (request id never reached VTpass) is UNKNOWN with a 'not found' message for the escalation rules", () => {
    const r = classifyRequery({ code: "015", response_description: "INVALID REQUEST ID" });
    expect(r.state).toBe("UNKNOWN");
    expect(r.message).toMatch(/not found/i);
  });

  it("auth / limit / balance codes describe the REQUERY, not the purchase, so they must not cause a refund", () => {
    for (const code of ["087", "018", "027", "023", "013"]) {
      expect(classifyRequery({ code }).state).not.toBe("FAILED");
    }
  });

  it("explicit failure codes still refund", () => {
    for (const code of ["016", "091", "040"]) {
      expect(classifyRequery({ code }).state).toBe("FAILED");
    }
  });
});

describe("money + receipt helpers", () => {
  it("nairaToKobo converts and rejects junk", () => {
    expect(nairaToKobo(19.3)).toBe(1930);
    expect(nairaToKobo("1,850.00")).toBe(185000);
    expect(nairaToKobo("abc")).toBeNull();
    expect(nairaToKobo(null)).toBeNull();
  });

  it("providerCostKoboOf uses total_amount (what VTpass debited us), not the face amount", () => {
    expect(providerCostKoboOf(delivered())).toBe(1930);
    expect(providerCostKoboOf({ code: "000", content: { transactions: { status: "delivered" } } })).toBeNull();
  });

  it("extractReceipt strips the 'Token :' prefix and drops N/A", () => {
    expect(extractReceipt({ token: "Token : 26362054405982757802", units: "79.9 kWh", customerName: "N/A" })).toEqual({
      token: "26362054405982757802",
      units: "79.9 kWh",
    });
    expect(extractReceipt({ purchased_code: "" })).toBeUndefined();
  });

  it("knows its discos", () => {
    expect(isKnownDisco("IKEDC")).toBe(true);
    expect(isKnownDisco("toString")).toBe(false);
    expect(isKnownDisco("NOPE")).toBe(false);
  });
});
