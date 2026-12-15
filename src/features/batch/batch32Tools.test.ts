import { describe, expect, it } from 'vitest';
import {
  autoBalanceTeams, buildIntroCards, collectMeetupAlbum,
  filterMeetupAlbum, parseTeamAssignments, pruneTeamAssignments,
  summarizeBatch32AdminMetrics, summarizeIntroCards,
  summarizeMeetupAlbum, summarizeTeamBattle,
  type AlbumPost, type IntroMember, type TeamParticipant,
} from './batch32Tools';

const participant = (
  userId: string, checkinCount: number,
  extra: Partial<TeamParticipant> = {},
): TeamParticipant => ({
  userId,
  displayName: userId.toUpperCase(),
  username: userId,
  checkinCount,
  progress: checkinCount * 10,
  completed: false,
  mine: false,
  ...extra,
});

describe('team battle', () => {
  it('auto-balances by check-in score greedily', () => {
    const people = [
      participant('a', 10), participant('b', 9),
      participant('c', 8), participant('d', 1),
    ];
    const split = autoBalanceTeams(people);
    const battle = summarizeTeamBattle(people, split);
    // 10 -> A, 9 -> B, 8 -> B (17), 1 -> A (11)
    expect(split).toEqual({ a: 'a', b: 'b', c: 'b', d: 'a' });
    expect(battle.a.score).toBe(11);
    expect(battle.b.score).toBe(17);
    expect(battle.leader).toBe('b');
    expect(battle.unassigned).toEqual([]);
  });

  it('reports tie, no leader, and unassigned honestly', () => {
    const people = [participant('a', 5), participant('b', 5),
      participant('c', 3)];
    const tie = summarizeTeamBattle(people, { a: 'a', b: 'b' });
    expect(tie.leader).toBe('tie');
    expect(tie.unassigned.map((p) => p.userId)).toEqual(['c']);
    const none = summarizeTeamBattle(people, { a: 'a' });
    expect(none.leader).toBeNull();
    expect(none.b.members).toEqual([]);
    expect(none.b.averageProgress).toBe(0);
  });

  it('parses and prunes stored splits', () => {
    expect(parseTeamAssignments('{"a":"a","b":"x","c":"b"}'))
      .toEqual({ a: 'a', c: 'b' });
    expect(parseTeamAssignments('broken')).toEqual({});
    expect(parseTeamAssignments('[1]')).toEqual({});
    expect(parseTeamAssignments(null)).toEqual({});
    expect(pruneTeamAssignments(
      { a: 'a', gone: 'b' }, [participant('a', 1)]))
      .toEqual({ a: 'a' });
  });

  it('summarizes average progress and completers', () => {
    const people = [
      participant('a', 10, { progress: 100, completed: true }),
      participant('b', 4, { progress: 40 }),
      participant('c', 6, { progress: 60 }),
    ];
    const battle = summarizeTeamBattle(
      people, { a: 'a', b: 'a', c: 'b' });
    expect(battle.a.averageProgress).toBe(70);
    expect(battle.a.completers).toBe(1);
    expect(battle.b.completers).toBe(0);
  });
});

const post = (extra: Partial<AlbumPost>): AlbumPost => ({
  id: 'p1', userId: 'u1', displayName: '민지', username: 'minji',
  body: '사진이에요', createdAt: '2026-12-16T12:00:00+09:00',
  kind: 'post', category: 'photo',
  photoUrl: 'https://example.test/1.jpg', ...extra,
});

describe('meetup album', () => {
  const startsAt = '2026-12-16T10:00:00+09:00';
  const posts = [
    post({ id: 'before', createdAt: '2026-12-15T12:00:00+09:00' }),
    post({ id: 'after', createdAt: '2026-12-16T12:00:00+09:00' }),
    post({ id: 'text', photoUrl: null }),
    post({
      id: 'notice', kind: 'announcement', category: 'general',
      userId: 'u2', displayName: '준호',
      createdAt: '2026-12-16T18:00:00+09:00',
    }),
  ];

  it('collects every board photo newest first', () => {
    const album = collectMeetupAlbum(posts, startsAt);
    expect(album.map((photo) => photo.postId))
      .toEqual(['notice', 'after', 'before']);
    expect(album[0].afterStart).toBe(true);
    expect(album[2].afterStart).toBe(false);
    expect(collectMeetupAlbum(null, startsAt)).toEqual([]);
  });

  it('filters before/after and summarizes authors', () => {
    const album = collectMeetupAlbum(posts, startsAt);
    expect(filterMeetupAlbum(album, 'after')
      .map((photo) => photo.postId)).toEqual(['notice', 'after']);
    expect(filterMeetupAlbum(album, 'before')
      .map((photo) => photo.postId)).toEqual(['before']);
    expect(filterMeetupAlbum(album, 'all')).toHaveLength(3);
    expect(summarizeMeetupAlbum(album)).toEqual({
      total: 3, afterStart: 2, beforeStart: 1, authors: 2,
    });
  });
});

