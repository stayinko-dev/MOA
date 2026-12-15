import { getSupabaseClient } from '../../lib/supabase/client';
import {
  parseTrustStats, type AttendanceStatus, type TrustStats,
} from './trust';

/**
 * Trust stats come from the member_trust_stats RPC
 * (20261215_trust_safety_unit.sql): one security-definer aggregate so
 * counts are exact under RLS, with no-show count only for self/admin.
 * Before the migration is applied the RPC does not exist and this
 * resolves to null, which hides the panel instead of showing zeros.
 */
export async function getTrustStats(userId: string): Promise<TrustStats | null> {
  const supabase = getSupabaseClient();
  if (!supabase || !userId) return null;
  const { data, error } = await supabase.rpc('member_trust_stats', {
    target_user: userId,
  });
  if (error || !data) return null;
  return parseTrustStats(data);
}

export type AttendanceResult = {
  marks: Record<string, AttendanceStatus>;
  /** False until the trust migration is applied. */
  available: boolean;
};

/** Attendance marks for one meetup. RLS: self, host/moderator, admin. */
export async function getAttendance(eventId: string): Promise<AttendanceResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { marks: {}, available: false };
  const { data, error } = await supabase
    .from('event_attendance')
    .select('user_id,status')
    .eq('event_id', eventId);
  if (error) return { marks: {}, available: false };
  const marks: Record<string, AttendanceStatus> = {};
  (data ?? []).forEach((row: any) => {
    if (row.status === 'attended' || row.status === 'no_show') {
      marks[row.user_id] = row.status;
    }
  });
  return { marks, available: true };
}

/**
 * Host/moderator marks an attendee attended / no-show after the meetup
 * starts; passing null clears the mark. RLS in the migration gates this
 * to community managers and requires a 'going' RSVP.
 */
export async function markAttendance(
  eventId: string,
  userId: string,
  status: AttendanceStatus | null,
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  if (status === null) {
    const { error } = await supabase
      .from('event_attendance').delete()
      .eq('event_id', eventId).eq('user_id', userId);
    if (error) throw attendanceError(error);
    return;
  }
  const { data: sessionData } = await supabase.auth.getSession();
  const markedBy = sessionData.session?.user.id;
  if (!markedBy) throw new Error('not-signed-in');
  const { error } = await supabase.from('event_attendance').upsert(
    {
      event_id: eventId,
      user_id: userId,
      marked_by: markedBy,
      status,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'event_id,user_id' },
  );
  if (error) throw attendanceError(error);
}

function attendanceError(error: { code?: string; message?: string }): Error {
  if (error.code === '42P01' || error.code === 'PGRST205'
    || /event_attendance/.test(error.message ?? '')) {
    return new Error('attendance-unavailable');
  }
  if (error.code === '42501' || /row-level security/i.test(error.message ?? '')) {
    return new Error('not-manager');
  }
  return error instanceof Error ? error : new Error(error.message ?? 'attendance-error');
}
