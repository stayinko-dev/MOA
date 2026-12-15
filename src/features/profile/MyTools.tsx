import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import {
  MY_MENU, SUPPORT_CATEGORIES, SUPPORT_BODY_MAX, SUPPORT_SUBJECT_MAX,
  summarizeMyActivity, validateSupportDraft,
  type MyActivityInput, type SupportCategory,
} from './myUnit';
import {
  createSupportRequest, listMySupportRequests, type SupportRequest,
} from './supportApi';

/**
 * MY hub pieces: section menu, activity summary, and help & contact.
 * The menu anchors into the three MY groups (activity / settings /
 * help) the way Instagram/Facebook settings hubs jump between
 * groups instead of one endless scroll.
 */
export function MyMenu() {
  const { copy } = useLocale();
  const labels = {
    activity: copy.myTools.menuActivity,
    settings: copy.myTools.menuSettings,
    help: copy.myTools.menuHelp,
  };
  return (
    <nav className="my-menu" aria-label={copy.myTools.menuLabel}>
      {MY_MENU.map((item) => (
        <a key={item.key} className="my-menu-link" href={`#${item.anchor}`}>
          {labels[item.key]}
        </a>
      ))}
    </nav>
  );
}

export function MyActivitySummary({ input }: { input: MyActivityInput }) {
  const { copy, locale } = useLocale();
  const summary = summarizeMyActivity(input);
  const items: { label: string; value: number | null }[] = [
    { label: copy.myTools.activityPosts, value: summary.postCount },
    { label: copy.myTools.activitySaved, value: summary.savedCount },
    { label: copy.myTools.activityBadges, value: summary.badgeCount },
    { label: copy.myTools.activityFollowers, value: summary.followerCount },
    { label: copy.myTools.activityFollowing, value: summary.followingCount },
    { label: copy.myTools.activityBlocked, value: summary.blockedCount },
  ];
  return (
    <section aria-label={copy.myTools.activityTitle}>
      <p className="feed-sample-note">{copy.myTools.activityNote}</p>
      <div className="my-activity-grid">
        {items.map((item) => (
          <div key={item.label} className="my-activity-card">
            <strong>
              {item.value === null ? '—' : item.value.toLocaleString(locale)}
            </strong>
            <span>{item.label}</span>
          </div>
        ))}
      </div>
      {summary.quiet && <p className="feed-empty">{copy.myTools.activityQuiet}</p>}
    </section>
  );
}

/**
 * Help & contact: FAQ accordion plus the support request form and
 * the member's own request history with team replies. Before the MY
 * migration is applied the form stays visible but sending reports
 * the preparing note and keeps the member's text.
 */
export function HelpSupportSection() {
  const { copy, locale } = useLocale();
  const text = copy.myTools;
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [category, setCategory] = useState<SupportCategory>('account');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [requests, setRequests] = useState<SupportRequest[] | null>(null);
  const [requestsFailed, setRequestsFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listMySupportRequests()
      .then((rows) => { if (!cancelled) setRequests(rows); })
      .catch((loadError) => {
        if (cancelled) return;
        if (loadError instanceof Error
          && loadError.message === 'support-unavailable') {
          setPreparing(true);
          setRequests([]);
        } else {
          setRequests([]);
          setRequestsFailed(true);
        }
      });
    return () => { cancelled = true; };
  }, []);

  async function handleSubmit() {
    if (sending) return;
    const validation = validateSupportDraft({ category, subject, body });
    setNote(null); setError(null);
    if (!validation.ok) {
      setError(validation.error === 'subject'
        ? text.supportInvalidSubject
        : validation.error === 'body'
          ? text.supportInvalidBody
          : text.supportInvalidCategory);
      return;
    }
    setSending(true);
    try {
      const created = await createSupportRequest({ category, subject, body });
      setRequests((prev) => [created, ...(prev ?? [])]);
      setSubject(''); setBody('');
      setNote(text.supportSent);
    } catch (sendError) {
      const message = sendError instanceof Error ? sendError.message : '';
      if (message === 'support-unavailable') {
        setPreparing(true);
        setError(text.supportPreparing);
      } else if (message === 'support-rate-limit') {
        setError(text.supportRateLimit);
      } else if (message === 'support-suspended') {
        setError(text.supportSuspended);
      } else {
        setError(text.supportError);
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <section aria-label={text.helpTitle}>
      <h4 className="my-subsection-title">{text.faqTitle}</h4>
      <div className="my-faq-list">
        {text.faq.map((item, index) => {
          const open = openFaq === index;
          return (
            <div key={item.q} className="my-faq-item">
              <button
                type="button"
                className="my-faq-question"
                aria-expanded={open}
                onClick={() => setOpenFaq(open ? null : index)}
              >
                <span>{item.q}</span>
                <span aria-hidden="true">{open ? '−' : '+'}</span>
              </button>
              {open && <p className="my-faq-answer">{item.a}</p>}
            </div>
          );
        })}
      </div>

      <h4 className="my-subsection-title">{text.supportTitle}</h4>
      <p className="feed-sample-note">{text.supportNote}</p>
      {preparing && <p className="feed-empty" role="status">{text.supportPreparing}</p>}
      <form
        className="my-support-form"
        onSubmit={(event) => { event.preventDefault(); void handleSubmit(); }}
      >
        <label className="profile-field">
          <span>{text.supportCategory}</span>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value as SupportCategory)}
          >
            {SUPPORT_CATEGORIES.map((value) => (
              <option key={value} value={value}>{text.categories[value]}</option>
            ))}
          </select>
        </label>
        <label className="profile-field">
          <span>{text.supportSubject}</span>
          <input
            value={subject}
            maxLength={SUPPORT_SUBJECT_MAX}
            placeholder={text.supportSubjectPlaceholder}
            onChange={(event) => setSubject(event.target.value)}
          />
        </label>
        <label className="profile-field">
          <span>{text.supportBody}</span>
          <textarea
            value={body}
            maxLength={SUPPORT_BODY_MAX}
            rows={4}
            placeholder={text.supportBodyPlaceholder}
            onChange={(event) => setBody(event.target.value)}
          />
        </label>
        {error && <p className="feed-compose-error" role="alert">{error}</p>}
        {note && <p className="profile-saved" role="status">{note}</p>}
        <button type="submit" className="feed-publish" disabled={sending}>
          {sending ? text.supportSending : text.supportSubmit}
        </button>
      </form>

      <h4 className="my-subsection-title">{text.myRequests}</h4>
      {requestsFailed ? (
        <p className="feed-empty">{text.myRequestsError}</p>
      ) : requests === null ? (
        <p className="feed-empty" role="status">{copy.profile.loading}</p>
      ) : requests.length === 0 ? (
        <p className="feed-empty">{text.myRequestsEmpty}</p>
      ) : (
        <ul className="my-request-list">
          {requests.map((request) => (
            <li key={request.id} className="my-request-card">
              <div className="my-request-head">
                <strong>{request.subject}</strong>
                <span className="my-request-status">
                  {text.status[request.status]}
                </span>
              </div>
              <small>
                {text.categories[request.category as SupportCategory]
                  ?? request.category}
                {' · '}{formatDateTime(request.createdAt, locale)}
              </small>
              <p className="my-request-body">{request.body}</p>
              {request.adminReply && (
                <div className="my-request-reply">
                  <strong>{text.adminReply}</strong>
                  <p>{request.adminReply}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
