import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { localDateString } from '../challenges/challengesApi';
import type { Meetup } from '../meetups/meetupsApi';
import {
  INTEREST_SNAPSHOT_KEY, dailyQuestionIndex, diffInterests,
  parseInterestSnapshot, questionAnswerDraft, serializeInterestSnapshot,
  summarizeRegionStats, type InterestSnapshot,
} from './batch13Tools';

/**
 * Batch unit 13 panels, no migration:
 * 1. Question of the day on the home dashboard: one curated
 *    question per local date. Answering opens the composer
 *    prefilled with the question and the shared hashtag;
 *    other answers open through the existing hashtag search.
 * 2. Meetup region statistics on the explore home: upcoming
 *    meetups by derived region with share bars. Sample/seed
 *    meetups never count.
 * 3. My interest change on MY: current interests compared
 *    with a snapshot kept on this device only. The first
 *    visit records the baseline; confirming a change
 *    refreshes it. Nothing is sent to the server.
 */

export function DailyQuestionCard({ onAnswer, onSeeAnswers }: {
  /** Open the composer with this prefilled draft. */
  onAnswer: (draft: string) => void;
  /** Open hashtag search for the shared answer tag. */
  onSeeAnswers: (hashtag: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch13Tools;
  const question = text.questions[dailyQuestionIndex(localDateString())]
    ?? text.questions[0];
  return (
    <section className="home-section" aria-label={text.questionTitle}>
      <h2 className="home-section-title">{text.questionTitle}</h2>
      <div className="daily-question-card">
        <p className="daily-question-kicker">{text.questionKicker}</p>
        <p className="daily-question-text">{question}</p>
        <p className="daily-question-note">{text.questionNote}</p>
        <div className="daily-question-actions">
          <button type="button" className="daily-question-answer"
            onClick={() => onAnswer(
              questionAnswerDraft(question, text.questionHashtag))}>
            {text.questionAnswer}
          </button>
          <button type="button" className="home-inline-link"
            onClick={() => onSeeAnswers(text.questionHashtag)}>
            {text.questionSeeAnswers}
          </button>
        </div>
      </div>
    </section>
  );
}

const REGION_LIMIT = 6;

export function RegionStatsPanel({ meetups }: {
  meetups: Meetup[] | null;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch13Tools;
  if (meetups === null) {
    return (
      <section className="region-stats" aria-label={text.regionTitle}>
        <h3>{text.regionTitle}</h3>
        <p className="feed-empty" role="status">{text.regionLoading}</p>
      </section>
    );
  }
  const stats = summarizeRegionStats(meetups);
  const shown = stats.regions.slice(0, REGION_LIMIT);
  const dateLabel = (iso: string) => new Intl.DateTimeFormat(locale, {
    month: 'short', day: 'numeric',
  }).format(new Date(iso));
  return (
    <section className="region-stats" aria-label={text.regionTitle}>
      <h3>{text.regionTitle}</h3>
      {shown.length === 0 ? (
        <p className="feed-empty">{text.regionEmpty}</p>
      ) : (
        <>
          <p className="region-stats-note">
            {text.regionNote.replace(
              '{count}', String(stats.locatedUpcoming))}
          </p>
          <ul className="region-stats-list">
            {shown.map((row) => (
              <li key={row.region} className="region-stats-row">
                <span className="region-stats-main">
                  <strong>{row.region}</strong>
                  <span>
                    {text.regionCount.replace('{count}', String(row.count))}
                    {' · '}
                    {text.regionNext.replace(
                      '{date}', dateLabel(row.nextStartsAt))}
                  </span>
                  <span className="region-stats-bar" aria-hidden="true">
                    <span style={{ width: `${row.sharePercent}%` }} />
                  </span>
                </span>
                <span className="region-stats-share">
                  {row.sharePercent}%
                </span>
              </li>
            ))}
          </ul>
          {stats.unlocatedUpcoming > 0 && (
            <p className="region-stats-note">
              {text.regionUnlocated.replace(
                '{count}', String(stats.unlocatedUpcoming))}
            </p>
          )}
        </>
      )}
    </section>
  );
}

export function InterestChangePanel({ interests, topicLabel }: {
  interests: string[];
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch13Tools;
  const [snapshot, setSnapshot] = useState<InterestSnapshot | null>(null);
  const [baselineRecorded, setBaselineRecorded] = useState(false);

  useEffect(() => {
    let stored: InterestSnapshot | null = null;
    try {
      stored = parseInterestSnapshot(
        window.localStorage.getItem(INTEREST_SNAPSHOT_KEY));
    } catch { stored = null; }
    if (stored) {
      setSnapshot(stored);
      return;
    }
    // First visit on this device: record the baseline and say
    // so instead of pretending there is history to compare.
    const baseline: InterestSnapshot = {
      recordedOn: localDateString(),
      interests: [...interests],
    };
    try {
      window.localStorage.setItem(
        INTEREST_SNAPSHOT_KEY, serializeInterestSnapshot(baseline));
    } catch { /* private mode: baseline lasts for the session */ }
    setSnapshot(baseline);
    setBaselineRecorded(true);
    // Run once on mount; later interest edits compare against
    // the snapshot until the member confirms the change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!snapshot) return null;
  const change = diffInterests(snapshot.interests, interests);
  const hasChange = change.added.length > 0 || change.removed.length > 0;

  const confirm = () => {
    const next: InterestSnapshot = {
      recordedOn: localDateString(),
      interests: [...interests],
    };
    try {
      window.localStorage.setItem(
        INTEREST_SNAPSHOT_KEY, serializeInterestSnapshot(next));
    } catch { /* private mode */ }
    setSnapshot(next);
    setBaselineRecorded(false);
  };

  return (
    <section className="interest-change" aria-label={text.interestTitle}>
      <h3>{text.interestTitle}</h3>
      {baselineRecorded && !hasChange ? (
        <p className="feed-empty">{text.interestBaseline}</p>
      ) : !hasChange ? (
        <p className="feed-empty">
          {text.interestNoChange.replace('{date}', snapshot.recordedOn)}
        </p>
      ) : (
        <>
          <p className="interest-change-note">
            {text.interestSince.replace('{date}', snapshot.recordedOn)}
          </p>
          {change.added.length > 0 && (
            <p className="interest-change-row">
              <span className="interest-change-badge is-added">
                {text.interestAdded}
              </span>
              {change.added.map(topicLabel).join(' · ')}
            </p>
          )}
          {change.removed.length > 0 && (
            <p className="interest-change-row">
              <span className="interest-change-badge is-removed">
                {text.interestRemoved}
              </span>
              {change.removed.map(topicLabel).join(' · ')}
            </p>
          )}
          <button type="button" className="home-inline-link"
            onClick={confirm}>
            {text.interestConfirm}
          </button>
        </>
      )}
      <p className="interest-change-note">{text.interestDeviceNote}</p>
    </section>
  );
}
