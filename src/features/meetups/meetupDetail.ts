/**
 * Pure helpers for the meetup detail upgrade: D-day / seats-left,
 * keyless map search links, calendar export (.ics + Google), attendee
 * grouping, review summary, and the admin meetup-detail metrics.
 * Kept free of Supabase so every rule is unit-testable. Nothing here
 * invents data: unknown capacity stays null, unreadable admin rows
 * stay null ("preparing") in the caller.
 */

export type MeetupDetailInput = {
  id: string;
  title: string;
  description: string;
  startsAt: string;
  location: string | null;
  communityName: string;
};

/** Whole days from today (local) until the meetup day. Negative = past. */
export function daysUntil(startsAt: string, now: Date = new Date()): number | null {
  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime())) return null;
  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((startDay.getTime() - today.getTime()) / 86_400_000);
}

/** Seats still open; null when capacity is unlimited/unknown. */
export function seatsLeft(capacity: number | null, goingCount: number): number | null {
  if (capacity === null) return null;
  return Math.max(0, capacity - goingCount);
}

export type MapLink = { provider: 'naver' | 'kakao' | 'google'; url: string };

/**
 * Keyless map search links for the free-text place. Search URLs need
 * no API key and never embed coordinates we do not have; an empty
 * place yields no links instead of a link to nowhere.
 */
export function mapLinks(location: string | null): MapLink[] {
  const place = (location ?? '').trim();
  if (!place) return [];
  const query = encodeURIComponent(place);
  return [
    { provider: 'naver', url: `https://map.naver.com/p/search/${query}` },
    { provider: 'kakao', url: `https://map.kakao.com/?q=${query}` },
    { provider: 'google', url: `https://www.google.com/maps/search/?api=1&query=${query}` },
  ];
}

/** Default calendar block when no end time is stored. */
export const MEETUP_DURATION_MS = 2 * 3600_000;

function calendarRange(startsAt: string): { start: Date; end: Date } | null {
  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime())) return null;
  return { start, end: new Date(start.getTime() + MEETUP_DURATION_MS) };
}

function utcStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function calendarDescription(meetup: MeetupDetailInput): string {
  return [meetup.description.trim(), meetup.communityName]
    .filter(Boolean)
    .join('\n\n');
}

/** Google Calendar "add event" link (no account data leaves the tab
 *  until the member opens it themselves). */
export function googleCalendarUrl(meetup: MeetupDetailInput): string | null {
  const range = calendarRange(meetup.startsAt);
  if (!range) return null;
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: meetup.title,
    dates: `${utcStamp(range.start)}/${utcStamp(range.end)}`,
    details: calendarDescription(meetup),
  });
  if (meetup.location?.trim()) params.set('location', meetup.location.trim());
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function icsEscape(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/** RFC 5545 line folding at 75 octets (UTF-8 aware, never splits a
 *  multi-byte character). */
function icsFold(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = '';
  let currentBytes = 0;
  let limit = 75;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (currentBytes + bytes > limit) {
      parts.push(current);
      current = ' ';
      currentBytes = 1;
      limit = 75;
    }
    current += char;
    currentBytes += bytes;
  }
  parts.push(current);
  return parts.join('\r\n');
}

