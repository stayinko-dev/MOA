import { describe, expect, it } from 'vitest';
import { validateVideoFile, MAX_VIDEO_BYTES } from './shortsApi';

describe('validateVideoFile', () => {
  it('accepts mp4/webm/mov within the size limit', () => {
    expect(validateVideoFile({ type: 'video/mp4', size: 1024 })).toBeNull();
    expect(validateVideoFile({ type: 'video/webm', size: MAX_VIDEO_BYTES })).toBeNull();
    expect(validateVideoFile({ type: 'video/quicktime', size: 1024 })).toBeNull();
  });

  it('rejects other types and oversized files', () => {
    expect(validateVideoFile({ type: 'image/jpeg', size: 1024 })).toBe('video-type');
    expect(validateVideoFile({ type: 'video/avi', size: 1024 })).toBe('video-type');
    expect(validateVideoFile({ type: 'video/mp4', size: MAX_VIDEO_BYTES + 1 }))
      .toBe('video-too-large');
  });
});
