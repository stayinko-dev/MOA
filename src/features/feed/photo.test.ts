import { describe, expect, it } from 'vitest';
import { targetPhotoSize } from './photo';

describe('targetPhotoSize', () => {
  it('caps the long edge at 1440px and keeps the ratio', () => {
    expect(targetPhotoSize(2880, 1440)).toEqual({ width: 1440, height: 720 });
    expect(targetPhotoSize(1080, 2400)).toEqual({ width: 648, height: 1440 });
  });

  it('never upscales small photos', () => {
    expect(targetPhotoSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
});
