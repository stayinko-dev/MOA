import { describe, expect, it } from 'vitest';
import {
  buildGroupOnboardingChecklist, buildPlaceFavoritesDigest,
  challengeEndsOnForDuration, parseOnboardingState,
  planChallengeGoal, summarizeBatch48AdminMetrics,
  toggleOnboardingStep,
} from './batch48Tools';

const NOW = new Date('2026-12-16T09:00:00');

describe('place favorites digest', () => {
  const meetups = [
    {
      id: 'a', title: '카페 모임', location: '연남 카페',
      startsAt: '2026-12-18T10:00:00',
    },
    {
      id: 'b', title: '카페 모임 2', location: '연남  카페',
      startsAt: '2026-12-30T10:00:00',
    },
    {
      id: 'c', title: '공원 산책', location: '한강공원',
      startsAt: '2026-12-20T10:00:00',
    },
    {
      id: 'd', title: '공원 산책 2', location: '한강공원',
      startsAt: '2026-12-27T10:00:00',
    },
    {
      id: 'e', title: '샘플', location: '연남 카페', sample: true,
      startsAt: '2026-12-17T10:00:00',
    },
    {
      id: 'f', title: '지난 모임', location: '도서관', past: true,
      startsAt: '2026-12-01T10:00:00',
    },
  ];

  it('counts this week, next meetup, and quiet favorites', () => {
    const digest = buildPlaceFavoritesDigest({
      meetups,
      favoriteKeys: ['연남 카페', '도서관', '없는 장소'],
      now: NOW,
    });
    expect(digest.favoriteCount).toBe(3);
    expect(digest.upcomingAtFavorites).toBe(2);
    expect(digest.thisWeekAtFavorites).toBe(1);
    expect(digest.nextMeetup?.id).toBe('a');
    expect(digest.nextMeetup?.place).toBe('연남 카페');
    expect(digest.quietFavorites).toEqual(['도서관', '없는 장소']);
    expect(digest.rows[0].key).toBe('연남 카페');
  });

  it('suggests repeat places that are not favorites yet', () => {
    const digest = buildPlaceFavoritesDigest({
      meetups, favoriteKeys: ['연남 카페'], now: NOW,
    });
    expect(digest.suggestions).toHaveLength(1);
    expect(digest.suggestions[0].label).toBe('한강공원');
    expect(digest.suggestions[0].upcomingCount).toBe(2);
  });

  it('handles no favorites and no meetups', () => {
    const digest = buildPlaceFavoritesDigest({
      meetups: [], favoriteKeys: [], now: NOW,
    });
    expect(digest.favoriteCount).toBe(0);
    expect(digest.nextMeetup).toBeNull();
    expect(digest.suggestions).toEqual([]);
  });
});

describe('group onboarding checklist', () => {
  it('judges steps from real signals and excludes unavailable', () => {
    const checklist = buildGroupOnboardingChecklist({
      member: true,
      joinedAt: '2026-12-10T09:00:00',
      announcementCount: 2,
      unreadAnnouncements: 1,
      myBoardPostCount: 0,
      upcomingMeetupCount: 0,
      myRsvpCount: 0,
      manualChecked: [],
      now: NOW,
    });
    expect(checklist.isNewMember).toBe(true);
    expect(checklist.joinedDaysAgo).toBe(6);
    expect(checklist.totalCount).toBe(4);
    expect(checklist.doneCount).toBe(1);
    expect(checklist.percent).toBe(25);
    expect(checklist.nextStepId).toBe('announcements');
    expect(checklist.steps.find((step) => step.id === 'rsvp')?.state)
      .toBe('unavailable');
  });

  it('manual ticks and real activity complete the checklist', () => {
    const checklist = buildGroupOnboardingChecklist({
      member: true,
      joinedAt: null,
      announcementCount: 1,
      unreadAnnouncements: 0,
      myBoardPostCount: 1,
      upcomingMeetupCount: 2,
      myRsvpCount: 1,
      manualChecked: ['members'],
      now: NOW,
    });
    expect(checklist.allDone).toBe(true);
    expect(checklist.percent).toBe(100);
    expect(checklist.nextStepId).toBeNull();
    expect(checklist.isNewMember).toBe(true);
  });

  it('old members are not new, and device state round-trips', () => {
    const checklist = buildGroupOnboardingChecklist({
      member: true,
      joinedAt: '2026-10-01T09:00:00',
      announcementCount: 0,
      unreadAnnouncements: 0,
      myBoardPostCount: 0,
      upcomingMeetupCount: 1,
      myRsvpCount: 0,
      manualChecked: [],
      now: NOW,
    });
    expect(checklist.isNewMember).toBe(false);
    const parsed = parseOnboardingState(
      JSON.stringify({ checked: ['members', 3], dismissed: true }));
    expect(parsed).toEqual({ checked: ['members'], dismissed: true });
    expect(parseOnboardingState('broken'))
      .toEqual({ checked: [], dismissed: false });
    expect(toggleOnboardingStep(parsed, 'members').checked).toEqual([]);
    expect(toggleOnboardingStep(parsed, 'announcements').checked)
      .toEqual(['members', 'announcements']);
  });
});

