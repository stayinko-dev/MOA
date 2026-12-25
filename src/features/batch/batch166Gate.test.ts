import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  buildPushPayload, isFreshForPush, isGoneSubscriptionStatus,
} from '../../../supabase/functions/send-push/payload';
import {
  onboardingDraftKey, parseOnboardingDraft, serializeOnboardingDraft,
} from '../onboarding/onboardingDraft';
import { MAX_AVATAR_BYTES, validateAvatarFile } from '../profile/profileApi';
import { loginCooldownSeconds } from '../auth/AuthScreen';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';

// Batch 166: beta gate closing, not panel expansion. Push sender,
// scheduled publishing, honest follower counts, terms placeholders,
// and the batch-162 fixes locked by tests.
describe('batch166 push gate', () => {
  const row = {
    id: 'n1', user_id: 'u1', actor_id: 'u2', type: 'comment',
    post_id: 'p1', event_id: null, created_at: '2026-12-20T00:00:00Z',
  };

  it('builds a generic payload with no member content', () => {
    const payload = buildPushPayload(row);
    expect(payload.title).toBe('MOAFANS');
    expect(payload.body.length).toBeGreaterThan(0);
    expect(payload.url).toContain('view=activity');
    expect(buildPushPayload({ ...row, type: 'unknown-type' }).body)
      .toBe('새 알림이 있어요.');
  });

  it('pushes only fresh, unread, unsent notifications', () => {
    const now = new Date('2026-12-20T01:00:00Z');
    const base = { created_at: row.created_at, read_at: null, push_sent_at: null };
    expect(isFreshForPush(base, now)).toBe(true);
    expect(isFreshForPush({ ...base, read_at: row.created_at }, now)).toBe(false);
    expect(isFreshForPush({ ...base, push_sent_at: row.created_at }, now)).toBe(false);
    expect(isFreshForPush(
      { ...base, created_at: '2026-12-18T00:00:00Z' }, now,
    )).toBe(false);
  });

  it('deletes only gone subscriptions (404/410)', () => {
    expect(isGoneSubscriptionStatus(404)).toBe(true);
    expect(isGoneSubscriptionStatus(410)).toBe(true);
    expect(isGoneSubscriptionStatus(500)).toBe(false);
    expect(isGoneSubscriptionStatus(201)).toBe(false);
  });

  it('documents the VAPID public-key build wiring', () => {
    // The automation integration cannot edit workflow files (403), so
    // the one env line is an owner edit documented verbatim; once it
    // lands in the workflow this test still passes.
    const workflow = readFileSync('.github/workflows/pages.yml', 'utf8');
    const doc = readFileSync('docs/push-scheduled-gates.md', 'utf8');
    const line = 'VITE_VAPID_PUBLIC_KEY: ${{ vars.VITE_VAPID_PUBLIC_KEY }}';
    expect(workflow.includes(line) || doc.includes(line)).toBe(true);
    // The private key must never appear in the workflow or client code.
    expect(workflow).not.toContain('VAPID_PRIVATE');
  });

  it('ships the push marker and scheduled-publish cron migration', () => {
    const sql = readFileSync(
      'supabase/migrations/20261220_gate_push_scheduled.sql', 'utf8',
    );
    expect(sql).toContain('add column if not exists push_sent_at');
    expect(sql).toContain("'moa-publish-scheduled'");
    expect(sql).toContain('publish_due_scheduled_posts()');
    expect(sql).toContain('publish_cron_scheduled');
  });
});

describe('batch166 follower-count honesty', () => {
  it('has EN/KO preparing copy instead of a wrong number', () => {
    expect(en.follow.countsPreparing).toBe('Preparing');
    expect(ko.follow.countsPreparing).toBe('준비 중');
  });
});

describe('batch166 terms placeholders', () => {
  // Values are the owner's to decide; this pins the exact placeholder
  // counts so filling them in is a visible, deliberate change.
  const counts: Array<[string, number]> = [
    ['public/terms.html', 9],
    ['public/privacy.html', 10],
    ['public/community-policy.html', 2],
  ];
  it.each(counts)('%s still has %i placeholders to fill', (file, expected) => {
    const html = readFileSync(file, 'utf8');
    const found = html.match(/\[출시 전[^\]]*\]/g) ?? [];
    expect(found).toHaveLength(expected);
  });
});

describe('batch166 batch-162 fixes locked', () => {
  it('resumes the same onboarding picks after leaving halfway', () => {
    const fallback = { interests: ['Books'], city: 'Seoul' };
    const saved = serializeOnboardingDraft({ interests: ['Running', 'Cafes'], city: 'Busan' });
    expect(parseOnboardingDraft(saved, fallback))
      .toEqual({ interests: ['Running', 'Cafes'], city: 'Busan' });
    expect(parseOnboardingDraft(null, fallback)).toEqual(fallback);
    expect(parseOnboardingDraft('not-json', fallback)).toEqual(fallback);
    expect(parseOnboardingDraft('{"interests":[],"city":""}', fallback)).toEqual(fallback);
    expect(onboardingDraftKey('u1')).toBe('moa-onboarding-draft-u1');
  });

  it('rejects avatar files by type first, then size', () => {
    expect(validateAvatarFile({ type: 'application/pdf', size: 10 }))
      .toBe('avatar-not-image');
    expect(validateAvatarFile({ type: 'image/png', size: MAX_AVATAR_BYTES + 1 }))
      .toBe('avatar-too-large');
    expect(validateAvatarFile({ type: 'image/png', size: MAX_AVATAR_BYTES }))
      .toBeNull();
  });

  it('keeps the password cooldown and resend guidance', () => {
    expect(loginCooldownSeconds(3)).toBe(0);
    expect(loginCooldownSeconds(5)).toBe(30);
    expect(loginCooldownSeconds(9)).toBe(30);
    for (const copy of [en, ko]) {
      expect(copy.auth.resendConfirmation.length).toBeGreaterThan(0);
      expect(copy.auth.errorLinkExpired.length).toBeGreaterThan(0);
      expect(copy.auth.errorEmailNotConfirmed.length).toBeGreaterThan(0);
    }
  });
});
