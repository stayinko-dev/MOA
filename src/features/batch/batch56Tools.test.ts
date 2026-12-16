import { describe, expect, it } from 'vitest';
import {
  BATCH56_ADMIN_UNAVAILABLE, parseSeenMeetupIds,
  serializeSeenMeetupIds, summarizeAttendeeCommonRegions,
  summarizeBatch56AdminMetrics, summarizeChallengeRankingBoost,
  summarizeClosingSoonMeetups, summarizeGroupNewMeetups,
  summarizeMyCommentActivity, summarizeRecommendedGroups,
} from './batch56Tools';

const NOW = new Date('2026-12-16T12:00:00+09:00');
const iso = (daysFromNow: number, hours = 0) => new Date(
  NOW.getTime() + daysFromNow * 86_400_000 + hours * 3_600_000,
).toISOString();

describe('summarizeRecommendedGroups', () => {
  const group = (over: Record<string, unknown>) => ({
    id: 'g', name: 'Group', topic: 'Books', memberCount: 5,
    upcomingCount: 0, nextStartsAt: null, joinPolicy: 'approval',
    member: false, mine: false, ...over,
  });

  it('ranks by interest and upcoming, excludes joined/sample/archived', () => {
    const summary = summarizeRecommendedGroups({
      groups: [
        group({ id: 'a', name: 'Readers', upcomingCount: 2, joinPolicy: 'open' }),
        group({ id: 'b', name: 'Runners', topic: 'Running', upcomingCount: 3 }),
        group({ id: 'c', name: 'Joined', member: true }),
        group({ id: 'd', name: 'Sample', sample: true }),
        group({ id: 'e', name: 'Old', status: 'archived' }),
        group({ id: 'f', name: 'Quiet', topic: 'Cooking' }),
      ],
      interests: ['Books'],
      now: NOW,
    });
    expect(summary.candidates).toBe(3);
    expect(summary.rows.map((row) => row.id)).toEqual(['a', 'b']);
    expect(summary.rows[0].reasons).toContain('interest');
    expect(summary.interestMatches).toBe(1);
    expect(summary.withUpcoming).toBe(2);
    expect(summary.openJoin).toBe(1);
  });

  it('marks new and active groups, quiet without reasons', () => {
    const summary = summarizeRecommendedGroups({
      groups: [group({
        id: 'n', memberCount: 20, createdAt: iso(-3),
      })],
      interests: [],
      now: NOW,
    });
    expect(summary.rows[0].reasons).toEqual(['new', 'active']);
    expect(summary.newGroups30d).toBe(1);
    expect(summarizeRecommendedGroups({
      groups: [], interests: [], now: NOW,
    }).quiet).toBe(true);
  });
});

describe('summarizeClosingSoonMeetups', () => {
  const meetup = (over: Record<string, unknown>) => ({
    id: 'm', title: 'Meetup', topic: 'Books', communityName: 'Readers',
    startsAt: iso(3), capacity: 10, goingCount: 2, waitlistCount: 0,
    priceKrw: 0, rsvpedByMe: false, mine: false, past: false, ...over,
  });

  it('keeps nearly full, waitlisted and soon meetups only', () => {
    const summary = summarizeClosingSoonMeetups({
      meetups: [
        meetup({ id: 'near', goingCount: 9 }),
        meetup({ id: 'wait', goingCount: 10, waitlistCount: 2 }),
        meetup({ id: 'soon', startsAt: iso(1), capacity: null }),
        meetup({ id: 'calm' }),
        meetup({ id: 'far', startsAt: iso(10), goingCount: 10 }),
        meetup({ id: 'sample', sample: true, goingCount: 10 }),
      ],
      now: NOW,
    });
    expect(summary.closing).toBe(3);
    expect(summary.rows[0].id).toBe('wait');
    expect(summary.rows[0].seatsLeft).toBe(0);
    expect(summary.nearFull).toBe(2);
    expect(summary.waitlisted).toBe(1);
    expect(summary.starting48h).toBe(1);
    expect(summary.free).toBe(3);
  });

  it('fill percent can trigger seats reason', () => {
    const summary = summarizeClosingSoonMeetups({
      meetups: [meetup({ capacity: 20, goingCount: 17 })],
      now: NOW,
    });
    expect(summary.rows[0].reasons).toContain('seats');
    expect(summary.rows[0].fillPercent).toBe(85);
    expect(summary.rows[0].seatsLeft).toBe(3);
  });
});

