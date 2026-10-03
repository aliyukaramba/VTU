import { describe, expect, it } from "vitest";
import { currentCode, isValidCode, WINDOW_MS } from "./code";

const base = { secret: "test-secret-test-secret-test-secret", userId: "user_1", channel: "EMAIL" as const, target: "ada@example.com" };
const T0 = 1_800_000_000_000;

describe("verification codes", () => {
  it("is always six digits", () => {
    for (let i = 0; i < 50; i++) expect(currentCode(base, T0 + i * WINDOW_MS)).toMatch(/^\d{6}$/);
  });

  it("accepts the code it issued, with stray spaces", () => {
    const code = currentCode(base, T0);
    expect(isValidCode(base, code, T0)).toBe(true);
    expect(isValidCode(base, ` ${code.slice(0, 3)} ${code.slice(3)} `, T0)).toBe(true);
  });

  it("still accepts it in the next window, then expires it", () => {
    const code = currentCode(base, T0);
    expect(isValidCode(base, code, T0 + WINDOW_MS)).toBe(true);
    expect(isValidCode(base, code, T0 + 2 * WINDOW_MS)).toBe(false);
  });

  it("rejects a wrong or malformed code", () => {
    const code = currentCode(base, T0);
    const wrong = code === "000000" ? "000001" : "000000";
    expect(isValidCode(base, wrong, T0)).toBe(false);
    expect(isValidCode(base, "12345", T0)).toBe(false);
    expect(isValidCode(base, "abcdef", T0)).toBe(false);
  });

  it("is bound to the user, the channel and the address", () => {
    const code = currentCode(base, T0);
    expect(isValidCode({ ...base, userId: "user_2" }, code, T0)).toBe(false);
    expect(isValidCode({ ...base, channel: "PHONE" }, code, T0)).toBe(false);
    expect(isValidCode({ ...base, target: "other@example.com" }, code, T0)).toBe(false);
  });

  it("does not depend on the case of the address", () => {
    const code = currentCode(base, T0);
    expect(isValidCode({ ...base, target: "ADA@Example.com" }, code, T0)).toBe(true);
  });

  it("depends on the secret", () => {
    expect(isValidCode({ ...base, secret: "a-different-secret-a-different-secret" }, currentCode(base, T0), T0)).toBe(false);
  });
});
