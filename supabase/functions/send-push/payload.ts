// Pure push-payload shaping for the send-push Edge Function.
// Kept free of Deno globals so vitest can cover it from the web repo.
//
// Privacy: payloads carry only a generic line and a deep link. Message
// bodies, post text and other member content never leave in a push.

export type PushNotificationRow = {
  id: string;
  user_id: string;
  actor_id: string | null;
  type: string;
  post_id: string | null;
  event_id: string | null;
  created_at: string;
};

export type PushPayload = { title: string; body: string; url: string };

const BODY_BY_TYPE: Record<string, string> = {
  like: '내 게시글에 좋아요가 달렸어요.',
  comment: '내 게시글에 댓글이 달렸어요.',
  follow: '새 팔로워가 생겼어요.',
  rsvp: '내 모임에 참석 신청이 들어왔어요.',
  community_approved: '가입 신청이 승인됐어요.',
  community_rejected: '가입 신청 결과를 확인해 주세요.',
  challenge_joined: '내 챌린지에 새 참여자가 들어왔어요.',
  challenge_checkin: '내 챌린지에 인증이 올라왔어요.',
  challenge_completed: '챌린지를 완료했어요. 배지를 받았어요!',
  meetup_reminder: '모임이 하루 안에 시작돼요.',
  challenge_reminder: '오늘 챌린지 인증이 아직 남아 있어요.',
  meetup_announcement: '모임 공지가 올라왔어요.',
  waitlist_promoted: '대기하던 모임 자리가 났어요.',
  meetup_rescheduled: '모임 일정이 바뀌었어요.',
  review_request: '다녀온 모임 후기를 남겨 주세요.',
};

/** Deep link the service worker opens on notification click. */
export function pushUrlFor(_row: PushNotificationRow): string {
  // The SPA has no per-post route yet; notifications land on Activity,
  // which resolves the exact post/meetup from the notification row.
  return './?view=activity';
}

export function buildPushPayload(row: PushNotificationRow): PushPayload {
  return {
    title: 'MOAFANS',
    body: BODY_BY_TYPE[row.type] ?? '새 알림이 있어요.',
    url: pushUrlFor(row),
  };
}

/** A subscription the push service says is gone (404/410) is deleted. */
export function isGoneSubscriptionStatus(status: number): boolean {
  return status === 404 || status === 410;
}

/**
 * Only fresh, unread, unsent notifications are pushed. Anything older
 * than the window is marked sent without pushing, so turning push on
 * later never floods a member with stale alerts.
 */
export const PUSH_FRESH_WINDOW_MS = 24 * 60 * 60 * 1000;

export function isFreshForPush(
  row: { created_at: string; read_at: string | null; push_sent_at: string | null },
  now: Date,
): boolean {
  if (row.read_at || row.push_sent_at) return false;
  const created = Date.parse(row.created_at);
  if (Number.isNaN(created)) return false;
  return now.getTime() - created <= PUSH_FRESH_WINDOW_MS;
}
