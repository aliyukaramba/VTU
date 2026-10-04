import { describe, expect, it } from "vitest";
import { friendlyError, friendlySignInError, GENERIC_ERROR, SESSION_EXPIRED, TWO_FACTOR_INVALID, looksTechnical } from "./friendly";

describe("friendlyError", () => {
  it("keeps a message that was already written for customers", () => {
    expect(friendlyError(503, { error: "Data is temporarily unavailable. You have not been charged." })).toBe(
      "Data is temporarily unavailable. You have not been charged."
    );
  });

  it("replaces developer wording with the action-specific fallback", () => {
    expect(friendlyError(422, { error: "Invalid input" }, "Couldn't complete this purchase")).toBe("Couldn't complete this purchase.");
    expect(friendlyError(500, { error: "Internal error" }, "Couldn't start funding right now")).toBe("Couldn't start funding right now.");
  });

  it("never shows raw field names", () => {
    expect(friendlyError(422, { error: "serviceProductId is required for a DATA Giveaway" }, "Couldn't create this Giveaway")).toBe(
      "Couldn't create this Giveaway."
    );
  });

  it("tells an expired session to sign in again, whatever the body says", () => {
    expect(friendlyError(401, { error: "You must be signed in" }, "Couldn't save")).toBe(SESSION_EXPIRED);
  });

  it("uses a status default when there is nothing better", () => {
    expect(friendlyError(500, {})).toBe(GENERIC_ERROR);
    expect(friendlyError(404, undefined)).toMatch(/couldn't find/i);
  });

  it("keeps the rate-limit message rather than a vague action fallback", () => {
    expect(friendlyError(429, {}, "Couldn't save")).toMatch(/wait a moment/i);
  });

  it("passes the network wrapper message straight through", () => {
    expect(friendlyError(503, { error: "We couldn't reach the server. Check your internet connection and try again.", network: true })).toMatch(
      /internet connection/
    );
  });

  it("falls back to details when the main message is technical", () => {
    expect(friendlyError(422, { error: "Invalid input", details: { phoneNumber: ["Phone number must be in +234XXXXXXXXXX format"] } })).toBe(
      "Phone number must be in +234XXXXXXXXXX format."
    );
  });

  it("builds a readable sentence for bare Zod messages", () => {
    expect(friendlyError(422, { error: "Invalid input", details: { email: ["Required"] } })).toBe("Email needs another look.");
  });
});

describe("looksTechnical", () => {
  it("flags developer text", () => {
    expect(looksTechnical("Invalid input")).toBe(true);
    expect(looksTechnical("relation \"users\" does not exist")).toBe(true);
    expect(looksTechnical("Internal error")).toBe(true);
  });

  it("allows normal sentences", () => {
    expect(looksTechnical("Your wallet balance is too low for this purchase.")).toBe(false);
  });
});

describe("friendlySignInError", () => {
  it("explains a wrong email or password without saying which was wrong", () => {
    expect(friendlySignInError("CredentialsSignin")).toMatch(/don't match/);
    expect(friendlySignInError(undefined)).toMatch(/don't match/);
  });

  it("explains a wrong two-factor code without code jargon", () => {
    const msg = friendlySignInError(TWO_FACTOR_INVALID);
    expect(msg).toMatch(/authenticator app/);
    expect(msg).not.toMatch(/TWO_FACTOR/);
  });

  it("hides setup problems behind a calm message", () => {
    expect(friendlySignInError("Configuration")).toMatch(/trouble signing you in/);
  });

  it("shows messages we wrote ourselves", () => {
    expect(friendlySignInError("Too many login attempts. Try again in a few minutes.")).toBe("Too many login attempts. Try again in a few minutes.");
    expect(friendlySignInError("This account is not able to sign in. Contact support.")).toMatch(/Contact support/);
  });
});