describe('summarizeAttendeeCommonRegions', () => {
  it('counts shared regions, pairs and my region, dedupes', () => {
    const summary = summarizeAttendeeCommonRegions({
      attendees: [
        { userId: '1', displayName: 'Ana', city: 'Seoul' },
        { userId: '2', displayName: 'Ben', city: 'Seoul' },
        { userId: '3', displayName: 'Cho', city: 'Busan' },
        { userId: '4', displayName: 'Dan', city: '' },
        { userId: '1', displayName: 'Ana', city: 'Seoul' },
      ],
      myCity: 'Seoul',
    });
    expect(summary.attendees).toBe(4);
    expect(summary.knownCity).toBe(3);
    expect(summary.unknownCity).toBe(1);
    expect(summary.sharedRegionMembers).toBe(2);
    expect(summary.sharedPairs).toBe(1);
    expect(summary.sameAsMe).toBe(2);
    expect(summary.topCity).toBe('Seoul');
    expect(summary.rows[0].mine).toBe(true);
    expect(summary.rows[0].sharePercent).toBe(67);
  });

  it('quiet when no city is known', () => {
    expect(summarizeAttendeeCommonRegions({
      attendees: [{ userId: '1', displayName: 'Ana', city: ' ' }],
      myCity: '',
    }).quiet).toBe(true);
  });
});

describe('summarizeGroupNewMeetups', () => {
  const meetup = (over: Record<string, unknown>) => ({
    id: 'm', title: 'Meetup', startsAt: iso(2), location: 'Cafe',
    goingCount: 3, capacity: 10, rsvpedByMe: false, mine: false,
    past: false, ...over,
  });

  it('first visit is baseline only, nothing is new', () => {
    const summary = summarizeGroupNewMeetups({
      meetups: [meetup({})], seenIds: null, now: NOW,
    });
    expect(summary.baselineReady).toBe(false);
    expect(summary.newCount).toBe(0);
    expect(summary.upcoming).toBe(1);
  });

  it('marks unseen upcoming meetups new, new first', () => {
    const summary = summarizeGroupNewMeetups({
      meetups: [
        meetup({ id: 'old', startsAt: iso(1) }),
        meetup({ id: 'fresh', startsAt: iso(5), rsvpedByMe: true }),
        meetup({ id: 'past', startsAt: iso(-1), past: true }),
      ],
      seenIds: ['old'],
      now: NOW,
    });
    expect(summary.newCount).toBe(1);
    expect(summary.rows[0].id).toBe('fresh');
    expect(summary.thisWeek).toBe(2);
    expect(summary.rsvped).toBe(1);
  });

  it('seen ids round-trip and cap', () => {
    expect(parseSeenMeetupIds(null)).toBeNull();
    expect(parseSeenMeetupIds('not json')).toBeNull();
    expect(parseSeenMeetupIds(serializeSeenMeetupIds(['a', 'a', 'b'])))
      .toEqual(['a', 'b']);
  });
});

describe('summarizeChallengeRankingBoost', () => {
  const participant = (over: Record<string, unknown>) => ({
    userId: 'u', displayName: 'User', checkinCount: 0, progress: 0,
    streak: 0, completed: false, mine: false, ...over,
  });

  it('competition ranks with ties and gap to next rank', () => {
    const summary = summarizeChallengeRankingBoost({
      participants: [
        participant({ userId: 'a', displayName: 'Ana', checkinCount: 10, progress: 100, completed: true, streak: 5 }),
        participant({ userId: 'b', displayName: 'Ben', checkinCount: 10, progress: 100, completed: true }),
        participant({ userId: 'me', displayName: 'Me', checkinCount: 7, progress: 70, mine: true, streak: 3 }),
        participant({ userId: 'd', displayName: 'Dan' }),
      ],
    });
    expect(summary.rows.map((row) => row.rank)).toEqual([1, 1, 3, 4]);
    expect(summary.tiedAtTop).toBe(2);
    expect(summary.completed).toBe(2);
    expect(summary.notStarted).toBe(1);
    expect(summary.myRank).toBe(3);
    expect(summary.gapToNextRank).toBe(3);
    expect(summary.longestStreak).toBe(5);
    expect(summary.averageProgress).toBe(68);
  });

  it('no gap when I am first or absent', () => {
    const first = summarizeChallengeRankingBoost({
      participants: [participant({ checkinCount: 3, mine: true })],
    });
    expect(first.gapToNextRank).toBeNull();
    expect(summarizeChallengeRankingBoost({ participants: [] }).quiet)
      .toBe(true);
  });
});

describe('summarizeMyCommentActivity', () => {
  it('counts weeks, replies, posts, active days and streak', () => {
    const summary = summarizeMyCommentActivity({
      comments: [
        { postId: 'p1', parentId: null, body: 'hello there', createdAt: iso(0, -1) },
        { postId: 'p1', parentId: 'c1', body: 'reply', createdAt: iso(-1) },
        { postId: 'p2', parentId: null, body: 'nice post!', createdAt: iso(-2) },
        { postId: 'p3', parentId: null, body: 'old', createdAt: iso(-10) },
        { postId: 'p4', parentId: null, body: 'future', createdAt: iso(1) },
      ],
      now: NOW,
    });
    expect(summary.total).toBe(4);
    expect(summary.comments7d).toBe(3);
    expect(summary.commentsPrev7d).toBe(1);
    expect(summary.replies).toBe(1);
    expect(summary.replyPercent).toBe(25);
    expect(summary.postsTouched).toBe(3);
    expect(summary.mostOnOnePost).toBe(2);
    expect(summary.activeDays30d).toBe(4);
    expect(summary.longestStreakDays).toBe(3);
  });
});

