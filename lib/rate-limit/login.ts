import { checkRateLimit } from "./limiter";

const MAX_ATTEMPTS_PER_EMAIL = 5;
const MAX_ATTEMPTS_PER_IP = 20;
const WINDOW_SECONDS = 5 * 60;

/**
 * Two independent limits: per-email (stops credential stuffing a single
 * account) and per-IP (stops one client hammering many accounts). Both
 * must pass. This runs BEFORE password verification so a locked-out
 * caller never even reaches the (slow, argon2) verify step.
 */
export async function checkLoginRateLimit(email: string, ip: string): Promise<boolean> {
  const [byEmail, byIp] = await Promise.all([
    checkRateLimit(`login:email:${email}`, MAX_ATTEMPTS_PER_EMAIL, WINDOW_SECONDS),
    checkRateLimit(`login:ip:${ip}`, MAX_ATTEMPTS_PER_IP, WINDOW_SECONDS),
  ]);
  return byEmail.allowed && byIp.allowed;
}