const member = (extra: Partial<IntroMember>): IntroMember => ({
  userId: 'u1', displayName: '민지', username: 'minji',
  avatarUrl: null, role: 'member', status: 'active',
  joinedAt: '2026-12-01T00:00:00Z', bio: '', city: '',
  interests: [], visibility: 'public', ...extra,
});

describe('intro cards', () => {
  it('shows public intros and orders hosts first', () => {
    const cards = buildIntroCards([
      member({ userId: 'm', bio: '러닝 좋아해요', city: '서울',
        interests: ['Running', 'Running', 'Cafes'] }),
      member({ userId: 'h', role: 'host', displayName: '준호',
        username: 'junho', joinedAt: '2026-12-05T00:00:00Z' }),
      member({ userId: 'p', status: 'pending' }),
    ]);
    expect(cards.map((card) => card.userId)).toEqual(['h', 'm']);
    expect(cards[1].bio).toBe('러닝 좋아해요');
    expect(cards[1].interests).toEqual(['Running', 'Cafes']);
    expect(cards[1].hasIntro).toBe(true);
    expect(cards[0].hasIntro).toBe(false);
    expect(cards[0].introHidden).toBe(false);
  });

  it('never shows a private intro to others, but shows my own', () => {
    const secret = {
      bio: '비밀 소개', city: '부산', interests: ['Books'],
      visibility: 'private' as const,
    };
    const [other] = buildIntroCards([member(secret)]);
    expect(other.bio).toBe('');
    expect(other.city).toBe('');
    expect(other.interests).toEqual([]);
    expect(other.introHidden).toBe(true);
    const [mine] = buildIntroCards([member({ ...secret, mine: true })]);
    expect(mine.bio).toBe('비밀 소개');
    expect(mine.hasIntro).toBe(true);
  });

  it('marks an unreadable profile hidden without inventing a name', () => {
    const [card] = buildIntroCards([member({
      displayName: '', username: '', visibility: null,
    })]);
    expect(card.name).toBe('');
    expect(card.introHidden).toBe(true);
    expect(summarizeIntroCards([card])).toEqual({
      total: 1, withIntro: 0, hidden: 1,
    });
  });
});

describe('admin metrics', () => {
  it('counts team-ready, album, and intro supply', () => {
    const metrics = summarizeBatch32AdminMetrics({
      today: '2026-12-16',
      challenges: [
        { id: 'c1', startsOn: '2026-12-10', endsOn: '2026-12-20', seed: false },
        { id: 'c2', startsOn: '2026-12-10', endsOn: '2026-12-20', seed: true },
        { id: 'c3', startsOn: '2026-12-01', endsOn: '2026-12-05', seed: false },
        { id: 'c4', startsOn: '2026-12-10', endsOn: '2026-12-20', seed: false },
      ],
      participants: [
        ...['a', 'b', 'c', 'd', 'e'].map((userId) => (
          { challengeId: 'c1', userId })),
        ...['a', 'b', 'c', 'd'].map((userId) => (
          { challengeId: 'c2', userId })),
        ...['a', 'b', 'c'].map((userId) => (
          { challengeId: 'c4', userId })),
      ],
      albumPosts90d: [
        { communityId: 'g1', userId: 'a' },
        { communityId: 'g1', userId: 'b' },
        { communityId: 'g2', userId: 'a' },
      ],
      profiles: [
        { bio: '소개', city: '', interests: [], visibility: 'public' },
        { bio: '', city: '서울', interests: ['Running'], visibility: 'public' },
        { bio: '비밀', city: '', interests: ['Books'], visibility: 'private' },
        { bio: '', city: '', interests: [], visibility: 'public' },
      ],
    });
    expect(metrics).toEqual({
      teamReadyChallenges: 1,
      teamReadyParticipants: 5,
      teamReadyLargest: 5,
      albumPhotos90d: 3,
      albumCommunities90d: 2,
      albumAuthors90d: 2,
      introReadyPublicProfiles: 2,
      introWithBioPublic: 1,
      introWithInterestsPublic: 1,
    });
  });

  it('keeps unreadable inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch32AdminMetrics({
      challenges: null, participants: null,
      albumPosts90d: null, profiles: null,
    });
    expect(Object.values(metrics).every((v) => v === null)).toBe(true);
    const partial = summarizeBatch32AdminMetrics({
      challenges: [], participants: null,
      albumPosts90d: [], profiles: [],
    });
    expect(partial.teamReadyChallenges).toBeNull();
    expect(partial.albumPhotos90d).toBe(0);
    expect(partial.introReadyPublicProfiles).toBe(0);
  });
});
