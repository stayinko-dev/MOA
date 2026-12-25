import { getSupabaseClient } from '../../lib/supabase/client';
import { POST_TOPICS } from '../feed/feedApi';
import { compressPhoto } from '../feed/photo';
import { duplicateStartsAt, sortRoster, type RosterEntry } from './hostTools';
import { myWaitlistQueue } from '../batch/batch12Tools';
import { normalizeBoardCategory, type BoardCategory } from './groupDetail';
import { normalizeRoomFeatures, type RoomFeatureFlags } from './roomFeatures';
export type { RoomFeatureFlags };

export type { BoardCategory };

export type { RosterEntry };

export { POST_TOPICS as MEETUP_TOPICS };

export type Meetup = {
  id: string;
  communityId: string;
  communityName: string;
  topic: string;
  title: string;
  /** community_events has no description column; the host community's
   * description is shown as the meetup description. */
  description: string;
  startsAt: string;
  timezone: string;
  location: string | null;
  capacity: number | null;
  /** KRW ticket price; 0 = free. From community_events.price_krw
   *  (20261214_monetization_unit.sql); 0 until that is applied. */
  priceKrw: number;
  goingCount: number;
  /** Host tools unit: members queued because capacity is full. */
  waitlistCount: number;
  waitlistedByMe: boolean;
  /** Batch unit 12: my 1-based waitlist queue position, null
   *  when not waitlisted. Derived from RSVP created_at order,
   *  the same first-come order promotion uses. */
  myWaitlistPosition?: number | null;
  rsvpedByMe: boolean;
  mine: boolean;
  /** Active member of the host community. False for public open meetups
   * discovered before joining (visible once the public-meetups RLS
   * migration is applied); RSVP joins the community first. */
  member: boolean;
  joinPolicy: string;
  visibility: string;
  coverUrl: string | null;
  myRole: 'host' | 'moderator' | 'member' | null;
  myStatus: 'pending' | 'active' | 'rejected' | null;
  past: boolean;
  sample: boolean;
  /** Real row created by the admin seed tool, labeled as a sample.
   *  Distinct from `sample`, the client-side fallback shown when no
   *  real meetups exist yet. */
  seed?: boolean;
  /** Set when this meetup is one occurrence of a weekly series created
   *  inside a group (20261215_groups_meetups_unit.sql). */
  seriesId?: string | null;
  /** Event creator, for the host trust panel. Null on samples. */
  hostId?: string | null;
};

export type MeetupsResult = { meetups: Meetup[]; sample: boolean };

function sampleMeetups(): Meetup[] {
  const day = 24 * 3600_000;
  const next = (days: number, hour: number) => {
    const d = new Date(Date.now() + days * day);
    d.setHours(hour, 0, 0, 0);
    return d.toISOString();
  };
  return [
    {
      id: 'sample-meetup-1', communityId: 'sample-community-1',
      communityName: 'Yeonnam Readers', topic: 'Books',
      title: 'Saturday morning silent reading',
      description: 'Bring any book. We read quietly for an hour, then share one line that stayed with us over coffee.',
      startsAt: next(3, 10), timezone: 'Asia/Seoul', location: 'Yeonnam Book Lounge, 2F',
      capacity: 8, priceKrw: 0, goingCount: 7, waitlistCount: 0, waitlistedByMe: false, rsvpedByMe: false, mine: false, member: false, joinPolicy: 'open', visibility: 'public', coverUrl: null, myRole: null, myStatus: null, past: false, sample: true,
    },
    {
      id: 'sample-meetup-2', communityId: 'sample-community-2',
      communityName: 'Han River Runners', topic: 'Running',
      title: 'Sunrise 5K, all paces welcome',
      description: 'Easy out-and-back along the river. Coffee after for anyone who wants to stay.',
      startsAt: next(5, 7), timezone: 'Asia/Seoul', location: 'Yeouido Hangang Park, Gate 2',
      capacity: 20, priceKrw: 0, goingCount: 12, waitlistCount: 0, waitlistedByMe: false, rsvpedByMe: false, mine: false, member: false, joinPolicy: 'open', visibility: 'public', coverUrl: null, myRole: null, myStatus: null, past: false, sample: true,
    },
    {
      id: 'sample-meetup-3', communityId: 'sample-community-3',
      communityName: 'Home Cooking Exchange', topic: 'Cooking',
      title: 'One recipe from your hometown',
      description: 'Each person brings one dish and the story behind it. Six dishes last time, zero leftovers.',
      startsAt: next(8, 18), timezone: 'Asia/Seoul', location: 'Seongsu shared kitchen',
      capacity: 10, priceKrw: 0, goingCount: 10, waitlistCount: 2, waitlistedByMe: false, rsvpedByMe: false, mine: false, member: false, joinPolicy: 'open', visibility: 'public', coverUrl: null, myRole: null, myStatus: null, past: false, sample: true,
    },
  ];
}

/**
 * Upcoming meetups, soonest first.
 *
 * RLS note: member meetups are always visible ("community events member
 * read"). Once supabase/migrations/20261213_public_meetups.sql is
 * applied, meetups of public open communities are visible to non-members
 * too, with RSVP counts; before that the same query simply returns only
 * member meetups, so no client change is needed at apply time. Empty or
 * failed queries fall back to clearly labeled sample meetups, same as
 * the home feed; as soon as any real meetup (member or public) exists,
 * the samples disappear.
 */
