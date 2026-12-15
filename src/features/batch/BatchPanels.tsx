import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime, relativeTime } from '../../lib/datetime';
import { followMember, unfollowMember } from '../follow/followApi';
import { getMemberRecommendations, getMyComments, getMySchedule } from './batchApi';
import { ScheduleConflictNotice } from './Batch41Panels';
import {
  scheduleCalendar, summarizeMyComments,
  type MemberRecommendation, type MyCommentRow, type ScheduleItem,
} from './batchTools';

/**
 * Batch unit 1 panels for MY: my comments, member suggestions with
 * reasons and follow/unfollow, and my schedule with a month
 * calendar. All read existing rows; failures show an honest note
 * instead of fake content.
 */

export function MyCommentsPanel() {
  const { copy, locale } = useLocale();
  const text = copy.batchTools;
  const [rows, setRows] = useState<MyCommentRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    getMyComments()
      .then((next) => { if (!cancelled) setRows(next); })
      .catch(() => { if (!cancelled) { setRows([]); setFailed(true); } });
    return () => { cancelled = true; };
  }, []);
  const summary = rows ? summarizeMyComments(rows) : null;
  return (
    <section aria-label={text.myCommentsTitle}>
      <h3 className="profile-posts-title">{text.myCommentsTitle}</h3>
      {rows === null ? (
        <p className="feed-empty" role="status">{copy.profile.loading}</p>
      ) : failed ? (
        <p className="feed-empty">{text.loadError}</p>
      ) : rows.length === 0 ? (
        <p className="feed-empty">{text.myCommentsEmpty}</p>
      ) : (
        <>
          <p className="feed-sample-note">
            {text.myCommentsSummary
              .replace('{total}', String(summary?.total ?? 0))
              .replace('{posts}', String(summary?.posts ?? 0))}
          </p>
          <ul className="batch-list">
            {rows.slice(0, 20).map((row) => (
              <li key={row.id} className="batch-row">
                <span className="batch-row-main">
                  <strong>{row.body}</strong>
                  <small>
                    {row.parentId ? `${text.replyBadge} · ` : ''}
                    {row.postBody
                      ? `${text.onPost} ${row.postBody.slice(0, 60)}`
                      : text.onPostMissing}
                    {' · '}{relativeTime(row.createdAt, locale)}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export function MemberRecommendPanel({ onOpenMember }: {
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batchTools;
  const [members, setMembers] = useState<MemberRecommendation[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [following, setFollowing] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    getMemberRecommendations()
      .then((next) => { if (!cancelled) setMembers(next); })
      .catch(() => { if (!cancelled) { setMembers([]); setFailed(true); } });
    return () => { cancelled = true; };
  }, []);

  async function toggle(member: MemberRecommendation) {
    if (busyId) return;
    const isFollowing = !!following[member.id];
    setBusyId(member.id);
    setError(null);
    setFollowing((prev) => ({ ...prev, [member.id]: !isFollowing }));
    try {
      if (isFollowing) await unfollowMember(member.id);
      else await followMember(member.id, member.visibility);
    } catch {
      setFollowing((prev) => ({ ...prev, [member.id]: isFollowing }));
      setError(text.followError);
    } finally {
      setBusyId(null);
    }
  }

  const topicLabel = (topic: string) =>
    copy.feed.topicLabels[topic as keyof typeof copy.feed.topicLabels] ?? topic;

  return (
    <section aria-label={text.recommendTitle}>
      <h3 className="profile-posts-title">{text.recommendTitle}</h3>
      {error && <p className="feed-compose-error" role="alert">{error}</p>}
      {members === null ? (
        <p className="feed-empty" role="status">{copy.profile.loading}</p>
      ) : failed ? (
        <p className="feed-empty">{text.loadError}</p>
      ) : members.length === 0 ? (
        <p className="feed-empty">{text.recommendEmpty}</p>
      ) : (
        <ul className="batch-list">
          {members.map((member) => {
            const reasons = [
              member.sharedInterests.length > 0
                ? text.reasonInterests.replace(
                  '{topics}',
                  member.sharedInterests.map(topicLabel).join(', '),
                )
                : null,
              member.sameCity
                ? text.reasonCity.replace('{city}', member.city)
                : null,
              member.recentPosts > 0
                ? text.reasonActive.replace(
                  '{count}', String(member.recentPosts),
                )
                : null,
            ].filter(Boolean).join(' · ');
            const isFollowing = !!following[member.id];
            return (
              <li key={member.id} className="batch-row">
                <span className="feed-avatar" aria-hidden="true">
                  {member.displayName.slice(0, 1).toUpperCase()}
                </span>
                <span className="batch-row-main">
                  <button
                    type="button"
                    className="batch-row-name"
                    onClick={() => onOpenMember?.(member.id)}
                  >
                    <strong>{member.displayName}</strong>
                    <small>@{member.username}</small>
                  </button>
                  <small>{reasons}</small>
                </span>
                <button
                  type="button"
                  className={isFollowing ? 'batch-follow is-on' : 'batch-follow'}
                  disabled={busyId === member.id}
                  aria-pressed={isFollowing}
                  onClick={() => void toggle(member)}
                >
                  {isFollowing ? copy.follow.following : copy.follow.follow}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function MySchedulePanel() {
  const { copy, locale } = useLocale();
  const text = copy.batchTools;
  const [items, setItems] = useState<ScheduleItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    getMySchedule()
      .then((next) => { if (!cancelled) setItems(next); })
      .catch(() => { if (!cancelled) { setItems([]); setFailed(true); } });
    return () => { cancelled = true; };
  }, []);

  const base = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  }, [monthOffset]);
  const days = useMemo(
    () => scheduleCalendar(items ?? [], base.getFullYear(), base.getMonth()),
    [items, base],
  );
  const monthLabel = new Intl.DateTimeFormat(locale, {
    year: 'numeric', month: 'long',
  }).format(base);
  const weekdays = useMemo(() => {
    const format = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    return Array.from({ length: 7 }, (_, i) =>
      format.format(new Date(2026, 11, 13 + i))); // a Sunday
  }, [locale]);
  const todayKey = useMemo(() => {
    const now = new Date();
    return [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-');
  }, []);
  const visible = selectedDate
    ? (items ?? []).filter((item) => {
      const parsed = new Date(item.at);
      const key = [
        parsed.getFullYear(),
        String(parsed.getMonth() + 1).padStart(2, '0'),
        String(parsed.getDate()).padStart(2, '0'),
      ].join('-');
      return key === selectedDate;
    })
    : items ?? [];

  const detailLabel = (item: ScheduleItem) => {
    if (item.detail === 'waitlisted') return text.scheduleWaitlisted;
    if (item.detail === 'checked-in') return text.scheduleCheckedIn;
    if (item.detail === 'check-in-pending') return text.scheduleCheckInPending;
    return item.detail;
  };

  return (
    <section aria-label={text.scheduleTitle}>
      <h3 className="profile-posts-title">{text.scheduleTitle}</h3>
      <div className="feed-chips" role="tablist" aria-label={text.scheduleTitle}>
        <button
          type="button" role="tab" aria-selected={view === 'list'}
          className={view === 'list' ? 'feed-chip is-on' : 'feed-chip'}
          onClick={() => { setView('list'); setSelectedDate(null); }}
        >
          {text.scheduleList}
        </button>
        <button
          type="button" role="tab" aria-selected={view === 'calendar'}
          className={view === 'calendar' ? 'feed-chip is-on' : 'feed-chip'}
          onClick={() => setView('calendar')}
        >
          {text.scheduleCalendar}
        </button>
      </div>
      {items === null ? (
        <p className="feed-empty" role="status">{copy.profile.loading}</p>
      ) : failed ? (
        <p className="feed-empty">{text.loadError}</p>
      ) : items.length === 0 ? (
        <p className="feed-empty">{text.scheduleEmpty}</p>
      ) : (
        <>
          <ScheduleConflictNotice items={items} />
          {view === 'calendar' && (
            <div className="explore-calendar">
              <div className="explore-calendar-head">
                <button
                  type="button" className="feed-chip"
                  aria-label={text.schedulePrevMonth}
                  onClick={() => setMonthOffset((v) => v - 1)}
                >
                  ‹
                </button>
                <strong>{monthLabel}</strong>
                <button
                  type="button" className="feed-chip"
                  aria-label={text.scheduleNextMonth}
                  onClick={() => setMonthOffset((v) => v + 1)}
                >
                  ›
                </button>
              </div>
              <div className="explore-calendar-weekdays" aria-hidden="true">
                {weekdays.map((day) => <span key={day}>{day}</span>)}
              </div>
              <div className="explore-calendar-grid">
                {days.map((day) => (
                  <button
                    key={day.date}
                    type="button"
                    disabled={!day.inMonth}
                    aria-pressed={selectedDate === day.date}
                    aria-label={day.date}
                    className={[
                      'explore-calendar-day',
                      day.date === todayKey ? 'is-today' : '',
                      selectedDate === day.date ? 'is-on' : '',
                    ].join(' ')}
                    onClick={() => setSelectedDate(
                      selectedDate === day.date ? null : day.date,
                    )}
                  >
                    {day.inMonth ? day.day : ''}
                    {day.inMonth && day.items.length > 0 && (
                      <span className="explore-calendar-count">
                        {day.items.length}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
          {visible.length === 0 ? (
            <p className="feed-empty">{text.scheduleDayEmpty}</p>
          ) : (
            <ul className="batch-list">
              {visible.map((item) => (
                <li key={`${item.kind}-${item.id}`} className="batch-row">
                  <span className="batch-row-main">
                    <strong>
                      {item.kind === 'meetup'
                        ? text.scheduleMeetup : text.scheduleChallenge}
                      {' · '}{item.title}
                    </strong>
                    <small>
                      {formatDateTime(item.at, locale)}
                      {detailLabel(item) ? ` · ${detailLabel(item)}` : ''}
                    </small>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
