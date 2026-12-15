import { describe, expect, it } from 'vitest';
import {
  captionPreview, parseStoredMuted, serializeMuted, summarizeShortsMetrics,
  SHORT_CAPTION_LIMIT,
} from './shortsApi';

describe('Shorts sound default', () => {
  it('starts muted unless this device explicitly chose sound on', () => {
    expect(parseStoredMuted(null)).toBe(true);
    expect(parseStoredMuted('1')).toBe(true);
    expect(parseStoredMuted('0')).toBe(false);
    expect(parseStoredMuted('unexpected')).toBe(true);
    expect(serializeMuted(true)).toBe('1');
    expect(serializeMuted(false)).toBe('0');
  });
});

describe('captionPreview', () => {
  it('keeps short captions whole and trims long ones until expanded', () => {
    expect(captionPreview('  Sunrise run  ', false))
      .toEqual({ text: 'Sunrise run', truncated: false });
    const long = 'a'.repeat(SHORT_CAPTION_LIMIT + 20);
    const preview = captionPreview(long, false);
    expect(preview.truncated).toBe(true);
    expect(preview.text).toBe(`${'a'.repeat(SHORT_CAPTION_LIMIT)}…`);
    expect(captionPreview(long, true)).toEqual({ text: long, truncated: false });
  });
});

describe('summarizeShortsMetrics', () => {
  it('counts distinct video posts and only their engagement/reports', () => {
    expect(summarizeShortsMetrics({
      videoPostIds: ['a', 'a', 'b', ''],
      likePostIds: ['a', 'a', 'b', 'photo-post'],
      commentPostIds: ['b', 'photo-post'],
      openReportTargetIds: ['a', 'photo-post'],
    })).toEqual({ shorts: 2, likes: 3, comments: 1, openReports: 1 });
  });

  it('returns real zeroes when there are no Shorts', () => {
    expect(summarizeShortsMetrics({
      videoPostIds: [], likePostIds: ['a'],
      commentPostIds: [], openReportTargetIds: [],
    })).toEqual({ shorts: 0, likes: 0, comments: 0, openReports: 0 });
  });
});
