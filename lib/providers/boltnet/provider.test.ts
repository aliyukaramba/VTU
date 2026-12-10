import { describe, expect, it, vi } from "vitest";
import { BoltnetProvider } from "./provider";
import { BoltnetClient } from "./client";
import { mapBoltnetStatus, nairaToKoboOrNull, networkFromBoltnetId, NETWORK_TO_BOLTNET } from "./mapping";
import { ProviderHttpError, ProviderValidationError } from "@/lib/providers/errors";

function fakeClient(overrides: Partial<Record<"purchaseData" | "getTransactionByRequestId", unknown>> = {}) {
  return {
    purchaseData: vi.fn(async (_payload: unknown) => overrides.purchaseData ?? { httpStatus: 200, body: {} }),
    getTransactionByRequestId: vi.fn(async (_requestId: string) => overrides.getTransactionByRequestId ?? { httpStatus: 200, body: {} }),
  };
}

const purchaseParams = {
  network: "MTN" as const,
  localPhoneNumber: "09095263835",
  providerPlanId: "2",
  clientReference: "DATA-01TESTREF",
  idempotencyKey: "data-txn-1",
  isPortedNumber: true,
};

describe("Boltnet network mapping", () => {
  it("uses Boltnet's IDs (MTN 1, AIRTEL 2, GLO 3, 9MOBILE 4), not SmartTeck's", () => {
    expect(NETWORK_TO_BOLTNET).toEqual({ MTN: 1, AIRTEL: 2, GLO: 3, "9MOBILE": 4 });
    expect(networkFromBoltnetId(3)).toBe("GLO");
    expect(networkFromBoltnetId("4")).toBe("9MOBILE");
    expect(networkFromBoltnetId(9)).toBeNull();
  });
});

describe("Boltnet status and money mapping", () => {
  it("maps documented statuses", () => {
    expect(mapBoltnetStatus("successful")).toBe("SUCCESS");
    expect(mapBoltnetStatus("failed")).toBe("FAILED");
    expect(mapBoltnetStatus("pending")).toBe("PENDING");
    expect(mapBoltnetStatus("something new")).toBe("UNKNOWN");
    expect(mapBoltnetStatus(undefined)).toBe("UNKNOWN");
  });

  it("converts naira strings to kobo", () => {
    expect(nairaToKoboOrNull("100.00")).toBe(10000);
    expect(nairaToKoboOrNull(350)).toBe(35000);
    expect(nairaToKoboOrNull("abc")).toBeNull();
  });
});

describe("BoltnetProvider.purchaseData", () => {
  it("sends Boltnet's payload, with our clientReference as request_id", async () => {
    const client = fakeClient({ purchaseData: { httpStatus: 200, body: { Status: "successful" } } });
    await new BoltnetProvider(client as unknown as BoltnetClient).purchaseData(purchaseParams);

    expect(client.purchaseData).toHaveBeenCalledWith({
      network: 1,
      mobile_number: "09095263835",
      plan: 2,
      Ported_number: true,
      request_id: "DATA-01TESTREF",
    });
  });

  it("defaults Ported_number to false", async () => {
    const client = fakeClient({ purchaseData: { httpStatus: 200, body: { Status: "successful" } } });
    await new BoltnetProvider(client as unknown as BoltnetClient).purchaseData({ ...purchaseParams, isPortedNumber: undefined });
    expect(client.purchaseData.mock.calls[0]![0]).toMatchObject({ Ported_number: false });
  });

  it("reports a delivered purchase as SUCCESS with the cost in kobo", async () => {
    const client = fakeClient({
      purchaseData: {
        httpStatus: 200,
        body: { id: 123, ident: "REF123456789", amount: "100.00", api_response: "Transaction successful", Status: "successful" },
      },
    });
    const result = await new BoltnetProvider(client as unknown as BoltnetClient).purchaseData(purchaseParams);

    expect(result).toMatchObject({
      state: "SUCCESS",
      providerReference: "REF123456789",
      providerCostKobo: 10000,
      providerMessage: "Transaction successful",
    });
  });

  it("reports a documented rejection as FAILED so the engine refunds it", async () => {
    const client = fakeClient({ purchaseData: { httpStatus: 403, body: { message: "Insufficient balance" } } });
    const result = await new BoltnetProvider(client as unknown as BoltnetClient).purchaseData(purchaseParams);

    expect(result).toMatchObject({ state: "FAILED", providerMessage: "Insufficient balance", providerReference: null });
  });

  it("leaves a purchase with no clear status for reconciliation", async () => {
    const client = fakeClient({ purchaseData: { httpStatus: 200, body: { ident: "X" } } });
    const result = await new BoltnetProvider(client as unknown as BoltnetClient).purchaseData(purchaseParams);
    expect(result.state).toBe("UNKNOWN");
  });

  it("rejects a non-numeric plan id before calling Boltnet", async () => {
    const client = fakeClient();
    await expect(
      new BoltnetProvider(client as unknown as BoltnetClient).purchaseData({ ...purchaseParams, providerPlanId: "abc" })
    ).rejects.toBeInstanceOf(ProviderValidationError);
    expect(client.purchaseData).not.toHaveBeenCalled();
  });
});

