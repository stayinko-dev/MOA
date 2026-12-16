import { describe, expect, it } from 'vitest';
import {
  rulesAckKey, summarizeAttendeeReviewTrust,
  summarizeBatch55AdminMetrics, summarizeComposePhotoGuide,
  summarizeFollowerActivitySummary, summarizePhotoPostCollection,
  summarizeRulesConsent, summarizeWeeklyChallenges,
} from './batch55Tools';

const NOW = new Date('2026-12-16T12:00:00+09:00');
const day = (offset: number) => new Date(
  NOW.getTime() + offset * 86_400_000).toISOString();

describe('batch55 photo post collection', () => {
  it('counts photo posts, share, topics and ranks by reactions', () => {
    const summary = summarizePhotoPostCollection({
      now: NOW,
      posts: [
        { id: 'a', authorId: 'u1', displayName: 'Mina', username: 'mina', body: 'Sunset\nmore', createdAt: day(-1), likeCount: 5, commentCount: 2, topics: ['Photography', 'Travel'], imageCount: 3, mine: false },
        { id: 'b', authorId: 'u2', displayName: 'Jae', username: 'jae', body: 'Run', createdAt: day(-10), likeCount: 1, commentCount: 0, topics: ['Running'], imageCount: 1, mine: true },
        { id: 'c', authorId: 'u3', displayName: 'Sora', username: 'sora', body: 'Text only', createdAt: day(-1), likeCount: 9, commentCount: 9, topics: ['Books'], imageCount: 0, mine: false },
        { id: 'd', authorId: 'u4', displayName: 'Sample', username: 's', body: 'Sample', createdAt: day(-1), likeCount: 99, commentCount: 0, topics: ['Travel'], imageCount: 2, mine: false, sample: true },
        { id: 'e', authorId: 'u1', displayName: 'Mina', username: 'mina', body: 'Later', createdAt: day(-1), likeCount: 0, commentCount: 0, topics: [], imageCount: 1, mine: false, scheduledAt: day(2) },
      ],
    });
    expect(summary.photoPosts).toBe(2);
    expect(summary.sharePercent).toBe(67);
    expect(summary.photosTotal).toBe(4);
    expect(summary.authors).toBe(2);
    expect(summary.recent7d).toBe(1);
    expect(summary.multiPhotoPosts).toBe(1);
    expect(summary.rows[0]).toMatchObject({ id: 'a', snippet: 'Sunset', reactions: 7 });
    expect(summary.topTopics[0].count).toBe(1);
    expect(summary.quiet).toBe(false);
  });

  it('is quiet without photo posts', () => {
    expect(summarizePhotoPostCollection({ now: NOW, posts: [] }).quiet)
      .toBe(true);
  });
});

describe('batch55 weekly challenges', () => {
  it('buckets starting, ending and active inside seven days', () => {
    const summary = summarizeWeeklyChallenges({
      today: '2026-12-16',
      challenges: [
        { id: 'a', title: 'Starts soon', topic: 'Books', startsOn: '2026-12-18', endsOn: '2026-12-31', totalDays: 14, participantCount: 5, joined: false, mine: false },
        { id: 'b', title: 'Ending', topic: 'Running', startsOn: '2026-12-01', endsOn: '2026-12-20', totalDays: 20, participantCount: 9, joined: true, mine: false },
        { id: 'c', title: 'Long run', topic: 'Cooking', startsOn: '2026-12-10', endsOn: '2027-01-20', totalDays: 42, participantCount: 3, joined: false, mine: true },
        { id: 'd', title: 'Far', topic: 'Books', startsOn: '2026-12-30', endsOn: '2027-01-10', totalDays: 12, participantCount: 1, joined: false, mine: false },
        { id: 'e', title: 'Seed', topic: 'Books', startsOn: '2026-12-17', endsOn: '2026-12-24', totalDays: 8, participantCount: 99, joined: false, mine: false, seed: true },
        { id: 'f', title: 'Past', topic: 'Books', startsOn: '2026-11-01', endsOn: '2026-12-01', totalDays: 31, participantCount: 2, joined: false, mine: false },
      ],
    });
    expect(summary.overlapping).toBe(3);
    expect(summary.starting7d).toBe(1);
    expect(summary.ending7d).toBe(1);
    expect(summary.activeNow).toBe(2);
    expect(summary.joined).toBe(2);
    expect(summary.participantsTotal).toBe(17);
    expect(summary.rows.map((row) => row.id)).toEqual(['a', 'b', 'c']);
    expect(summary.rows[0]).toMatchObject({ kind: 'starting', startsInDays: 2 });
  });
});

