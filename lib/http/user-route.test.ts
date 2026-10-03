import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireSession } = vi.hoisted(() => ({ requireSession: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({
  requireSession,
  UnauthenticatedError: class UnauthenticatedError extends Error {},
}));

import { UnauthenticatedError } from "@/lib/auth/session";
import { HttpError, userRoute } from "./user-route";
import { GENERIC_ERROR, SESSION_EXPIRED } from "@/lib/errors/friendly";

const req = new Request("http://localhost/api/x", { method: "POST" });

describe("userRoute", () => {
  beforeEach(() => {
    requireSession.mockReset();
    requireSession.mockResolvedValue({ user: { id: "user_1" } });
  });

  it("passes the session to the handler", async () => {
    const handler = vi.fn(async (_r: Request, s: { user: { id: string } }) => Response.json({ id: s.user.id }) as never);
    const res = await userRoute(handler as never)(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: "user_1" });
  });

  it("answers an expired session with the sign-in-again message", async () => {
    requireSession.mockRejectedValue(new UnauthenticatedError());
    const res = await userRoute((async () => Response.json({})) as never)(req);
    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe(SESSION_EXPIRED);
  });

  it("returns an HttpError's own message, status and extras", async () => {
    const res = await userRoute((async () => {
      throw new HttpError("A code was just sent.", 429, { retryAfterSeconds: 30 });
    }) as never)(req);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: "A code was just sent.", retryAfterSeconds: 30 });
  });

  it("never leaks an unexpected exception's text", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await userRoute((async () => {
      throw new Error('relation "users" does not exist');
    }) as never)(req);
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe(GENERIC_ERROR);
    expect(JSON.stringify(body)).not.toMatch(/relation|users/);
    spy.mockRestore();
  });
});
