function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const padded = base64Url
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(base64Url.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Cryptographically verifies an HS256 JWT using Web Crypto HMAC-SHA256
 * and extracts the verified `role` claim. Fails closed if `JWT_SECRET` is
 * missing, the algorithm is not HS256, the signature is invalid, or the
 * token is expired.
 */
export async function extractVerifiedRoleFromJwt(
  token: string | undefined,
  secretOverride?: string
): Promise<string | null> {
  if (!token) return null;

  const secret = secretOverride ?? process.env.JWT_SECRET;
  if (!secret) {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const [headerB64, payloadB64, sigB64] = parts;
    const headerJson = new TextDecoder().decode(base64UrlToUint8Array(headerB64));
    const header = JSON.parse(headerJson) as { alg?: unknown };
    if (header.alg !== 'HS256') {
      return null;
    }

    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const isValid = await crypto.subtle.verify(
      'HMAC',
      key,
      base64UrlToUint8Array(sigB64) as unknown as BufferSource,
      new TextEncoder().encode(`${headerB64}.${payloadB64}`)
    );

    if (!isValid) return null;

    const payloadJson = new TextDecoder().decode(base64UrlToUint8Array(payloadB64));
    const payload = JSON.parse(payloadJson) as {
      exp?: unknown;
      nbf?: unknown;
      role?: unknown;
    };

    const nowMs = Date.now();
    if (typeof payload.exp === 'number' && payload.exp * 1000 < nowMs) {
      return null;
    }
    if (typeof payload.nbf === 'number' && payload.nbf * 1000 > nowMs) {
      return null;
    }

    return typeof payload.role === 'string' && payload.role.trim()
      ? payload.role
      : null;
  } catch {
    return null;
  }
}