describe('batch55 attendee review trust', () => {
  it('matches reviewers to the going list and levels trust', () => {
    const reviews = Array.from({ length: 6 }, (_, index) => ({
      userId: `u${index + 1}`,
      rating: index === 0 ? 3 : 5,
      body: index < 4 ? 'Great time' : '',
      createdAt: day(-index),
    }));
    reviews.push({
      userId: 'outsider', rating: 4, body: 'Heard good things',
      createdAt: day(-2),
    });
    const summary = summarizeAttendeeReviewTrust({
      now: NOW,
      reviews,
      attendeeIds: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7', 'u8'],
    });
    expect(summary.reviews).toBe(7);
    expect(summary.attendeeReviewers).toBe(6);
    expect(summary.coveragePercent).toBe(75);
    expect(summary.unmatchedReviews).toBe(1);
    expect(summary.ratingSpread).toBe(2);
    expect(summary.level).toBe('strong');
  });

  it('stays early with a single review and quiet with none', () => {
    const one = summarizeAttendeeReviewTrust({
      now: NOW,
      reviews: [{ userId: 'u1', rating: 5, body: '', createdAt: day(-1) }],
      attendeeIds: ['u1', 'u2', 'u3', 'u4'],
    });
    expect(one.level).toBe('early');
    expect(summarizeAttendeeReviewTrust({
      now: NOW, reviews: [], attendeeIds: [],
    }).quiet).toBe(true);
  });
});

describe('batch55 rules consent', () => {
  const announcements = [
    { body: 'Old rules\n1. Be kind\n#MOARules', createdAt: day(-30) },
    { body: 'Group rules\n1. Be kind\n2. No spam\n#MOARules', createdAt: day(-3) },
    { body: 'Picnic on Saturday', createdAt: day(-1) },
  ];

  it('is pending, acked, then updated when rules are reposted', () => {
    const pending = summarizeRulesConsent({
      announcements, ackedPostedAt: null, now: NOW,
    });
    expect(pending).toMatchObject({ state: 'pending', lineCount: 2, ageDays: 3 });
    expect(summarizeRulesConsent({
      announcements, ackedPostedAt: pending.postedAt, now: NOW,
    }).state).toBe('acked');
    expect(summarizeRulesConsent({
      announcements, ackedPostedAt: day(-30), now: NOW,
    }).state).toBe('updated');
    expect(rulesAckKey('g1')).toBe('moa:rules-ack:g1');
  });

  it('reports no rules honestly', () => {
    expect(summarizeRulesConsent({
      announcements: [], ackedPostedAt: null, now: NOW,
    }).state).toBe('noRules');
    expect(summarizeRulesConsent({
      announcements: null, ackedPostedAt: null, now: NOW,
    }).state).toBe('noRules');
  });
});

describe('batch55 follower activity summary', () => {
  it('counts new, mutual, pending and weekly follower posts', () => {
    const summary = summarizeFollowerActivitySummary({
      now: NOW,
      myUserId: 'me',
      followers: [
        { userId: 'u1', createdAt: day(-2), status: 'active' },
        { userId: 'u2', createdAt: day(-20), status: 'active' },
        { userId: 'u3', createdAt: day(-60), status: 'active' },
        { userId: 'u4', createdAt: day(-1), status: 'pending' },
      ],
      followingIds: ['u1', 'u9'],
      posts: [
        { authorId: 'u1', displayName: 'Mina', username: 'mina', createdAt: day(-1), likeCount: 3, commentCount: 1, topics: ['Books'] },
        { authorId: 'u1', displayName: 'Mina', username: 'mina', createdAt: day(-3), likeCount: 0, commentCount: 0, topics: ['Books', 'Cafes'] },
        { authorId: 'u2', displayName: 'Jae', username: 'jae', createdAt: day(-10), likeCount: 2, commentCount: 0, topics: ['Running'] },
        { authorId: 'u9', displayName: 'Other', username: 'other', createdAt: day(-1), likeCount: 9, commentCount: 0, topics: [] },
        { authorId: 'u3', displayName: 'Sora', username: 'sora', createdAt: day(-1), likeCount: 9, commentCount: 0, topics: [], sample: true },
      ],
    });
    expect(summary.followers).toBe(3);
    expect(summary.newFollowers7d).toBe(1);
    expect(summary.newFollowers30d).toBe(2);
    expect(summary.pendingRequests).toBe(1);
    expect(summary.mutual).toBe(1);
    expect(summary.mutualPercent).toBe(33);
    expect(summary.followerPosts7d).toBe(2);
    expect(summary.followerPostsPrev7d).toBe(1);
    expect(summary.activeFollowers7d).toBe(1);
    expect(summary.quietFollowers).toBe(2);
    expect(summary.rows[0]).toMatchObject({ userId: 'u1', posts7d: 2, mutual: true });
    expect(summary.topTopics[0]).toEqual({ topic: 'Books', count: 2 });
  });
});

