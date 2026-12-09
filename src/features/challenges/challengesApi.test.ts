import { describe, expect, it, vi } from 'vitest';
import { createChallenge, joinChallenge, recordChallengeCheckin } from './challengesApi';

describe('challenge RPC client', () => {
  it('rejects an invalid challenge before making a server request', async () => {
    const rpc = vi.fn();
    const client = { rpc } as never;

    await expect(createChallenge(client, {
      title: 'Run', description: '', topic: 'Fitness', dailyGoal: '',
      startsOn: '2026-12-10', endsOn: '2026-12-20', targetDays: 5, maxParticipants: null,
    })).rejects.toThrow('Add a daily goal');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('rejects completion targets that exceed the challenge date range', async () => {
    const rpc = vi.fn();
    await expect(createChallenge({ rpc } as never, {
      title: 'Run', description: '', topic: 'Fitness', dailyGoal: 'Run a mile',
      startsOn: '2026-12-10', endsOn: '2026-12-10', targetDays: 2, maxParticipants: null,
    })).rejects.toThrow('Target days must fit within the challenge dates');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('rejects impossible calendar dates before calling Supabase', async () => {
    const rpc = vi.fn();
    await expect(createChallenge({ rpc } as never, {
      title: 'Run', description: '', topic: 'Fitness', dailyGoal: 'Run a mile',
      startsOn: '2026-02-30', endsOn: '2026-03-10', targetDays: 1, maxParticipants: null,
    })).rejects.toThrow('Choose a valid challenge date range');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('creates a valid challenge through the atomic database RPC', async () => {
    const rpc = vi.fn(async () => ({ data: 'challenge-1', error: null }));
    const client = { rpc } as never;
    await expect(createChallenge(client, {
      title: 'Ten minute walks', description: 'Walk every day.', topic: 'Fitness', dailyGoal: 'Walk for 10 minutes',
      startsOn: '2026-12-10', endsOn: '2026-12-20', targetDays: 5, maxParticipants: 20,
    })).resolves.toBe('challenge-1');
    expect(rpc).toHaveBeenCalledWith('create_challenge', expect.objectContaining({ target_title: 'Ten minute walks', target_days: 5 }));
  });

  it('uses server-side membership RPCs and rejects duplicate daily check-ins', async () => {
    const rpc = vi.fn()
      .mockResolvedValueOnce({ data: 'joined', error: null })
      .mockResolvedValueOnce({ data: null, error: { code: '23505', message: 'duplicate key' } });
    const client = { rpc } as never;
    await expect(joinChallenge(client, 'challenge-1')).resolves.toBe('joined');
    await expect(recordChallengeCheckin(client, 'challenge-1', { note: 'Completed my daily goal' }, 'user-1')).rejects.toThrow('already checked in today');
    expect(rpc).toHaveBeenNthCalledWith(1, 'join_challenge', { target_challenge: 'challenge-1' });
    expect(rpc).toHaveBeenNthCalledWith(2, 'record_challenge_checkin', expect.objectContaining({ target_challenge: 'challenge-1' }));
  });
});

