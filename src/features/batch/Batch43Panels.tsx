import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import type { FeedPost } from '../feed/feedApi';
import type { ChatMessage } from '../social/socialApi';
import {
  QUIET_HOURS_KEY, parseQuietHours, quietHourLabel, quietStatus,
  rankTrendingHashtags, summarizeConversation,
  type QuietHours,
} from './batch43Tools';

/**
 * Batch unit 43 panels, no migration:
 * 1. Feed trending hashtags: this week versus last week
 *    from the posts the feed already loaded, with trend
 *    badges and reaction counts. Tapping a tag opens the
 *    existing hashtag search in explore.
 * 2. Conversation summary card in the chat thread: counted
 *    stats from the loaded messages only, collapsed until
 *    asked for. No generated summary of what was said.
 * 3. Quiet hours in notification settings plus a status
 *    banner: device-only, and the copy says push delivery
 *    itself is not held back.
 */

export function TrendingHashtagsPanel({ posts, onPick }: {
  posts: FeedPost[] | null;
  onPick: (tag: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch43Tools;
  const summary = useMemo(() => rankTrendingHashtags(
    (posts ?? []).map((post) => ({
      body: post.body,
      createdAt: post.createdAt,
      authorId: post.authorId,
      likeCount: post.likeCount,
      commentCount: post.commentCount,
      sample: post.sample,
      scheduledAt: post.scheduledAt,
    })),
  ), [posts]);
  if (!posts || summary.tags.length === 0) return null;
  const trendLabel = (trend: string, delta: number) => (
    trend === 'new' ? text.trendNew
      : trend === 'rising'
        ? text.trendRising.replace('{count}', String(delta))
        : trend === 'cooling'
          ? text.trendCooling.replace(
            '{count}', String(Math.abs(delta)))
          : text.trendSteady
  );
  return (
    <section className="batch43-trending" aria-label={text.trendTitle}>
      <div className="batch43-trending-head">
        <h3>{text.trendTitle}</h3>
        <span>
          {text.trendSummary
            .replace('{posts}', String(summary.taggedPosts))
            .replace('{tags}', String(summary.distinctTags))}
        </span>
      </div>
      <div className="feed-chips">
        {summary.tags.map((entry, index) => (
          <button
            key={entry.tag.toLowerCase()}
            type="button"
            className="feed-chip explore-popular-chip"
            aria-label={text.trendPick
              .replace('{tag}', entry.tag)
              .replace('{count}', String(entry.postCount))}
            onClick={() => onPick(entry.tag)}
          >
            <span className="explore-rank">{index + 1}</span>
            #{entry.tag}
            <span className="explore-hashtag-count">
              {text.trendPosts.replace(
                '{count}', String(entry.postCount))}
            </span>
            <span className={`batch43-trend-badge is-${entry.trend}`}>
              {trendLabel(entry.trend, entry.delta)}
            </span>
            {entry.reactions > 0 && (
              <span className="explore-hashtag-count">
                {text.trendReactions.replace(
                  '{count}', String(entry.reactions))}
              </span>
            )}
          </button>
        ))}
      </div>
      <p className="batch43-note">{text.trendNote}</p>
    </section>
  );
}

export function ConversationSummaryPanel({ messages }: {
  messages: ChatMessage[] | null;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch43Tools;
  const [open, setOpen] = useState(false);
  const summary = useMemo(
    () => summarizeConversation(messages ?? []), [messages]);
  if (!messages || summary.total === 0) return null;
  const rows: { label: string; value: string }[] = [
    {
      label: text.summaryTotal,
      value: text.summaryTotalValue
        .replace('{total}', String(summary.total))
        .replace('{mine}', String(summary.mine))
        .replace('{theirs}', String(summary.theirs)),
    },
    {
      label: text.summaryParticipants,
      value: text.summaryParticipantsValue
        .replace('{count}', String(summary.participants))
        .replace('{name}', summary.topSenderName ?? '-')
        .replace('{top}', String(summary.topSenderCount)),
    },
    {
      label: text.summaryDays,
      value: text.summaryDaysValue
        .replace('{count}', String(summary.activeDays))
        .replace('{day}', summary.busiestDay ?? '-')
        .replace('{busy}', String(summary.busiestDayCount)),
    },
    {
      label: text.summaryMarks,
      value: text.summaryMarksValue
        .replace('{pinned}', String(summary.pinnedCount))
        .replace('{replies}', String(summary.replyCount))
        .replace('{links}', String(summary.linkMessages)),
    },
  ];
  if (summary.firstAt && summary.lastAt) {
    rows.push({
      label: text.summaryRange,
      value: text.summaryRangeValue
        .replace('{first}', formatDateTime(summary.firstAt, locale))
        .replace('{last}', formatDateTime(summary.lastAt, locale)),
    });
  }
  return (
    <section className="batch43-summary" aria-label={text.summaryTitle}>
      <div className="batch43-summary-head">
        <h3>{text.summaryTitle}</h3>
        <button
          type="button" className="home-inline-link"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? text.summaryClose : text.summaryOpen}
        </button>
      </div>
      <p className="batch43-note">
        {text.summaryLine
          .replace('{total}', String(summary.total))
          .replace('{share}', String(summary.mySharePercent ?? 0))
          .replace('{days}', String(summary.activeDays))}
      </p>
      {open && (
        <>
          <dl className="batch43-summary-grid">
            {rows.map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
          {summary.sharedHashtags.length > 0 && (
            <p className="batch43-note">
              {text.summaryHashtags.replace(
                '{tags}',
                summary.sharedHashtags
                  .map((entry) => `#${entry.tag} ${entry.count}`)
                  .join(' · '))}
            </p>
          )}
          <p className="batch43-note">
            {summary.capped ? text.summaryCapped : text.summaryNote}
          </p>
        </>
      )}
    </section>
  );
}

function readQuietHours(): QuietHours {
  try {
    return parseQuietHours(localStorage.getItem(QUIET_HOURS_KEY));
  } catch {
    return parseQuietHours(null);
  }
}

/** Status banner above the notification list, when relevant. */
export function QuietHoursBanner() {
  const { copy } = useLocale();
  const text = copy.batch43Tools;
  const [setting] = useState<QuietHours>(readQuietHours);
  const status = quietStatus(setting);
  if (!status.active || !status.quietNow) return null;
  return (
    <p className="batch43-quiet-banner" role="status">
      {text.quietNowBanner
        .replace('{start}', quietHourLabel(setting.startHour))
        .replace('{end}', quietHourLabel(setting.endHour))}
    </p>
  );
}

/** Device-only quiet hours editor inside notification settings. */
export function QuietHoursSettings() {
  const { copy } = useLocale();
  const text = copy.batch43Tools;
  const [setting, setSetting] = useState<QuietHours>(readQuietHours);
  const [, setTick] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(
      () => setTick((value) => value + 1), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  function update(next: QuietHours) {
    setSetting(next);
    try {
      localStorage.setItem(QUIET_HOURS_KEY, JSON.stringify(next));
    } catch {
      // Storage unavailable (private mode): lasts this session.
    }
  }

  const status = quietStatus(setting);
  const hourOptions = Array.from({ length: 24 }, (_, hour) => hour);
  const statusText = !setting.enabled
    ? text.quietOff
    : setting.startHour === setting.endHour
      ? text.quietEmptyWindow
      : status.quietNow
        ? text.quietNow
          .replace('{end}', quietHourLabel(setting.endHour))
          .replace(
            '{minutes}', String(status.minutesUntilEnd ?? 0))
        : text.quietLater
          .replace('{start}', quietHourLabel(setting.startHour))
          .replace(
            '{minutes}', String(status.minutesUntilStart ?? 0));

  return (
    <div className="batch43-quiet">
      <label className="notification-setting-row">
        <span>
          {text.quietTitle}
          <span className="notification-push-hint">{text.quietHint}</span>
        </span>
        <input
          type="checkbox"
          checked={setting.enabled}
          onChange={() => update({
            ...setting, enabled: !setting.enabled,
          })}
        />
      </label>
      {setting.enabled && (
        <>
          <div className="batch43-quiet-hours">
            <label>
              {text.quietStart}
              <select
                value={setting.startHour}
                onChange={(event) => update({
                  ...setting,
                  startHour: Number(event.target.value),
                })}
              >
                {hourOptions.map((hour) => (
                  <option key={hour} value={hour}>
                    {quietHourLabel(hour)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {text.quietEnd}
              <select
                value={setting.endHour}
                onChange={(event) => update({
                  ...setting,
                  endHour: Number(event.target.value),
                })}
              >
                {hourOptions.map((hour) => (
                  <option key={hour} value={hour}>
                    {quietHourLabel(hour)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="feed-chips" role="group"
            aria-label={text.quietPresets}>
            {([
              { startHour: 22, endHour: 8, label: text.quietPresetNight },
              { startHour: 23, endHour: 7, label: text.quietPresetLate },
              { startHour: 21, endHour: 9, label: text.quietPresetEarly },
            ]).map((preset) => (
              <button
                key={preset.label}
                type="button"
                className={setting.startHour === preset.startHour
                  && setting.endHour === preset.endHour
                  ? 'feed-chip is-on' : 'feed-chip'}
                aria-pressed={setting.startHour === preset.startHour
                  && setting.endHour === preset.endHour}
                onClick={() => update({
                  enabled: true,
                  startHour: preset.startHour,
                  endHour: preset.endHour,
                })}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </>
      )}
      <p className="batch43-note" role="status">{statusText}</p>
      <p className="batch43-note">{text.quietDeviceNote}</p>
    </div>
  );
}
