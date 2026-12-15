import { describe, expect, it } from 'vitest';
import {
  buildRosterCsv, duplicateStartsAt, rosterFileName, sortRoster,
  waitlistPosition, type RosterEntry,
} from './hostTools';

const entry = (overrides: Partial<RosterEntry>): RosterEntry => ({
  userId: 'u', displayName: 'Name', username: 'name',
  status: 'going', rsvpedAt: '2026-12-15T00:00:00Z', ...overrides,
});

describe('host tools roster', () => {
  it('orders going first, then the waitlist queue by RSVP time', () => {
    const roster = [
      entry({ userId: 'w2', status: 'waitlisted', rsvpedAt: '2026-12-15T02:00:00Z' }),
      entry({ userId: 'g1', rsvpedAt: '2026-12-15T03:00:00Z' }),
      entry({ userId: 'w1', status: 'waitlisted', rsvpedAt: '2026-12-15T01:00:00Z' }),
    ];
    expect(sortRoster(roster).map((e) => e.userId)).toEqual(['g1', 'w1', 'w2']);
    expect(waitlistPosition(roster, 'w2')).toBe(2);
    expect(waitlistPosition(roster, 'g1')).toBeNull();
    expect(waitlistPosition(roster, 'nobody')).toBeNull();
  });

  it('builds a quoted, formula-safe CSV with a BOM', () => {
    const csv = buildRosterCsv('Reading, together', [
      entry({ displayName: '=HYPERLINK("x")', username: 'evil' }),
      entry({ userId: 'w', displayName: '대기, 멤버', username: '', status: 'waitlisted' }),
    ], {
      name: 'Name', username: 'Username', status: 'Status',
      going: 'Going', waitlisted: 'Waitlisted', rsvpedAt: 'RSVP time',
    });
    expect(csv.startsWith('﻿Name,Username,Status,RSVP time\r\n')).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""x"")",'@evil,Going,`);
    expect(csv).toContain('"대기, 멤버",,Waitlisted,');
  });

  it('names the roster file from title and date', () => {
    expect(rosterFileName('Saturday reading!', '2026-12-20T01:00:00Z'))
      .toBe('moa-roster-Saturday-reading!-2026-12-20.csv');
    expect(rosterFileName('  ', '2026-12-20T01:00:00Z'))
      .toBe('moa-roster-meetup-2026-12-20.csv');
  });
});

describe('host tools duplicate date', () => {
  it('adds a week to a future meetup', () => {
    const now = new Date('2026-12-15T00:00:00Z');
    expect(duplicateStartsAt('2026-12-20T01:00:00Z', now))
      .toBe('2026-12-27T01:00:00.000Z');
  });

  it('moves a past meetup to next week, never into the past', () => {
    const now = new Date('2026-12-15T12:00:00');
    const next = new Date(duplicateStartsAt('2026-11-01T10:30:00', now));
    expect(next.getTime()).toBeGreaterThan(now.getTime());
    expect(next.getHours()).toBe(10);
    expect(next.getMinutes()).toBe(30);
  });
});
