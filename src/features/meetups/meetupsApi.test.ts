import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getMeetups, toggleRsvp, type Meetup } from './meetupsApi';

const state = vi.hoisted(() => ({
  calls: [] as string[],
  results: new Map<string, { data: unknown; error: unknown }>(),
}));

vi.mock('../../lib/supabase/client', () => ({
  getSupabaseClient: () => fakeClient,
}));

function resultFor(key: string) {
  return state.results.get(key) ?? { data: null, error: null };
}

function builder(table: string) {
  let op = 'select';
  const b: Record<string, unknown> = {};
  const chain = (name: string) => (...args: unknown[]) => {
    if (['insert', 'delete', 'upsert', 'update'].includes(name)) op = name;
    state.calls.push(`${table}.${name}${args.length ? `:${JSON.stringify(args[0])}` : ''}`);
    return b;
  };
  for (const name of ['select', 'eq', 'gte', 'in', 'order', 'limit', 'insert', 'delete', 'upsert', 'update']) {
    b[name] = chain(name);
  }
  b.maybeSingle = () => Promise.resolve(resultFor(`${table}.${op}.maybeSingle`));
  b.single = () => Promise.resolve(resultFor(`${table}.${op}.single`));
  b.then = (resolve: (v: unknown) => unknown) =>
    Promise.resolve(resultFor(`${table}.${op}`)).then(resolve);
  return b;
}

const fakeClient = {
  auth: {
    getSession: () => Promise.resolve({ data: { session: { user: { id: 'me' } } } }),
    getUser: () => Promise.resolve({ data: { user: { id: 'me' } }, error: null }),
  },
  from: (table: string) => builder(table),
};

const publicEvent = {
  id: 'event-1', community_id: 'community-1', created_by: 'host-1',
  title: 'Saturday reading', starts_at: '2026-12-20T01:00:00Z',
  timezone: 'Asia/Seoul', location: 'Yeonnam', capacity: 8,
  communities: { name: 'Yeonnam Readers', description: 'Quiet reading', topic: 'Books', join_policy: 'open' },
  event_rsvps: [
    { user_id: 'a', status: 'going' },
    { user_id: 'b', status: 'cancelled' },
  ],
};

function meetup(overrides: Partial<Meetup> = {}): Meetup {
  return {
    id: 'event-1', communityId: 'community-1', communityName: 'Yeonnam Readers',
    topic: 'Books', title: 'Saturday reading', description: '',
    startsAt: '2026-12-20T01:00:00Z', timezone: 'Asia/Seoul', location: null,
    capacity: 8, priceKrw: 0, goingCount: 1, waitlistCount: 0, waitlistedByMe: false, rsvpedByMe: false, mine: false,
    member: false, joinPolicy: 'open', visibility: 'public', coverUrl: null, myRole: null, myStatus: null, past: false, sample: false, ...overrides,
  };
}

beforeEach(() => {
  state.calls = [];
  state.results = new Map();
  state.results.set('profiles.select.maybeSingle', { data: { id: 'me' }, error: null });
});

describe('getMeetups public discovery', () => {
  it('shows a public open meetup to a non-member with its going count', async () => {
    state.results.set('community_events.select', { data: [publicEvent], error: null });
    state.results.set('community_members.select', { data: [], error: null });
    const result = await getMeetups();
    expect(result.sample).toBe(false);
    expect(result.meetups).toHaveLength(1);
    expect(result.meetups[0]).toMatchObject({ member: false, goingCount: 1, joinPolicy: 'open' });
  });

  it('marks meetups of joined communities as member meetups', async () => {
    state.results.set('community_events.select', { data: [publicEvent], error: null });
    state.results.set('community_members.select', { data: [{ community_id: 'community-1', role: 'member', status: 'active' }], error: null });
    const result = await getMeetups();
    expect(result.meetups[0].member).toBe(true);
  });

  it('assumes membership when the membership lookup fails (pre-migration behaviour)', async () => {
    state.results.set('community_events.select', { data: [publicEvent], error: null });
    state.results.set('community_members.select', { data: null, error: { message: 'boom' } });
    const result = await getMeetups();
    expect(result.meetups[0].member).toBe(true);
  });

  it('falls back to labeled samples only when no real meetup is visible', async () => {
    state.results.set('community_events.select', { data: [], error: null });
    const result = await getMeetups();
    expect(result.sample).toBe(true);
    expect(result.meetups.every((m) => m.sample)).toBe(true);
  });
});

