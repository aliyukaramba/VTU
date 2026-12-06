/**
 * Client-side hint only. The server normalises and validates every number
 * (lib/security/phone.ts). Keep this loose so it never rejects a number the server accepts.
 */
export function looksLikeNigerianPhone(input: string): boolean {
  const digits = input.replace(/[\s()-]/g, "");
  return /^(\+?234|0)?\d{9,11}$/.test(digits) || /^\+234\d{10}$/.test(digits);
}