export async function getMeetups(): Promise<MeetupsResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { meetups: sampleMeetups(), sample: true };
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const myId = sessionData.session?.user.id ?? null;
    const { data, error } = await supabase
      .from('community_events')
      .select('id,community_id,created_by,title,starts_at,timezone,location,capacity,communities(name,description,topic,join_policy,visibility,cover_path),event_rsvps(user_id,status,created_at)')
      .order('starts_at', { ascending: false })
      .limit(100);
    if (error) throw error;
    if (!data || data.length === 0) return { meetups: sampleMeetups(), sample: true };

    // Which host communities am I an active member of? Own membership
    // rows are readable under "community members visible" regardless of
    // the public-meetups migration. If this lookup fails, assume member
    // (the pre-migration behaviour, where only member meetups are
    // visible) rather than mislabeling meetups as open-to-join.
    let memberCommunityIds: Set<string> | null = null;
    const myMemberships = new Map<string, any>();
    if (myId) {
      const { data: memberships, error: membershipError } = await supabase
        .from('community_members')
        .select('community_id,role,status')
        .eq('user_id', myId);
      if (!membershipError && memberships) {
        memberCommunityIds = new Set(
          memberships.filter((r: any) => r.status === 'active').map((r: any) => r.community_id),
        );
        memberships.forEach((r: any) => myMemberships.set(r.community_id, r));
      }
    }

    // Prices live in a column added by the monetization migration; read
    // them separately so the list still works before it is applied.
    const priceByEvent = new Map<string, number>();
    const { data: priceRows } = await supabase
      .from('community_events').select('id,price_krw')
      .in('id', data.map((row: any) => row.id));
    (priceRows ?? []).forEach((row: any) => priceByEvent.set(row.id, row.price_krw ?? 0));

    // Per-event description + series id (groups unit migration). Read
    // separately like prices so the list works before it is applied;
    // until then the group description stands in, as before.
    const detailByEvent = new Map<string, { description: string; seriesId: string | null }>();
    const { data: detailRows } = await supabase
      .from('community_events').select('id,description,series_id')
      .in('id', data.map((row: any) => row.id));
    (detailRows ?? []).forEach((row: any) => detailByEvent.set(row.id, {
      description: row.description ?? '', seriesId: row.series_id ?? null,
    }));

    // Seed flag (seed unit migration), read separately like prices.
    // Before it is applied the [Sample] title prefix is the label.
    const seedEventIds = new Set<string>();
    const { data: seedRows } = await supabase
      .from('community_events').select('id,is_seed')
      .in('id', data.map((row: any) => row.id));
    (seedRows ?? []).forEach((row: any) => {
      if (row.is_seed) seedEventIds.add(row.id);
    });

    const meetups = await Promise.all(data.map(async (row: any): Promise<Meetup> => {
      const community = Array.isArray(row.communities) ? row.communities[0] : row.communities;
      const allRsvps = Array.isArray(row.event_rsvps) ? row.event_rsvps : [];
      const rsvps = allRsvps.filter((r: any) => r.status === 'going');
      const waitlisted = allRsvps.filter((r: any) => r.status === 'waitlisted');
      return {
        id: row.id,
        communityId: row.community_id,
        communityName: community?.name || 'MOAFANS community',
        topic: community?.topic || '',
        title: row.title ?? '',
        description: detailByEvent.get(row.id)?.description || community?.description || '',
        seriesId: detailByEvent.get(row.id)?.seriesId ?? null,
        startsAt: row.starts_at,
        timezone: row.timezone || 'Asia/Seoul',
        location: row.location ?? null,
        capacity: row.capacity ?? null,
        priceKrw: priceByEvent.get(row.id) ?? 0,
        goingCount: rsvps.length,
        waitlistCount: waitlisted.length,
        waitlistedByMe: !!myId && waitlisted.some((r: any) => r.user_id === myId),
        myWaitlistPosition: myWaitlistQueue(
          allRsvps.map((r: any) => ({
            userId: r.user_id ?? '',
            status: r.status ?? '',
            createdAt: r.created_at ?? '',
          })),
          myId,
        )?.position ?? null,
        rsvpedByMe: !!myId && rsvps.some((r: any) => r.user_id === myId),
        mine: !!myId && row.created_by === myId,
        hostId: row.created_by ?? null,
        member: memberCommunityIds === null
          || memberCommunityIds.has(row.community_id)
          || (!!myId && row.created_by === myId),
        joinPolicy: community?.join_policy || 'open',
        visibility: community?.visibility || 'public',
        coverUrl: community?.cover_path
          ? (await supabase.storage.from('moa-media').createSignedUrl(community.cover_path, 3600)).data?.signedUrl ?? null
          : null,
        myRole: myMemberships.get(row.community_id)?.role ?? (myId && row.created_by === myId ? 'host' : null),
        myStatus: myMemberships.get(row.community_id)?.status ?? (myId && row.created_by === myId ? 'active' : null),
        past: new Date(row.starts_at).getTime() < Date.now(),
        sample: false,
        seed: seedEventIds.has(row.id),
      };
    }));
    // Upcoming soonest first, then past most recent first (attendance
    // history / reviews live on past meetups).
    meetups.sort((a, b) => a.past === b.past
      ? (a.past ? b.startsAt.localeCompare(a.startsAt) : a.startsAt.localeCompare(b.startsAt))
      : (a.past ? 1 : -1));
    return { meetups, sample: false };
  } catch {
    return { meetups: sampleMeetups(), sample: true };
  }
}

type SupabaseLike = NonNullable<ReturnType<typeof getSupabaseClient>>;

/**
 * Flag a row as admin seed data. Separate update like price/description:
 * before 20261215_seed_empty_states_unit.sql the column does not exist
 * and the [Sample] title prefix carries the label, so a failed mark
 * must not fail the create. The migration's guard trigger restricts
 * marking to admins.
 */
async function markSeed(supabase: SupabaseLike, table: string, id: string): Promise<void> {
  await supabase.from(table).update({ is_seed: true }).eq('id', id);
}

async function requireUserId(supabase: SupabaseLike): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error('not-signed-in');
  const { data: profile } = await supabase
    .from('profiles').select('id').eq('id', user.id).maybeSingle();
  if (!profile) throw new Error('profile-missing');
  return user.id;
}

/**
 * RSVP or cancel.
 *
 * RLS: "rsvp self write" requires active membership of the host community.
 * For open communities we join first ("request community membership"
 * allows status=active when join_policy='open'), then write the RSVP.
 * Approval/invite communities cannot be joined this way; that surfaces as
 * an error until a membership-request flow exists.
 */
export type RsvpOutcome = 'going' | 'waitlisted' | 'cancelled';

/**
 * RSVP, join the waitlist, or cancel.
 *
 * RLS: "rsvp self write" requires active membership of the host community.
 * For open communities we join first ("request community membership"
 * allows status=active when join_policy='open'), then write the RSVP.
 * Approval/invite communities cannot be joined this way; that surfaces as
 * an error until a membership-request flow exists.
 *
 * Host tools unit: a full meetup no longer dead-ends. The member joins
 * the waitlist (event_rsvps.status='waitlisted', already in the core
 * schema) and is promoted first-come-first-served when a seat opens —
 * by the trigger in 20261215_host_tools_unit.sql, or by the host from
 * the roster. Cancelling works the same for going and waitlisted rows.
 */
export async function toggleRsvp(
  meetup: Meetup,
  currentlyGoing: boolean,
): Promise<RsvpOutcome> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const userId = await requireUserId(supabase);

  if (currentlyGoing || meetup.waitlistedByMe) {
    const { error } = await supabase
      .from('event_rsvps').delete().eq('event_id', meetup.id).eq('user_id', userId);
    if (error) throw error;
    return 'cancelled';
  }

  const full = meetup.capacity !== null && meetup.goingCount >= meetup.capacity;
  const status = full ? 'waitlisted' : 'going';

  // Paid meetups stop before checkout: no provider is connected, so an
  // RSVP must not silently become a free seat. Cancelling stays open.
  if (meetup.priceKrw > 0) throw new Error('payment-preparing');

  const { data: membership } = await supabase
    .from('community_members')
    .select('status')
    .eq('community_id', meetup.communityId)
    .eq('user_id', userId)
    .maybeSingle();
  if (!membership || membership.status !== 'active') {
    if (meetup.joinPolicy !== 'open') throw new Error('membership-required');
    if (membership) {
      // A stale pending/rejected row would make the join insert conflict
      // and leave the RSVP blocked by RLS. Own rows can be deleted
      // ("leave community or manager remove"), then rejoined as active.
      const { error: clearError } = await supabase
        .from('community_members')
        .delete()
        .eq('community_id', meetup.communityId)
        .eq('user_id', userId);
      if (clearError) throw clearError;
    }
    const { error: joinError } = await supabase
      .from('community_members')
      .insert({ community_id: meetup.communityId, user_id: userId, role: 'member', status: 'active' });
    if (joinError && joinError.code !== '23505') throw joinError;
  }

  const { error } = await supabase
    .from('event_rsvps')
    .upsert(
      { event_id: meetup.id, user_id: userId, status },
      { onConflict: 'event_id,user_id' },
    );
  if (error) {
    // No-show limit trigger (20261215_trust_safety_unit.sql).
    if (/no-show-limit/.test(error.message ?? '')) throw new Error('no-show-limit');
    throw error;
  }
  return status;
}

