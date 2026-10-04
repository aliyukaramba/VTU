import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/env", () => ({ env: { JWT_SIGNING_SECRET: "test-secret-test-secret-test-secret-123", NODE_ENV: "test" } }));
vi.mock("@/lib/verification/delivery", () => ({
  DeliveryFailedError: class extends Error {},
  DeliveryNotConfiguredError: class extends Error {},
  emailDeliveryAvailable: () => true,
  sendPasswordResetEmail: vi.fn(),
}));

import { currentCode, isValidCode } from "@/lib/verification/code";
import { resetCodeTarget } from "./password-reset";

const secret = "test-secret-test-secret-test-secret-123";
const T0 = 1_900_000_000_000;
const input = (hash: string) => ({ secret, userId: "user_1", channel: "PASSWORD_RESET" as const, target: resetCodeTarget("Ada@Example.com", hash) });

describe("password reset codes", () => {
  it("is case-insensitive about the email address", () => {
    expect(resetCodeTarget("Ada@Example.com", "hash")).toBe(resetCodeTarget("ada@example.com", "hash"));
  });

  it("works until the password changes, then every earlier code is dead (single use)", () => {
    const before = input("$argon2id$old-hash");
    const code = currentCode(before, T0);
    expect(isValidCode(before, code, T0)).toBe(true);
    expect(isValidCode(input("$argon2id$new-hash"), code, T0)).toBe(false);
  });

  it("never validates as an email or phone verification code, or the other way round", () => {
    const reset = input("hash");
    const code = currentCode(reset, T0);
    expect(isValidCode({ ...reset, channel: "EMAIL", target: "ada@example.com" }, code, T0)).toBe(false);
    const verify = { secret, userId: "user_1", channel: "EMAIL" as const, target: "ada@example.com" };
    expect(isValidCode(reset, currentCode(verify, T0), T0)).toBe(false);
  });

  it("does not reveal the password hash in the target string", () => {
    expect(resetCodeTarget("ada@example.com", "$argon2id$secret-hash")).not.toContain("secret-hash");
  });
});