describe('toggleRsvp join-then-rsvp', () => {
  it('joins the open community before writing the RSVP', async () => {
    state.results.set('community_members.select.maybeSingle', { data: null, error: null });
    await toggleRsvp(meetup(), false);
    const join = state.calls.findIndex((c) => c.startsWith('community_members.insert'));
    const rsvp = state.calls.findIndex((c) => c.startsWith('event_rsvps.upsert'));
    expect(join).toBeGreaterThanOrEqual(0);
    expect(rsvp).toBeGreaterThan(join);
    expect(state.calls[join]).toContain('"status":"active"');
  });

  it('clears a stale pending membership row before rejoining an open community', async () => {
    state.results.set('community_members.select.maybeSingle', { data: { status: 'pending' }, error: null });
    await toggleRsvp(meetup(), false);
    const clear = state.calls.findIndex((c) => c.startsWith('community_members.delete'));
    const join = state.calls.findIndex((c) => c.startsWith('community_members.insert'));
    expect(clear).toBeGreaterThanOrEqual(0);
    expect(join).toBeGreaterThan(clear);
  });

  it('does not join approval communities', async () => {
    state.results.set('community_members.select.maybeSingle', { data: null, error: null });
    await expect(toggleRsvp(meetup({ joinPolicy: 'approval' }), false))
      .rejects.toThrow('membership-required');
    expect(state.calls.some((c) => c.startsWith('community_members.insert'))).toBe(false);
  });
});

describe('meetups unit', () => {
  it('requests approval membership as pending', async () => {
    const { requestMembership } = await import('./meetupsApi');
    state.results.set('community_members.select.maybeSingle', { data: null, error: null });
    const status = await requestMembership(meetup({ joinPolicy: 'approval' }));
    expect(status).toBe('pending');
    const insert = state.calls.find((c) => c.startsWith('community_members.insert'));
    expect(insert).toContain('"status":"pending"');
  });

  it('reports reviews unavailable before the migration is applied', async () => {
    const { getEventReviews } = await import('./meetupsApi');
    state.results.set('event_reviews.select', {
      data: null, error: { code: '42P01', message: 'relation does not exist' },
    });
    const result = await getEventReviews('event-1');
    expect(result).toEqual({ reviews: [], available: false });
  });
});

