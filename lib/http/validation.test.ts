import { describe, expect, it } from "vitest";
import { z } from "zod";
import { friendlyIssues } from "./validation";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(10),
  firstName: z.string().min(1),
  phoneNumber: z.string().regex(/^\+234\d{10}$/, "Enter your phone number like +2348012345678"),
  serviceProductId: z.string().min(1),
  amountNaira: z.number().min(100),
});

function issues(input: unknown) {
  const r = schema.safeParse(input);
  if (r.success) throw new Error("expected failure");
  return friendlyIssues(r.error);
}

describe("friendlyIssues", () => {
  it("asks for missing fields in plain words", () => {
    expect(issues({})).toEqual(
      expect.arrayContaining(["Enter your email.", "Enter your first name.", "Enter your plan.", "Enter your phone number.", "Enter your amount."])
    );
  });

  it("describes bad values without Zod wording", () => {
    const out = issues({ email: "nope", password: "short", firstName: "", phoneNumber: "123", serviceProductId: "x", amountNaira: 5 });
    expect(out).toContain("Enter a valid email address.");
    expect(out).toContain("Password must be at least 10 characters.");
    expect(out).toContain("First name can't be empty.");
    expect(out).toContain("Enter your phone number like +2348012345678");
    expect(out).toContain("Amount must be at least 100.");
  });

  it("never exposes a code identifier", () => {
    for (const s of issues({})) expect(s).not.toMatch(/serviceProductId|phoneNumber|firstName/);
  });
});
