import {
  Algorithm,
  hash as argon2Hash,
  hashSync as argon2HashSync,
  verify as argon2Verify,
} from '@node-rs/argon2';
import { verify as nativeBcryptVerify } from '@node-rs/bcrypt';

const ARGON2_OPTIONS = {
  algorithm: Algorithm.Argon2id,
  memoryCost: 19456, // 19 MiB OWASP baseline per worker thread
  timeCost: 2,
  parallelism: 1,
} as const;

/**
 * Hashes a plaintext password asynchronously using native Argon2id worker threads
 * so concurrent logins/user creation never block the Node.js event loop.
 */
export async function hashPassword(password: string): Promise<string> {
  return argon2Hash(password, ARGON2_OPTIONS);
}

/**
 * Synchronous Argon2id hashing helper reserved for CLI seed/migration scripts.
 */
export function hashPasswordSync(password: string): string {
  return argon2HashSync(password, ARGON2_OPTIONS);
}

/**
 * Verifies a plaintext password against either modern `$argon2id$` hashes or legacy
 * `$2a$`/`$2b$`/`$2y$` bcrypt hashes using non-blocking native Rust worker threads.
 * Flags legacy bcrypt hashes with `needsRehash: true` for seamless login migration.
 */
export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<{ valid: boolean; needsRehash: boolean }> {
  if (!password || !storedHash || typeof storedHash !== 'string') {
    return { valid: false, needsRehash: false };
  }

  try {
    if (storedHash.startsWith('$argon2')) {
      const valid = await argon2Verify(storedHash, password);
      return { valid, needsRehash: false };
    }

    if (storedHash.startsWith('$2')) {
      const valid = await nativeBcryptVerify(password, storedHash);
      return { valid, needsRehash: valid };
    }
  } catch {
    return { valid: false, needsRehash: false };
  }

  return { valid: false, needsRehash: false };
}
