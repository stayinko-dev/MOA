import { describe, expect, it } from 'vitest';
import {
  HOME_SECTIONS, isDefaultHomeLayout, moveHomeSection, parseHomeLayout,
  scheduleSummary, serializeHomeLayout, todayPick, toggleHomeSection,
  visibleHomeSections,
} from './homeTools';
import type { Meetup } from '../meetups/meetupsApi';
import type { Challenge } from '../challenges/challengesApi';

const meetup = (patch: Partial<Meetup>): Meetup => ({
  id: 'm', communityId: 'c', communityName: 'C', topic: 'Running', title: 'T',
  description: '', startsAt: '2026-12-16T10:00:00.000Z', timezone: 'Asia/Seoul',
  location: 'Seoul', capacity: null, priceKrw: 0, goingCount: 0,
  waitlistCount: 0, waitlistedByMe: false, rsvpedByMe: false,
  mine: false, member: true, joinPolicy: 'open', visibility: 'public',
  coverUrl: null, myRole: null, myStatus: null, past: false, sample: false,
  ...patch,
});

const challenge = (patch: Partial<Challenge>): Challenge => ({
  id: 'c', createdBy: 'u', title: 'T', description: '', topic: 'Running',
  dailyGoal: '', coverUrl: null, startsOn: '2026-12-15', endsOn: '2026-12-28',
  totalDays: 14, phase: 'active', participantCount: 0, joined: false,
  mine: false, myCheckinCount: 0, myProgress: 0, myStreak: 0,
  checkedInToday: false, completedByMe: false, ...patch,
});

const now = new Date('2026-12-15T09:00:00.000Z');

describe('home layout', () => {
  it('defaults and sanitizes stored layouts', () => {
    expect(parseHomeLayout(null).order).toEqual(HOME_SECTIONS);
    // Simplified home: only today, schedule and meetups show by
    // default; the rest stay reachable through customize.
    expect(visibleHomeSections(parseHomeLayout(null)))
      .toEqual(['today', 'schedule', 'meetups']);
    expect(parseHomeLayout('not json').order).toEqual(HOME_SECTIONS);
    const parsed = parseHomeLayout(JSON.stringify({
      order: ['news', 'bogus', 'news', 'today'],
      hidden: ['meetups', 'bogus'],
    }));
    expect(parsed.order.slice(0, 2)).toEqual(['news', 'today']);
    expect(parsed.order).toHaveLength(HOME_SECTIONS.length);
    expect(parsed.hidden).toEqual(['meetups']);
    expect(visibleHomeSections(parsed)).not.toContain('meetups');
  });

  it('moves, hides, and never hides everything', () => {
    const base = parseHomeLayout(null);
    expect(isDefaultHomeLayout(base)).toBe(true);
    const moved = moveHomeSection(base, 'news', -1);
    expect(moved.order[moved.order.length - 2]).toBe('news');
    expect(moveHomeSection(base, 'today', -1)).toBe(base);
    let layout = base;
    for (const id of visibleHomeSections(base)) {
      layout = toggleHomeSection(layout, id);
    }
    expect(visibleHomeSections(layout)).toHaveLength(1);
    const restored = toggleHomeSection(layout, layout.hidden[0]);
    expect(visibleHomeSections(restored)).toHaveLength(2);
    expect(parseHomeLayout(serializeHomeLayout(moved)).order).toEqual(moved.order);
  });
});

describe('today pick', () => {
  it('picks only signal-backed, near, real rows', () => {
    const pick = todayPick([
      meetup({ id: 'far', startsAt: '2026-12-25T10:00:00.000Z' }),
      meetup({ id: 'seed', seed: true }),
      meetup({ id: 'no-signal', topic: 'Movies', location: 'Busan' }),
      meetup({ id: 'good' }),
    ], [
      challenge({ id: 'joined', joined: true }),
      challenge({ id: 'good-c', participantCount: 5 }),
    ], ['Running'], 'Seoul', now);
    expect(pick.meetup?.item.id).toBe('good');
    expect(pick.meetup?.reasons.length).toBeGreaterThan(0);
    expect(pick.challenge?.item.id).toBe('good-c');
  });

  it('stays empty without a real signal', () => {
    const pick = todayPick(
      [meetup({ topic: 'Movies', location: 'Busan' })],
      [challenge({ topic: 'Movies' })],
      ['Running'], 'Seoul', now,
    );
    expect(pick).toEqual({ meetup: null, challenge: null });
  });
});

describe('schedule summary', () => {
  it('summarizes my week, pending check-ins, and unread counts', () => {
    const summary = scheduleSummary([
      meetup({ id: 'later', rsvpedByMe: true, startsAt: '2026-12-20T10:00:00.000Z' }),
      meetup({ id: 'next', mine: true, startsAt: '2026-12-16T10:00:00.000Z' }),
      meetup({ id: 'sample', sample: true, rsvpedByMe: true }),
      meetup({ id: 'not-mine' }),
    ], [
      challenge({ id: 'pending', joined: true }),
      challenge({ id: 'done', joined: true, checkedInToday: true }),
    ], 2, 1, now);
    expect(summary.nextMeetup?.id).toBe('next');
    expect(summary.meetupsThisWeek).toBe(2);
    expect(summary.checkinsPending).toBe(1);
    expect(summary.quiet).toBe(false);
  });

  it('is quiet with nothing to act on', () => {
    expect(scheduleSummary([], [], 0, 0, now).quiet).toBe(true);
  });
});
