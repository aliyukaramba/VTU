import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, generateSecret, otpauthUrl, stepAt, totpAt, verifyTotp } from "./totp";

// RFC 6238 Appendix B test vectors (SHA-1, secret "12345678901234567890"); 6-digit = last 6 of the 8-digit values.
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890"));
const VECTORS: [number, string][] = [
  [59, "287082"],
  [1111111109, "081804"],
  [1111111111, "050471"],
  [1234567890, "005924"],
  [2000000000, "279037"],
  [20000000000, "353130"],
];

describe("totp", () => {
  it.each(VECTORS)("matches the RFC 6238 vector at t=%i", (seconds, code) => {
    expect(totpAt(RFC_SECRET, seconds * 1000)).toBe(code);
  });

  it("round-trips base32", () => {
    const raw = Buffer.from("hello world, this is a secret");
    expect(base32Decode(base32Encode(raw)).equals(raw)).toBe(true);
    expect(base32Decode("gezd gnbv-gy3t qojq====").toString()).toBe("1234567890");
  });

  it("generates 160-bit secrets that differ each time", () => {
    const a = generateSecret();
    expect(base32Decode(a)).toHaveLength(20);
    expect(generateSecret()).not.toBe(a);
  });

  it("accepts the current code, with spaces, and one step of clock drift", () => {
    const t = 1_900_000_000_000;
    const code = totpAt(RFC_SECRET, t);
    expect(verifyTotp(RFC_SECRET, code, t)).toBe(stepAt(t));
    expect(verifyTotp(RFC_SECRET, `${code.slice(0, 3)} ${code.slice(3)}`, t)).toBe(stepAt(t));
    expect(verifyTotp(RFC_SECRET, code, t + 30_000)).toBe(stepAt(t));
    expect(verifyTotp(RFC_SECRET, code, t + 90_000)).toBeNull();
  });

  it("refuses a code from a step that was already used (replay)", () => {
    const t = 1_900_000_000_000;
    const code = totpAt(RFC_SECRET, t);
    const step = verifyTotp(RFC_SECRET, code, t)!;
    expect(verifyTotp(RFC_SECRET, code, t, step)).toBeNull();
    expect(verifyTotp(RFC_SECRET, totpAt(RFC_SECRET, t + 30_000), t + 30_000, step)).toBe(step + 1);
  });

  it("rejects wrong or malformed codes", () => {
    const t = 1_900_000_000_000;
    const code = totpAt(RFC_SECRET, t);
    const wrong = code === "000000" ? "000001" : "000000";
    expect(verifyTotp(RFC_SECRET, wrong, t)).toBeNull();
    expect(verifyTotp(RFC_SECRET, "12345", t)).toBeNull();
    expect(verifyTotp(RFC_SECRET, "abcdef", t)).toBeNull();
  });

  it("builds an otpauth link authenticator apps understand", () => {
    const url = otpauthUrl({ issuer: "My App", account: "ada@example.com", secret: "ABCDEFGH" });
    expect(url.startsWith("otpauth://totp/My%20App%3Aada%40example.com?")).toBe(true);
    expect(url).toContain("secret=ABCDEFGH");
    expect(url).toContain("issuer=My+App");
    expect(url).toContain("period=30");
  });
});
