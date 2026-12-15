import { useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { POST_TOPICS } from '../feed/feedApi';
import { completeOnboarding, type MyProfile } from '../profile/profileApi';
import { MAX_ONBOARDING_INTERESTS, ONBOARDING_CITIES, toggleInterest } from './onboarding';

/**
 * First-login onboarding: pick interests (up to 10) and a region, or
 * skip. Saving writes profiles.interests/city plus the onboarding
 * timestamps, then the parent lands the member on the home dashboard
 * where recommended meetups use exactly these values. Skipping records
 * the skip so the screen never comes back.
 */
export function OnboardingScreen({ profile, onDone }: {
  profile: MyProfile;
  onDone: (profile: MyProfile) => void;
}) {
  const { copy } = useLocale();
  const c = copy.onboarding;
  const [interests, setInterests] = useState<string[]>(profile.interests);
  const [city, setCity] = useState(profile.city);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const topicLabel = (topic: string) =>
    copy.feed.topicLabels[topic as keyof typeof copy.feed.topicLabels] ?? topic;
  const cityLabel = (value: string) =>
    c.cities[value as keyof typeof c.cities] ?? value;

  function saveErrorMessage(error: unknown): string {
    const e = error as { code?: string; message?: string } | null;
    const message = e?.message ?? '';
    if (message === 'profile-not-found' || message === 'profile-missing') return c.profileMissingError;
    if (message === 'not-signed-in' || /jwt|session|auth/i.test(message)) return c.sessionError;
    if (e?.code === '42501' || /row-level security|permission denied/i.test(message)) return c.permissionError;
    if (/load failed|failed to fetch|network/i.test(message)) return c.networkError;
    return c.saveError;
  }

  async function finish(skipped: boolean) {
    if (busy) return;
    if (!skipped && interests.length === 0 && !city.trim()) {
      setError(c.emptySelection);
      return;
    }
    setBusy(true); setError(null);
    try {
      const saved = await completeOnboarding({
        interests: skipped ? profile.interests : interests,
        city: skipped ? profile.city : city,
        skipped,
      });
      onDone(saved);
    } catch (error) {
      if (skipped) {
        // Skipping must never trap the member on this screen: remember
        // the skip on this device and move on even if saving failed.
        try { localStorage.setItem(`moa-onboarding-done-${profile.id}`, '1'); } catch { /* ignore */ }
        onDone({ ...profile, onboardingSkippedAt: new Date().toISOString() });
        return;
      }
      setError(saveErrorMessage(error));
    } finally {
      // Always release the buttons: if saving succeeded but the parent
      // keeps this screen mounted, a stuck busy flag would leave both
      // actions dead with no visible reason.
      setBusy(false);
    }
  }

  return (
    <section className="onboarding">
      <p className="onboarding-eyebrow">{c.eyebrow}</p>
      <h1 className="onboarding-title">{c.title}</h1>
      <p className="onboarding-body">{c.body}</p>

      <section aria-label={c.interestsLabel}>
        <h2 className="home-section-title">{c.interestsLabel}</h2>
        <p className="onboarding-hint">
          {c.interestsHint.replace('{count}', String(interests.length))
            .replace('{max}', String(MAX_ONBOARDING_INTERESTS))}
        </p>
        <div className="onboarding-chips">
          {POST_TOPICS.map((topic) => (
            <button key={topic} type="button"
              aria-pressed={interests.includes(topic)}
              className={interests.includes(topic) ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => setInterests((prev) => toggleInterest(prev, topic))}>
              {topicLabel(topic)}
            </button>
          ))}
        </div>
      </section>

      <section aria-label={c.cityLabel}>
        <h2 className="home-section-title">{c.cityLabel}</h2>
        <div className="onboarding-chips">
          {ONBOARDING_CITIES.map((value) => (
            <button key={value} type="button"
              aria-pressed={city === value}
              className={city === value ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => setCity((prev) => (prev === value ? '' : value))}>
              {cityLabel(value)}
            </button>
          ))}
        </div>
        <input className="onboarding-city-input" value={city}
          placeholder={c.cityPlaceholder} aria-label={c.cityLabel}
          onChange={(event) => setCity(event.target.value)} />
      </section>

      {error && <p className="feed-compose-error" role="alert">{error}</p>}
      <div className="onboarding-actions">
        <button type="button" className="button button--primary" disabled={busy}
          onClick={() => void finish(false)}>
          {busy ? c.saving : c.start}
        </button>
        <button type="button" className="button button--secondary" disabled={busy}
          onClick={() => void finish(true)}>
          {c.skip}
        </button>
      </div>
      <p className="onboarding-hint">{c.skipHint}</p>
    </section>
  );
}
