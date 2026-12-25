import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const sql = readFileSync(
  'supabase/migrations/20261225_security_idor_guards.sql', 'utf8');

describe('security IDOR guard migration', () => {
  it('makes member and participant identity immutable', () => {
    expect(sql).toContain('community member identity cannot be changed');
    expect(sql).toContain(
      'conversation participant identity cannot be changed');
    expect(sql).toContain('new.conversation_id is distinct from old.conversation_id');
  });

  it('limits room inquiry updates by role', () => {
    expect(sql).toContain('requester_move');
    expect(sql).toContain('manager_move');
    expect(sql).toContain('new.quote_amount is not distinct from old.quote_amount');
    expect(sql).toContain("old.status = 'quote_sent'");
  });

  it('makes review, check-in and comment targets immutable', () => {
    expect(sql).toContain('new.event_id is distinct from old.event_id');
    expect(sql).toContain('new.challenge_id is distinct from old.challenge_id');
    expect(sql).toContain('new.checkin_date is distinct from old.checkin_date');
    expect(sql).toContain('new.post_id is distinct from old.post_id');
    expect(sql).toContain('new.parent_id is distinct from old.parent_id');
  });

  it('requires avatar and cover paths in the own folder', () => {
    expect(sql).toContain("auth.uid()::text || '/%'");
    expect(sql).toContain('profiles_avatar_path_guard');
    expect(sql).toContain('communities_cover_path_guard');
    expect(sql).toContain('challenges_cover_path_guard');
  });

  it('uses created_by as the community owner, never owner_id', () => {
    // owner_id may only appear in comments explaining it does not exist.
    const code = sql.split('\n')
      .filter((line) => !line.trimStart().startsWith('--')).join('\n');
    expect(code).not.toContain('owner_id');
    expect(sql).toContain("('communities', 'created_by')");
    expect(sql).toContain('new.created_by is distinct from old.created_by');
    expect(sql).toContain('communities_owner_update_guard');
  });

  it('prechecks tables and columns without building arrays', () => {
    expect(sql).toContain('information_schema.columns');
    expect(sql).toContain('string_agg(name');
    expect(sql).not.toContain('unnest(array[');
    expect(sql).not.toMatch(/missing\s*:=\s*missing\s*\|\|/);
  });
});