export type CreateMeetupInput = {
  title: string;
  description: string;
  startsAt: string; // ISO string
  timezone: string;
  location: string;
  capacity: number | null;
  priceKrw?: number;
  topic: string;
  joinPolicy: 'open' | 'approval';
  coverFile?: File | null;
  /** Admin seed tool only: label host group + event as sample data. */
  isSeed?: boolean;
};

/**
 * Create a meetup. community_events belongs to a community and only its
 * managers may write events ("community events manager write"), so we
 * create a public open community for the meetup first. The
 * on_community_created_moa trigger adds the creator as active host, which
 * satisfies the manager check for the event insert. The description lives
 * on the community because community_events has no description column.
 * If the event insert fails, the community is deleted to avoid orphans.
 */
export async function createMeetup(input: CreateMeetupInput): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const title = input.title.trim();
  if (title.length < 2 || title.length > 100) throw new Error('invalid-title');
  const userId = await requireUserId(supabase);

  // Cover image first (private moa-media, own folder; storage policy
  // "moa media read visible content" already covers communities.cover_path).
  let coverPath: string | null = null;
  if (input.coverFile) {
    const blob = await compressPhoto(input.coverFile);
    coverPath = `${userId}/community-cover-${crypto.randomUUID()}.jpg`;
    const { error: uploadError } = await supabase.storage
      .from('moa-media').upload(coverPath, blob, { contentType: 'image/jpeg' });
    if (uploadError) throw uploadError;
  }
  const { data: community, error: communityError } = await supabase
    .from('communities')
    .insert({
      created_by: userId,
      name: title.slice(0, 80),
      description: input.description.trim(),
      topic: input.topic,
      cover_path: coverPath,
      visibility: 'public',
      join_policy: input.joinPolicy,
      status: 'active',
    })
    .select('id')
    .single();
  if (communityError) {
    if (coverPath) await supabase.storage.from('moa-media').remove([coverPath]);
    throw communityError;
  }

  const { data: event, error: eventError } = await supabase
    .from('community_events')
    .insert({
      community_id: community.id,
      created_by: userId,
      title,
      starts_at: input.startsAt,
      timezone: input.timezone,
      location: input.location.trim() || null,
      capacity: input.capacity,
    })
    .select('id')
    .single();
  if (eventError) {
    await supabase.from('communities').delete().eq('id', community.id);
    if (coverPath) await supabase.storage.from('moa-media').remove([coverPath]);
    throw eventError;
  }
  if (input.isSeed) {
    await markSeed(supabase, 'communities', community.id);
    await markSeed(supabase, 'community_events', event.id);
  }
  const priceKrw = input.priceKrw ?? 0;
  if (priceKrw > 0) {
    // Separate update: before the monetization migration the column does
    // not exist, and a paid meetup must not be created as a free one.
    const { error: priceError } = await supabase
      .from('community_events').update({ price_krw: priceKrw }).eq('id', event.id);
    if (priceError) {
      await supabase.from('communities').delete().eq('id', community.id);
      if (coverPath) await supabase.storage.from('moa-media').remove([coverPath]);
      throw new Error('payment-preparing');
    }
  }
  return event.id as string;
}

/* ------------------------------------------------------------------ */
/* Community membership, board, attendees, reviews (Meetups unit).     */
/* Schema already supports these: communities.visibility/join_policy/ */
/* cover_path, community_members.role/status, community_posts. Only   */
/* event reviews need the new table in                                 */
/* supabase/migrations/20261214_meetups_unit.sql.                      */
/* ------------------------------------------------------------------ */

export type CommunityMember = {
  userId: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  role: 'host' | 'moderator' | 'member';
  status: 'pending' | 'active' | 'rejected';
  /** Group tools unit: marks my own row so manager actions never
   *  target myself. Optional for older fixtures. */
  mine?: boolean;
  /** Group detail unit: join/request date for the roster. */
  joinedAt?: string | null;
  /** Batch unit 32 intro cards: profile fields RLS already
   *  lets this viewer read. Empty when the profile row is
   *  hidden; private intros are filtered again in the card
   *  builder. Optional for older fixtures. */
  bio?: string;
  city?: string;
  interests?: string[];
  visibility?: 'public' | 'followers' | 'private' | null;
};

async function avatarUrl(supabase: SupabaseLike, path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data } = await supabase.storage.from('moa-media').createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

function profileOf(row: any) {
  return Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
}

/**
 * Request to join a community. RLS "request community membership" only
 * allows status='active' for open communities and 'pending' for approval
 * communities, so the client mirrors the policy instead of fighting it.
 */
export async function requestMembership(
  meetup: Pick<Meetup, 'communityId' | 'joinPolicy'>,
): Promise<'active' | 'pending'> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const userId = await requireUserId(supabase);
  const status = meetup.joinPolicy === 'approval' ? 'pending' : 'active';
  const { data: existing } = await supabase
    .from('community_members').select('status')
    .eq('community_id', meetup.communityId).eq('user_id', userId).maybeSingle();
  if (existing?.status === 'active') return 'active';
  if (existing?.status === 'pending') return 'pending';
  if (existing) {
    // Rejected row: clear it (own row delete is allowed) and re-request.
    await supabase.from('community_members').delete()
      .eq('community_id', meetup.communityId).eq('user_id', userId);
  }
  const { error } = await supabase.from('community_members').insert({
    community_id: meetup.communityId, user_id: userId, role: 'member', status,
  });
  if (error) throw error;
  return status;
}

/** Members + pending requests. RLS: active members see the whole list;
 *  non-members only ever see their own row, which is fine for the UI. */
