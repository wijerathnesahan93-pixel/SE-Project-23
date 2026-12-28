export function formatStudentCode(userId?: string | null): string {
  const clean = String(userId || '').trim();
  if (!clean) return 'LPF-ST-0000';
  return `LPF-ST-${clean.slice(-4).toUpperCase()}`;
}

export function formatUserCode(role?: string | null, userId?: string | null): string {
  const cleanRole = String(role || '').toUpperCase();
  const prefix =
    cleanRole === 'STUDENT'
      ? 'ST'
      : cleanRole === 'TEACHER'
      ? 'T'
      : cleanRole === 'PARENT'
      ? 'P'
      : 'ADM';
  const cleanId = String(userId || '').trim();
  return `LPF-${prefix}-${cleanId ? cleanId.slice(-4).toUpperCase() : '0000'}`;
}

export function formatFileSize(bytes?: number | null): string {
  const safe = typeof bytes === 'number' && Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  if (safe >= 1024 * 1024) {
    return `${(safe / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (safe >= 1024) {
    return `${Math.max(1, Math.round(safe / 1024))} KB`;
  }
  return `${safe} B`;
}

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export function buildCsvContent(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): string {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(',');
  const dataLines = rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

export function isSafeHttpOrUploadUrl(raw?: string | null): boolean {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/uploads/')) {
    return !trimmed.includes('..') && !trimmed.includes('\\') && !trimmed.includes('\0');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const DEFAULT_INSTITUTE_TIMEZONE = 'Asia/Colombo';

/**
 * Formats a Date/timestamp as YYYY-MM-DD in the academy's local timezone (Asia/Colombo, UTC+05:30)
 * to avoid UTC midnight drift between 00:00 and 05:29 local time.
 */
export function getLocalDateString(
  input: Date | number | string = new Date(),
  timeZone: string = DEFAULT_INSTITUTE_TIMEZONE
): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return getLocalDateString(new Date(), timeZone);
  }
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date);
}
