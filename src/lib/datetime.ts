/**
 * Shared date/time formatting.
 *
 * MOAFANS serves members in many time zones, so every timestamp is rendered in
 * the viewer's own time zone (the browser default) with an international
 * date order, instead of each screen inventing its own format. Meetups keep
 * the event's stored time zone when one is provided, because an offline
 * meeting happens at a place, not in the viewer's zone.
 */
export type AppLocale = 'en' | 'ko';

function intlLocale(locale: string): string {
  return locale === 'ko' ? 'ko-KR' : 'en-US';
}

/** "3 hours ago" style relative time, localized. */
export function relativeTime(iso: string, locale: string, now = Date.now()): string {
  const diff = now - new Date(iso).getTime();
  const minutes = Math.max(1, Math.round(diff / 60_000));
  const rtf = new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: 'auto' });
  if (minutes < 60) return rtf.format(-minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (hours < 24) return rtf.format(-hours, 'hour');
  const days = Math.round(hours / 24);
  if (days < 30) return rtf.format(-days, 'day');
  return formatDate(iso, locale);
}

/** Date + time in the viewer's time zone (or the event's, when given). */
export function formatDateTime(iso: string, locale: string, timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat(intlLocale(locale), {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: 'numeric', minute: '2-digit',
      ...(timeZone ? { timeZone } : {}),
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString(intlLocale(locale));
  }
}

/** Date only, international order, viewer's time zone. */
export function formatDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    year: 'numeric', month: 'short', day: 'numeric',
  }).format(new Date(iso));
}

/** Short month/day for date-only values (YYYY-MM-DD), no zone shifting. */
export function formatDay(value: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    month: 'short', day: 'numeric',
  }).format(new Date(`${value}T00:00:00`));
}

/** The viewer's IANA time zone, for storing with new meetups. */
export function viewerTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul';
  } catch {
    return 'Asia/Seoul';
  }
}