export async function getCommunityMembers(communityId: string): Promise<CommunityMember[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  const { data, error } = await supabase
    .from('community_members')
    .select('user_id,role,status,created_at,profiles(username,display_name,avatar_path,bio,city,interests,visibility)')
    .eq('community_id', communityId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return Promise.all((data ?? []).map(async (row: any): Promise<CommunityMember> => {
    const profile = profileOf(row);
    return {
      userId: row.user_id,
      displayName: profile?.display_name || profile?.username || '',
      username: profile?.username || '',
      avatarUrl: await avatarUrl(supabase, profile?.avatar_path ?? null),
      role: row.role,
      status: row.status,
      mine: !!myId && row.user_id === myId,
      joinedAt: row.created_at ?? null,
      bio: profile?.bio ?? '',
      city: profile?.city ?? '',
      interests: Array.isArray(profile?.interests)
        ? profile.interests.filter(Boolean) : [],
      visibility: ['public', 'followers', 'private']
        .includes(profile?.visibility)
        ? profile.visibility : null,
    };
  }));
}

/**
 * Host/moderator actions: approve or decline a join request, promote or
 * demote a moderator. RLS "community manager updates membership" gates
 * this to active host/moderator rows; the UI additionally hides host
 * rows so the host role cannot be changed from here.
 */
export async function updateMembership(
  communityId: string,
  userId: string,
  patch: { status?: 'active' | 'rejected'; role?: 'moderator' | 'member' },
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('community_members').update(patch)
    .eq('community_id', communityId).eq('user_id', userId)
    .select('user_id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('not-manager');
}

/**
 * Remove a member from the group (group tools unit). RLS "leave
 * community or manager remove" already allows a manager delete; the
 * guard trigger in 20261215_group_tools_unit.sql additionally stops
 * moderators removing moderators/host and anyone removing the host.
 * The removed member can re-request to join under the join policy.
 */
export async function removeCommunityMember(
  communityId: string,
  userId: string,
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('community_members').delete()
    .eq('community_id', communityId).eq('user_id', userId)
    .select('user_id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('not-manager');
}

export type CommunityPost = {
  id: string;
  userId: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  body: string;
  createdAt: string;
  mine: boolean;
  /** 'announcement' posts are pinned in the group detail. The column
   *  arrives with 20261215_groups_meetups_unit.sql; before that every
   *  post reads as a plain board post. */
  kind: 'post' | 'announcement';
  /** Group tools unit: pinned announcements sort first. The column
   *  arrives with 20261215_group_tools_unit.sql; null before that. */
  pinnedAt: string | null;
  /** Group detail unit: board category + optional photo. Columns
   *  arrive with 20261215_group_detail_unit.sql; before that every
   *  post reads as 'general' with no photo. */
  category: BoardCategory;
  photoUrl: string | null;
  photoPath: string | null;
};

/** Community board. RLS: active members read and write; owner or manager
 *  deletes. Non-members get an empty list from RLS, not an error. */
export async function getCommunityPosts(communityId: string): Promise<CommunityPost[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  const { data, error } = await supabase
    .from('community_posts')
    .select('id,user_id,body,created_at,profiles(username,display_name,avatar_path)')
    .eq('community_id', communityId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  // Announcement kind (groups unit) and pinned_at (group tools unit)
  // are separate reads until their migrations are applied everywhere;
  // a missing pinned_at column falls back to kind only, and a missing
  // kind column simply means no announcements.
  const kindByPost = new Map<string, string>();
  const pinnedByPost = new Map<string, string | null>();
  const categoryByPost = new Map<string, BoardCategory>();
  const photoPathByPost = new Map<string, string | null>();
  const postIds = (data ?? []).map((row: any) => row.id);
  // Widest read first; each missing migration column drops one level
  // instead of breaking the board (detail -> tools -> groups -> core).
  const detailRead = await supabase
    .from('community_posts').select('id,kind,pinned_at,category,photo_path')
    .in('id', postIds);
  if (!detailRead.error && detailRead.data) {
    detailRead.data.forEach((row: any) => {
      kindByPost.set(row.id, row.kind);
      pinnedByPost.set(row.id, row.pinned_at ?? null);
      categoryByPost.set(row.id, normalizeBoardCategory(row.category));
      photoPathByPost.set(row.id, row.photo_path ?? null);
    });
  } else {
    const { data: pinnedRows, error: pinnedError } = await supabase
      .from('community_posts').select('id,kind,pinned_at')
      .in('id', postIds);
    if (!pinnedError && pinnedRows) {
      pinnedRows.forEach((row: any) => {
        kindByPost.set(row.id, row.kind);
        pinnedByPost.set(row.id, row.pinned_at ?? null);
      });
    } else {
      const { data: kindRows } = await supabase
        .from('community_posts').select('id,kind')
        .in('id', postIds);
      (kindRows ?? []).forEach((row: any) => kindByPost.set(row.id, row.kind));
    }
  }
  return Promise.all((data ?? []).map(async (row: any): Promise<CommunityPost> => {
    const profile = profileOf(row);
    return {
      id: row.id,
      userId: row.user_id,
      displayName: profile?.display_name || profile?.username || '',
      username: profile?.username || '',
      avatarUrl: await avatarUrl(supabase, profile?.avatar_path ?? null),
      body: row.body ?? '',
      createdAt: row.created_at,
      mine: !!myId && row.user_id === myId,
      kind: kindByPost.get(row.id) === 'announcement' ? 'announcement' : 'post',
      pinnedAt: pinnedByPost.get(row.id) ?? null,
      category: categoryByPost.get(row.id) ?? 'general',
      photoPath: photoPathByPost.get(row.id) ?? null,
      photoUrl: await avatarUrl(supabase, photoPathByPost.get(row.id) ?? null),
    };
  }));
}

export type CommunityPostOptions = {
  /** Group detail unit board category; announcements stay 'general'. */
  category?: BoardCategory;
  /** Optional board photo (compressed, EXIF stripped). */
  photoFile?: File | null;
};

export async function createCommunityPost(
  communityId: string,
  body: string,
  kind: 'post' | 'announcement' = 'post',
  options: CommunityPostOptions = {},
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const trimmed = body.trim();
  if (!trimmed && !options.photoFile) throw new Error('empty-post');
  const userId = await requireUserId(supabase);
  const category = kind === 'announcement'
    ? 'general'
    : normalizeBoardCategory(options.category);
  // A photo post still needs body text for the core check constraint;
  // the screen supplies a localized placeholder when only a photo is
  // attached, so an empty body here is a caller error.
  if (!trimmed) throw new Error('empty-post');
  let photoPath: string | null = null;
  if (options.photoFile) {
    const blob = await compressPhoto(options.photoFile);
    photoPath = `${userId}/community-posts/${communityId}/${crypto.randomUUID()}.jpg`;
    const { error: uploadError } = await supabase.storage
      .from('moa-media').upload(photoPath, blob, { contentType: 'image/jpeg' });
    if (uploadError) throw uploadError;
  }
  const row: Record<string, unknown> = {
    community_id: communityId, user_id: userId, body: trimmed.slice(0, 5000),
  };
  const wantsDetail = category !== 'general' || !!photoPath;
  if (kind === 'announcement') row.kind = kind;
  if (wantsDetail) {
    row.category = category;
    row.photo_path = photoPath;
  }
  const { error } = await supabase.from('community_posts').insert(row);
  if (!error) return;
  if (photoPath) await supabase.storage.from('moa-media').remove([photoPath]);
  // Before the groups migration there is no kind column (and no
  // manager-only announcement policy). Surface that instead of
  // silently downgrading an announcement to a plain post.
  if (kind === 'announcement'
    && (error.code === '42703' || /kind/.test(error.message ?? ''))) {
    throw new Error('announcements-unavailable');
  }
  // Same honesty for category/photo: never drop them silently.
  if (wantsDetail
    && (error.code === '42703' || /category|photo_path/.test(error.message ?? ''))) {
    throw new Error('group-detail-unavailable');
  }
  throw error;
}

export async function deleteCommunityPost(postId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  // Photo cleanup is best-effort and separate: before the detail
  // migration there is no photo_path column to read.
  const { data: photoRows } = await supabase
    .from('community_posts').select('photo_path').eq('id', postId);
  const photoPath = photoRows?.[0]?.photo_path ?? null;
  const { data, error } = await supabase
    .from('community_posts').delete().eq('id', postId).select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('not-allowed');
  if (photoPath) await supabase.storage.from('moa-media').remove([photoPath]);
}

/**
 * Pin or unpin an announcement (group tools unit, managers only).
 * Before 20261215_group_tools_unit.sql there is no pinned_at column;
 * surface that as 'pin-unavailable' instead of a raw database error.
 */
export async function setCommunityPostPinned(
  postId: string,
  pinned: boolean,
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('community_posts')
    .update({ pinned_at: pinned ? new Date().toISOString() : null })
    .eq('id', postId)
    .select('id');
  if (error) {
    if (error.code === '42703' || /pinned_at/.test(error.message ?? '')) {
      throw new Error('pin-unavailable');
    }
    throw error;
  }
  if (!data || data.length === 0) throw new Error('not-manager');
}

export type Attendee = {
  userId: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  /** Batch unit 14: profile interests, for the shared-interest
   *  summary. Already public on the member profile. */
  interests: string[];
};

/** Going list (attendance record for past meetups). RLS mirrors event
 *  visibility: members, plus public-open discovery once applied. */
export async function getAttendees(eventId: string): Promise<Attendee[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('event_rsvps')
    .select('user_id,profiles(username,display_name,avatar_path,interests)')
    .eq('event_id', eventId)
    .eq('status', 'going')
    .order('created_at', { ascending: true });
  if (error) throw error;
  return Promise.all((data ?? []).map(async (row: any): Promise<Attendee> => {
    const profile = profileOf(row);
    return {
      userId: row.user_id,
      displayName: profile?.display_name || profile?.username || '',
      username: profile?.username || '',
      avatarUrl: await avatarUrl(supabase, profile?.avatar_path ?? null),
      interests: Array.isArray(profile?.interests)
        ? profile.interests.filter(Boolean) : [],
    };
  }));
}

export type EventReview = {
  id: string;
  userId: string;
  displayName: string;
  username: string;
  rating: number;
  body: string;
  createdAt: string;
  mine: boolean;
};

export type ReviewsResult = { reviews: EventReview[]; available: boolean };

/**
 * Reviews live in event_reviews (20261214_meetups_unit.sql). Until that
 * migration is applied the table does not exist; report available=false
 * so the UI shows a calm note instead of an error, same pattern as the
 * notifications fallback.
 */
export async function getEventReviews(eventId: string): Promise<ReviewsResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { reviews: [], available: false };
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  const { data, error } = await supabase
    .from('event_reviews')
    .select('id,user_id,rating,body,created_at,profiles(username,display_name)')
    .eq('event_id', eventId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) return { reviews: [], available: false };
  return {
    available: true,
    reviews: (data ?? []).map((row: any): EventReview => {
      const profile = profileOf(row);
      return {
        id: row.id,
        userId: row.user_id,
        displayName: profile?.display_name || profile?.username || '',
        username: profile?.username || '',
        rating: row.rating,
        body: row.body ?? '',
        createdAt: row.created_at,
        mine: !!myId && row.user_id === myId,
      };
    }),
  };
}

/** One review per attendee per meetup (unique constraint + upsert). RLS
 *  in the migration requires a 'going' RSVP on a past event. */
export async function saveEventReview(eventId: string, rating: number, body: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error('invalid-rating');
  const userId = await requireUserId(supabase);
  const { error } = await supabase.from('event_reviews').upsert(
    { event_id: eventId, user_id: userId, rating, body: body.trim().slice(0, 1000) },
    { onConflict: 'event_id,user_id' },
  );
  if (error) {
    if (error.code === '42P01' || /event_reviews/.test(error.message ?? '')) {
      throw new Error('reviews-unavailable');
    }
    throw error;
  }
}

/* ------------------------------------------------------------------ */
/* Groups vs meetups (groups unit). A group is the persistent space   */
/* (communities row: members, board, announcements, group chat); a    */
/* meetup is one dated event inside it (community_events row). The    */
/* group survives after a meetup ends, so reviews and the board keep  */
/* living in the group, and managers create the next occurrence       */
/* (optionally a weekly series) from the group detail.                */
/* ------------------------------------------------------------------ */

export type Group = {
  id: string;
  name: string;
  description: string;
  topic: string;
  coverUrl: string | null;
  joinPolicy: string;
  visibility: string;
  /** Active members; only readable for groups I belong to (members RLS),
   *  null hides the count instead of showing a wrong 0/1. */
  memberCount: number | null;
  upcomingCount: number;
  pastCount: number;
  nextStartsAt: string | null;
  member: boolean;
  mine: boolean;
  myRole: 'host' | 'moderator' | 'member' | null;
  myStatus: 'pending' | 'active' | 'rejected' | null;
  sample: boolean;
  /** Real group created by the admin seed tool, labeled as a sample. */
  seed?: boolean;
  createdAt?: string;
  /** Group tools unit: 'archived' groups are hidden from discovery
   *  and shown only to their members, who can restore them (host).
   *  The status column is core schema, so this works pre-migration. */
  status?: 'active' | 'archived';
  /** Storage path of the cover, kept so a duplicate can reuse it. */
  coverPath?: string | null;
  /** Room spec: host-chosen features. Default board+chat on. */
  boardEnabled?: boolean;
  chatEnabled?: boolean;
  serviceEnabled?: boolean;
  inquiryEnabled?: boolean;
  roomFeatures?: RoomFeatureFlags;
  accentColor?: string;
};

export type GroupsResult = { groups: Group[]; sample: boolean };

function sampleGroups(): Group[] {
  return sampleMeetups().map((meetup) => ({
    id: meetup.communityId,
    name: meetup.communityName,
    description: meetup.description,
    topic: meetup.topic,
    coverUrl: null,
    joinPolicy: meetup.joinPolicy,
    visibility: meetup.visibility,
    memberCount: null,
    upcomingCount: 1,
    pastCount: 0,
    nextStartsAt: meetup.startsAt,
    member: false,
    mine: false,
    myRole: null,
    myStatus: null,
    sample: true,
    status: 'active' as const,
    coverPath: null,
    boardEnabled: true, chatEnabled: true,
    serviceEnabled: false, inquiryEnabled: false,
    roomFeatures: normalizeRoomFeatures(null),
  }));
}

/**
 * Groups I can see: public groups plus groups I belong to
 * ("communities public or member" RLS). My groups first, then groups
 * with the soonest upcoming meetup. Empty/failed reads fall back to
 * labeled samples, same as meetups.
 */
export async function getGroups(): Promise<GroupsResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { groups: sampleGroups(), sample: true };
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const myId = sessionData.session?.user.id ?? null;
    const { data, error } = await supabase
      .from('communities')
      .select('id,created_by,name,description,topic,cover_path,visibility,join_policy,status,created_at')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) throw error;
    if (!data || data.length === 0) return { groups: sampleGroups(), sample: true };

    const myMemberships = new Map<string, any>();
    if (myId) {
      const { data: memberships } = await supabase
        .from('community_members')
        .select('community_id,role,status')
        .eq('user_id', myId);
      (memberships ?? []).forEach((row: any) => myMemberships.set(row.community_id, row));
    }

    // Event counts per group. RLS limits this to member + public-open
    // events, so counts for approval groups I have not joined may read
    // low; the UI labels them as upcoming meetups, not a census.
    const { data: events } = await supabase
      .from('community_events')
      .select('community_id,starts_at')
      .in('community_id', data.map((row: any) => row.id))
      .order('starts_at', { ascending: true })
      .limit(500);
    const now = Date.now();
    const eventsByGroup = new Map<string, { upcoming: number; past: number; next: string | null }>();
    (events ?? []).forEach((row: any) => {
      const entry = eventsByGroup.get(row.community_id) ?? { upcoming: 0, past: 0, next: null };
      if (new Date(row.starts_at).getTime() >= now) {
        entry.upcoming += 1;
        if (!entry.next) entry.next = row.starts_at;
      } else {
        entry.past += 1;
      }
      eventsByGroup.set(row.community_id, entry);
    });

    // Member counts only where RLS lets me read the roster (my groups).
    const memberCountByGroup = new Map<string, number>();
    const myGroupIds = data
      .filter((row: any) => myMemberships.get(row.id)?.status === 'active')
      .map((row: any) => row.id);
    if (myGroupIds.length > 0) {
      const { data: roster } = await supabase
        .from('community_members')
        .select('community_id')
        .in('community_id', myGroupIds)
        .eq('status', 'active');
      (roster ?? []).forEach((row: any) => {
        memberCountByGroup.set(row.community_id, (memberCountByGroup.get(row.community_id) ?? 0) + 1);
      });
    }

    // Seed flag (seed unit migration), read separately like meetup
    // prices; the [Sample] name prefix labels groups before it lands.
    const seedGroupIds = new Set<string>();
    const { data: seedRows } = await supabase
      .from('communities').select('id,is_seed')
      .in('id', data.map((row: any) => row.id));
    (seedRows ?? []).forEach((row: any) => {
      if (row.is_seed) seedGroupIds.add(row.id);
    });

    const featureByGroup = new Map<string, any>();
    const { data: featureRows } = await supabase
      .from('communities')
      .select('id,board_enabled,chat_enabled,service_enabled,inquiry_enabled,feature_flags,accent_color')
      .in('id', data.map((row: any) => row.id));
    (featureRows ?? []).forEach((row: any) => featureByGroup.set(row.id, row));
    if (!featureRows) {
      const { data: legacyRows } = await supabase.from('communities')
        .select('id,board_enabled,chat_enabled,service_enabled,inquiry_enabled')
        .in('id', data.map((row: any) => row.id));
      (legacyRows ?? []).forEach((row: any) => featureByGroup.set(row.id, row));
    }

    const groups = await Promise.all(data.map(async (row: any): Promise<Group> => {
      const membership = myMemberships.get(row.id);
      const counts = eventsByGroup.get(row.id);
      return {
        id: row.id,
        name: row.name ?? '',
        description: row.description ?? '',
        topic: row.topic ?? '',
        coverUrl: row.cover_path
          ? (await supabase.storage.from('moa-media').createSignedUrl(row.cover_path, 3600)).data?.signedUrl ?? null
          : null,
        joinPolicy: row.join_policy || 'open',
        visibility: row.visibility || 'public',
        memberCount: memberCountByGroup.get(row.id) ?? null,
        upcomingCount: counts?.upcoming ?? 0,
        pastCount: counts?.past ?? 0,
        nextStartsAt: counts?.next ?? null,
        member: membership?.status === 'active' || (!!myId && row.created_by === myId),
        mine: !!myId && row.created_by === myId,
        myRole: membership?.role ?? (myId && row.created_by === myId ? 'host' : null),
        myStatus: membership?.status ?? (myId && row.created_by === myId ? 'active' : null),
        sample: false,
        seed: seedGroupIds.has(row.id),
        createdAt: row.created_at ?? '',
        status: row.status === 'archived' ? 'archived' as const : 'active' as const,
        coverPath: row.cover_path ?? null,
        boardEnabled: featureByGroup.get(row.id)?.board_enabled !== false,
        chatEnabled: featureByGroup.get(row.id)?.chat_enabled !== false,
        serviceEnabled: featureByGroup.get(row.id)?.service_enabled === true,
        inquiryEnabled: featureByGroup.get(row.id)?.inquiry_enabled === true,
        roomFeatures: normalizeRoomFeatures(
          featureByGroup.get(row.id)?.feature_flags, {
            boardEnabled: featureByGroup.get(row.id)?.board_enabled !== false,
            chatEnabled: featureByGroup.get(row.id)?.chat_enabled !== false,
            serviceEnabled: featureByGroup.get(row.id)?.service_enabled === true,
            inquiryEnabled: featureByGroup.get(row.id)?.inquiry_enabled === true,
          }),
        accentColor: featureByGroup.get(row.id)?.accent_color ?? undefined,
      };
    }));
    // Archived groups leave discovery: only their members still see
    // them (to restore from the detail). Everyone else never does.
    const visibleGroups = groups.filter(
      (group) => group.status !== 'archived' || group.member,
    );
    if (visibleGroups.length === 0) return { groups: sampleGroups(), sample: true };
    visibleGroups.sort((a, b) => {
      if ((a.status === 'archived') !== (b.status === 'archived')) {
        return a.status === 'archived' ? 1 : -1;
      }
      if (a.member !== b.member) return a.member ? -1 : 1;
      if (a.nextStartsAt && b.nextStartsAt) return a.nextStartsAt.localeCompare(b.nextStartsAt);
      if (a.nextStartsAt) return -1;
      if (b.nextStartsAt) return 1;
      return b.upcomingCount - a.upcomingCount;
    });
    return { groups: visibleGroups, sample: false };
  } catch {
    return { groups: sampleGroups(), sample: true };
  }
}