describe('groups unit', () => {
  it('builds weekly occurrence starts and clamps the series length', async () => {
    const { weeklyStarts } = await import('./meetupsApi');
    expect(weeklyStarts('2026-12-20T01:00:00Z', 3)).toEqual([
      '2026-12-20T01:00:00.000Z',
      '2026-12-27T01:00:00.000Z',
      '2027-01-03T01:00:00.000Z',
    ]);
    expect(weeklyStarts('2026-12-20T01:00:00Z', 99)).toHaveLength(12);
    expect(weeklyStarts('2026-12-20T01:00:00Z', 0)).toHaveLength(1);
    expect(weeklyStarts('not-a-date', 4)).toEqual([]);
  });

  it('lists groups with upcoming counts and my membership', async () => {
    const { getGroups } = await import('./meetupsApi');
    state.results.set('communities.select', {
      data: [{
        id: 'community-1', created_by: 'host-1', name: 'Yeonnam Readers',
        description: 'Quiet reading', topic: 'Books', cover_path: null,
        visibility: 'public', join_policy: 'open', status: 'active',
      }],
      error: null,
    });
    state.results.set('community_members.select', {
      data: [{ community_id: 'community-1', role: 'member', status: 'active' }],
      error: null,
    });
    state.results.set('community_events.select', {
      data: [
        { community_id: 'community-1', starts_at: '2999-01-01T01:00:00Z' },
        { community_id: 'community-1', starts_at: '2000-01-01T01:00:00Z' },
      ],
      error: null,
    });
    const result = await getGroups();
    expect(result.sample).toBe(false);
    expect(result.groups[0]).toMatchObject({
      member: true, upcomingCount: 1, pastCount: 1,
      nextStartsAt: '2999-01-01T01:00:00Z',
    });
  });

  it('creates weekly meetups inside a group as separate event rows', async () => {
    const { createGroupMeetup } = await import('./meetupsApi');
    state.results.set('community_events.insert.single', { data: { id: 'event-x' }, error: null });
    const ids = await createGroupMeetup('community-1', {
      title: 'Saturday reading', description: '', startsAt: '2026-12-20T01:00:00Z',
      timezone: 'Asia/Seoul', location: 'Yeonnam', capacity: 8, repeatWeeks: 4,
    });
    expect(ids).toHaveLength(4);
    const inserts = state.calls.filter((c) => c.startsWith('community_events.insert'));
    expect(inserts).toHaveLength(4);
    expect(inserts[0]).toContain('"community_id":"community-1"');
    expect(inserts[1]).toContain('2026-12-27');
  });

  it('reports announcements unavailable before the migration', async () => {
    const { createCommunityPost } = await import('./meetupsApi');
    state.results.set('community_posts.insert', {
      data: null, error: { code: '42703', message: 'column kind does not exist' },
    });
    await expect(createCommunityPost('community-1', 'Notice', 'announcement'))
      .rejects.toThrow('announcements-unavailable');
  });

  it('reports board categories unavailable before the detail migration', async () => {
    const { createCommunityPost } = await import('./meetupsApi');
    state.results.set('community_posts.insert', {
      data: null, error: { code: '42703', message: 'column category does not exist' },
    });
    await expect(createCommunityPost(
      'community-1', 'Which book next?', 'post', { category: 'question' },
    )).rejects.toThrow('group-detail-unavailable');
    const insert = state.calls.find((c) => c.startsWith('community_posts.insert'));
    expect(insert).toContain('"category":"question"');
  });
});

describe('host tools unit', () => {
  it('joins the waitlist instead of dead-ending when the meetup is full', async () => {
    state.results.set('community_members.select.maybeSingle', { data: { status: 'active' }, error: null });
    const outcome = await toggleRsvp(meetup({ capacity: 1, goingCount: 1 }), false);
    expect(outcome).toBe('waitlisted');
    const upsert = state.calls.find((c) => c.startsWith('event_rsvps.upsert'));
    expect(upsert).toContain('"status":"waitlisted"');
  });

  it('cancels a waitlist spot with the same toggle', async () => {
    const outcome = await toggleRsvp(meetup({ waitlistedByMe: true, waitlistCount: 1 }), false);
    expect(outcome).toBe('cancelled');
    expect(state.calls.some((c) => c.startsWith('event_rsvps.delete'))).toBe(true);
  });

  it('counts waitlisted members separately from going', async () => {
    state.results.set('community_events.select', {
      data: [{
        ...publicEvent, capacity: 1,
        event_rsvps: [
          { user_id: 'a', status: 'going', created_at: '2026-12-15T00:00:00Z' },
          { user_id: 'me', status: 'waitlisted', created_at: '2026-12-15T02:00:00Z' },
          { user_id: 'c', status: 'waitlisted', created_at: '2026-12-15T01:00:00Z' },
        ],
      }],
      error: null,
    });
    state.results.set('community_members.select', { data: [], error: null });
    const result = await getMeetups();
    expect(result.meetups[0]).toMatchObject({
      goingCount: 1, waitlistCount: 2, waitlistedByMe: true, rsvpedByMe: false,
      // Batch unit 12: c queued first, so I am second in line.
      myWaitlistPosition: 2,
    });
  });

  it('duplicates a meetup into the same group a week later', async () => {
    const { duplicateMeetup } = await import('./meetupsApi');
    state.results.set('community_events.insert.single', { data: { id: 'event-copy' }, error: null });
    const id = await duplicateMeetup(meetup({ startsAt: '2999-01-01T01:00:00Z' }));
    expect(id).toBe('event-copy');
    const insert = state.calls.find((c) => c.startsWith('community_events.insert'));
    expect(insert).toContain('"community_id":"community-1"');
    expect(insert).toContain('2999-01-08');
  });

  it('rejects rescheduling into the past', async () => {
    const { rescheduleMeetup } = await import('./meetupsApi');
    await expect(rescheduleMeetup(meetup(), '2000-01-01T00:00:00Z', 'Yeonnam'))
      .rejects.toThrow('invalid-date');
  });

  it('reports manual promotion unavailable before the migration', async () => {
    const { promoteWaitlisted } = await import('./meetupsApi');
    state.results.set('event_rsvps.update', { data: [], error: null });
    await expect(promoteWaitlisted('event-1', 'user-2'))
      .rejects.toThrow('host-tools-unavailable');
  });
});

