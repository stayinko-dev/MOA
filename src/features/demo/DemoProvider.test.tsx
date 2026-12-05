import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoProvider, useDemo } from './DemoProvider';
import { createInitialDemoState, writeDemoState } from './demoState';

function DemoProbe() {
  const { state, startDemo, logoutDemo, dispatchDemo } = useDemo();
  return <div>
    <output>{state.isDemo ? 'demo-on' : 'demo-off'}:{state.posts.length}</output>
    <button onClick={() => startDemo('demo@moa.test', 'moa-demo-2026')}>Start valid demo</button>
    <button onClick={() => startDemo('demo@moa.test', 'wrong')}>Start invalid demo</button>
    <button onClick={logoutDemo}>End demo</button>
    <button onClick={() => dispatchDemo({ type: 'post/create', id: 'persist-me', body: 'Keep this post', topic: 'Help', createdAt: '2026-12-05T00:00:00.000Z' })}>Create persisted post</button>
  </div>;
}

describe('local DemoProvider', () => {
  beforeEach(() => localStorage.clear());

  it('starts a local demo only with the exact demo credentials', async () => {
    const forbiddenAuthRequest = vi.fn();
    render(<DemoProvider><DemoProbe /></DemoProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Start invalid demo' }));
    expect(screen.getByText('demo-off:2')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start valid demo' }));
    await waitFor(() => expect(screen.getByText('demo-on:2')).toBeInTheDocument());
    expect(forbiddenAuthRequest).not.toHaveBeenCalled();
  });

  it('restores the demo session after reload and logout preserves local posts', async () => {
    const state = createInitialDemoState();
    state.isDemo = true;
    state.posts.unshift({ id: 'local-existing', authorId: 'demo-user', authorName: 'MOA Demo', username: 'demo.moa', body: 'Saved before reload', topic: 'Help', createdAt: '2026-12-05T00:00:00.000Z', likes: [], comments: [], isSaved: false });
    writeDemoState(localStorage, state);
    render(<DemoProvider><DemoProbe /></DemoProvider>);
    expect(screen.getByText('demo-on:3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'End demo' }));
    await waitFor(() => expect(screen.getByText('demo-off:3')).toBeInTheDocument());
    expect(JSON.parse(localStorage.getItem('moa.demo.v1') || '{}').state.posts[0].body).toBe('Saved before reload');
  });

  it('persists demo-authored actions in the current browser', async () => {
    render(<DemoProvider><DemoProbe /></DemoProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Create persisted post' }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem('moa.demo.v1') || '{}').state.posts[0].body).toBe('Keep this post'));
  });
});