export type CreateGroupInput = {
  name: string;
  description: string;
  topic: string;
  joinPolicy: 'open' | 'approval';
  visibility?: 'public' | 'private';
  boardEnabled?: boolean;
  chatEnabled?: boolean;
  serviceEnabled?: boolean;
  inquiryEnabled?: boolean;
  roomFeatures?: RoomFeatureFlags;
  accentColor?: string;
  coverFile?: File | null;
  /** Admin seed tool only: label the group as sample data. */
  isSeed?: boolean;
};

/** Create a persistent group with no meetup yet. The host trigger adds
 *  the creator as active host; meetups are added from the group detail. */
export async function createGroup(input: CreateGroupInput): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) throw new Error('invalid-name');
  const userId = await requireUserId(supabase);
  let coverPath: string | null = null;
  if (input.coverFile) {
    const blob = await compressPhoto(input.coverFile);
    coverPath = `${userId}/community-cover-${crypto.randomUUID()}.jpg`;
    const { error: uploadError } = await supabase.storage
      .from('moa-media').upload(coverPath, blob, { contentType: 'image/jpeg' });
    if (uploadError) throw uploadError;
  }
  const base = {
    created_by: userId,
    name,
    description: input.description.trim().slice(0, 1000),
    topic: input.topic,
    cover_path: coverPath,
    visibility: input.visibility ?? 'public',
    join_policy: input.visibility === 'private' ? 'approval' : input.joinPolicy,
    status: 'active',
  };
  let { data, error } = await supabase
    .from('communities')
    .insert({
      ...base,
      board_enabled: input.boardEnabled !== false,
      chat_enabled: input.chatEnabled !== false,
      service_enabled: input.serviceEnabled === true,
      inquiry_enabled: input.inquiryEnabled === true,
      feature_flags: input.roomFeatures ?? {},
      accent_color: input.accentColor ?? '#c9a45c',
    })
    .select('id')
    .single();
  if (error && /board_enabled|chat_enabled|service_enabled|inquiry_enabled|feature_flags|accent_color/.test(error.message ?? '')) {
    // Room-spec migration not applied yet: create the room plainly.
    ({ data, error } = await supabase
      .from('communities').insert(base).select('id').single());
  }
  if (error) {
    if (coverPath) await supabase.storage.from('moa-media').remove([coverPath]);
    throw error;
  }
  if (!data) throw new Error('create-failed');
  if (input.isSeed) await markSeed(supabase, 'communities', data.id);
  return data.id as string;
}