describe('challenge goal helper', () => {
  it('plans duration, level, and the 80% target', () => {
    const plan = planChallengeGoal({
      startsOn: '2026-12-16',
      endsOn: '2027-01-14',
      dailyGoal: '20분 걷기',
    });
    expect(plan.totalDays).toBe(30);
    expect(plan.weeks).toBe(5);
    expect(plan.level).toBe('steady');
    expect(plan.target80).toBe(24);
    expect(plan.missAllowance).toBe(6);
    expect(plan.goalHasNumber).toBe(true);
    expect(plan.tips).toEqual(['good']);
    expect(plan.presets).toEqual([
      { days: 7, endsOn: '2026-12-22' },
      { days: 14, endsOn: '2026-12-29' },
      { days: 30, endsOn: '2027-01-14' },
    ]);
  });

  it('flags vague goals and long durations', () => {
    const plan = planChallengeGoal({
      startsOn: '2026-12-16',
      endsOn: '2027-03-31',
      dailyGoal: '열심히 하기',
    });
    expect(plan.level).toBe('long');
    expect(plan.tips).toEqual(['add-number', 'long-duration']);
  });

  it('rejects reversed or invalid dates', () => {
    const plan = planChallengeGoal({
      startsOn: '2026-12-16', endsOn: '2026-12-01', dailyGoal: '',
    });
    expect(plan.totalDays).toBeNull();
    expect(plan.level).toBeNull();
    expect(challengeEndsOnForDuration('not-a-date', 7)).toBeNull();
    expect(challengeEndsOnForDuration('2026-12-16', 0)).toBeNull();
  });
});

describe('batch 48 admin metrics', () => {
  it('aggregates place, onboarding, and goal supply', () => {
    const metrics = summarizeBatch48AdminMetrics({
      events: [
        {
          startsAt: '2026-12-20T10:00:00', location: '연남 카페',
        },
        {
          startsAt: '2026-12-27T10:00:00', location: '연남 카페',
        },
        {
          startsAt: '2026-12-21T10:00:00', location: '한강공원',
        },
        {
          startsAt: '2026-12-01T10:00:00', location: '도서관',
        },
        {
          startsAt: '2026-12-22T10:00:00', location: '샘플 장소',
          seed: true,
        },
        { startsAt: '2026-12-23T10:00:00', location: null },
      ],
      memberships: [
        {
          communityId: 'g1', status: 'active',
          createdAt: '2026-12-10T09:00:00',
        },
        {
          communityId: 'g1', status: 'active',
          createdAt: '2026-12-12T09:00:00',
        },
        {
          communityId: 'g2', status: 'active',
          createdAt: '2026-10-01T09:00:00',
        },
        {
          communityId: 'g2', status: 'pending',
          createdAt: '2026-12-15T09:00:00',
        },
      ],
      challenges: [
        {
          startsOn: '2026-12-16', endsOn: '2026-12-22',
          createdAt: '2026-12-15T09:00:00',
        },
        {
          startsOn: '2026-12-16', endsOn: '2027-01-14',
          createdAt: '2026-10-01T09:00:00',
        },
        {
          startsOn: '2026-12-16', endsOn: '2026-12-22',
          createdAt: '2026-12-15T09:00:00', seed: true,
        },
      ],
      now: NOW,
    });
    expect(metrics.placeUpcomingWithPlace).toBe(3);
    expect(metrics.placeDistinctUpcoming).toBe(2);
    expect(metrics.placeRepeatUpcoming).toBe(1);
    expect(metrics.onboardingNewMembers30d).toBe(2);
    expect(metrics.onboardingGroupsWithNew30d).toBe(1);
    expect(metrics.onboardingPendingApprovals).toBe(1);
    expect(metrics.goalChallengesCreated30d).toBe(1);
    expect(metrics.goalShortChallenges).toBe(1);
    expect(metrics.goalLongChallenges).toBe(1);
  });

  it('keeps null inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch48AdminMetrics({
      events: null, memberships: null, challenges: null, now: NOW,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
