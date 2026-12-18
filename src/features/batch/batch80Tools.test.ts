import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeBatch80AdminMetrics, summarizeHomeChallengeMonth,
  summarizeMeetupTopicTrend, summarizeMyFollowerMonth,
  summarizeParticipantFollowTrend,
} from './batch80Tools';

/**
 * Batch unit 80: launch checklist + admin launch panel
 * refreshed to PR #163, home my challenges this month,
 * explore meetup topic trend, participant follow trend,
 * my follower month. No migration.
 */

const NOW = new Date(2026, 11, 16, 12, 0, 0);
const day = (offset: number) =>
  new Date(NOW.getTime() + offset * 86_400_000).toISOString();
const dateOnly = (offset: number) => day(offset).slice(0, 10);

describe('batch80 launch refresh', () => {
  it('launch panel copy points at PR #163 with matching keys', () => {
    expect(en.batch21Tools.body).toContain('PR #198');
    expect(ko.batch21Tools.body).toContain('PR #198');
    expect(Object.keys(en.batch80Tools).sort())
      .toEqual(Object.keys(ko.batch80Tools).sort());
  });
});

describe('batch80 home challenge month', () => {
  it('counts joined overlapping challenges, excludes seed/unjoined', () => {
    const base = {
      title: 't', topic: 'run', joined: true, myCheckinCount: 3,
      myProgress: 50, myStreak: 2, checkedInToday: false,
      completedByMe: false,
    };
    const summary = summarizeHomeChallengeMonth({
      now: NOW,
      challenges: [
        { ...base, id: 'a', startsOn: dateOnly(-20),
          endsOn: dateOnly(10) },
        { ...base, id: 'b', startsOn: dateOnly(5),
          endsOn: dateOnly(40), myProgress: 0, myCheckinCount: 0 },
        { ...base, id: 'c', startsOn: dateOnly(-40),
          endsOn: dateOnly(-20) },
        { ...base, id: 'd', startsOn: dateOnly(-5),
          endsOn: dateOnly(5), seed: true },
        { ...base, id: 'e', startsOn: dateOnly(-5),
          endsOn: dateOnly(5), joined: false },
        { ...base, id: 'a', startsOn: dateOnly(-20),
          endsOn: dateOnly(10) },
      ],
    });
    expect(summary.challenges).toBe(2);
    expect(summary.active).toBe(1);
    expect(summary.starting).toBe(1);
    expect(summary.ending).toBe(1);
    expect(summary.openToday).toBe(1);
    expect(summary.averageProgress).toBe(25);
    expect(summary.totalCheckins).toBe(3);
    expect(summary.rows[0].id).toBe('a');
  });
});

describe('batch80 meetup topic trend', () => {
  it('compares next vs following 28 days, excludes sample/seed', () => {
    const base = {
      communityId: 'g1', title: 'm', priceKrw: 0, goingCount: 2,
    };
    const summary = summarizeMeetupTopicTrend({
      now: NOW,
      meetups: [
        { ...base, id: '1', topic: 'Run', startsAt: day(3) },
        { ...base, id: '2', topic: 'run', startsAt: day(40) },
        { ...base, id: '3', topic: 'cook', startsAt: day(10),
          priceKrw: 5000 },
        { ...base, id: '4', topic: '', startsAt: day(5) },
        { ...base, id: '5', topic: 'run', startsAt: day(2),
          seed: true },
        { ...base, id: '6', topic: 'run', startsAt: day(2),
          sample: true },
        { ...base, id: '7', topic: 'run', startsAt: day(70) },
        { ...base, id: '1', topic: 'run', startsAt: day(3) },
      ],
    });
    expect(summary.meetupsNext).toBe(3);
    expect(summary.meetupsFollowing).toBe(1);
    expect(summary.kinds).toBe(2);
    expect(summary.untopicedNext).toBe(1);
    const run = summary.rows.find((row) => row.topic === 'run');
    expect(run?.meetupsNext).toBe(1);
    expect(run?.meetupsFollowing).toBe(1);
    expect(run?.direction).toBe('flat');
    expect(run?.nextMeetupId).toBe('1');
  });
});

