import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import {
  getMeetups, toggleRsvp, createMeetup, MEETUP_TOPICS, type Meetup,
} from './meetupsApi';

function formatWhen(iso: string, timezone: string, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale === 'ko' ? 'ko-KR' : 'en-US', {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: 'numeric', minute: '2-digit', timeZone: timezone,
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString(locale === 'ko' ? 'ko-KR' : 'en-US');
  }
}

export function MeetupsScreen({ focusMeetupId }: { focusMeetupId?: string | null } = {}) {
  const { copy, locale } = useLocale();
  const m = copy.meetups;
  const [meetups, setMeetups] = useState<Meetup[] | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [failed, setFailed] = useState(false);
  const [topic, setTopic] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rsvpError, setRsvpError] = useState<string | null>(null);
  const pendingRsvps = useRef(new Set<string>());

  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [when, setWhen] = useState('');
  const [place, setPlace] = useState('');
  const [capacity, setCapacity] = useState('');
  const [draftTopic, setDraftTopic] = useState<string>(MEETUP_TOPICS[0]);
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const selected = (meetups ?? []).find((x) => x.id === selectedId) ?? null;

  const load = useCallback(async () => {
    setMeetups(null); setFailed(false);
    try {
      const result = await getMeetups();
      setMeetups(result.meetups); setIsSample(result.sample);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  // Arriving from Explore search opens that meetup's detail directly.
  useEffect(() => {
    if (focusMeetupId && meetups?.some((x) => x.id === focusMeetupId)) {
      setSelectedId(focusMeetupId);
    }
  }, [focusMeetupId, meetups]);

  const topics = useMemo(() => {
    const set = new Set<string>();
    (meetups ?? []).forEach((x) => { if (x.topic) set.add(x.topic); });
    return [...set];
  }, [meetups]);

  const visible = useMemo(
    () => (meetups ?? []).filter((x) => topic === 'all' || x.topic === topic),
    [meetups, topic],
  );

  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;

  function seatsLabel(x: Meetup): string {
    if (x.capacity === null) return m.going.replace('{count}', String(x.goingCount));
    if (x.goingCount >= x.capacity) return m.full;
    return m.seats
      .replace('{count}', String(x.goingCount))
      .replace('{capacity}', String(x.capacity));
  }

  function applyRsvp(id: string, going: boolean) {
    setMeetups((prev) => (prev ?? []).map((x) => (
      x.id === id
        ? {
            ...x, rsvpedByMe: going,
            // RSVPing to a public open meetup joins its community first;
            // cancelling the RSVP does not leave the community.
            member: going ? true : x.member,
            goingCount: Math.max(0, x.goingCount + (going ? 1 : -1)),
          }
        : x
    )));
  }

  async function handleToggleRsvp(meetup: Meetup) {
    if (pendingRsvps.current.has(meetup.id)) return;
    const next = !meetup.rsvpedByMe;
    setRsvpError(null);
    applyRsvp(meetup.id, next);
    if (meetup.sample) return;
    pendingRsvps.current.add(meetup.id);
    try {
      await toggleRsvp(meetup, meetup.rsvpedByMe);
    } catch (error) {
      applyRsvp(meetup.id, meetup.rsvpedByMe);
      const code = error instanceof Error ? error.message : '';
      setRsvpError(
        code === 'meetup-full' ? m.fullError
          : code === 'membership-required' ? m.membershipError
            : code === 'profile-missing' ? copy.feed.profileMissing
              : m.rsvpError,
      );
    } finally {
      pendingRsvps.current.delete(meetup.id);
    }
  }

  async function handleCreate() {
    if (saving) return;
    const startsAt = when ? new Date(when) : null;
    if (title.trim().length < 2 || !startsAt || Number.isNaN(startsAt.getTime())) {
      setCreateError(m.createInvalid);
      return;
    }
    const cap = capacity.trim() ? Number(capacity) : null;
    if (cap !== null && (!Number.isInteger(cap) || cap <= 0)) {
      setCreateError(m.createInvalid);
      return;
    }
    setSaving(true); setCreateError(null);
    try {
      await createMeetup({
        title,
        description,
        startsAt: startsAt.toISOString(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul',
        location: place,
        capacity: cap,
        topic: draftTopic,
      });
      setTitle(''); setDescription(''); setWhen(''); setPlace(''); setCapacity('');
      setCreating(false); setTopic('all');
      await load();
    } catch (error) {
      setCreateError(
        error instanceof Error && error.message === 'profile-missing'
          ? copy.feed.profileMissing
          : m.createError,
      );
    } finally {
      setSaving(false);
    }
  }

  if (creating) {
    return (
      <section className="meetups-screen">
        <button type="button" className="feed-back" onClick={() => setCreating(false)}>
          ‹ {copy.feed.back}
        </button>
        <h2 className="meetup-title">{m.createTitle}</h2>
        <p className="feed-composer-subtitle">{m.createSubtitle}</p>

        <label className="profile-field">
          <span>{m.fieldTitle}</span>
          <input value={title} maxLength={100} autoFocus
            placeholder={m.titlePlaceholder}
            onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="profile-field">
          <span>{m.fieldDescription}</span>
          <textarea value={description} rows={4} maxLength={1000}
            placeholder={m.descriptionPlaceholder}
            onChange={(e) => setDescription(e.target.value)} />
        </label>
        <label className="profile-field">
          <span>{m.fieldWhen}</span>
          <input type="datetime-local" value={when}
            onChange={(e) => setWhen(e.target.value)} />
        </label>
        <label className="profile-field">
          <span>{m.fieldPlace}</span>
          <input value={place} maxLength={120}
            placeholder={m.placePlaceholder}
            onChange={(e) => setPlace(e.target.value)} />
        </label>
        <label className="profile-field">
          <span>{m.fieldCapacity}</span>
          <input value={capacity} inputMode="numeric" placeholder={m.capacityPlaceholder}
            onChange={(e) => setCapacity(e.target.value.replace(/[^0-9]/g, ''))} />
        </label>

        <p className="feed-field-label">{m.fieldTopic}</p>
        <div className="feed-chips feed-topic-picker">
          {MEETUP_TOPICS.map((t) => (
            <button key={t} type="button" aria-pressed={draftTopic === t}
              className={draftTopic === t ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => setDraftTopic(t)}>
              {topicLabel(t)}
            </button>
          ))}
        </div>

        {createError && <p className="feed-compose-error" role="alert">{createError}</p>}

        <button type="button" className="feed-publish" disabled={saving}
          onClick={() => void handleCreate()}>
          {saving ? m.creating : m.create}
        </button>
      </section>
    );
  }

  if (selected) {
    const full = selected.capacity !== null && selected.goingCount >= selected.capacity;
    return (
      <section className="meetups-screen">
        <button type="button" className="feed-back" onClick={() => setSelectedId(null)}>
          ‹ {copy.feed.back}
        </button>
        <p className="meetup-label">
          {topicLabel(selected.topic)} · {selected.communityName}
          {!selected.member && !selected.sample && <> · {m.openBadge}</>}
          {selected.sample && <> · {copy.feed.sampleBadge}</>}
        </p>
        <h2 className="meetup-title">{selected.title}</h2>
        <dl className="profile-facts meetup-facts">
          <div><dt>{m.when}</dt><dd>{formatWhen(selected.startsAt, selected.timezone, locale)}</dd></div>
          {selected.location && (
            <div><dt>{m.where}</dt><dd>{selected.location}</dd></div>
          )}
          <div><dt>{m.seatsLabel}</dt><dd>{seatsLabel(selected)}</dd></div>
        </dl>
        {selected.description && <p className="profile-bio">{selected.description}</p>}
        {selected.sample && <p className="feed-sample-note">{m.sampleNote}</p>}
        {!selected.member && !selected.sample && !selected.rsvpedByMe && (
          <p className="meetup-join-note">{m.joinNote}</p>
        )}
        {rsvpError && <p className="feed-compose-error" role="alert">{rsvpError}</p>}
        <button type="button" className="feed-publish"
          disabled={!selected.rsvpedByMe && full}
          onClick={() => void handleToggleRsvp(selected)}>
          {selected.rsvpedByMe
            ? m.cancelRsvp
            : full
              ? m.full
              : !selected.member && !selected.sample
                ? m.joinAndRsvp
                : m.rsvp}
        </button>
      </section>
    );
  }

  return (
    <section className="meetups-screen">
      <div className="meetups-head">
        <div>
          <p className="meetup-label">{m.eyebrow}</p>
          <h2 className="meetup-title">{m.title}</h2>
        </div>
        <button type="button" className="feed-post-button" onClick={() => setCreating(true)}>
          {m.create}
        </button>
      </div>

      <div className="feed-chips" role="tablist" aria-label={m.title}>
        <button type="button" role="tab" aria-selected={topic === 'all'}
          className={topic === 'all' ? 'feed-chip is-on' : 'feed-chip'}
          onClick={() => setTopic('all')}>{copy.feed.allTopics}</button>
        {topics.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={topic === t}
            className={topic === t ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => setTopic(t)}>{topicLabel(t)}</button>
        ))}
      </div>

      {isSample && meetups && <p className="feed-sample-note">{m.sampleNote}</p>}
      {rsvpError && <p className="feed-compose-error" role="alert">{rsvpError}</p>}

      {failed ? (
        <section className="feed-error" role="alert">
          <p>{m.loadError}</p>
          <button type="button" onClick={() => void load()}>{copy.feed.retry}</button>
        </section>
      ) : meetups === null ? (
        <div className="feed-skeleton" role="status" aria-label={m.loading}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="feed-skeleton-card">
              <div className="feed-skeleton-line short" />
              <div className="feed-skeleton-line" />
              <div className="feed-skeleton-line" />
            </div>
          ))}
        </div>
      ) : visible.length === 0 ? (
        <p className="feed-empty">{m.empty}</p>
      ) : (
        <div className="meetup-list">
          {visible.map((x) => (
            <article key={x.id} className="meetup-card"
              onClick={() => { setSelectedId(x.id); setRsvpError(null); }}>
              <p className="meetup-label">
                {topicLabel(x.topic)} · {formatWhen(x.startsAt, x.timezone, locale)}
                {x.sample && <> · {copy.feed.sampleBadge}</>}
              </p>
              <h3>{x.title}</h3>
              <p className="meetup-meta">
                {x.communityName}
                {x.location && <> · {x.location}</>}
                {' · '}{seatsLabel(x)}
                {!x.member && !x.sample && (
                  <> · <span className="meetup-open-badge">{m.openBadge}</span></>
                )}
                {x.rsvpedByMe && <> · {m.youAreGoing}</>}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
