import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PHOTO_EDIT, checkSchedule, cropRect, extractHashtags,
  extractMentions, isMeaningfulDraft, makeCoverPhoto,
  mergeComposeDrafts, movePhoto, normalizeLocationTag,
  parseComposeDraft, rotatePhotoEdit, segmentBody,
  serializeComposeDraft, summarizeComposeAdminMetrics,
  type ComposeDraft,
} from './composeTools';

const draft = (partial: Partial<ComposeDraft>): ComposeDraft => ({
  body: '', topics: [], visibility: 'public', locationTag: '',
  scheduledLocal: '', savedAt: '2026-12-15T00:00:00.000Z', ...partial,
});

describe('compose draft autosave', () => {
  it('round-trips a meaningful draft and rejects junk', () => {
    const saved = draft({
      body: 'hello #run', topics: ['Running'], visibility: 'followers',
      locationTag: 'Seoul', scheduledLocal: '2026-12-20T09:00',
    });
    expect(parseComposeDraft(serializeComposeDraft(saved))).toEqual(saved);
    expect(parseComposeDraft(null)).toBeNull();
    expect(parseComposeDraft('not json')).toBeNull();
    expect(parseComposeDraft('{"body":42}')).toBeNull();
    expect(parseComposeDraft(serializeComposeDraft(draft({})))).toBeNull();
  });

  it('only meaningful drafts restore', () => {
    expect(isMeaningfulDraft(draft({}))).toBe(false);
    expect(isMeaningfulDraft(draft({ body: '  ' }))).toBe(false);
    expect(isMeaningfulDraft(draft({ body: 'hi' }))).toBe(true);
    expect(isMeaningfulDraft(draft({ topics: ['Books'] }))).toBe(true);
    expect(isMeaningfulDraft(draft({ locationTag: 'Busan' }))).toBe(true);
  });

  it('merges device/server drafts last-write-wins', () => {
    const device = draft({ body: 'device', savedAt: '2026-12-15T01:00:00Z' });
    const server = draft({ body: 'server', savedAt: '2026-12-15T02:00:00Z' });
    expect(mergeComposeDrafts(device, server)).toBe(server);
    expect(mergeComposeDrafts(server, device)).toBe(server);
    expect(mergeComposeDrafts(device, null)).toBe(device);
    expect(mergeComposeDrafts(null, draft({}))).toBeNull();
  });
});

describe('hashtags and mentions', () => {
  it('extracts unique hashtags including Korean, capped', () => {
    expect(extractHashtags('러닝 #한강 #run #RUN #한강')).toEqual(['한강', 'run']);
    expect(extractHashtags('no tags')).toEqual([]);
    const many = Array.from({ length: 15 }, (_, i) => `#t${i}`).join(' ');
    expect(extractHashtags(many)).toHaveLength(10);
  });

  it('extracts mentions but not email hosts', () => {
    expect(extractMentions('hi @Mina_Runs and @jae.cooks!'))
      .toEqual(['mina_runs', 'jae.cooks']);
    expect(extractMentions('mail me at a@b.com please')).toEqual([]);
    expect(extractMentions('@ab too short')).toEqual([]);
  });

  it('segments the body losslessly for link rendering', () => {
    const body = 'Sat #한강 run with @mina_runs, bring water.';
    const segments = segmentBody(body);
    expect(segments.map((s) => s.text).join('')).toBe(body);
    expect(segments).toContainEqual(
      { kind: 'hashtag', text: '#한강', tag: '한강' });
    expect(segments).toContainEqual(
      { kind: 'mention', text: '@mina_runs', username: 'mina_runs' });
    expect(segmentBody('plain')).toEqual([{ kind: 'text', text: 'plain' }]);
  });
});

describe('location tag', () => {
  it('keeps the label exactly as typed', () => {
    expect(normalizeLocationTag('  Yeonnam-dong,   Seoul ')).toBe('Yeonnam-dong,   Seoul');
    expect(normalizeLocationTag('#Seoul')).toBe('#Seoul');
    expect(normalizeLocationTag('010 카페')).toBe('010 카페');
    expect(normalizeLocationTag('   ')).toBe('');
    expect(normalizeLocationTag('x'.repeat(80))).toHaveLength(60);
  });
});

describe('scheduling', () => {
  const now = new Date('2026-12-15T12:00:00');

  it('empty means publish now', () => {
    expect(checkSchedule('', now)).toEqual({ ok: true, scheduledAt: null });
  });

  it('accepts a future time within 75 days', () => {
    const result = checkSchedule('2026-12-20T09:00', now);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.scheduledAt).toContain('2026-12-20');
  });

  it('rejects past, invalid, and too-far times', () => {
    expect(checkSchedule('2026-12-15T11:00', now))
      .toEqual({ ok: false, reason: 'past' });
    expect(checkSchedule('nonsense', now))
      .toEqual({ ok: false, reason: 'invalid' });
    expect(checkSchedule('2027-06-01T09:00', now))
      .toEqual({ ok: false, reason: 'too-far' });
  });
});

describe('basic photo editing', () => {
  it('rotates in quarter turns', () => {
    let edit = DEFAULT_PHOTO_EDIT;
    edit = rotatePhotoEdit(edit);
    expect(edit.rotation).toBe(1);
    edit = rotatePhotoEdit(rotatePhotoEdit(rotatePhotoEdit(edit)));
    expect(edit.rotation).toBe(0);
  });

  it('reorders and picks a cover without mutating', () => {
    const photos = ['a', 'b', 'c'];
    expect(movePhoto(photos, 0, 1)).toEqual(['b', 'a', 'c']);
    expect(movePhoto(photos, 0, -1)).toBe(photos);
    expect(movePhoto(photos, 2, 1)).toBe(photos);
    expect(makeCoverPhoto(photos, 2)).toEqual(['c', 'a', 'b']);
    expect(makeCoverPhoto(photos, 0)).toBe(photos);
    expect(photos).toEqual(['a', 'b', 'c']);
  });

  it('center-crops to the chosen ratio', () => {
    expect(cropRect(1600, 900, 'original'))
      .toEqual({ x: 0, y: 0, width: 1600, height: 900 });
    expect(cropRect(1600, 900, 'square'))
      .toEqual({ x: 350, y: 0, width: 900, height: 900 });
    expect(cropRect(900, 1600, 'landscape').height).toBe(506);
    expect(cropRect(1600, 900, 'portrait').width).toBe(720);
  });
});

describe('admin compose metrics', () => {
  it('parses counts and keeps missing values preparing', () => {
    expect(summarizeComposeAdminMetrics({
      drafts: 3, scheduled_posts: 2, hashtag_posts: 9,
      mention_posts: 4, location_posts: 5,
    })).toEqual({
      drafts: 3, scheduledPosts: 2, hashtagPosts: 9,
      mentionPosts: 4, locationPosts: 5,
    });
    expect(summarizeComposeAdminMetrics(null)).toEqual({
      drafts: null, scheduledPosts: null, hashtagPosts: null,
      mentionPosts: null, locationPosts: null,
    });
    expect(summarizeComposeAdminMetrics({ drafts: '3' }).drafts).toBeNull();
  });
});
