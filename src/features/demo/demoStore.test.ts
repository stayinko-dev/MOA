import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEMO_CREDENTIALS,
  createInitialDemoState,
  demoReducer,
  readDemoState,
  writeDemoState,
} from './demoState';

describe('MOA browser demo state', () => {
  beforeEach(() => localStorage.clear());

  it('starts from a repeatable sample feed and a signed-out demo state', () => {
    const first = createInitialDemoState();
    const second = createInitialDemoState();
    expect(DEMO_CREDENTIALS).toEqual({ email: 'demo@moa.test', password: 'moa-demo-2026' });
    expect(first.isDemo).toBe(false);
    expect(first.posts.map(({ id, authorName, topic }) => [id, authorName, topic])).toEqual([
      ['sample-mina', 'Mina Park', 'Travel'],
      ['sample-alex', 'Alex Rivera', 'Language Exchange'],
    ]);
    expect(first).toEqual(second);
  });

  it('creates a post with the active demo profile as its author', () => {
    const state = createInitialDemoState();
    const next = demoReducer(state, { type: 'post/create', id: 'mine-1', body: 'Hello MOA', topic: 'Cooking', createdAt: '2026-12-05T00:00:00.000Z' });
    expect(next.posts[0]).toMatchObject({ id: 'mine-1', authorId: 'demo-user', authorName: 'MOA Demo', body: 'Hello MOA', topic: 'Cooking' });
    expect(next.posts[0].username).toBe('demo.moa');
    expect(state.posts).toHaveLength(2);
  });

  it('ignores a blank post instead of saving it', () => {
    const state = createInitialDemoState();
    expect(demoReducer(state, { type: 'post/create', id: 'blank', body: '   ', topic: 'Travel', createdAt: '' })).toBe(state);
  });

  it('toggles a like on and off without changing the sample count otherwise', () => {
    const state = createInitialDemoState();
    const liked = demoReducer(state, { type: 'post/toggle-like', postId: 'sample-mina' });
    expect(liked.posts[0].likes).toContain('demo-user');
    const unliked = demoReducer(liked, { type: 'post/toggle-like', postId: 'sample-mina' });
    expect(unliked.posts[0].likes).not.toContain('demo-user');
    expect(unliked.posts[0].likes).toEqual(state.posts[0].likes);
  });

  it('adds a comment by the demo user and ignores blank comments', () => {
    const state = createInitialDemoState();
    const commented = demoReducer(state, { type: 'post/add-comment', postId: 'sample-mina', id: 'reply-1', body: 'Nice walk!', createdAt: '2026-12-05T00:00:00.000Z' });
    expect(commented.posts[0].comments.at(-1)).toMatchObject({ id: 'reply-1', authorId: 'demo-user', body: 'Nice walk!' });
    expect(demoReducer(state, { type: 'post/add-comment', postId: 'sample-mina', id: 'empty', body: '  ', createdAt: '' })).toBe(state);
  });

  it('toggles follows and saves, updates profile, and resets demo data', () => {
    const initial = createInitialDemoState();
    const followed = demoReducer(initial, { type: 'user/toggle-follow', username: 'mina.moves' });
    expect(followed.following).toContain('mina.moves');
    const saved = demoReducer(followed, { type: 'post/toggle-save', postId: 'sample-mina' });
    expect(saved.posts[0].isSaved).toBe(true);
    const updated = demoReducer(saved, { type: 'profile/update', profile: { displayName: 'Moana', bio: 'New bio' } });
    expect(updated.profile).toMatchObject({ displayName: 'Moana', bio: 'New bio' });
    expect(demoReducer(updated, { type: 'demo/reset' })).toEqual(initial);
  });

  it('survives corrupt storage and storage access errors with clean sample state', () => {
    localStorage.setItem('moa.demo.v1', '{broken');
    expect(readDemoState(localStorage)).toEqual(createInitialDemoState());
    const blockedStorage = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
    } as unknown as Storage;
    expect(readDemoState(blockedStorage)).toEqual(createInitialDemoState());
    expect(writeDemoState(blockedStorage, createInitialDemoState())).toBe(false);
  });

  it('round-trips demo activity through browser storage', () => {
    let state = demoReducer(createInitialDemoState(), { type: 'session/start' });
    state = demoReducer(state, { type: 'post/create', id: 'persist-1', body: 'Saved locally', topic: 'Help', createdAt: '2026-12-05T00:00:00.000Z' });
    expect(writeDemoState(localStorage, state)).toBe(true);
    expect(readDemoState(localStorage)).toEqual(state);
    expect(readDemoState(localStorage).isDemo).toBe(true);
  });
});
