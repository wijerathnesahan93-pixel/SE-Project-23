import { z } from 'zod';

export const nonEmptyIdSchema = z
  .string('ID is required.')
  .trim()
  .min(1, 'ID is required.')
  .max(64, 'ID exceeds maximum length.');

export const idParamSchema = z.object({
  id: nonEmptyIdSchema,
});

export const optionalEmptyBodySchema = z.object({}).strict().optional();

const UNSAFE_URL_PATTERN = /[\\\0\r\n\t]/;
const RASTER_IMAGE_DATA_URI_PATTERN =
  /^data:image\/(?:png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/=]+$/i;

export function getAllowedExternalFileOrigins(): Set<string> {
  const origins = new Set<string>();
  const addOrigin = (raw: string | undefined) => {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:') {
        origins.add(parsed.origin);
      }
    } catch {
      // Ignore malformed env origin entries.
    }
  };

  addOrigin(process.env.STORAGE_PUBLIC_BASE_URL);
  const configured = String(process.env.ALLOWED_EXTERNAL_FILE_ORIGINS || '');
  for (const part of configured.split(',')) {
    addOrigin(part);
  }
  return origins;
}

export function isSafeRelativeUploadPath(rawUrl: string, bucket?: string): boolean {
  if (!rawUrl || UNSAFE_URL_PATTERN.test(rawUrl) || rawUrl.includes('..') || rawUrl.startsWith('//')) {
    return false;
  }
  if (!rawUrl.startsWith('/uploads/')) return false;

  let decoded = rawUrl;
  try {
    decoded = decodeURIComponent(rawUrl);
  } catch {
    return false;
  }
  if (UNSAFE_URL_PATTERN.test(decoded) || decoded.includes('..') || decoded.startsWith('//')) {
    return false;
  }

  if (bucket) {
    const prefix = `/uploads/${bucket}/`;
    if (!rawUrl.startsWith(prefix)) return false;
    const remainder = rawUrl.slice(prefix.length);
    const decodedRemainder = decoded.slice(prefix.length);
    if (
      !remainder ||
      remainder.includes('/') ||
      remainder.includes('?') ||
      remainder.includes('#') ||
      decodedRemainder.includes('/') ||
      decodedRemainder.includes('?') ||
      decodedRemainder.includes('#')
    ) {
      return false;
    }
  }
  return true;
}

export function isSafeUploadOrHttpsUrl(rawUrl: string): boolean {
  if (!rawUrl || UNSAFE_URL_PATTERN.test(rawUrl) || rawUrl.includes('..') || rawUrl.startsWith('//')) {
    return false;
  }
  if (isSafeRelativeUploadPath(rawUrl)) return true;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeBucketOrAllowlistedHttpsUrl(rawUrl: string, bucket: string): boolean {
  if (isSafeRelativeUploadPath(rawUrl, bucket)) return true;
  if (!rawUrl || UNSAFE_URL_PATTERN.test(rawUrl) || rawUrl.includes('..') || rawUrl.startsWith('//')) {
    return false;
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return getAllowedExternalFileOrigins().has(parsed.origin);
  } catch {
    return false;
  }
}

export function isSafeMcqImageUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  if (RASTER_IMAGE_DATA_URI_PATTERN.test(rawUrl)) return true;
  return isSafeUploadOrHttpsUrl(rawUrl);
}

export const safeUploadOrHttpsUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => !val || isSafeUploadOrHttpsUrl(val),
    'URL must be an HTTPS URL or a safe /uploads/ path.'
  );

export const safeMcqImageUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => !val || isSafeMcqImageUrl(val),
    'Image URL must be an HTTPS URL, a safe /uploads/ path, or a PNG/JPEG/GIF/WEBP base64 data URI.'
  );
