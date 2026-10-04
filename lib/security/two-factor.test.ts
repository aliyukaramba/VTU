import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/env", () => ({ env: { JWT_SIGNING_SECRET: "test-secret-test-secret-test-secret-123", NODE_ENV: "test" } }));

import {
  createSetupToken,
  generateRecoveryCodes,
  hashRecoveryCode,
  normalizeRecoveryCode,
  readSetupToken,
} from "./two-factor";

beforeAll(() => {
  process.env.ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
});

describe("recovery codes", () => {
  it("makes eight distinct codes in the xxxxx-xxxxx shape", () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
    for (const c of codes) expect(c).toMatch(/^[a-z2-9]{5}-[a-z2-9]{5}$/);
  });

  it("never uses look-alike characters", () => {
    for (const c of generateRecoveryCodes(50)) expect(c).not.toMatch(/[01oil]/);
  });

  it("normalizes however a person types it", () => {
    expect(normalizeRecoveryCode("ABCDE-FGHJK")).toBe("abcdefghjk");
    expect(normalizeRecoveryCode(" abcde fghjk ")).toBe("abcdefghjk");
    expect(normalizeRecoveryCode("abcde-fghj")).toBeNull();
    expect(normalizeRecoveryCode("abcde-fghj0")).toBeNull();
    expect(normalizeRecoveryCode("123456")).toBeNull();
  });

  it("hashes consistently, and never stores the plain code", () => {
    const code = normalizeRecoveryCode("abcde-fghjk")!;
    expect(hashRecoveryCode(code)).toBe(hashRecoveryCode(code));
    expect(hashRecoveryCode(code)).not.toContain(code);
    expect(hashRecoveryCode(code)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("setup token", () => {
  const T0 = 1_900_000_000_000;

  it("carries the pending secret to the confirm step for the same user", () => {
    const token = createSetupToken("user_1", "SECRETSECRET", T0);
    expect(readSetupToken(token, "user_1", T0 + 60_000)).toBe("SECRETSECRET");
  });

  it("is useless to another user, after 15 minutes, or if tampered with", () => {
    const token = createSetupToken("user_1", "SECRETSECRET", T0);
    expect(readSetupToken(token, "user_2", T0)).toBeNull();
    expect(readSetupToken(token, "user_1", T0 + 16 * 60_000)).toBeNull();
    const [payload, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ u: "user_1", s: "ATTACKERSECRET", e: T0 + 60_000 })).toString("base64url");
    expect(readSetupToken(`${forged}.${sig}`, "user_1", T0)).toBeNull();
    expect(readSetupToken(`${payload}.xxxx`, "user_1", T0)).toBeNull();
    expect(readSetupToken("garbage", "user_1", T0)).toBeNull();
  });
});