/** Downloadable .ics for Apple/Outlook/etc. Null on an invalid date. */
export function buildMeetupIcs(
  meetup: MeetupDetailInput,
  now: Date = new Date(),
): string | null {
  const range = calendarRange(meetup.startsAt);
  if (!range) return null;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MOA//Meetups//EN',
    'BEGIN:VEVENT',
    `UID:meetup-${meetup.id}@moa`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${utcStamp(range.start)}`,
    `DTEND:${utcStamp(range.end)}`,
    `SUMMARY:${icsEscape(meetup.title)}`,
  ];
  const description = calendarDescription(meetup);
  if (description) lines.push(`DESCRIPTION:${icsEscape(description)}`);
  if (meetup.location?.trim()) {
    lines.push(`LOCATION:${icsEscape(meetup.location.trim())}`);
  }
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return `${lines.map(icsFold).join('\r\n')}\r\n`;
}

export function meetupIcsFileName(title: string): string {
  const slug = title.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
  return `${slug || 'moa-meetup'}.ics`;
}

// ------------------------------------------------------------ attendees

export type AttendeeGroupKey = 'host' | 'moderator' | 'going' | 'waitlisted';

export type GroupedAttendee = {
  userId: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  group: AttendeeGroupKey;
};

type PersonLike = {
  userId: string;
  displayName: string;
  username: string;
  avatarUrl?: string | null;
};

/**
 * One attendee list, grouped host -> moderators -> going -> waitlist,
 * the way Facebook events surface organizers first. A person appears
 * once, in their highest group; waitlist order is preserved.
 */
export function groupAttendees(input: {
  attendees: PersonLike[];
  members: (PersonLike & { role: string; status: string })[];
  waitlist: PersonLike[];
}): { group: AttendeeGroupKey; people: GroupedAttendee[] }[] {
  const roleByUser = new Map<string, AttendeeGroupKey>();
  for (const member of input.members) {
    if (member.status !== 'active') continue;
    if (member.role === 'host' || member.role === 'moderator') {
      roleByUser.set(member.userId, member.role);
    }
  }
  const seen = new Set<string>();
  const buckets: Record<AttendeeGroupKey, GroupedAttendee[]> = {
    host: [], moderator: [], going: [], waitlisted: [],
  };
  const add = (person: PersonLike, group: AttendeeGroupKey) => {
    if (!person.userId || seen.has(person.userId)) return;
    seen.add(person.userId);
    buckets[group].push({
      userId: person.userId,
      displayName: person.displayName,
      username: person.username,
      avatarUrl: person.avatarUrl ?? null,
      group,
    });
  };
  // Organizers first even when they have no RSVP row of their own.
  for (const member of input.members) {
    const role = roleByUser.get(member.userId);
    if (role) add(member, role);
  }
  for (const person of input.attendees) add(person, 'going');
  for (const person of input.waitlist) add(person, 'waitlisted');
  return (['host', 'moderator', 'going', 'waitlisted'] as AttendeeGroupKey[])
    .map((group) => ({ group, people: buckets[group] }))
    .filter((entry) => entry.people.length > 0);
}

// --------------------------------------------------------------- reviews

export type ReviewSummary = {
  count: number;
  /** One-decimal average; null with no reviews (never a fake 0.0). */
  average: number | null;
  /** Count per star value 5..1, for the distribution bars. */
  distribution: { stars: number; count: number }[];
};

export function summarizeReviews(
  reviews: { rating: number }[],
): ReviewSummary {
  const valid = reviews.filter(
    (review) => Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5,
  );
  const distribution = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: valid.filter((review) => review.rating === stars).length,
  }));
  return {
    count: valid.length,
    average: valid.length === 0
      ? null
      : Math.round((valid.reduce((sum, r) => sum + r.rating, 0) / valid.length) * 10) / 10,
    distribution,
  };
}

// ---------------------------------------------------------- admin metrics

export type MeetupDetailMetrics = {
  /** Meetups starting in the next 30 days. */
  upcoming30d: number;
  /** Going / capacity across upcoming meetups with a capacity, as a
   *  whole percent; null when none has a capacity. */
  fillRatePercent: number | null;
  /** Upcoming meetups already full. */
  fullUpcoming: number;
  /** Average review rating across readable reviews; null when none. */
  reviewAverage: number | null;
  reviewCount: number;
};

/**
 * Admin meetup-detail metrics derived from real event/RSVP/review
 * rows. The caller returns nulls instead when a table cannot be read.
 */
export function summarizeMeetupDetailMetrics(input: {
  events: { startsAt: string; capacity: number | null; goingCount: number }[];
  reviewRatings: number[];
  now?: Date;
}): MeetupDetailMetrics {
  const now = input.now ?? new Date();
  const horizon = now.getTime() + 30 * 24 * 3600_000;
  const upcoming = input.events.filter((event) => {
    const start = new Date(event.startsAt).getTime();
    return !Number.isNaN(start) && start >= now.getTime() && start <= horizon;
  });
  const capped = upcoming.filter(
    (event) => event.capacity !== null && event.capacity > 0,
  );
  const capacityTotal = capped.reduce((sum, e) => sum + (e.capacity ?? 0), 0);
  const goingTotal = capped.reduce((sum, e) => sum + e.goingCount, 0);
  const reviews = summarizeReviews(
    input.reviewRatings.map((rating) => ({ rating })),
  );
  return {
    upcoming30d: upcoming.length,
    fillRatePercent: capacityTotal > 0
      ? Math.min(100, Math.round((goingTotal / capacityTotal) * 100))
      : null,
    fullUpcoming: capped.filter((e) => e.goingCount >= (e.capacity ?? 0)).length,
    reviewAverage: reviews.average,
    reviewCount: reviews.count,
  };
}
