import { describe, expect, it } from 'vitest';
import {
  BATCH60_ADMIN_UNAVAILABLE, summarizeBatch60AdminMetrics,
  summarizeGroupMemberRegions, summarizeMyChallengeRecord,
  summarizeNewCommentHighlight, summarizeTodayMeetups,
} from './batch60Tools';
import { LAUNCH_GATES, summarizeLaunchReadiness } from './batch21Tools';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';

/**
 * Batch unit 60, six units, no migration: launch checklist
 * and admin launch panel refreshed to PR #143, feed
 * new-comment highlight, explore meetups starting today,
 * group member regions, my challenge record.
 */
const NOW = new Date(2026, 11, 16, 12, 0, 0); // Wed noon local
const iso = (dayOffset: number, hour = 18) => {
  const date = new Date(NOW);
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};
const dateKey = (dayOffset: number) => {
  const date = new Date(NOW);
  date.setDate(date.getDate() + dayOffset);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

describe('batch 60 launch refresh', () => {
  it('keeps native release pending and labels it in both locales', () => {
    const byId = new Map(LAUNCH_GATES.map((g) => [g.id, g.state]));
    expect(byId.get('nativeRelease')).toBe('pending');
    expect(byId.get('payment')).toBe('owner');
    expect(byId.get('socialLogin')).toBe('owner');
    for (const gate of summarizeLaunchReadiness().remaining) {
      expect(ko.batch21Tools.gates).toHaveProperty(gate.id);
      expect(en.batch21Tools.gates).toHaveProperty(gate.id);
    }
  });
});

describe('batch 60 new comment highlight', () => {
  const comments = [
    {
      id: 'c1', authorId: 'u1', displayName: 'A', parentId: null,
      body: 'short', createdAt: iso(-2),
      replies: [
        {
          id: 'r1', authorId: 'u2', displayName: 'B', parentId: 'c1',
          body: 'reply one', createdAt: iso(-1), replies: [],
        },
        {
          id: 'r2', authorId: 'u3', displayName: 'C', parentId: 'c1',
          body: 'reply two', createdAt: iso(0, 9), replies: [],
        },
      ],
    },
    {
      id: 'c2', authorId: 'u2', displayName: 'B', parentId: null,
      body: 'x'.repeat(60), createdAt: iso(-3), replies: [],
    },
  ];

  it('picks distinct newest, most-replied and detailed comments', () => {
    const summary = summarizeNewCommentHighlight({ comments, now: NOW });
    expect(summary.total).toBe(4);
    expect(summary.today).toBe(1);
    expect(summary.last7d).toBe(4);
    expect(summary.commenters7d).toBe(3);
    expect(summary.replies).toBe(2);
    expect(summary.rows.map((row) => row.kind)).toEqual(
      ['newest', 'replied', 'detailed']);
    expect(summary.rows[0].commentId).toBe('r2');
    expect(summary.rows[1].commentId).toBe('c1');
    expect(summary.rows[1].replies).toBe(2);
    expect(summary.rows[2].commentId).toBe('c2');
    expect(summary.quiet).toBe(false);
  });

  it('stays quiet with fewer than two comments', () => {
    expect(summarizeNewCommentHighlight({
      comments: [comments[1]], now: NOW,
    }).quiet).toBe(true);
  });
});

describe('batch 60 today meetups', () => {
  const meetup = (patch: Record<string, unknown>) => ({
    id: 'm1', title: 'Walk', startsAt: iso(0, 18), location: 'Park',
    topic: 'Walking', capacity: 10, priceKrw: 0, goingCount: 4,
    rsvpedByMe: false, mine: false, sample: false, ...patch,
  });

  it('counts only real meetups starting today, upcoming first', () => {
    const summary = summarizeTodayMeetups({
      now: NOW,
      meetups: [
        meetup({ id: 'late', startsAt: iso(0, 20), priceKrw: 5000 }),
        meetup({ id: 'soon', startsAt: iso(0, 15), goingCount: 10 }),
        meetup({ id: 'started', startsAt: iso(0, 9) }),
        meetup({ id: 'tomorrow', startsAt: iso(1, 10) }),
        meetup({ id: 'seed', seed: true }),
        meetup({ id: 'sample', sample: true }),
      ],
    });
    expect(summary.total).toBe(3);
    expect(summary.upcoming).toBe(2);
    expect(summary.started).toBe(1);
    expect(summary.free).toBe(2);
    expect(summary.full).toBe(1);
    expect(summary.rows.map((row) => row.id)).toEqual(['soon', 'late']);
    expect(summary.rows[0].seatsLeft).toBe(0);
    expect(summary.rows[1].seatsLeft).toBe(6);
  });
});

describe('batch 60 group member regions', () => {
  it('groups public cities and keeps private or empty unknown', () => {
    const summary = summarizeGroupMemberRegions({
      members: [
        { userId: 'u1', status: 'active', mine: true, city: 'Seoul', visibility: 'public' },
        { userId: 'u2', status: 'active', city: 'Seoul', visibility: 'public' },
        { userId: 'u3', status: 'active', city: 'Busan', visibility: 'followers' },
        { userId: 'u4', status: 'active', city: 'Jeju', visibility: 'private' },
        { userId: 'u5', status: 'active', city: '', visibility: 'public' },
        { userId: 'u6', status: 'pending', city: 'Seoul', visibility: 'public' },
        { userId: 'u2', status: 'active', city: 'Seoul', visibility: 'public' },
      ],
    });
    expect(summary.known).toBe(3);
    expect(summary.unknown).toBe(2);
    expect(summary.kinds).toBe(2);
    expect(summary.rows[0]).toEqual(
      { region: 'Seoul', members: 2, sharePercent: 67 });
    expect(summary.sameRegionPairs).toBe(1);
    expect(summary.myRegion).toBe('Seoul');
    expect(summary.myRegionMembers).toBe(2);
  });
});

describe('batch 60 my challenge record', () => {
  const checkin = (offset: number, patch: Record<string, unknown> = {}) => ({
    checkinDate: dateKey(offset), body: 'done today ok',
    hasPhoto: false, mine: true, reviewStatus: 'approved', ...patch,
  });

  it('counts streaks, gaps, photos and the next milestone', () => {
    const summary = summarizeMyChallengeRecord({
      now: NOW,
      checkins: [
        checkin(-9), checkin(-8, { hasPhoto: true }), checkin(-2),
        checkin(-1), checkin(0, { hasPhoto: true }),
        checkin(0), // duplicate day counts once
        checkin(-5, { reviewStatus: 'rejected' }),
        checkin(-4, { mine: false }),
      ],
    });
    expect(summary.total).toBe(5);
    expect(summary.currentStreak).toBe(3);
    expect(summary.longestStreak).toBe(3);
    expect(summary.longestGapDays).toBe(5);
    expect(summary.photoCount).toBe(2);
    expect(summary.last7d).toBe(3);
    expect(summary.nextMilestone).toBe(7);
    expect(summary.milestoneRemaining).toBe(2);
    expect(summary.quiet).toBe(false);
  });
});

describe('batch 60 admin metrics', () => {
  it('aggregates counts and keeps unknown columns null', () => {
    const metrics = summarizeBatch60AdminMetrics({
      now: NOW,
      comments: [
        { userId: 'u1', parentId: null, createdAt: iso(-1) },
        { userId: 'u2', parentId: 'c1', createdAt: iso(0, 9) },
        { userId: 'u1', parentId: null, createdAt: iso(-20) },
      ],
      commentParentKnown: true,
      events: [
        { id: 'e1', startsAt: iso(0, 18), priceKrw: 0 },
        { id: 'e2', startsAt: iso(0, 20), priceKrw: 5000 },
        { id: 'e3', startsAt: iso(1, 10), priceKrw: 0 },
        { id: 'e4', startsAt: iso(0, 19), priceKrw: 0, seed: true },
      ],
      eventPriceKnown: true,
      rsvps: [
        { eventId: 'e1', userId: 'u1', status: 'going' },
        { eventId: 'e1', userId: 'u2', status: 'going' },
        { eventId: 'e2', userId: 'u1', status: 'waitlist' },
      ],
      members: [
        { communityId: 'g1', userId: 'u1', status: 'active' },
        { communityId: 'g1', userId: 'u2', status: 'active' },
        { communityId: 'g2', userId: 'u3', status: 'active' },
      ],
      profiles: [
        { id: 'u1', city: 'Seoul', visibility: 'public' },
        { id: 'u2', city: 'Seoul', visibility: 'public' },
        { id: 'u3', city: 'Jeju', visibility: 'private' },
      ],
      profileRegionKnown: true,
      checkins: [
        { userId: 'u1', checkinDate: dateKey(-1), hasPhoto: true, reviewStatus: 'approved' },
        { userId: 'u2', checkinDate: dateKey(-2), hasPhoto: false, reviewStatus: 'rejected' },
        { userId: 'u1', checkinDate: dateKey(-40), hasPhoto: true, reviewStatus: 'approved' },
      ],
      checkinDetailKnown: true,
    });
    expect(metrics.commentHighlightComments7d).toBe(2);
    expect(metrics.commentHighlightCommenters7d).toBe(2);
    expect(metrics.commentHighlightReplies7d).toBe(1);
    expect(metrics.todayMeetupsToday).toBe(2);
    expect(metrics.todayMeetupsGoing).toBe(2);
    expect(metrics.todayMeetupsFree).toBe(1);
    expect(metrics.groupRegionMembersKnown).toBe(2);
    expect(metrics.groupRegionKinds).toBe(1);
    expect(metrics.groupRegionGroups).toBe(1);
    expect(metrics.myRecordCheckins30d).toBe(1);
    expect(metrics.myRecordPhoto30d).toBe(1);
    expect(metrics.myRecordMembers30d).toBe(1);
  });

  it('returns nulls, not fake zeros, when inputs are unreadable', () => {
    const metrics = summarizeBatch60AdminMetrics({
      now: NOW,
      comments: null, commentParentKnown: false,
      events: null, eventPriceKnown: false,
      rsvps: null, members: null, profiles: null,
      profileRegionKnown: false,
      checkins: null, checkinDetailKnown: false,
    });
    expect(metrics).toEqual(BATCH60_ADMIN_UNAVAILABLE);
  });
});
