import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useReducer } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoApp, runDemoChecks } from './DemoApp';
import { createInitialDemoState, demoReducer, writeDemoState } from './demoState';

function DemoHarness({ onLogout = vi.fn(), onReset = vi.fn() }: { onLogout?: () => void; onReset?: () => void }) {
  const [state, dispatchDemo] = useReducer(demoReducer, createInitialDemoState(), (initial) => demoReducer(initial, { type: 'session/start' }));
  return <DemoApp state={state} dispatchDemo={dispatchDemo} onLogout={onLogout} onReset={onReset} />;
}

function mobileNavButton(name: string) {
  return within(screen.getByRole('navigation', { name: 'Demo navigation' })).getByRole('button', { name });
}

describe('MOA demo application', () => {
  beforeEach(() => localStorage.clear());

  it('starts with a visible demo label and sample feed', () => {
    render(<DemoHarness />);
    expect(screen.getByText(/demo mode · browser-only/i)).toBeInTheDocument();
    expect(screen.getByText(/morning walk along the han river/i)).toBeInTheDocument();
    expect(screen.getByText(/ordered lunch in korean/i)).toBeInTheDocument();
  });

  it('keeps every demo section reachable from the desktop sidebar', async () => {
    const user = userEvent.setup();
    render(<DemoHarness />);
    const sidebar = screen.getByRole('navigation', { name: 'Demo sections' });
    await user.click(within(sidebar).getByRole('button', { name: 'Test Center' }));
    expect(screen.getByRole('heading', { name: 'Test Center' })).toBeInTheDocument();
  });

  it('publishes a post attributed to the current demo profile', async () => {
    const user = userEvent.setup();
    render(<DemoHarness />);
    await user.click(mobileNavButton('Create'));
    await user.type(screen.getByLabelText('Write your post'), 'My first demo post');
    await user.selectOptions(screen.getByLabelText('Choose a topic'), 'Cooking');
    await user.click(screen.getByRole('button', { name: 'Publish post' }));
    const article = screen.getByRole('article', { name: /my first demo post/i });
    expect(within(article).getByText('MOA Demo')).toBeInTheDocument();
    expect(within(article).getByText('@demo.moa')).toBeInTheDocument();
    expect(within(article).getByText('Cooking')).toBeInTheDocument();
  });

  it('shows a validation error and does not publish a blank post', async () => {
    const user = userEvent.setup();
    render(<DemoHarness />);
    await user.click(mobileNavButton('Create'));
    expect(screen.getByRole('button', { name: 'Publish post' })).toBeDisabled();
    await user.type(screen.getByLabelText('Write your post'), '   ');
    await user.click(screen.getByRole('button', { name: 'Publish post' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/write something before publishing/i);
    expect(screen.queryByRole('article', { name: /write something before/i })).not.toBeInTheDocument();
  });

  it('toggles like and save actions on the selected post', async () => {
    const user = userEvent.setup();
    render(<DemoHarness />);
    const mina = screen.getByRole('article', { name: /morning walk along the han river/i });
    await user.click(within(mina).getByRole('button', { name: 'Like post by Mina Park' }));
    expect(within(mina).getByRole('button', { name: 'Unlike post by Mina Park' })).toBeInTheDocument();
    await user.click(within(mina).getByRole('button', { name: 'Save post by Mina Park' }));
    expect(within(mina).getByRole('button', { name: 'Remove saved post by Mina Park' })).toBeInTheDocument();
  });

  it('adds a comment and rejects an empty reply', async () => {
    const user = userEvent.setup();
    render(<DemoHarness />);
    const mina = screen.getByRole('article', { name: /morning walk along the han river/i });
    await user.type(within(mina).getByLabelText('Reply to Mina Park'), 'I know a great cafe!');
    await user.click(within(mina).getByRole('button', { name: 'Reply' }));
    expect(within(mina).getByText('I know a great cafe!')).toBeInTheDocument();
    await user.click(within(mina).getByRole('button', { name: 'Reply' }));
    expect(within(mina).getByRole('alert')).toHaveTextContent(/comment cannot be empty/i);
  });

  it('follows and unfollows a sample creator', async () => {
    const user = userEvent.setup();
    render(<DemoHarness />);
    const mina = screen.getByRole('article', { name: /morning walk along the han river/i });
    await user.click(within(mina).getByRole('button', { name: 'Follow @mina.moves' }));
    expect(within(mina).getByRole('button', { name: 'Unfollow @mina.moves' })).toBeInTheDocument();
    await user.click(within(mina).getByRole('button', { name: 'Unfollow @mina.moves' }));
    expect(within(mina).getByRole('button', { name: 'Follow @mina.moves' })).toBeInTheDocument();
  });

  it('searches by words and filters the feed by topic', async () => {
    const user = userEvent.setup();
    render(<DemoHarness />);
    await user.click(mobileNavButton('Explore'));
    const search = screen.getByLabelText('Search posts and topics');
    await user.type(search, 'Han River');
    expect(screen.getByText(/morning walk along the han river/i)).toBeInTheDocument();
    expect(screen.queryByText(/ordered lunch in korean/i)).not.toBeInTheDocument();
    await user.clear(search);
    await user.click(screen.getByRole('button', { name: 'Language Exchange' }));
    expect(screen.getByText(/ordered lunch in korean/i)).toBeInTheDocument();
    expect(screen.queryByText(/morning walk along the han river/i)).not.toBeInTheDocument();
  });

  it('edits the demo profile and displays its authored posts', async () => {
    const user = userEvent.setup();
    render(<DemoHarness />);
    await user.click(mobileNavButton('Profile'));
    await user.click(screen.getByRole('button', { name: 'Edit profile' }));
    const name = screen.getByLabelText('Display name');
    await user.clear(name);
    await user.type(name, 'Moa Tester');
    await user.clear(screen.getByLabelText('Bio'));
    await user.type(screen.getByLabelText('Bio'), 'Testing the MOA demo.');
    await user.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(screen.getByText('Moa Tester')).toBeInTheDocument();
    await user.click(mobileNavButton('Create'));
    await user.type(screen.getByLabelText('Write your post'), 'A post from my profile');
    await user.click(screen.getByRole('button', { name: 'Publish post' }));
    await user.click(mobileNavButton('Profile'));
    expect(screen.getByText('A post from my profile')).toBeInTheDocument();
  });

  it('runs isolated checks without modifying the tester’s saved demo state', async () => {
    const user = userEvent.setup();
    const savedState = createInitialDemoState();
    savedState.isDemo = true;
    writeDemoState(localStorage, savedState);
    const before = localStorage.getItem('moa.demo.v1');
    render(<DemoHarness />);
    await user.click(mobileNavButton('Test Center'));
    expect(screen.getByText(/checks run on temporary sample data/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Run all checks' }));
    await waitFor(() => expect(screen.getAllByText('Pass').length).toBeGreaterThanOrEqual(8));
    expect(localStorage.getItem('moa.demo.v1')).toBe(before);
    expect(runDemoChecks()).toHaveLength(8);
  });

  it('requires confirmation before resetting local demo data', async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();
    render(<DemoHarness onReset={onReset} />);
    await user.click(mobileNavButton('Test Center'));
    await user.click(screen.getByRole('button', { name: 'Reset demo data' }));
    expect(onReset).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Confirm reset' }));
    expect(onReset).toHaveBeenCalledOnce();
  });

  it('returns a readable failed check when the check runner receives an unknown check id', () => {
    const result = runDemoChecks(['unknown-check']);
    expect(result).toEqual([{ id: 'unknown-check', label: 'Unknown check', status: 'fail', detail: 'The requested check does not exist.' }]);
  });
});
