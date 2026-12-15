import { describe, expect, it } from 'vitest';
import {
  isSeedTitle, nextSeedMeetupStart, realCount, seedChallengeWindow, seedTemplate,
} from './seed';

describe('seedTemplate', () => {
  it('always carries a visible sample prefix and an honest description', () => {
    for (const locale of ['en', 'ko']) {
      for (const kind of ['group', 'meetup', 'challenge'] as const) {
        const template = seedTemplate(kind, locale);
        expect(isSeedTitle(template.title)).toBe(true);
        expect(template.description.length).toBeGreaterThan(40);
      }
    }
    expect(seedTemplate('group', 'ko-KR').title).toContain('[샘플]');
    expect(seedTemplate('group', 'en-US').title).toContain('[Sample]');
  });

  it('does not treat member titles as seed titles', () => {
    expect(isSeedTitle('Saturday reading')).toBe(false);
    expect(isSeedTitle('  [샘플] 독서')).toBe(true);
  });
});

describe('nextSeedMeetupStart', () => {
  it('lands on a future Saturday at 10:00 local', () => {
    // 2026-12-15 is a Tuesday.
    const start = new Date(nextSeedMeetupStart(new Date(2026, 11, 15, 12, 0)));
    expect(start.getDay()).toBe(6);
    expect(start.getHours()).toBe(10);
    expect(start.getTime()).toBeGreaterThan(new Date(2026, 11, 17).getTime());
  });

  it('pushes a week out when seeded on Friday night', () => {
    // 2026-12-18 is a Friday; tomorrow would be too soon.
    const start = new Date(nextSeedMeetupStart(new Date(2026, 11, 18, 21, 0)));
    expect(start.getDate()).toBe(26);
  });
});

describe('seedChallengeWindow', () => {
  it('starts tomorrow and runs 14 days inclusive', () => {
    expect(seedChallengeWindow(new Date(2026, 11, 15))).toEqual({
      startsOn: '2026-12-16',
      endsOn: '2026-12-29',
    });
  });
});

describe('realCount', () => {
  it('subtracts seed rows from the total', () => {
    expect(realCount(10, 3)).toBe(7);
    expect(realCount(2, 5)).toBe(0);
  });

  it('is null when either side is unavailable, never a fake zero', () => {
    expect(realCount(null, 3)).toBeNull();
    expect(realCount(10, null)).toBeNull();
  });
});
