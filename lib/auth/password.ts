import argon2 from "argon2";

/**
 * argon2id is used for both login passwords and (separately-salted,
 * separately-peppered) transaction PINs — see lib/auth/pin.ts. Never
 * swap this for bcrypt/md5/sha256 "for speed"; password hashing being
 * slow is the point.
 */
const ARGON2_OPTIONS: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 19456, // ~19 MB, OWASP-recommended minimum for argon2id
  timeCost: 2,
  parallelism: 1,
};

export async function hashPassword(plaintext: string): Promise<string> {
  return argon2.hash(plaintext, ARGON2_OPTIONS);
}

export async function verifyPassword(hash: string, plaintext: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plaintext);
  } catch {
    // Malformed hash, algorithm mismatch, etc. — treat as failed auth,
    // never throw out of a login path.
    return false;
  }
}

const PASSWORD_MIN_LENGTH = 10;

export function isPasswordStrongEnough(plaintext: string): boolean {
  if (plaintext.length < PASSWORD_MIN_LENGTH) return false;
  const hasLetter = /[a-zA-Z]/.test(plaintext);
  const hasDigit = /\d/.test(plaintext);
  return hasLetter && hasDigit;
}
