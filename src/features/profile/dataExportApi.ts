import { getSupabaseClient } from '../../lib/supabase/client';
import {
  DATA_EXPORT_LIMIT, buildDataExport, exportFileName, makeExportSection,
  messageMetadata, type ExportSection, type MoaDataExport,
} from './dataExport';

type SupabaseLike = NonNullable<ReturnType<typeof getSupabaseClient>>;
type Row = Record<string, unknown>;

/**
 * Read one own-rows section. A missing table/column (migration not
 * applied yet) reads as unavailable, never as an empty fake section.
 * One extra row is fetched so truncation is reported honestly.
 */
async function section(
  supabase: SupabaseLike,
  table: string,
  columns: string,
  column: string,
  userId: string,
  orderColumn = 'created_at',
): Promise<ExportSection> {
  let query = supabase.from(table).select(columns).eq(column, userId);
  if (orderColumn) query = query.order(orderColumn, { ascending: false });
  const { data, error } = await query.limit(DATA_EXPORT_LIMIT + 1);
  if (error) return makeExportSection(null);
  return makeExportSection((data ?? []) as unknown as Row[]);
}

async function sectionByIds(
  supabase: SupabaseLike,
  table: string,
  columns: string,
  ids: string[],
): Promise<ExportSection> {
  if (ids.length === 0) return makeExportSection([]);
  const { data, error } = await supabase
    .from(table).select(columns).in('id', ids.slice(0, DATA_EXPORT_LIMIT))
    .limit(DATA_EXPORT_LIMIT + 1);
  if (error) return makeExportSection(null);
  return makeExportSection((data ?? []) as unknown as Row[]);
}

function idsOf(sectionValue: ExportSection, key: string): string[] {
  return [...new Set(sectionValue.rows
    .map((row) => row[key])
    .filter((value): value is string => typeof value === 'string'))];
}

/**
 * Assemble the member's own data export. Every query is scoped to the
 * signed-in user and additionally bounded by RLS. Message bodies are
 * never selected. Media is referenced by storage path only.
 */
