import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { POST_TOPICS } from '../feed/feedApi';
import { completeOnboarding, type MyProfile } from '../profile/profileApi';
import {
  MAX_ONBOARDING_INTERESTS, ONBOARDING_CITIES, pendingOnboardingKey,
  serializePendingOnboarding, toggleInterest,
} from './onboarding';

/**
 * First-login onboarding: pick interests (up to 10) and a region, or
 * skip. Saving writes profiles.interests/city plus the onboarding
 * timestamps, then the parent lands the member on the home dashboard
 * where recommended meetups use exactly these values. Skipping records
 * the skip so the screen never comes back.
 */
export function OnboardingScreen({ profile, onDone, mode = 'first', onCancel }: {
  profile: MyProfile;
  onDone: (profile: MyProfile) => void;
  /** 'redo' re-enters setup from home/MY to edit interests later;
   *  cancelling there records nothing (no skip stamp). */
  mode?: 'first' | 'redo';
  onCancel?: () => void;
}) {
  const { copy } = useLocale();
  const c = copy.onboarding;
  const t = copy.onboardingTools;
  const draftKey = `moa-onboarding-draft-${profile.id}`;
  const [interests, setInterests] = useState<string[]>(() => {
    try {
      const draft = JSON.parse(localStorage.getItem(draftKey) ?? 'null') as { interests?: string[] } | null;
      return Array.isArray(draft?.interests) && draft.interests.length > 0 ? draft.interests : profile.interests;
    } catch { return profile.interests; }
  });
  const [city, setCity] = useState(() => {
    try {
      const draft = JSON.parse(localStorage.getItem(draftKey) ?? 'null') as { city?: string } | null;
      return draft?.city ? draft.city : profile.city;
    } catch { return profile.city; }
  });
  // Mid-onboarding exit: keep picks on this device so returning
  // resumes the same selection instead of starting over.
  useEffect(() => {
    try { localStorage.setItem(draftKey, JSON.stringify({ interests, city })); } catch { /* private mode */ }
  }, [draftKey, interests, city]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const topicLabel = (topic: string) =>
    copy.feed.topicLabels[topic as keyof typeof copy.feed.topicLabels] ?? topic;
  const cityLabel = (value: string) =>
    c.cities[value as keyof typeof c.cities] ?? value;

  async function finish(skipped: boolean) {
    if (busy) return;
    if (!skipped && interests.length === 0 && !city.trim()) {
      setError(c.emptySelection);
      return;
    }
    const picked = {
      interests: skipped ? profile.interests : interests,
      city: skipped ? profile.city : city,
      skipped,
    };
    setBusy(true); setError(null);
    try {
      const saved = await completeOnboarding(picked);
      try { localStorage.removeItem(draftKey); } catch { /* ignore */ }
      onDone(saved);
    } catch {
      // Local-first: a server save failure (network, RLS, missing
      // profile row) must never trap a signed-in member here. Keep
      // the picks on this device, enter home now, and let the feed
      // retry the server save in the background on next load.
      const now = new Date().toISOString();
      try {
        localStorage.setItem(pendingOnboardingKey(profile.id),
          serializePendingOnboarding(picked));
        localStorage.setItem(`moa-onboarding-done-${profile.id}`, '1');
      } catch { /* private mode: this session still moves on */ }
      onDone({
        ...profile,
        interests: picked.interests,
        city: picked.city,
        onboardingCompletedAt: skipped ? profile.onboardingCompletedAt : now,
        onboardingSkippedAt: skipped ? now : profile.onboardingSkippedAt,
      });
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
      <h1 className="onboarding-title">{mode === 'redo' ? t.redoTitle : c.title}</h1>
      <p className="onboarding-body">{mode === 'redo' ? t.redoBody : c.body}</p>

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
          {busy ? c.saving : mode === 'redo' ? t.redoSave : c.start}
        </button>
        {mode === 'redo' ? (
          <button type="button" className="button button--secondary" disabled={busy}
            onClick={() => onCancel?.()}>
            {t.redoCancel}
          </button>
        ) : (
          <button type="button" className="button button--secondary" disabled={busy}
            onClick={() => void finish(true)}>
            {c.skip}
          </button>
        )}
      </div>
      {mode !== 'redo' && <p className="onboarding-hint">{c.skipHint}</p>}
    </section>
  );
}
