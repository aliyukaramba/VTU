import { NETWORK_ERROR, SESSION_EXPIRED } from "./friendly";

export { friendlyError, GENERIC_ERROR, NETWORK_ERROR, SESSION_EXPIRED } from "./friendly";

const NO_BODY_STATUSES = new Set([101, 204, 205, 304]);

/**
 * `fetch` for our own JSON API that never throws and never hands back a
 * body that fails to parse. Callers keep the familiar
 * `res.ok` / `res.status` / `await res.json()` shape, but:
 *   - a dropped connection becomes a 503 whose body is a friendly message;
 *   - an HTML or empty body (a crashed route, a proxy error page) becomes `{}`;
 *   - being bounced to the sign-in page (expired session) becomes a 401.
 * Pair it with `friendlyError(res.status, data, "Couldn't do X")` to show the result.
 */
export async function safeFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(input, init);
  } catch {
    return jsonResponse(503, { error: NETWORK_ERROR, network: true });
  }

  if (res.redirected && /\/(login|admin-login)(\?|$)/.test(res.url)) {
    return jsonResponse(401, { error: SESSION_EXPIRED });
  }
  if (NO_BODY_STATUSES.has(res.status)) return new Response(null, { status: res.status });

  let parsed: unknown = {};
  try {
    const text = await res.text();
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = {};
  }
  return jsonResponse(res.status, parsed);
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}