export async function collectMyDataExport(): Promise<MoaDataExport> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error('not-signed-in');

  const [
    profile, posts, comments, createdMeetups, meetupRsvps,
    createdGroups, groupMemberships, groupPosts,
    createdChallenges, challengeParticipations, challengeCheckins,
    challengeCheerComments,
    sentMessages, conversationParticipations,
    following, followers, blocks, likes, savedPosts, eventReviews,
    supportRequests, postDrafts,
  ] = await Promise.all([
    section(supabase, 'profiles',
      'id,username,display_name,avatar_path,bio,country_code,city,language,interests,visibility,created_at,updated_at',
      'id', user.id),
    section(supabase, 'posts',
      'id,user_id,body,language,visibility,created_at,updated_at', 'user_id', user.id),
    section(supabase, 'comments',
      'id,post_id,user_id,parent_id,body,created_at', 'user_id', user.id),
    section(supabase, 'community_events',
      'id,community_id,created_by,title,starts_at,timezone,location,capacity,created_at',
      'created_by', user.id, 'starts_at'),
    section(supabase, 'event_rsvps',
      'event_id,user_id,status,created_at', 'user_id', user.id),
    section(supabase, 'communities',
      'id,created_by,name,description,topic,cover_path,visibility,join_policy,max_members,status,created_at,updated_at',
      'created_by', user.id),
    section(supabase, 'community_members',
      'community_id,user_id,role,status,created_at', 'user_id', user.id),
    section(supabase, 'community_posts',
      'id,community_id,user_id,body,created_at', 'user_id', user.id),
    section(supabase, 'challenges',
      'id,created_by,title,description,topic,daily_goal,cover_path,starts_on,ends_on,status,created_at,updated_at',
      'created_by', user.id),
    section(supabase, 'challenge_participants',
      'challenge_id,user_id,joined_at', 'user_id', user.id, 'joined_at'),
    section(supabase, 'challenge_checkins',
      'id,challenge_id,user_id,checkin_date,body,photo_path,created_at', 'user_id', user.id),
    // Own cheer comments; unavailable until the challenge detail
    // migration is applied, never an empty fake section.
    section(supabase, 'challenge_checkin_comments',
      'id,checkin_id,challenge_id,user_id,body,created_at', 'user_id', user.id),
    // Metadata columns only: the body column is never selected.
    section(supabase, 'messages',
      'id,conversation_id,sender_id,created_at', 'sender_id', user.id),
    section(supabase, 'conversation_participants',
      'conversation_id,user_id,last_read_at,joined_at', 'user_id', user.id, 'joined_at'),
    section(supabase, 'follows',
      'follower_id,followed_id,status,created_at', 'follower_id', user.id),
    section(supabase, 'follows',
      'follower_id,followed_id,status,created_at', 'followed_id', user.id),
    section(supabase, 'blocks',
      'blocker_id,blocked_id,created_at', 'blocker_id', user.id),
    section(supabase, 'likes', 'post_id,user_id,created_at', 'user_id', user.id),
    section(supabase, 'saved_posts', 'post_id,user_id,created_at', 'user_id', user.id),
    section(supabase, 'event_reviews',
      'id,event_id,user_id,rating,body,created_at,updated_at', 'user_id', user.id),
    // Own support requests and team replies; unavailable until the MY
    // migration is applied, never an empty fake section.
    section(supabase, 'support_requests',
      'id,user_id,category,subject,body,status,admin_reply,created_at,updated_at',
      'user_id', user.id),
    // Own compose draft (text fields); unavailable until the compose
    // migration is applied, never an empty fake section. Scheduled
    // posts ride in the posts section once status exists.
    section(supabase, 'post_drafts',
      'user_id,body,topics,visibility,location_tag,scheduled_at,created_at,updated_at',
      'user_id', user.id),
  ]);

  const [rsvpMeetups, memberGroups, joinedChallenges] = await Promise.all([
    sectionByIds(supabase, 'community_events',
      'id,community_id,created_by,title,starts_at,timezone,location,capacity,created_at',
      idsOf(meetupRsvps, 'event_id')),
    sectionByIds(supabase, 'communities',
      'id,created_by,name,description,topic,cover_path,visibility,join_policy,max_members,status,created_at,updated_at',
      idsOf(groupMemberships, 'community_id')),
    sectionByIds(supabase, 'challenges',
      'id,created_by,title,description,topic,daily_goal,cover_path,starts_on,ends_on,status,created_at,updated_at',
      idsOf(challengeParticipations, 'challenge_id')),
  ]);

  return buildDataExport({
    exportedAt: new Date().toISOString(),
    account: {
      id: user.id,
      email: user.email ?? null,
      createdAt: user.created_at ?? null,
    },
    sections: {
      profile,
      posts,
      comments,
      meetupsCreated: createdMeetups,
      meetupRsvps,
      meetupsJoined: rsvpMeetups,
      groupsCreated: createdGroups,
      groupMemberships,
      groupsJoined: memberGroups,
      groupPosts,
      challengesCreated: createdChallenges,
      challengeParticipations,
      challengesJoined: joinedChallenges,
      challengeCheckins,
      challengeCheerComments,
      messagesSentMetadata: {
        ...sentMessages,
        rows: messageMetadata(sentMessages.rows),
      },
      conversationParticipations,
      following,
      followers,
      blocks,
      likes,
      savedPosts,
      eventReviews,
      supportRequests,
      postDrafts,
    },
  });
}

/**
 * Best-effort export record for the admin dashboard. The download must
 * never fail because the record table is missing, so this resolves to
 * false until 20261215_data_export_unit.sql is applied.
 */
export async function recordDataExport(data: MoaDataExport): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;
  const sections = Object.values(data.sections);
  const { error } = await supabase.from('data_export_events').insert({
    user_id: data.account.id,
    section_count: sections.filter((s) => s.status === 'ok').length,
    row_count: sections.reduce((sum, s) => sum + s.count, 0),
    truncated: sections.some((s) => s.truncated),
  });
  return !error;
}

/** Collect, record best-effort, and download the JSON file. */
export async function downloadMyData(): Promise<{ recorded: boolean }> {
  const data = await collectMyDataExport();
  const recorded = await recordDataExport(data).catch(() => false);
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = exportFileName(data.exportedAt);
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
  return { recorded };
}
