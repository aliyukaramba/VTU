import { airtimeSchema, cableSchema, electricitySchema, passwordChangeSchema, registerSchema, pinSchema } from "@/validation/schemas";

describe("airtime validation", () => {
  const base = { network: "MTN", phoneNumber: "08012345678", amountNaira: 500 };

  it("accepts a valid request", () => {
    expect(airtimeSchema.safeParse(base).success).toBe(true);
  });

  it("enforces the server's bounds of ₦50 to ₦50,000", () => {
    expect(airtimeSchema.safeParse({ ...base, amountNaira: 49 }).success).toBe(false);
    expect(airtimeSchema.safeParse({ ...base, amountNaira: 50_001 }).success).toBe(false);
    expect(airtimeSchema.safeParse({ ...base, amountNaira: 50 }).success).toBe(true);
  });

  it("coerces typed text amounts", () => {
    expect(airtimeSchema.safeParse({ ...base, amountNaira: "500" as unknown as number }).success).toBe(true);
  });

  it("rejects an unknown network", () => {
    expect(airtimeSchema.safeParse({ ...base, network: "FOO" }).success).toBe(false);
  });
});

describe("electricity validation", () => {
  it("requires a 6–13 digit meter number", () => {
    const base = { discoCode: "IKEDC", meterType: "PREPAID", meterNumber: "12345", amountNaira: 1000, phoneNumber: "08012345678" };
    expect(electricitySchema.safeParse(base).success).toBe(false);
    expect(electricitySchema.safeParse({ ...base, meterNumber: "123456" }).success).toBe(true);
  });
});

describe("cable validation", () => {
  it("requires an 8–12 digit smartcard", () => {
    const base = { cableProvider: "DSTV", smartcardNumber: "1234567", serviceProductId: "abc", phoneNumber: "08012345678" };
    expect(cableSchema.safeParse(base).success).toBe(false);
    expect(cableSchema.safeParse({ ...base, smartcardNumber: "12345678" }).success).toBe(true);
  });
});

describe("password rules", () => {
  const base = { firstName: "A", lastName: "B", email: "a@b.co", phoneNumber: "08012345678" };

  it("requires 10+ characters with a letter and a number", () => {
    expect(registerSchema.safeParse({ ...base, password: "short1" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "onlyletters" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "longenough1" }).success).toBe(true);
  });

  it("rejects a change to the same password", () => {
    const r = passwordChangeSchema.safeParse({ currentPassword: "oldpassword1", newPassword: "oldpassword1", confirmPassword: "oldpassword1" });
    expect(r.success).toBe(false);
  });

  it("rejects mismatched confirmation", () => {
    const r = passwordChangeSchema.safeParse({ currentPassword: "oldpassword1", newPassword: "newpassword1", confirmPassword: "different1" });
    expect(r.success).toBe(false);
  });
});

describe("PIN", () => {
  it("accepts 4 to 6 digits only", () => {
    expect(pinSchema.safeParse({ newPin: "1234", confirmPin: "1234" }).success).toBe(true);
    expect(pinSchema.safeParse({ newPin: "123", confirmPin: "123" }).success).toBe(false);
    expect(pinSchema.safeParse({ newPin: "12a4", confirmPin: "12a4" }).success).toBe(false);
  });
});
