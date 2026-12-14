import { describe, expect, it } from 'vitest';
import { formatDateTime, formatDay, relativeTime } from './datetime';

describe('datetime formatting', () => {
  it('renders relative time in both locales', () => {
    const now = new Date('2026-12-14T12:00:00Z').getTime();
    expect(relativeTime('2026-12-14T09:00:00Z', 'en', now)).toContain('3');
    expect(relativeTime('2026-12-14T09:00:00Z', 'ko', now)).toContain('3');
  });

  it('honors an explicit event time zone', () => {
    const iso = '2026-12-20T01:30:00Z';
    const seoul = formatDateTime(iso, 'en', 'Asia/Seoul');
    const utc = formatDateTime(iso, 'en', 'UTC');
    expect(seoul).not.toBe(utc);
  });

  it('formats date-only values without zone shifting', () => {
    expect(formatDay('2026-12-20', 'en')).toContain('20');
    expect(formatDay('2026-12-20', 'ko')).toContain('20');
  });
});
