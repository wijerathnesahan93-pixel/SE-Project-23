import crypto from 'node:crypto';

/**
 * Generates a cryptographically random identifier that fits within VARCHAR(36).
 * When a prefix is provided (e.g. "sub", "ver", "file"), returns `<prefix>_<hex>`
 * capped at 36 characters; otherwise returns a standard RFC 4122 v4 UUID.
 */
export function generateId(prefix?: string): string {
  const uuid = crypto.randomUUID();
  if (!prefix) {
    return uuid;
  }
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10);
  if (!cleanPrefix) {
    return uuid;
  }
  const maxHexLen = 36 - cleanPrefix.length - 1;
  return `${cleanPrefix}_${uuid.replace(/-/g, '').slice(0, maxHexLen)}`;
}