/**
 * Duplicate a group with the same settings (group tools unit, host
 * only in the UI). Members, board, and meetups do not carry over: the
 * copy starts as a fresh space the host can shape, same as Facebook
 * group duplication. The cover storage path is shared with the
 * original; replacing one cover later uploads a new path.
 */
export async function duplicateGroup(
  source: Pick<Group, 'description' | 'topic' | 'joinPolicy' | 'visibility' | 'coverPath'>,
  name: string,
): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 80) throw new Error('invalid-name');
  const userId = await requireUserId(supabase);
  const { data, error } = await supabase
    .from('communities')
    .insert({
      created_by: userId,
      name: trimmed,
      description: source.description.slice(0, 1000),
      topic: source.topic,
      // Only carry a cover from the duplicator's own storage folder;
      // the database guard rejects paths into another member's folder.
      cover_path: source.coverPath?.startsWith(`${userId}/`)
        ? source.coverPath : null,
      visibility: source.visibility || 'public',
      join_policy: source.joinPolicy || 'open',
      status: 'active',
    })
    .select('id')
    .single();
  if (error) throw error;
  return data.id as string;
}

/**
 * Archive or restore a group (group tools unit, host only in the UI;
 * the guard trigger enforces host-only status changes in the
 * database). Archived groups leave discovery and the explore home,
 * members keep read access, and nothing is deleted.
 */
