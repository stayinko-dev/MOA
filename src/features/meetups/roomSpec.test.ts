import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const sql = readFileSync(
  'supabase/migrations/20261225_room_spec.sql', 'utf8');

describe('room spec migration', () => {
  it('adds host-chosen feature flags with board-or-chat check', () => {
    expect(sql).toContain('board_enabled');
    expect(sql).toContain('chat_enabled');
    expect(sql).toContain('check (board_enabled or chat_enabled)');
  });

  it('gates board and chat in RLS, keeping records', () => {
    expect(sql).toContain('c.board_enabled');
    expect(sql).toContain('c.chat_enabled');
    expect(sql).not.toContain('delete from public.community_posts');
    expect(sql).not.toContain('delete from public.messages');
  });

  it('keeps inquiries to requester and room managers', () => {
    expect(sql).toContain('room inquiries involved read');
    expect(sql).toContain('is_community_manager(community_id)');
    expect(sql).toContain("'reservation_requested'");
  });
});