describe('batch55 compose photo guide', () => {
  it('scores the checklist and flags mixed crops', () => {
    const guide = summarizeComposePhotoGuide({
      photos: [
        { sizeBytes: 2 * 1024 * 1024, rotation: 0, crop: 'square' },
        { sizeBytes: 1024 * 1024, rotation: 1, crop: 'original' },
      ],
      draftLength: 30,
      topicCount: 1,
      hasLocation: false,
      maxPhotos: 4,
    });
    expect(guide.count).toBe(2);
    expect(guide.remaining).toBe(2);
    expect(guide.totalSizeMb).toBe(3);
    expect(guide.editedCount).toBe(2);
    expect(guide.mixedCrops).toBe(true);
    expect(guide.scorePercent).toBe(80);
    expect(guide.level).toBe('ready');
    expect(guide.checks.find((check) => check.key === 'location')?.done)
      .toBe(false);
  });

  it('is none with no photos', () => {
    const guide = summarizeComposePhotoGuide({
      photos: [], draftLength: 100, topicCount: 2,
      hasLocation: true, maxPhotos: 4,
    });
    expect(guide.level).toBe('none');
    expect(guide.scorePercent).toBe(0);
  });
});

describe('batch55 admin metrics', () => {
  it('aggregates counts only across the six units', () => {
    const metrics = summarizeBatch55AdminMetrics({
      now: NOW,
      posts: [
        { id: 'p1', userId: 'u1', createdAt: day(-1) },
        { id: 'p2', userId: 'u2', createdAt: day(-2) },
      ],
      media: [
        { postId: 'p1', userId: 'u1', mediaType: 'image', createdAt: day(-1) },
        { postId: 'p1', userId: 'u1', mediaType: 'image', createdAt: day(-1) },
        { postId: 'p2', userId: 'u2', mediaType: 'video', createdAt: day(-2) },
        { postId: 'p3', userId: 'u3', mediaType: 'image', createdAt: day(-20) },
      ],
      challenges: [
        { id: 'c1', startsOn: '2026-12-18', endsOn: '2026-12-31' },
        { id: 'c2', startsOn: '2026-12-01', endsOn: '2026-12-20' },
        { id: 'c3', startsOn: '2026-12-17', endsOn: '2026-12-24', seed: true },
      ],
      participants: [
        { challengeId: 'c1', userId: 'u1' },
        { challengeId: 'c1', userId: 'u2' },
        { challengeId: 'c2', userId: 'u1' },
        { challengeId: 'c3', userId: 'u9' },
      ],
      reviews: [
        { eventId: 'e1', userId: 'u1', createdAt: day(-5) },
        { eventId: 'e1', userId: 'u9', createdAt: day(-5) },
        { eventId: 'e2', userId: 'u2', createdAt: day(-100) },
      ],
      rsvps: [
        { eventId: 'e1', userId: 'u1', status: 'going' },
        { eventId: 'e1', userId: 'u9', status: 'waitlisted' },
      ],
      rulesPosts: [
        { communityId: 'g1', createdAt: day(-10) },
        { communityId: 'g1', createdAt: day(-40) },
        { communityId: 'g2', createdAt: day(-80) },
      ],
      follows: [
        { followerId: 'u1', followedId: 'u2', createdAt: day(-1), status: 'active' },
        { followerId: 'u2', followedId: 'u1', createdAt: day(-30), status: 'active' },
        { followerId: 'u3', followedId: 'u1', createdAt: day(-2), status: 'pending' },
      ],
    });
    expect(metrics).toMatchObject({
      photoCollectionPosts7d: 1,
      photoCollectionAuthors7d: 1,
      photoCollectionImages7d: 2,
      weeklyChallengesStarting7d: 1,
      weeklyChallengesEnding7d: 1,
      weeklyChallengeParticipants: 3,
      reviewTrustReviews90d: 2,
      reviewTrustAttendeeMatched90d: 1,
      reviewTrustEvents90d: 1,
      rulesConsentAnnouncements90d: 3,
      rulesGroups90d: 2,
      rulesAnnouncements30d: 1,
      followerNew7d: 1,
      followerMutualPairs: 1,
      followerSummaryActiveAuthors7d: 2,
      composePhotoPosts30d: 2,
      composeMultiPhotoPosts30d: 1,
      composePhotoAuthors30d: 2,
    });
  });

  it('keeps unreadable sources null instead of fake zeros', () => {
    const metrics = summarizeBatch55AdminMetrics({
      now: NOW,
      posts: null, media: null, challenges: null, participants: null,
      reviews: null, rsvps: null, rulesPosts: null, follows: null,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
    const noStatus = summarizeBatch55AdminMetrics({
      now: NOW,
      posts: [], media: [], challenges: [], participants: null,
      reviews: [], rsvps: null, rulesPosts: [],
      follows: [{ followerId: 'u1', followedId: 'u2', createdAt: day(-1), status: null }],
    });
    expect(noStatus.followerNew7d).toBeNull();
    expect(noStatus.weeklyChallengeParticipants).toBeNull();
    expect(noStatus.reviewTrustAttendeeMatched90d).toBeNull();
    expect(noStatus.photoCollectionPosts7d).toBe(0);
  });
});