describe("BoltnetProvider.checkTransaction", () => {
  it("looks up by our request_id and maps the status", async () => {
    const client = fakeClient({ getTransactionByRequestId: { httpStatus: 200, body: { ident: "R1", Status: "successful" } } });
    const result = await new BoltnetProvider(client as unknown as BoltnetClient).checkTransaction("DATA-01TESTREF");

    expect(client.getTransactionByRequestId).toHaveBeenCalledWith("DATA-01TESTREF");
    expect(result).toMatchObject({ state: "SUCCESS", providerReference: "R1", clientReference: "DATA-01TESTREF" });
  });
});

describe("BoltnetProvider plans and unsupported services", () => {
  it("refuses to sync an empty plan catalogue rather than pausing every plan", async () => {
    await expect(new BoltnetProvider(fakeClient() as unknown as BoltnetClient).getDataPlans()).rejects.toBeInstanceOf(
      ProviderValidationError
    );
  });

  it("does not sell airtime, electricity or cable", async () => {
    const provider = new BoltnetProvider(fakeClient() as unknown as BoltnetClient);
    await expect(provider.purchaseAirtime({} as never)).rejects.toBeInstanceOf(ProviderValidationError);
    await expect(provider.getBalance()).rejects.toBeInstanceOf(ProviderValidationError);
  });
});

describe("BoltnetProvider.healthCheck", () => {
  it("is HEALTHY when the API answers, including a 404 for the probe id", async () => {
    const client = fakeClient();
    client.getTransactionByRequestId.mockRejectedValueOnce(new ProviderHttpError("BOLTNET", 404, "not found", {}));
    const result = await new BoltnetProvider(client as unknown as BoltnetClient).healthCheck();
    expect(result.status).toBe("HEALTHY");
  });

  it("is DOWN when the API key is rejected", async () => {
    const client = fakeClient();
    client.getTransactionByRequestId.mockRejectedValueOnce(new ProviderHttpError("BOLTNET", 401, "Unauthorized", {}));
    const result = await new BoltnetProvider(client as unknown as BoltnetClient).healthCheck();
    expect(result.status).toBe("DOWN");
  });
});

describe("BoltnetClient HTTP behaviour", () => {
  const opts = { baseUrl: "https://api.boltnet.test/", apiKey: "secret-key", timeoutMs: 5000 };

  it("sends the Bearer token and posts to /api/data/ with the trailing slash", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ Status: "successful" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await new BoltnetClient(opts).purchaseData({
      network: 1,
      mobile_number: "09095263835",
      plan: 2,
      Ported_number: false,
      request_id: "R",
    });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.boltnet.test/api/data/");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer secret-key");
    vi.unstubAllGlobals();
  });

  it("returns a documented 422 body for the adapter to classify", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ message: "Invalid phone" }), { status: 422 })));
    const res = await new BoltnetClient(opts).purchaseData({
      network: 1,
      mobile_number: "x",
      plan: 2,
      Ported_number: false,
      request_id: "R",
    });
    expect(res.httpStatus).toBe(422);
    vi.unstubAllGlobals();
  });

  it("throws on a 500 so the purchase goes to reconciliation instead of being refunded", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("boom", { status: 500 })));
    await expect(
      new BoltnetClient(opts).purchaseData({ network: 1, mobile_number: "x", plan: 2, Ported_number: false, request_id: "R" })
    ).rejects.toBeInstanceOf(ProviderHttpError);
    vi.unstubAllGlobals();
  });

  it("refuses to call Boltnet without an API key", async () => {
    await expect(
      new BoltnetClient({ baseUrl: "https://x.test", apiKey: "", timeoutMs: 1000 }).getTransactionByRequestId("R")
    ).rejects.toThrow(/BOLTNET_API_KEY/);
  });
});