describe('summarizeBatch56AdminMetrics', () => {
  it('aggregates counts only across the six units', () => {
    const metrics = summarizeBatch56AdminMetrics({
      communities: [
        { id: 'g1', status: 'active', joinPolicy: 'open' },
        { id: 'g2', status: 'archived', joinPolicy: 'open' },
        { id: 'g3', status: 'active', joinPolicy: 'approval', seed: true },
      ],
      events: [
        { id: 'e1', communityId: 'g1', startsAt: iso(2), capacity: 10, location: 'Seoul cafe', createdAt: iso(-1) },
        { id: 'e2', communityId: 'g1', startsAt: iso(20), capacity: null, location: null, createdAt: iso(-20) },
      ],
      eventDetailKnown: true,
      rsvps: [
        { eventId: 'e1', userId: 'u1', status: 'going' },
        { eventId: 'e1', userId: 'u2', status: 'going' },
        { eventId: 'e1', userId: 'u3', status: 'waitlisted' },
      ],
      profiles: [
        { id: 'u1', city: 'Seoul' },
        { id: 'u2', city: '' },
      ],
      challenges: [
        { id: 'c1', startsOn: '2026-12-10', endsOn: '2026-12-20' },
        { id: 'c2', startsOn: '2026-11-01', endsOn: '2026-11-10' },
      ],
      participants: [
        { challengeId: 'c1', userId: 'u1' },
        { challengeId: 'c2', userId: 'u1' },
      ],
      checkins: [
        { challengeId: 'c1', userId: 'u1', createdAt: '2026-12-15' },
        { challengeId: 'c2', userId: 'u1', createdAt: '2026-12-15' },
      ],
      comments: [
        { userId: 'u1', parentId: null, createdAt: iso(-1) },
        { userId: 'u1', parentId: 'x', createdAt: iso(-2) },
        { userId: 'u2', parentId: null, createdAt: iso(-20) },
      ],
      now: NOW,
    });
    expect(metrics.recGroupsActive).toBe(1);
    expect(metrics.recGroupsWithUpcoming).toBe(1);
    expect(metrics.recGroupsOpenJoin).toBe(1);
    expect(metrics.closingMeetups7d).toBe(1);
    expect(metrics.closingMeetupsWaitlisted).toBe(1);
    expect(metrics.regionMeetupsUpcoming).toBe(1);
    expect(metrics.regionAttendeesUpcoming).toBe(2);
    expect(metrics.regionCitiesKnown).toBe(1);
    expect(metrics.groupNewMeetups7d).toBe(1);
    expect(metrics.groupNewMeetupGroups7d).toBe(1);
    expect(metrics.groupNewMeetupGoing).toBe(2);
    expect(metrics.rankingChallengesActive).toBe(1);
    expect(metrics.rankingParticipantsActive).toBe(1);
    expect(metrics.rankingCheckins7d).toBe(1);
    expect(metrics.commentActivity7d).toBe(2);
    expect(metrics.commentAuthors7d).toBe(1);
    expect(metrics.commentReplies7d).toBe(1);
  });

  it('null inputs stay null, detail-dependent metrics too', () => {
    const metrics = summarizeBatch56AdminMetrics({
      communities: null, events: null, eventDetailKnown: false,
      rsvps: null, profiles: null, challenges: null,
      participants: null, checkins: null, comments: null,
      now: NOW,
    });
    expect(metrics).toEqual(BATCH56_ADMIN_UNAVAILABLE);

    const partial = summarizeBatch56AdminMetrics({
      communities: [{ id: 'g1', status: 'active', joinPolicy: null }],
      events: [{
        id: 'e1', communityId: 'g1', startsAt: iso(2),
        capacity: null, location: null, createdAt: null,
      }],
      eventDetailKnown: false,
      rsvps: [],
      profiles: null, challenges: null, participants: null,
      checkins: null, comments: null,
      now: NOW,
    });
    expect(partial.recGroupsActive).toBe(1);
    expect(partial.recGroupsOpenJoin).toBeNull();
    expect(partial.closingMeetupsNearFull).toBeNull();
    expect(partial.regionMeetupsUpcoming).toBeNull();
    expect(partial.groupNewMeetups7d).toBeNull();
  });
});
