import { getSupabaseClient } from '../../lib/supabase/client';
import { POST_TOPICS } from '../feed/feedApi';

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
  goingCount: number;
  rsvpedByMe: boolean;
  mine: boolean;
  /** Active member of the host community. False for public open meetups
   * discovered before joining (visible once the public-meetups RLS
   * migration is applied); RSVP joins the community first. */
  member: boolean;
  joinPolicy: string;
  sample: boolean;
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
      capacity: 8, goingCount: 7, rsvpedByMe: false, mine: false, member: false, joinPolicy: 'open', sample: true,
    },
    {
      id: 'sample-meetup-2', communityId: 'sample-community-2',
      communityName: 'Han River Runners', topic: 'Running',
      title: 'Sunrise 5K, all paces welcome',
      description: 'Easy out-and-back along the river. Coffee after for anyone who wants to stay.',
      startsAt: next(5, 7), timezone: 'Asia/Seoul', location: 'Yeouido Hangang Park, Gate 2',
      capacity: 20, goingCount: 12, rsvpedByMe: false, mine: false, member: false, joinPolicy: 'open', sample: true,
    },
    {
      id: 'sample-meetup-3', communityId: 'sample-community-3',
      communityName: 'Home Cooking Exchange', topic: 'Cooking',
      title: 'One recipe from your hometown',
      description: 'Each person brings one dish and the story behind it. Six dishes last time, zero leftovers.',
      startsAt: next(8, 18), timezone: 'Asia/Seoul', location: 'Seongsu shared kitchen',
      capacity: 10, goingCount: 10, rsvpedByMe: false, mine: false, member: false, joinPolicy: 'open', sample: true,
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
      .select('id,community_id,created_by,title,starts_at,timezone,location,capacity,communities(name,description,topic,join_policy),event_rsvps(user_id,status)')
      .gte('starts_at', new Date().toISOString())
      .order('starts_at', { ascending: true })
      .limit(50);
    if (error) throw error;
    if (!data || data.length === 0) return { meetups: sampleMeetups(), sample: true };

    // Which host communities am I an active member of? Own membership
    // rows are readable under "community members visible" regardless of
    // the public-meetups migration. If this lookup fails, assume member
    // (the pre-migration behaviour, where only member meetups are
    // visible) rather than mislabeling meetups as open-to-join.
    let memberCommunityIds: Set<string> | null = null;
    if (myId) {
      const { data: memberships, error: membershipError } = await supabase
        .from('community_members')
        .select('community_id')
        .eq('user_id', myId)
        .eq('status', 'active');
      if (!membershipError && memberships) {
        memberCommunityIds = new Set(memberships.map((r: any) => r.community_id));
      }
    }

    const meetups = data.map((row: any): Meetup => {
      const community = Array.isArray(row.communities) ? row.communities[0] : row.communities;
      const rsvps = (Array.isArray(row.event_rsvps) ? row.event_rsvps : [])
        .filter((r: any) => r.status === 'going');
      return {
        id: row.id,
        communityId: row.community_id,
        communityName: community?.name || 'MOA community',
        topic: community?.topic || '',
        title: row.title ?? '',
        description: community?.description ?? '',
        startsAt: row.starts_at,
        timezone: row.timezone || 'Asia/Seoul',
        location: row.location ?? null,
        capacity: row.capacity ?? null,
        goingCount: rsvps.length,
        rsvpedByMe: !!myId && rsvps.some((r: any) => r.user_id === myId),
        mine: !!myId && row.created_by === myId,
        member: memberCommunityIds === null
          || memberCommunityIds.has(row.community_id)
          || (!!myId && row.created_by === myId),
        joinPolicy: community?.join_policy || 'open',
        sample: false,
      };
    });
    return { meetups, sample: false };
  } catch {
    return { meetups: sampleMeetups(), sample: true };
  }
}

type SupabaseLike = NonNullable<ReturnType<typeof getSupabaseClient>>;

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
export async function toggleRsvp(meetup: Meetup, currentlyGoing: boolean): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const userId = await requireUserId(supabase);

  if (currentlyGoing) {
    const { error } = await supabase
      .from('event_rsvps').delete().eq('event_id', meetup.id).eq('user_id', userId);
    if (error) throw error;
    return;
  }

  if (meetup.capacity !== null && meetup.goingCount >= meetup.capacity) {
    throw new Error('meetup-full');
  }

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
      { event_id: meetup.id, user_id: userId, status: 'going' },
      { onConflict: 'event_id,user_id' },
    );
  if (error) throw error;
}

export type CreateMeetupInput = {
  title: string;
  description: string;
  startsAt: string; // ISO string
  timezone: string;
  location: string;
  capacity: number | null;
  topic: string;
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

  const { data: community, error: communityError } = await supabase
    .from('communities')
    .insert({
      created_by: userId,
      name: title.slice(0, 80),
      description: input.description.trim(),
      topic: input.topic,
      visibility: 'public',
      join_policy: 'open',
      status: 'active',
    })
    .select('id')
    .single();
  if (communityError) throw communityError;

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
    throw eventError;
  }
  return event.id as string;
}
