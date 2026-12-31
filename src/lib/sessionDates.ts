const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})/;

function parseIsoDateUtc(dateIso: string): Date | null {
  if (!dateIso) return null;
  const match = ISO_DATE_RE.exec(dateIso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const utcDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (Number.isNaN(utcDate.getTime())) return null;
  // Guard against overflowing dates (e.g. Feb 31)
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }
  return utcDate;
}

/**
 * Formats an ISO calendar date (`YYYY-MM-DD`) in UTC so the weekday and date
 * never drift across timezones or rely on stale stored display strings.
 */
export function formatSessionDateEn(dateIso: string, fallback = ''): string {
  const d = parseIsoDateUtc(dateIso);
  if (!d) return fallback || dateIso;
  return d.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatSessionDateUr(dateIso: string, fallback = ''): string {
  const d = parseIsoDateUtc(dateIso);
  if (!d) return fallback || dateIso;
  try {
    return d.toLocaleDateString('ur-PK', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  } catch {
    return formatSessionDateEn(dateIso, fallback);
  }
}

export function getTodayIsoKarachi(): string {
  try {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' });
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}
