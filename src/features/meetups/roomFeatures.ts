export const ROOM_FEATURE_KEYS = [
  'board','chat','photos','video','calendar','offlineMeetups','challenge',
  'poll','attendance','dues','paidMembership','products','reservation',
  'anonymous','joinApproval','autoTranslate',
] as const;
export type RoomFeatureKey = typeof ROOM_FEATURE_KEYS[number];
export type RoomFeatureFlags = Record<RoomFeatureKey, boolean>;

export const ROOM_TEMPLATES = {
  freeChat: ['chat'],
  social: ['board','chat','photos'],
  hobby: ['offlineMeetups','calendar','chat'],
  study: ['attendance','board','challenge'],
  fanClub: ['board','video','poll','chat'],
  business: ['products','reservation','board','chat'],
  membership: ['paidMembership','board','video'],
  custom: ['board','chat'],
} as const satisfies Record<string, readonly RoomFeatureKey[]>;
export type RoomTemplateKey = keyof typeof ROOM_TEMPLATES;

export function flagsFromKeys(keys: readonly RoomFeatureKey[]): RoomFeatureFlags {
  return Object.fromEntries(
    ROOM_FEATURE_KEYS.map((key) => [key, keys.includes(key)]),
  ) as RoomFeatureFlags;
}

export function normalizeRoomFeatures(
  raw: unknown,
  legacy?: { boardEnabled?: boolean; chatEnabled?: boolean;
    serviceEnabled?: boolean; inquiryEnabled?: boolean },
): RoomFeatureFlags {
  const base = flagsFromKeys(['board','chat','photos','calendar','offlineMeetups']);
  if (legacy) {
    base.board = legacy.boardEnabled !== false;
    base.chat = legacy.chatEnabled !== false;
    base.products = legacy.serviceEnabled === true;
    base.reservation = legacy.inquiryEnabled === true;
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const key of ROOM_FEATURE_KEYS) {
      const value = (raw as Record<string, unknown>)[key];
      if (typeof value === 'boolean') base[key] = value;
    }
  }
  if (!base.board && !base.chat) base.board = true;
  return base;
}

export function roomUrl(baseUrl: string, roomId: string): string {
  try {
    const url = new URL(baseUrl);
    url.search = ''; url.hash = '';
    url.searchParams.set('room', roomId);
    return url.toString();
  } catch { return baseUrl; }
}

export function parseRoomParam(search: string): string | null {
  try {
    const value = new URLSearchParams(search).get('room')?.trim() ?? '';
    return /^[0-9a-f-]{36}$/i.test(value) ? value : null;
  } catch { return null; }
}
