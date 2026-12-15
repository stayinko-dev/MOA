import { formatDay } from '../../lib/datetime';
import { useCallback, useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { ReportDialog, type ReportTarget } from '../safety/ReportDialog';
import { EmptyState } from '../../components/EmptyState';
import {
  CHALLENGE_TOPICS, createChallenge, createCheckin, deleteCheckin,
  getChallenges, getCheckins, joinChallenge, leaveChallenge, localDateString,
  type Challenge, type ChallengeCheckin,
} from './challengesApi';

/**
 * Challenges unit: list, create, detail, join/leave, daily check-in
 * feed, progress and streak — the habit-challenge pattern members know
 * from Instagram/Facebook groups. Until the challenges migration is
 * applied the screen shows an honest pending note, never fake data.
 */
export function ChallengesScreen({ focusChallengeId, startCreating = false }: { focusChallengeId?: string | null; startCreating?: boolean }) {
  const { copy, locale } = useLocale();
  const c = copy.challenges;
  const [challenges, setChallenges] = useState<Challenge[] | null>(null);
  const [migrationPending, setMigrationPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(startCreating);
  const [checkins, setCheckins] = useState<ChallengeCheckin[] | null>(null);
  const [checkinsFailed, setCheckinsFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [topic, setTopic] = useState<string>(CHALLENGE_TOPICS[0]);
  const [dailyGoal, setDailyGoal] = useState('');
  const [startsOn, setStartsOn] = useState(localDateString());
  const [endsOn, setEndsOn] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() + 13);
    return localDateString(d);
  });
  const [cover, setCover] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);

  const [checkinBody, setCheckinBody] = useState('');
  const [checkinPhoto, setCheckinPhoto] = useState<File | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const result = await getChallenges();
      setChallenges(result.challenges);
      setMigrationPending(result.migrationPending);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (focusChallengeId) setSelectedId(focusChallengeId);
  }, [focusChallengeId]);

  const selected = challenges?.find((item) => item.id === selectedId) ?? null;

  const loadCheckins = useCallback(async (challengeId: string) => {
    setCheckins(null); setCheckinsFailed(false);
    try {
      setCheckins(await getCheckins(challengeId));
    } catch {
      setCheckinsFailed(true);
    }
  }, []);

  useEffect(() => {
    if (selectedId) void loadCheckins(selectedId);
  }, [selectedId, loadCheckins]);

  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;
  const formatDate = (value: string) => formatDay(value, locale);
  const phaseLabel = (challenge: Challenge) =>
    challenge.phase === 'upcoming' ? c.phaseUpcoming
      : challenge.phase === 'active' ? c.phaseActive : c.phaseEnded;

  function pickCover(file: File | null) {
    setCover(file);
    setCoverPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return file ? URL.createObjectURL(file) : null;
    });
  }

  async function handleCreate() {
    if (busy) return;
    setBusy(true); setActionError(null);
    try {
      const id = await createChallenge({
        title, description, topic, dailyGoal, startsOn, endsOn, cover,
      });
      setCreating(false);
      setTitle(''); setDescription(''); setDailyGoal(''); pickCover(null);
      await load();
      setSelectedId(id);
    } catch {
      setActionError(c.createError);
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinToggle(challenge: Challenge) {
    if (busy) return;
    setBusy(true); setActionError(null);
    try {
      if (challenge.joined) await leaveChallenge(challenge.id);
      else await joinChallenge(challenge.id);
      await load();
    } catch {
      setActionError(c.joinError);
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckin(challenge: Challenge) {
    if (busy) return;
    setBusy(true); setActionError(null);
    try {
      await createCheckin({ challengeId: challenge.id, body: checkinBody, photo: checkinPhoto });
      setCheckinBody(''); setCheckinPhoto(null);
      await Promise.all([load(), loadCheckins(challenge.id)]);
    } catch (error) {
      setActionError(
        error instanceof Error && error.message === 'already-checked-in'
          ? c.alreadyCheckedIn : c.checkinError,
      );
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteCheckin(checkin: ChallengeCheckin) {
    if (busy) return;
    setBusy(true); setActionError(null);
    try {
      await deleteCheckin(checkin.id);
      await Promise.all([load(), loadCheckins(checkin.challengeId)]);
    } catch {
      setActionError(c.checkinError);
    } finally {
      setBusy(false);
    }
  }

  if (creating) {
    return (
      <section className="challenges-screen">
        <button type="button" className="feed-back" onClick={() => setCreating(false)}>
          ‹ {c.back}
        </button>
        <p className="meetup-label">{c.eyebrow}</p>
        <h2 className="meetup-title">{c.createTitle}</h2>
        {actionError && <p className="feed-compose-error" role="alert">{actionError}</p>}
        <label className="profile-field">
          <span>{c.fieldTitle}</span>
          <input value={title} maxLength={100} placeholder={c.fieldTitlePlaceholder}
            onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="profile-field">
          <span>{c.fieldDescription}</span>
          <textarea value={description} maxLength={2000} rows={3}
            placeholder={c.fieldDescriptionPlaceholder}
            onChange={(e) => setDescription(e.target.value)} />
        </label>
        <div className="profile-field">
          <span>{c.fieldTopic}</span>
          <div className="feed-chips" role="group" aria-label={c.fieldTopic}>
            {CHALLENGE_TOPICS.map((t) => (
              <button key={t} type="button" aria-pressed={topic === t}
                className={topic === t ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setTopic(t)}>
                {topicLabel(t)}
              </button>
            ))}
          </div>
        </div>
        <label className="profile-field">
          <span>{c.fieldDailyGoal}</span>
          <input value={dailyGoal} maxLength={200} placeholder={c.fieldDailyGoalPlaceholder}
            onChange={(e) => setDailyGoal(e.target.value)} />
        </label>
        <div className="challenge-date-row">
          <label className="profile-field">
            <span>{c.fieldStarts}</span>
            <input type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
          </label>
          <label className="profile-field">
            <span>{c.fieldEnds}</span>
            <input type="date" value={endsOn} min={startsOn}
              onChange={(e) => setEndsOn(e.target.value)} />
          </label>
        </div>
        <label className="profile-field">
          <span>{c.fieldCover}</span>
          <input type="file" accept="image/*"
            onChange={(e) => pickCover(e.target.files?.[0] ?? null)} />
        </label>
        <p className="meetup-field-hint">{c.coverHint}</p>
        {coverPreview && <img className="meetup-cover-preview" src={coverPreview} alt="" />}
        <button type="button" className="feed-publish" disabled={busy
          || title.trim().length < 2 || dailyGoal.trim().length < 2 || endsOn < startsOn}
          onClick={() => void handleCreate()}>
          {busy ? c.publishing : c.publish}
        </button>
        <button type="button" className="profile-logout" onClick={() => setCreating(false)}>
          {c.cancel}
        </button>
      </section>
    );
  }

  if (selected) {
    const canCheckin = selected.joined && selected.phase === 'active' && !selected.checkedInToday;
    return (
      <section className="challenges-screen">
        <button type="button" className="feed-back" onClick={() => setSelectedId(null)}>
          ‹ {c.back}
        </button>
        {selected.coverUrl && (
          <img className="meetup-detail-cover" src={selected.coverUrl} alt="" />
        )}
        <p className="meetup-label">{topicLabel(selected.topic)} · {phaseLabel(selected)}</p>
        <h2 className="meetup-title">{selected.title}</h2>
        <p className="challenge-goal">{selected.dailyGoal}</p>
        {selected.description && <p className="challenge-description">{selected.description}</p>}
        <p className="meetup-meta">
          {c.dateRange
            .replace('{start}', formatDate(selected.startsOn))
            .replace('{end}', formatDate(selected.endsOn))}
          {' · '}{c.days.replace('{count}', String(selected.totalDays))}
          {' · '}{c.participants.replace('{count}', String(selected.participantCount))}
        </p>

        {selected.joined && (
          <div className="challenge-progress" role="status">
            <div className="challenge-progress-bar" aria-hidden="true">
              <span style={{ width: `${selected.myProgress}%` }} />
            </div>
            <p>
              {c.myProgress
                .replace('{percent}', String(selected.myProgress))
                .replace('{done}', String(selected.myCheckinCount))
                .replace('{total}', String(selected.totalDays))}
              {selected.myStreak > 0 && (
                <> · {c.streak.replace('{count}', String(selected.myStreak))}</>
              )}
              {selected.completedByMe && (
                <> · <span className="challenge-badge">🏆 {c.completedBadge}</span></>
              )}
            </p>
          </div>
        )}

        {actionError && <p className="feed-compose-error" role="alert">{actionError}</p>}

        {selected.phase !== 'ended' && (
          <button type="button" className="feed-publish" disabled={busy}
            onClick={() => void handleJoinToggle(selected)}>
            {busy ? c.joining : selected.joined ? c.leave : c.join}
          </button>
        )}

        {selected.joined && selected.phase === 'active' && (
          selected.checkedInToday ? (
            <p className="meetup-join-note" role="status">{c.checkedInToday}</p>
          ) : (
            <div className="challenge-checkin-form">
              <h3>{c.checkinTitle}</h3>
              <textarea value={checkinBody} maxLength={1000} rows={3}
                placeholder={c.checkinPlaceholder} aria-label={c.checkinTitle}
                onChange={(e) => setCheckinBody(e.target.value)} />
              <label className="challenge-photo-label">
                <span>{c.checkinPhoto}</span>
                <input type="file" accept="image/*"
                  onChange={(e) => setCheckinPhoto(e.target.files?.[0] ?? null)} />
              </label>
              <button type="button" className="feed-publish" disabled={busy || !canCheckin
                || (checkinBody.trim() === '' && !checkinPhoto)}
                onClick={() => void handleCheckin(selected)}>
                {busy ? c.checkinWorking : c.checkinSubmit}
              </button>
            </div>
          )
        )}

        <div className="meetup-sections">
          <section className="meetup-section">
            <h3>{c.checkinFeed}</h3>
            {checkinsFailed ? (
              <section className="feed-error" role="alert">
                <p>{c.loadError}</p>
                <button type="button" onClick={() => void loadCheckins(selected.id)}>
                  {c.retry}
                </button>
              </section>
            ) : checkins === null ? (
              <div className="feed-skeleton" role="status" aria-label={c.loading}>
                {[0, 1].map((i) => (
                  <div key={i} className="feed-skeleton-card">
                    <div className="feed-skeleton-line short" />
                    <div className="feed-skeleton-line" />
                  </div>
                ))}
              </div>
            ) : checkins.length === 0 ? (
              <p className="feed-empty">{c.checkinEmpty}</p>
            ) : (
              <ul className="challenge-checkins">
                {checkins.map((checkin) => (
                  <li key={checkin.id}>
                    <p className="challenge-checkin-head">
                      <strong>{checkin.displayName}</strong>
                      <span>@{checkin.username} · {formatDate(checkin.checkinDate)}</span>
                      {checkin.mine ? (
                        <button type="button" className="safety-action" disabled={busy}
                          onClick={() => void handleDeleteCheckin(checkin)}>
                          {c.deleteCheckin}
                        </button>
                      ) : (
                        <button type="button" className="safety-action"
                          onClick={() => setReportTarget({
                            targetType: 'challenge_checkin',
                            targetId: checkin.id,
                            snapshot: {
                              kind: 'challenge_checkin',
                              challengeId: selected.id,
                              challengeTitle: selected.title,
                              body: checkin.body,
                              checkinDate: checkin.checkinDate,
                              username: checkin.username,
                            },
                          })}>
                          {c.reportCheckin}
                        </button>
                      )}
                    </p>
                    {checkin.photoUrl && (
                      <img className="challenge-checkin-photo" src={checkin.photoUrl}
                        alt="" loading="lazy" decoding="async" />
                    )}
                    {checkin.body && <p className="challenge-checkin-body">{checkin.body}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {!selected.mine && (
          <button type="button" className="safety-action meetup-report"
            onClick={() => setReportTarget({
              targetType: 'challenge',
              targetId: selected.id,
              snapshot: {
                kind: 'challenge',
                title: selected.title,
                description: selected.description,
                dailyGoal: selected.dailyGoal,
                topic: selected.topic,
                startsOn: selected.startsOn,
                endsOn: selected.endsOn,
              },
            })}>
            {c.reportChallenge}
          </button>
        )}
        {reportTarget && (
          <ReportDialog target={reportTarget} onClose={() => setReportTarget(null)} />
        )}
      </section>
    );
  }

  return (
    <section className="challenges-screen">
      <p className="meetup-label">{c.eyebrow}</p>
      <h2 className="meetup-title">{c.title}</h2>
      {actionError && <p className="feed-compose-error" role="alert">{actionError}</p>}

      {failed ? (
        <section className="feed-error" role="alert">
          <p>{c.loadError}</p>
          <button type="button" onClick={() => void load()}>{c.retry}</button>
        </section>
      ) : challenges === null ? (
        <div className="feed-skeleton" role="status" aria-label={c.loading}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="feed-skeleton-card">
              <div className="feed-skeleton-line short" />
              <div className="feed-skeleton-photo" />
              <div className="feed-skeleton-line" />
            </div>
          ))}
        </div>
      ) : migrationPending ? (
        <p className="meetup-join-note" role="status">{c.migrationPending}</p>
      ) : (
        <>
          {challenges.length > 0 && (
            <button type="button" className="feed-publish challenge-create-button"
              onClick={() => setCreating(true)}>
              {c.create}
            </button>
          )}
          {challenges.length === 0 ? (
            <EmptyState
              title={copy.emptyState.challengesTitle}
              body={copy.emptyState.challengesBody}
              actionLabel={c.create}
              onAction={() => setCreating(true)}
            />
          ) : (
            <div className="meetup-list">
              {challenges.map((challenge) => (
                <article key={challenge.id} className="meetup-card"
                  onClick={() => setSelectedId(challenge.id)}>
                  {challenge.coverUrl && (
                    <img className="meetup-card-cover" src={challenge.coverUrl}
                      alt="" loading="lazy" decoding="async" />
                  )}
                  <p className="meetup-label">
                    {topicLabel(challenge.topic)} · {phaseLabel(challenge)}
                    {challenge.seed && <> · {copy.feed.sampleBadge}</>}
                    {challenge.joined && <> · {c.joinedBadge}</>}
                    {challenge.completedByMe && <> · 🏆 {c.completedBadge}</>}
                  </p>
                  <h3>{challenge.title}</h3>
                  <p className="challenge-goal">{challenge.dailyGoal}</p>
                  <p className="meetup-meta">
                    {c.dateRange
                      .replace('{start}', formatDate(challenge.startsOn))
                      .replace('{end}', formatDate(challenge.endsOn))}
                    {' · '}{c.days.replace('{count}', String(challenge.totalDays))}
                    {' · '}{c.participants.replace('{count}', String(challenge.participantCount))}
                    {challenge.joined && challenge.myStreak > 0 && (
                      <> · {c.streak.replace('{count}', String(challenge.myStreak))}</>
                    )}
                  </p>
                  {challenge.joined && (
                    <div className="challenge-progress-bar" aria-hidden="true">
                      <span style={{ width: `${challenge.myProgress}%` }} />
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