describe('group tools unit', () => {
  it('hides archived groups from non-members but keeps them for members', async () => {
    const { getGroups } = await import('./meetupsApi');
    state.results.set('communities.select', {
      data: [
        {
          id: 'community-open', created_by: 'host-1', name: 'Open Readers',
          description: '', topic: 'Books', cover_path: null,
          visibility: 'public', join_policy: 'open', status: 'active',
        },
        {
          id: 'community-archived-mine', created_by: 'me', name: 'Old Readers',
          description: '', topic: 'Books', cover_path: null,
          visibility: 'public', join_policy: 'open', status: 'archived',
        },
        {
          id: 'community-archived-theirs', created_by: 'host-2', name: 'Gone Readers',
          description: '', topic: 'Books', cover_path: null,
          visibility: 'public', join_policy: 'open', status: 'archived',
        },
      ],
      error: null,
    });
    state.results.set('community_members.select', {
      data: [{ community_id: 'community-archived-mine', role: 'host', status: 'active' }],
      error: null,
    });
    state.results.set('community_events.select', { data: [], error: null });
    const result = await getGroups();
    expect(result.groups.map((g) => g.id)).toEqual([
      'community-open', 'community-archived-mine',
    ]);
    expect(result.groups[1]).toMatchObject({ status: 'archived', member: true });
  });

  it('removes a member and reports a blocked removal', async () => {
    const { removeCommunityMember } = await import('./meetupsApi');
    state.results.set('community_members.delete', {
      data: [{ user_id: 'user-2' }], error: null,
    });
    await expect(removeCommunityMember('community-1', 'user-2')).resolves.toBeUndefined();
    expect(state.calls.some((c) => c.startsWith('community_members.delete'))).toBe(true);
    state.results.set('community_members.delete', { data: [], error: null });
    await expect(removeCommunityMember('community-1', 'user-3'))
      .rejects.toThrow('not-manager');
  });

  it('reports pinning unavailable before the migration', async () => {
    const { setCommunityPostPinned } = await import('./meetupsApi');
    state.results.set('community_posts.update', {
      data: null, error: { code: '42703', message: 'column pinned_at does not exist' },
    });
    await expect(setCommunityPostPinned('post-1', true))
      .rejects.toThrow('pin-unavailable');
  });

  it('duplicates a group with the same settings and archives by status', async () => {
    const { duplicateGroup, setGroupArchived } = await import('./meetupsApi');
    state.results.set('communities.insert.single', { data: { id: 'community-copy' }, error: null });
    const id = await duplicateGroup({
      description: 'Quiet reading', topic: 'Books', joinPolicy: 'approval',
      visibility: 'public', coverPath: 'me/cover.jpg',
    }, 'Yeonnam Readers copy');
    expect(id).toBe('community-copy');
    const insert = state.calls.find((c) => c.startsWith('communities.insert'));
    expect(insert).toContain('"join_policy":"approval"');
    expect(insert).toContain('"cover_path":"me/cover.jpg"');
    expect(insert).toContain('"status":"active"');

    state.results.set('communities.update', { data: [{ id: 'community-1' }], error: null });
    await expect(setGroupArchived('community-1', true)).resolves.toBeUndefined();
    const update = state.calls.find((c) => c.startsWith('communities.update'));
    expect(update).toContain('"status":"archived"');
  });
});
