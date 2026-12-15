/**
 * Pure helpers for the host tools unit: attendee roster CSV export,
 * waitlist ordering, and meetup duplication dates. Kept free of
 * Supabase/DOM so they unit-test directly.
 */

export type RosterEntry = {
  userId: string;
  displayName: string;
  username: string;
  status: 'going' | 'waitlisted';
  /** RSVP created_at; waitlist order is first-come-first-served. */
  rsvpedAt: string;
};

/** Going first (RSVP order), then waitlist in queue order. */
export function sortRoster(entries: RosterEntry[]): RosterEntry[] {
  const rank = (e: RosterEntry) => (e.status === 'going' ? 0 : 1);
  return [...entries].sort((a, b) =>
    rank(a) - rank(b) || a.rsvpedAt.localeCompare(b.rsvpedAt));
}

/** 1-based queue position for a waitlisted member, null when going/absent. */
export function waitlistPosition(entries: RosterEntry[], userId: string): number | null {
  const queue = sortRoster(entries).filter((e) => e.status === 'waitlisted');
  const index = queue.findIndex((e) => e.userId === userId);
  return index === -1 ? null : index + 1;
}

function csvCell(value: string): string {
  // Quote when needed; neutralize spreadsheet formula injection by
  // prefixing leading =, +, -, @ with an apostrophe.
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/**
 * Attendee roster as CSV for the host (check-in sheet). Display name,
 * username, status and RSVP time only — no contact details exist in
 * profiles, and none are invented here.
 */
export function buildRosterCsv(
  meetupTitle: string,
  entries: RosterEntry[],
  labels: { name: string; username: string; status: string; going: string; waitlisted: string; rsvpedAt: string },
): string {
  const lines = [
    [labels.name, labels.username, labels.status, labels.rsvpedAt].map(csvCell).join(','),
    ...sortRoster(entries).map((e) => [
      e.displayName || e.username,
      e.username ? `@${e.username}` : '',
      e.status === 'going' ? labels.going : labels.waitlisted,
      e.rsvpedAt,
    ].map(csvCell).join(',')),
  ];
  void meetupTitle;
  // BOM so Excel opens Korean names correctly.
  return `﻿${lines.join('\r\n')}\r\n`;
}

export function rosterFileName(meetupTitle: string, startsAtIso: string): string {
  const date = startsAtIso.slice(0, 10);
  const slug = meetupTitle.trim().replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '-').slice(0, 40);
  return `moa-roster-${slug || 'meetup'}-${date}.csv`;
}

/**
 * Duplicate target date: one week after the original when that is still
 * in the future, otherwise one week from now at the original time of
 * day (duplicating a past meetup should not create another past one).
 */
export function duplicateStartsAt(startsAtIso: string, now = new Date()): string {
  const original = new Date(startsAtIso);
  const week = 7 * 24 * 3600_000;
  if (Number.isNaN(original.getTime())) {
    return new Date(now.getTime() + week).toISOString();
  }
  const plusWeek = new Date(original.getTime() + week);
  if (plusWeek.getTime() > now.getTime()) return plusWeek.toISOString();
  const next = new Date(now.getTime() + week);
  next.setHours(original.getHours(), original.getMinutes(), 0, 0);
  if (next.getTime() <= now.getTime()) next.setTime(next.getTime() + week);
  return next.toISOString();
}
