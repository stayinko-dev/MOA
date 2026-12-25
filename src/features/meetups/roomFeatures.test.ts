import { describe, expect, it } from 'vitest';
import {
  ROOM_FEATURE_KEYS, ROOM_TEMPLATES, flagsFromKeys,
  normalizeRoomFeatures, parseRoomParam, roomUrl,
} from './roomFeatures';

describe('room feature flags', () => {
  it('covers the sixteen host toggles', () => {
    expect(ROOM_FEATURE_KEYS).toHaveLength(16);
    expect(new Set(ROOM_FEATURE_KEYS).size).toBe(16);
  });
  it('templates enable only their menus', () => {
    const flags = flagsFromKeys(ROOM_TEMPLATES.business);
    expect(flags.products).toBe(true);
    expect(flags.reservation).toBe(true);
    expect(flags.dues).toBe(false);
  });
  it('keeps legacy board/chat/service/inquiry meaning', () => {
    const flags = normalizeRoomFeatures(null, {
      boardEnabled: false, chatEnabled: true,
      serviceEnabled: true, inquiryEnabled: true,
    });
    expect(flags.board).toBe(false);
    expect(flags.chat).toBe(true);
    expect(flags.products).toBe(true);
    expect(flags.reservation).toBe(true);
  });
  it('never leaves a room without board and chat', () => {
    expect(normalizeRoomFeatures({ board: false, chat: false }).board).toBe(true);
  });
  it('builds and parses a unique room URL', () => {
    const id = '123e4567-e89b-12d3-a456-426614174000';
    const url = roomUrl('https://stayinko-dev.github.io/MOA/?x=1', id);
    expect(url).toBe(`https://stayinko-dev.github.io/MOA/?room=${id}`);
    expect(parseRoomParam(new URL(url).search)).toBe(id);
    expect(parseRoomParam('?room=nope')).toBeNull();
  });
});
