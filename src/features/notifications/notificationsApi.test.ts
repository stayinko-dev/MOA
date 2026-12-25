import { describe, expect, it } from 'vitest';
import { isNotificationsUnavailable, mapNotificationRow } from './notificationsApi';

describe('isNotificationsUnavailable', () => {
  it('treats a missing table as the not-yet-migrated fallback', () => {
    expect(isNotificationsUnavailable({ code: 'PGRST205', message: "Could not find the table 'public.notifications' in the schema cache" })).toBe(true);
    expect(isNotificationsUnavailable({ code: '42P01', message: 'relation "public.notifications" does not exist' })).toBe(true);
    expect(isNotificationsUnavailable({ code: '42703', message: 'column notifications.user_id does not exist' })).toBe(true);
  });

  it('does not hide unrelated errors', () => {
    expect(isNotificationsUnavailable({ code: '42501', message: 'permission denied for table notifications' })).toBe(false);
    expect(isNotificationsUnavailable(new Error('network failed'))).toBe(false);
    expect(isNotificationsUnavailable(null)).toBe(false);
  });
});

describe('mapNotificationRow', () => {
  it('maps a like with actor and post excerpt', () => {
    const mapped = mapNotificationRow({
      id: 'n1', type: 'like', actor_id: 'a1', post_id: 'p1', comment_id: null,
      event_id: null, read_at: null, created_at: '2026-12-13T00:00:00Z',
      actor: { username: 'mina_runs', display_name: 'Mina' },
      posts: { body: 'Han River 5K at sunrise' }, community_events: null,
    });
    expect(mapped).toMatchObject({
      id: 'n1', type: 'like', actorName: 'Mina', actorUsername: 'mina_runs',
      postId: 'p1', targetLabel: 'Han River 5K at sunrise', read: false,
    });
  });

  it('maps an rsvp with the meetup title and read state', () => {
    const mapped = mapNotificationRow({
      id: 'n2', type: 'rsvp', actor_id: 'a2', post_id: null, comment_id: null,
      event_id: 'e1', read_at: '2026-12-13T01:00:00Z', created_at: '2026-12-13T00:00:00Z',
      actor: [{ username: 'jae_cooks', display_name: '' }],
      posts: null, community_events: { title: 'Home cooking exchange' },
    });
    expect(mapped).toMatchObject({
      type: 'rsvp', actorName: 'jae_cooks', eventId: 'e1',
      targetLabel: 'Home cooking exchange', read: true,
    });
  });

  it('falls back when the actor profile is hidden by RLS and drops unknown types', () => {
    const mapped = mapNotificationRow({
      id: 'n3', type: 'follow', actor_id: 'a3', post_id: null, comment_id: null,
      event_id: null, read_at: null, created_at: '2026-12-13T00:00:00Z',
      actor: null, posts: null, community_events: null,
    });
    expect(mapped?.actorName).toBe('MOAFANS member');
    expect(mapNotificationRow({ id: 'n4', type: 'poke' })).toBeNull();
    expect(mapNotificationRow({ id: 'n5', type: 'mention', actor_id: 'a5' })?.type).toBe('mention');
  });
});

import {
  categoryForType, isTypeEnabled, parsePreferences,
  DEFAULT_NOTIFICATION_PREFERENCES,
} from './notificationsApi';

describe('notification preferences', () => {
  it('maps types to settings categories', () => {
    expect(categoryForType('like')).toBe('social');
    expect(categoryForType('follow')).toBe('follows');
    expect(categoryForType('community_approved')).toBe('meetups');
    expect(categoryForType('challenge_completed')).toBe('challenges');
    expect(categoryForType('meetup_announcement')).toBe('meetups');
    expect(categoryForType('waitlist_promoted')).toBe('meetups');
    expect(categoryForType('meetup_rescheduled')).toBe('meetups');
    expect(categoryForType('review_request')).toBe('reminders');
  });

  it('defaults everything on and respects disabled categories', () => {
    expect(parsePreferences(null)).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    const prefs = parsePreferences({ meetups_enabled: false });
    expect(prefs.meetups).toBe(false);
    expect(prefs.likes).toBe(true);
    expect(isTypeEnabled('rsvp', prefs)).toBe(false);
    expect(isTypeEnabled('like', prefs)).toBe(true);
  });

  it('splits likes and comments, seeding both from legacy social', () => {
    const legacy = parsePreferences({ social_enabled: false });
    expect(legacy.likes).toBe(false);
    expect(legacy.comments).toBe(false);
    const split = parsePreferences({ social_enabled: true, likes_enabled: false });
    expect(isTypeEnabled('like', split)).toBe(false);
    expect(isTypeEnabled('comment', split)).toBe(true);
  });

  it('maps approval and challenge notifications with their targets', () => {
    const approved = mapNotificationRow({
      id: 'n5', type: 'community_approved', actor_id: 'a5', post_id: null,
      comment_id: null, event_id: null, community_id: 'c1', challenge_id: null,
      read_at: null, created_at: '2026-12-14T00:00:00Z',
      actor: { username: 'host', display_name: 'Host' },
      posts: null, community_events: null,
      communities: { name: 'Yeonnam Readers' }, challenges: null,
    });
    expect(approved).toMatchObject({
      type: 'community_approved', communityId: 'c1',
      targetLabel: 'Yeonnam Readers',
    });
    const completed = mapNotificationRow({
      id: 'n6', type: 'challenge_completed', actor_id: null, post_id: null,
      comment_id: null, event_id: null, community_id: null, challenge_id: 'ch1',
      read_at: null, created_at: '2026-12-14T00:00:00Z',
      actor: null, posts: null, community_events: null,
      communities: null, challenges: { title: 'Read daily' },
    });
    expect(completed).toMatchObject({
      type: 'challenge_completed', challengeId: 'ch1',
      actorName: 'MOAFANS', targetLabel: 'Read daily',
    });
  });
});
