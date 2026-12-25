import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocaleProvider, loadDictionary } from '../../i18n/locale';
import { OnboardingScreen } from './OnboardingScreen';
import { completeOnboarding, type MyProfile } from '../profile/profileApi';

vi.mock('../profile/profileApi', () => ({
  completeOnboarding: vi.fn(),
}));

const profile: MyProfile = {
  id: 'user-1',
  username: 'member',
  displayName: 'Member',
  avatarPath: null,
  avatarUrl: null,
  bio: '',
  city: '',
  language: 'ko',
  interests: [],
  primaryInterest: null,
  visibility: 'public',
  onboardingCompletedAt: null,
  onboardingSkippedAt: null,
};

// Dictionaries load lazily; preload so first render has copy.
beforeAll(async () => { await loadDictionary('ko'); });

function renderScreen(onDone = vi.fn()) {
  window.localStorage.setItem('moa-locale', 'ko');
  render(
    <LocaleProvider>
      <OnboardingScreen profile={profile} onDone={onDone} />
    </LocaleProvider>,
  );
  return onDone;
}

describe('OnboardingScreen chips and actions', () => {
  beforeEach(() => {
    vi.mocked(completeOnboarding).mockReset();
    vi.mocked(completeOnboarding).mockResolvedValue({
      ...profile,
      interests: ['Books'],
      city: 'Seoul',
      onboardingCompletedAt: '2026-12-15T00:00:00Z',
    });
  });

  it('toggles interest and city chips on tap', async () => {
    const user = userEvent.setup();
    renderScreen();

    const books = screen.getByRole('button', { name: '독서' });
    expect(books).toHaveAttribute('aria-pressed', 'false');
    await user.click(books);
    expect(books).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/1 \/ 10개 골랐어요/)).toBeInTheDocument();
    await user.click(books);
    expect(books).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(/0 \/ 10개 골랐어요/)).toBeInTheDocument();

    const seoul = screen.getByRole('button', { name: '서울' });
    await user.click(seoul);
    expect(seoul).toHaveAttribute('aria-pressed', 'true');
    await user.click(seoul);
    expect(seoul).toHaveAttribute('aria-pressed', 'false');
  });

  it('saves the picked interests and city on start', async () => {
    const user = userEvent.setup();
    const onDone = renderScreen();

    await user.click(screen.getByRole('button', { name: '독서' }));
    await user.click(screen.getByRole('button', { name: '서울' }));
    await user.click(screen.getByRole('button', { name: '맞는 커뮤니티 보기' }));

    expect(completeOnboarding).toHaveBeenCalledWith({
      interests: ['Books'],
      city: 'Seoul',
      skipped: false,
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('records a skip and releases the buttons afterwards', async () => {
    const user = userEvent.setup();
    const onDone = renderScreen();

    const skip = screen.getByRole('button', { name: '지금은 건너뛰기' });
    await user.click(skip);

    expect(completeOnboarding).toHaveBeenCalledWith({
      interests: [],
      city: '',
      skipped: true,
    });
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(skip).not.toBeDisabled();
  });

  it('guides instead of saving when nothing is picked', async () => {
    const user = userEvent.setup();
    const onDone = renderScreen();

    await user.click(screen.getByRole('button', { name: '맞는 커뮤니티 보기' }));

    expect(completeOnboarding).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('하나 이상 골라 주세요');
  });

  it('leaves the screen on skip even when saving fails', async () => {
    const user = userEvent.setup();
    vi.mocked(completeOnboarding).mockRejectedValue(new Error('profile-not-found'));
    const onDone = renderScreen();

    await user.click(screen.getByRole('button', { name: '지금은 건너뛰기' }));

    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone.mock.calls[0][0].onboardingSkippedAt).toBeTruthy();
    expect(window.localStorage.getItem('moa-onboarding-done-user-1')).toBe('1');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('enters home with local picks when the server save fails', async () => {
    const user = userEvent.setup();
    vi.mocked(completeOnboarding).mockRejectedValue(new Error('profile-not-found'));
    const onDone = renderScreen();

    await user.click(screen.getByRole('button', { name: '독서' }));
    await user.click(screen.getByRole('button', { name: '서울' }));
    await user.click(screen.getByRole('button', { name: '맞는 커뮤니티 보기' }));

    // Local-first: never trapped on setup; picks are kept for retry.
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone.mock.calls[0][0].interests).toEqual(['Books']);
    expect(onDone.mock.calls[0][0].city).toBe('Seoul');
    expect(onDone.mock.calls[0][0].onboardingCompletedAt).toBeTruthy();
    expect(JSON.parse(window.localStorage.getItem('moa-onboarding-pending-user-1') ?? '{}'))
      .toEqual({ interests: ['Books'], city: 'Seoul', skipped: false });
    expect(window.localStorage.getItem('moa-onboarding-done-user-1')).toBe('1');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
