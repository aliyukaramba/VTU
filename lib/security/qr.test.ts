import { describe, expect, it } from "vitest";
import { qrPngDataUrl } from "./qr";
import { otpauthUrl } from "./totp";

describe("qrPngDataUrl", () => {
  it("returns a real PNG as a data URL", async () => {
    const url = await qrPngDataUrl(otpauthUrl({ issuer: "My App", account: "ada@example.com", secret: "JBSWY3DPEHPK3PXP" }));
    expect(url.startsWith("data:image/png;base64,")).toBe(true);
    const bytes = Buffer.from(url.split(",")[1]!, "base64");
    expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]); // PNG signature
    expect(bytes.length).toBeGreaterThan(500);
  });

  it("gives different images for different secrets", async () => {
    const a = await qrPngDataUrl(otpauthUrl({ issuer: "X", account: "a@b.co", secret: "AAAAAAAAAAAAAAAA" }));
    const b = await qrPngDataUrl(otpauthUrl({ issuer: "X", account: "a@b.co", secret: "BBBBBBBBBBBBBBBB" }));
    expect(a).not.toBe(b);
  });
});
