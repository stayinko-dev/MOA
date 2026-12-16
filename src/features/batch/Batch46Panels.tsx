import { useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import type { AppNotification } from '../notifications/notificationsApi';
import type {
  CommunityMember, CommunityPost, Meetup,
} from '../meetups/meetupsApi';
import type { CheerComment } from '../challenges/challengeDetail';
import { buildGroupMonthlyRecap } from './batch34Tools';
import {
  appendCheerPhrase, buildGroupReportText, parseReviewSnooze,
  reviewSnoozeUntil, summarizeCheers, summarizeReviewRequests,
  REVIEW_SNOOZE_KEY,
} from './batch46Tools';

/**
 * Batch unit 46 panels, no migration:
 * 1. Review-request card at the top of the notification
 *    inbox: pending server review requests, oldest first,
 *    tap to open the meetup, device-only "later" snooze.
 * 2. Group activity report share under the monthly recap:
 *    aggregate-only text via share sheet / clipboard.
 * 3. Challenge cheer summary + quick phrases over the
 *    existing cheer comments.
 */

export function ReviewRequestCard({ items, onOpen }: {
  items: AppNotification[];
  onOpen: (notification: AppNotification) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch46Tools;
  const [snoozedUntil, setSnoozedUntil] = useState(() => {
    try {
      return parseReviewSnooze(
        globalThis.localStorage?.getItem(REVIEW_SNOOZE_KEY) ?? null);
    } catch {
      return 0;
    }
  });
  const inbox = useMemo(() => summarizeReviewRequests({
    notifications: items,
    snoozedUntil,
  }), [items, snoozedUntil]);
  if (!inbox.visible) return null;
  const byId = new Map(items.map((item) => [item.id, item]));
  const shown = inbox.items.filter((item) => !item.read).slice(0, 3);

  function handleSnooze() {
    const until = reviewSnoozeUntil(new Date());
    try {
      globalThis.localStorage?.setItem(REVIEW_SNOOZE_KEY, String(until));
    } catch {
      // Storage unavailable: the card still hides for this visit.
    }
    setSnoozedUntil(until);
  }

  return (
    <section className="batch46-review" aria-label={text.reviewTitle}>
      <div className="batch46-head">
        <h3>{text.reviewTitle}</h3>
        <span>
          {text.reviewUnread.replace('{count}', String(inbox.unread))}
        </span>
      </div>
      <p className="batch46-note">
        {inbox.oldestUnreadDays !== null && inbox.oldestUnreadDays > 0
          ? text.reviewOldest.replace(
            '{days}', String(inbox.oldestUnreadDays))
          : text.reviewFresh}
      </p>
      <ul className="batch46-review-list">
        {shown.map((item) => {
          const notification = byId.get(item.id);
          return (
            <li key={item.id}>
              <button type="button" className="batch46-review-item"
                disabled={!notification}
                onClick={() => notification && onOpen(notification)}>
                <span>
                  {item.targetLabel ?? text.reviewUntitled}
                </span>
                <span className="batch46-review-wait">
                  {item.waitingDays > 0
                    ? text.reviewWaiting.replace(
                      '{days}', String(item.waitingDays))
                    : text.reviewToday}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="batch46-actions">
        <button type="button" className="feed-chip"
          onClick={handleSnooze}>
          {text.reviewLater}
        </button>
      </div>
      <p className="batch46-note">{text.reviewNote}</p>
    </section>
  );
}

function monthLabel(monthKey: string, locale: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  return new Intl.DateTimeFormat(locale === 'ko' ? 'ko-KR' : 'en-US', {
    year: 'numeric', month: 'long',
  }).format(new Date(year ?? 2026, (month ?? 1) - 1, 1));
}

export function GroupReportSharePanel({
  groupName, posts, meetups, members,
}: {
  groupName: string;
  posts: CommunityPost[] | null;
  meetups: Meetup[] | null;
  members: CommunityMember[] | null;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch46Tools;
  const [note, setNote] = useState<string | null>(null);
  const reportText = useMemo(() => {
    const recap = buildGroupMonthlyRecap({ posts, meetups, members });
    const { current } = recap;
    const categoryLabel = current.topCategory
      ? copy.groupDetail.categories[
        current.topCategory.category as
          keyof typeof copy.groupDetail.categories
      ] ?? current.topCategory.category
      : null;
    return buildGroupReportText({
      groupName,
      monthLabel: monthLabel(current.monthKey, locale),
      posts: current.posts,
      postsDelta: recap.postsDelta,
      meetups: current.meetups,
      meetupsDelta: recap.meetupsDelta,
      authors: current.authors,
      newMembers: current.newMembers,
      photoPosts: current.photoPosts,
      goingTotal: current.goingTotal,
      topCategoryLabel: categoryLabel,
      topCategoryCount: current.topCategory?.count ?? 0,
      quiet: current.quiet,
    }, {
      title: text.reportTitle,
      quiet: text.reportQuiet,
      posts: text.reportPosts,
      meetups: text.reportMeetups,
      authors: text.reportAuthors,
      newMembers: text.reportNewMembers,
      photoPosts: text.reportPhotoPosts,
      going: text.reportGoing,
      topCategory: text.reportTopCategory,
      deltaUp: text.reportDeltaUp,
      deltaDown: text.reportDeltaDown,
      deltaSame: text.reportDeltaSame,
      footer: text.reportFooter,
    });
  }, [copy, groupName, locale, members, meetups, posts, text]);
  if (posts === null && meetups === null) return null;

  async function handleShare() {
    setNote(null);
    try {
      if (navigator.share) {
        await navigator.share({
          title: text.reportShareTitle, text: reportText,
        });
        setNote(text.reportShared);
        return;
      }
      await navigator.clipboard.writeText(reportText);
      setNote(text.reportCopied);
    } catch {
      try {
        await navigator.clipboard.writeText(reportText);
        setNote(text.reportCopied);
      } catch {
        setNote(text.reportShareFailed);
      }
    }
  }

  return (
    <section className="batch46-report" aria-label={text.reportShareTitle}>
      <div className="batch46-head">
        <h3>{text.reportShareTitle}</h3>
        <button type="button" className="feed-chip"
          onClick={() => void handleShare()}>
          {text.reportShare}
        </button>
      </div>
      <pre className="batch46-report-text">{reportText}</pre>
      <p className="batch46-note">{text.reportNote}</p>
      {note && <p className="batch46-note" role="status">{note}</p>}
    </section>
  );
}

export function CheerSummaryPanel({ cheers, checkinIds }: {
  cheers: Record<string, CheerComment[]>;
  checkinIds: string[];
}) {
  const { copy } = useLocale();
  const text = copy.batch46Tools;
  const summary = useMemo(
    () => summarizeCheers({ byCheckin: cheers, checkinIds }),
    [cheers, checkinIds]);
  if (checkinIds.length === 0) return null;
  return (
    <div className="batch46-cheer-summary" role="status">
      <p className="batch46-note">
        {summary.total === 0
          ? text.cheerSummaryEmpty
          : text.cheerSummary
            .replace('{total}', String(summary.total))
            .replace('{cheerers}', String(summary.cheerers))
            .replace('{mine}', String(summary.myCount))}
      </p>
      {summary.uncheeredCheckins > 0 && (
        <p className="batch46-note">
          {text.cheerUncheered.replace(
            '{count}', String(summary.uncheeredCheckins))}
        </p>
      )}
    </div>
  );
}

export function CheerPhraseChips({ draft, onChange }: {
  draft: string;
  onChange: (next: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch46Tools;
  return (
    <div className="feed-chips" role="group"
      aria-label={text.cheerPhrasesLabel}>
      {text.cheerPhrases.map((phrase) => (
        <button key={phrase} type="button" className="feed-chip"
          onClick={() => onChange(appendCheerPhrase(draft, phrase))}>
          {phrase}
        </button>
      ))}
    </div>
  );
}