export async function setGroupArchived(
  groupId: string,
  archived: boolean,
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('communities')
    .update({
      status: archived ? 'archived' : 'active',
      updated_at: new Date().toISOString(),
    })
    .eq('id', groupId)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('not-manager');
}

/** Weekly occurrence start times, first occurrence included. Count is
 *  clamped to 1..12 so a series stays a season, not a forever rule. */
export function weeklyStarts(startsAtIso: string, count: number): string[] {
  const first = new Date(startsAtIso).getTime();
  if (Number.isNaN(first)) return [];
  const total = Math.min(12, Math.max(1, Math.floor(count) || 1));
  return Array.from({ length: total }, (_, i) =>
    new Date(first + i * 7 * 24 * 3600_000).toISOString());
}

export type CreateGroupMeetupInput = {
  title: string;
  description: string;
  startsAt: string;
  timezone: string;
  location: string;
  capacity: number | null;
  /** Weekly occurrences including the first (1 = one-off). */
  repeatWeeks: number;
  /** Admin seed tool only: label the event(s) as sample data. */
  isSeed?: boolean;
};

/**
 * Create a meetup (or weekly series) inside an existing group. RLS
 * "community events manager write" gates this to host/moderator, so a
 * plain member gets an error the UI turns into a manager-only note.
 * Occurrences are real rows, so RSVP/reviews work per date and the
 * group keeps living after each one ends. If a later occurrence fails,
 * earlier ones stay (they are valid meetups) and the error surfaces.
 */
export async function createGroupMeetup(
  groupId: string,
  input: CreateGroupMeetupInput,
): Promise<string[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const title = input.title.trim();
  if (title.length < 2 || title.length > 100) throw new Error('invalid-title');
  const starts = weeklyStarts(input.startsAt, input.repeatWeeks);
  if (starts.length === 0) throw new Error('invalid-date');
  const userId = await requireUserId(supabase);
  const seriesId = starts.length > 1 ? crypto.randomUUID() : null;
  const ids: string[] = [];
  for (const startsAt of starts) {
    const { data: event, error } = await supabase
      .from('community_events')
      .insert({
        community_id: groupId,
        created_by: userId,
        title,
        starts_at: startsAt,
        timezone: input.timezone,
        location: input.location.trim() || null,
        capacity: input.capacity,
      })
      .select('id')
      .single();
    if (error) {
      if (ids.length === 0 && (error.code === '42501' || /row-level security/i.test(error.message ?? ''))) {
        throw new Error('not-manager');
      }
      throw error;
    }
    ids.push(event.id as string);
    if (input.isSeed) await markSeed(supabase, 'community_events', event.id);
    // Description/series columns arrive with the groups migration.
    // Before that the meetup still exists; the group description shows.
    const description = input.description.trim().slice(0, 1000);
    if (description || seriesId) {
      await supabase.from('community_events')
        .update({ description, series_id: seriesId })
        .eq('id', event.id);
    }
  }
  return ids;
}

/* ------------------------------------------------------------------ */
/* Host tools unit: roster export, waitlist promotion, duplicate,     */
/* reschedule. Announcements reuse community_posts kind='announcement' */
/* (groups unit); the meetup detail now surfaces them to managers.    */
/* ------------------------------------------------------------------ */

/**
 * Full roster (going + waitlisted) for the host check-in sheet and CSV
 * export. RLS mirrors event visibility; the UI only offers the export
 * to managers. Ordered going-first, waitlist in queue order.
 */
export async function getEventRoster(eventId: string): Promise<RosterEntry[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('event_rsvps')
    .select('user_id,status,created_at,profiles(username,display_name)')
    .eq('event_id', eventId)
    .in('status', ['going', 'waitlisted'])
    .order('created_at', { ascending: true });
  if (error) throw error;
  const entries = (data ?? []).map((row: any): RosterEntry => {
    const profile = profileOf(row);
    return {
      userId: row.user_id,
      displayName: profile?.display_name || profile?.username || '',
      username: profile?.username || '',
      status: row.status === 'waitlisted' ? 'waitlisted' : 'going',
      rsvpedAt: row.created_at ?? '',
    };
  });
  return sortRoster(entries);
}

