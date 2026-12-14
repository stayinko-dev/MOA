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
    capacity: 8, priceKrw: 0, goingCount: 1, rsvpedByMe: false, mine: false,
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