describe('batch80 participant follow trend', () => {
  it('only counts my links, recent vs prior, mutual recent', () => {
    const summary = summarizeParticipantFollowTrend({
      now: NOW,
      myUserId: 'me',
      participants: [
        { userId: 'me', displayName: 'Me', mine: true },
        { userId: 'a', displayName: 'A', checkinCount: 5 },
        { userId: 'b', displayName: 'B', checkinCount: 1 },
        { userId: 'c', displayName: 'C' },
      ],
      links: [
        { followerId: 'me', followedId: 'a', status: 'active',
          createdAt: day(-3) },
        { followerId: 'a', followedId: 'me', status: 'active',
          createdAt: day(-2) },
        { followerId: 'me', followedId: 'b', status: 'active',
          createdAt: day(-40) },
        { followerId: 'a', followedId: 'b', status: 'active',
          createdAt: day(-1) },
        { followerId: 'me', followedId: 'c', status: 'pending',
          createdAt: day(-1) },
        { followerId: 'me', followedId: 'a', status: 'active',
          createdAt: day(-3) },
      ],
    });
    expect(summary.participants).toBe(3);
    expect(summary.connected).toBe(2);
    expect(summary.linksRecent).toBe(2);
    expect(summary.linksPrior).toBe(1);
    expect(summary.followingRecent).toBe(1);
    expect(summary.followerRecent).toBe(1);
    expect(summary.mutualRecent).toBe(1);
    expect(summary.rows[0].userId).toBe('a');
    expect(summary.rows[0].relation).toBe('mutual');
    expect(summary.rows[0].newestLink).toBe('recent');
  });

  it('hides when links are unreadable', () => {
    const summary = summarizeParticipantFollowTrend({
      now: NOW, myUserId: 'me',
      participants: [{ userId: 'a', displayName: 'A' }],
      links: null,
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('batch80 my follower month', () => {
  it('counts this month vs last, pending and mutual', () => {
    const summary = summarizeMyFollowerMonth({
      now: NOW,
      followingIds: ['a'],
      followers: [
        { followerId: 'a', status: 'active',
          createdAt: new Date(2026, 11, 16, 9).toISOString() },
        { followerId: 'b', status: 'active',
          createdAt: new Date(2026, 11, 2, 9).toISOString() },
        { followerId: 'c', status: 'active',
          createdAt: new Date(2026, 10, 20, 9).toISOString() },
        { followerId: 'd', status: 'pending',
          createdAt: new Date(2026, 11, 3, 9).toISOString() },
        { followerId: 'e', status: 'active', createdAt: 'bad' },
        { followerId: 'a', status: 'active',
          createdAt: new Date(2026, 11, 16, 9).toISOString() },
      ],
    });
    expect(summary.total).toBe(4);
    expect(summary.newMonth).toBe(2);
    expect(summary.priorMonth).toBe(1);
    expect(summary.today).toBe(1);
    expect(summary.pending).toBe(1);
    expect(summary.mutual).toBe(1);
    expect(summary.mutualNewMonth).toBe(1);
    expect(summary.activeDays).toBe(2);
    expect(summary.unknownDates).toBe(1);
    expect(summary.direction).toBe('up');
  });

  it('hides when followers are unreadable', () => {
    expect(summarizeMyFollowerMonth({
      now: NOW, followers: null, followingIds: null,
    }).quiet).toBe(true);
  });
});

describe('batch80 admin metrics', () => {
  it('aggregates counts and keeps unknown inputs null', () => {
    const metrics = summarizeBatch80AdminMetrics({
      now: NOW,
      challenges: [
        { id: 'ch1', startsOn: dateOnly(-10), endsOn: dateOnly(10) },
        { id: 'ch2', startsOn: dateOnly(-10), endsOn: dateOnly(10),
          seed: true },
      ],
      checkins: [
        { id: 'k1', challengeId: 'ch1', userId: 'a',
          createdAt: day(-1) },
        { id: 'k2', challengeId: 'ch1', userId: 'b',
          createdAt: day(-2), reviewStatus: 'rejected' },
        { id: 'k3', challengeId: 'ch1', userId: 'a',
          createdAt: new Date(2026, 10, 20).toISOString() },
      ],
      meetups: [
        { id: 'm1', topic: 'run', startsAt: day(3) },
        { id: 'm2', topic: '', startsAt: day(3) },
        { id: 'm3', topic: 'cook', startsAt: day(40) },
      ],
      meetupTopicKnown: true,
      participants: [
        { challengeId: 'ch1', userId: 'a' },
        { challengeId: 'ch1', userId: 'b' },
        { challengeId: 'ch9', userId: 'c' },
      ],
      follows: [
        { followerId: 'a', followedId: 'b', status: 'active',
          createdAt: day(-3) },
        { followerId: 'a', followedId: 'c', status: 'active',
          createdAt: day(-3) },
        { followerId: 'b', followedId: 'a', status: 'active',
          createdAt: day(-40) },
        { followerId: 'd', followedId: 'a', status: 'pending',
          createdAt: day(-1) },
      ],
      followDateKnown: true,
    });
    expect(metrics.homeChallengeMonthChallenges).toBe(1);
    expect(metrics.homeChallengeMonthMembers).toBe(1);
    expect(metrics.homeChallengeMonthCheckins).toBe(1);
    expect(metrics.meetupTopicTrendNext28d).toBe(1);
    expect(metrics.meetupTopicTrendFollowing28d).toBe(1);
    expect(metrics.meetupTopicTrendKinds).toBe(2);
    expect(metrics.participantFollowTrendLinks28d).toBe(1);
    expect(metrics.participantFollowTrendPrior28d).toBe(1);
    expect(metrics.participantFollowTrendChallenges).toBe(1);
    expect(metrics.myFollowerMonthNew).toBe(2);
    expect(metrics.myFollowerMonthMembers).toBe(2);
    expect(metrics.myFollowerMonthPending).toBe(1);

    const unknown = summarizeBatch80AdminMetrics({
      now: NOW, challenges: null, checkins: null, meetups: null,
      meetupTopicKnown: false, participants: null, follows: null,
      followDateKnown: false,
    });
    expect(Object.values(unknown).every((v) => v === null)).toBe(true);
  });
});
