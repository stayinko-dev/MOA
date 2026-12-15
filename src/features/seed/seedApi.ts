import { getSupabaseClient } from '../../lib/supabase/client';
import { createChallenge } from '../challenges/challengesApi';
import { createGroup, createGroupMeetup, createMeetup } from '../meetups/meetupsApi';
import {
  SEED_PREFIXES, nextSeedMeetupStart, seedChallengeWindow, seedTemplate,
  type SeedKind,
} from './seed';

/**
 * Admin seed tool API. Creates the labeled sample group / meetup /
 * challenge as real rows through the same create paths members use
 * (so RLS, host triggers and notifications behave identically), with
 * isSeed marking on top. Creation is idempotent: if a seed row of that
 * kind already exists it is returned instead of duplicated, the same
 * way Facebook/Instagram admin seeding avoids double-posting samples.
 *
 * Marking: is_seed lands with
 * supabase/migrations/20261215_seed_empty_states_unit.sql. Until it is
 * applied, seed rows are found by their "[Sample]"/"[샘플]" title
 * prefix and `markingAvailable` reads false so the dashboard can say
 * the database update is still pending instead of pretending.
 */

export type SeedStatus = {
  /** Seed row counts; null when that table cannot be read yet. */
  groups: number | null;
  meetups: number | null;
  challenges: number | null;
  /** True once the is_seed columns exist (seed migration applied). */
  markingAvailable: boolean;
};

export type SeedCreateResult = { id: string; created: boolean };

type SupabaseLike = NonNullable<ReturnType<typeof getSupabaseClient>>;

const TABLES: Record<SeedKind, { table: string; titleColumn: string }> = {
  group: { table: 'communities', titleColumn: 'name' },
  meetup: { table: 'community_events', titleColumn: 'title' },
  challenge: { table: 'challenges', titleColumn: 'title' },
};

async function seedIds(
  supabase: SupabaseLike, kind: SeedKind,
): Promise<{ ids: string[] | null; markingAvailable: boolean }> {
  const { table, titleColumn } = TABLES[kind];
  const marked = await supabase.from(table).select('id').eq('is_seed', true).limit(100);
  if (!marked.error) {
    return { ids: (marked.data ?? []).map((row: any) => row.id), markingAvailable: true };
  }
  // Pre-migration fallback: the title prefix is the marker. A missing
  // table (challenges before its own migration) reads as unavailable.
  const prefixFilter = SEED_PREFIXES
    .map((prefix) => `${titleColumn}.ilike.${prefix}%`)
    .join(',');
  const prefixed = await supabase.from(table).select('id').or(prefixFilter).limit(100);
  if (prefixed.error) return { ids: null, markingAvailable: false };
  return { ids: (prefixed.data ?? []).map((row: any) => row.id), markingAvailable: false };
}

export async function getSeedStatus(): Promise<SeedStatus> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const [groups, meetups, challenges] = await Promise.all([
    seedIds(supabase, 'group'),
    seedIds(supabase, 'meetup'),
    seedIds(supabase, 'challenge'),
  ]);
  return {
    groups: groups.ids?.length ?? null,
    meetups: meetups.ids?.length ?? null,
    challenges: challenges.ids?.length ?? null,
    markingAvailable: groups.markingAvailable && meetups.markingAvailable,
  };
}

async function existingSeedId(kind: SeedKind): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { ids } = await seedIds(supabase, kind);
  return ids?.[0] ?? null;
}

export async function createSeedGroup(locale: string): Promise<SeedCreateResult> {
  const existing = await existingSeedId('group');
  if (existing) return { id: existing, created: false };
  const template = seedTemplate('group', locale);
  const id = await createGroup({
    name: template.title,
    description: template.description,
    topic: template.topic,
    joinPolicy: 'open',
    isSeed: true,
  });
  return { id, created: true };
}

export async function createSeedMeetup(locale: string): Promise<SeedCreateResult> {
  const existing = await existingSeedId('meetup');
  if (existing) return { id: existing, created: false };
  const template = seedTemplate('meetup', locale);
  const startsAt = nextSeedMeetupStart();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul';
  // Prefer hosting inside the seed group so group → meetup reads as one
  // sample story. If that group belongs to another admin (manager-only
  // event writes), fall back to a standalone seed meetup.
  const group = await createSeedGroup(locale);
  try {
    const [id] = await createGroupMeetup(group.id, {
      title: template.title,
      description: template.description,
      startsAt,
      timezone,
      location: template.location ?? '',
      capacity: template.capacity ?? null,
      repeatWeeks: 1,
      isSeed: true,
    });
    return { id, created: true };
  } catch (error) {
    if (!(error instanceof Error) || error.message !== 'not-manager') throw error;
  }
  const id = await createMeetup({
    title: template.title,
    description: template.description,
    startsAt,
    timezone,
    location: template.location ?? '',
    capacity: template.capacity ?? null,
    topic: template.topic,
    joinPolicy: 'open',
    isSeed: true,
  });
  return { id, created: true };
}

export async function createSeedChallenge(locale: string): Promise<SeedCreateResult> {
  const existing = await existingSeedId('challenge');
  if (existing) return { id: existing, created: false };
  const template = seedTemplate('challenge', locale);
  const { startsOn, endsOn } = seedChallengeWindow();
  const id = await createChallenge({
    title: template.title,
    description: template.description,
    topic: template.topic,
    dailyGoal: template.dailyGoal ?? '',
    startsOn,
    endsOn,
    isSeed: true,
  });
  return { id, created: true };
}

export async function createSeedSet(locale: string): Promise<Record<SeedKind, SeedCreateResult>> {
  const group = await createSeedGroup(locale);
  const meetup = await createSeedMeetup(locale);
  const challenge = await createSeedChallenge(locale);
  return { group, meetup, challenge };
}

/**
 * Remove every seed row (challenge → meetup → group; group deletion
 * cascades to its events, members and board). Rows RLS will not let
 * this admin delete surface as 'seed-delete-blocked' instead of a
 * silent partial cleanup.
 */
export async function deleteSeedData(): Promise<number> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  let removed = 0;
  for (const kind of ['challenge', 'meetup', 'group'] as SeedKind[]) {
    const { ids } = await seedIds(supabase, kind);
    if (!ids || ids.length === 0) continue;
    const { data, error } = await supabase
      .from(TABLES[kind].table).delete().in('id', ids).select('id');
    if (error) throw error;
    removed += data?.length ?? 0;
    if ((data?.length ?? 0) < ids.length) throw new Error('seed-delete-blocked');
  }
  return removed;
}