/**
 * Host manually promotes a waitlisted member when a seat is open.
 * Needs the manager update policy in 20261215_host_tools_unit.sql;
 * before it is applied RLS blocks the update and this reports
 * 'host-tools-unavailable' instead of pretending. Automatic promotion
 * on cancellation is the same migration's trigger.
 */
export async function promoteWaitlisted(eventId: string, userId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('event_rsvps')
    .update({ status: 'going' })
    .eq('event_id', eventId)
    .eq('user_id', userId)
    .eq('status', 'waitlisted')
    .select('user_id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('host-tools-unavailable');
}

/**
 * Duplicate a meetup inside the same group, one week later (see
 * duplicateStartsAt). Managers only, same RLS as creating a group
 * meetup. Price/description/series columns are copied best-effort in
 * separate updates so duplication works before those migrations; a
 * paid meetup whose price cannot be copied is rolled back rather
 * than silently becoming free.
 */
export async function duplicateMeetup(meetup: Meetup): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const userId = await requireUserId(supabase);
  const { data: event, error } = await supabase
    .from('community_events')
    .insert({
      community_id: meetup.communityId,
      created_by: userId,
      title: meetup.title.slice(0, 100),
      starts_at: duplicateStartsAt(meetup.startsAt),
      timezone: meetup.timezone,
      location: meetup.location,
      capacity: meetup.capacity,
    })
    .select('id')
    .single();
  if (error) {
    if (error.code === '42501' || /row-level security/i.test(error.message ?? '')) {
      throw new Error('not-manager');
    }
    throw error;
  }
  if (meetup.description) {
    await supabase.from('community_events')
      .update({ description: meetup.description.slice(0, 1000) })
      .eq('id', event.id);
  }
  if (meetup.priceKrw > 0) {
    const { error: priceError } = await supabase
      .from('community_events').update({ price_krw: meetup.priceKrw }).eq('id', event.id);
    if (priceError) {
      await supabase.from('community_events').delete().eq('id', event.id);
      throw new Error('payment-preparing');
    }
  }
  return event.id as string;
}

/**
 * Move a meetup (and optionally its place). Host only: the manager
 * write policy also requires created_by = auth.uid(). Attendees and
 * the waitlist are notified by the trigger in
 * 20261215_host_tools_unit.sql ('meetup_rescheduled'); before that
 * migration the change still applies, just without the notification.
 */
export async function rescheduleMeetup(
  meetup: Meetup,
  startsAtIso: string,
  location: string,
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const when = new Date(startsAtIso);
  if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now()) {
    throw new Error('invalid-date');
  }
  const { data, error } = await supabase
    .from('community_events')
    .update({ starts_at: when.toISOString(), location: location.trim() || null })
    .eq('id', meetup.id)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('not-manager');
}

/* Room spec: host feature toggles + business inquiries. */

export type RoomFeatures = {
  boardEnabled: boolean;
  chatEnabled: boolean;
  serviceEnabled: boolean;
  inquiryEnabled: boolean;
  roomFeatures?: RoomFeatureFlags;
  accentColor?: string;
  joinPolicy?: 'open' | 'approval';
};

export async function updateRoomFeatures(
  communityId: string, features: RoomFeatures,
): Promise<void> {
  if (!features.boardEnabled && !features.chatEnabled) {
    throw new Error('room-feature-required');
  }
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const patch: Record<string, unknown> = {
    board_enabled: features.boardEnabled,
    chat_enabled: features.chatEnabled,
    service_enabled: features.serviceEnabled,
    inquiry_enabled: features.inquiryEnabled,
  };
  if (features.roomFeatures) patch.feature_flags = features.roomFeatures;
  if (features.accentColor) patch.accent_color = features.accentColor;
  if (features.joinPolicy) patch.join_policy = features.joinPolicy;
  let { error } = await supabase.from('communities')
    .update(patch).eq('id', communityId);
  if (error && /feature_flags|accent_color/.test(error.message ?? '')) {
    // Feature-flag migration not applied yet: keep legacy toggles.
    delete patch.feature_flags; delete patch.accent_color;
    ({ error } = await supabase.from('communities')
      .update(patch).eq('id', communityId));
  }
  if (error) throw error;
}

export async function setCommunityPostHidden(
  postId: string, hidden: boolean,
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { error } = await supabase.from('community_posts')
    .update({ hidden_at: hidden ? new Date().toISOString() : null })
    .eq('id', postId);
  if (error) throw error;
}

export type RoomInquiryStatus =
  | 'received' | 'reviewing' | 'quote_sent' | 'reservation_requested'
  | 'confirmed' | 'completed' | 'cancelled' | 'rejected';

export type RoomInquiry = {
  id: string;
  communityId: string;
  requesterId: string;
  mine: boolean;
  body: string;
  startsOn: string | null;
  endsOn: string | null;
  status: RoomInquiryStatus;
  quoteAmount: number | null;
  reply: string;
  createdAt: string;
};

export async function getRoomInquiries(
  communityId: string,
): Promise<RoomInquiry[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  const { data, error } = await supabase.from('room_inquiries')
    .select('id,community_id,requester_id,body,starts_on,ends_on,status,quote_amount,reply,created_at')
    .eq('community_id', communityId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) return [];
  return (data ?? []).map((row: any) => ({
    id: row.id, communityId: row.community_id,
    requesterId: row.requester_id, mine: row.requester_id === myId,
    body: row.body ?? '', startsOn: row.starts_on ?? null,
    endsOn: row.ends_on ?? null, status: row.status,
    quoteAmount: row.quote_amount ?? null, reply: row.reply ?? '',
    createdAt: row.created_at ?? '',
  }));
}

export async function createRoomInquiry(input: {
  communityId: string; body: string;
  startsOn?: string | null; endsOn?: string | null;
}): Promise<void> {
  const body = input.body.trim();
  if (body.length < 2) throw new Error('invalid-body');
  if (input.startsOn && input.endsOn && input.endsOn < input.startsOn) {
    throw new Error('invalid-dates');
  }
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const userId = await requireUserId(supabase);
  const { error } = await supabase.from('room_inquiries').insert({
    community_id: input.communityId, requester_id: userId, body,
    starts_on: input.startsOn || null, ends_on: input.endsOn || null,
  });
  if (error) throw error;
}

export async function updateRoomInquiry(
  inquiryId: string,
  patch: { status: RoomInquiryStatus; quoteAmount?: number | null; reply?: string },
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { error } = await supabase.from('room_inquiries').update({
    status: patch.status,
    ...(patch.quoteAmount !== undefined
      ? { quote_amount: patch.quoteAmount } : {}),
    ...(patch.reply !== undefined ? { reply: patch.reply } : {}),
    updated_at: new Date().toISOString(),
  }).eq('id', inquiryId);
  if (error) throw error;
}
