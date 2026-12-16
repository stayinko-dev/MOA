import { Fragment, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { preferredScrollBehavior } from '../../lib/display';
import { relativeTime } from '../../lib/datetime';
import {
  deleteMessage, filterConversations, findMessageMatches,
  getGroupChatAnnouncement, getMessages, leaveConversation,
  listConversations, markConversationRead, pinnedMessages, quotePreview,
  searchMyMessages, sendMessage, setGroupChatAnnouncement,
  setMessagePinned, startCommunityConversation, startDirectConversation,
  stepMatch,
  type ChatMessage, type ConversationSummary, type GroupChatAnnouncement,
  type MessageSearchHit,
} from './socialApi';
import { ReportDialog, type ReportTarget } from '../safety/ReportDialog';
import { blockMember, unblockMember } from '../safety/safetyApi';
import {
  MAX_PINNED_CONVERSATIONS, PINNED_CONVERSATIONS_KEY,
  parsePinnedConversationIds, sortConversationsWithPins,
  summarizeUnread, togglePinnedConversation, unreadConversations,
} from '../batch/batch4Tools';
const ConversationSummaryPanel = lazy(() => import('../batch/Batch43Panels')
  .then((m) => ({ default: m.ConversationSummaryPanel })));

// Batch unit 53: unread cleanup loads with the conversation list.
const UnreadCleanupPanel = lazy(() => import('../batch/Batch53Panels')
  .then((m) => ({ default: m.UnreadCleanupPanel })));
// Batch unit 59: group chat summary in community conversations.
const GroupChatSummaryPanel = lazy(() => import('../batch/Batch59Panels')
  .then((m) => ({ default: m.GroupChatSummaryPanel })));
// Batch unit 65: my message week under the unread cleanup panel.
const MessageWeekPanel = lazy(() => import('../batch/Batch65Panels')
  .then((m) => ({ default: m.MessageWeekPanel })));
// Batch unit 82: my message month under the message week panel.
const MyMessageMonthPanel = lazy(() => import('../batch/Batch82Panels')
  .then((m) => ({ default: m.MyMessageMonthPanel })));
// Batch unit 89: my message weekly trend under the month panel.
const MwtPanel = lazy(() => import('../batch/Batch89Panels')
  .then((m) => ({ default: m.MwtPanel })));
import { sortUnreadOldestFirst } from '../batch/batch53Tools';

export type MessageTarget =
  | { kind: 'direct'; userId: string }
  | { kind: 'community'; communityId: string };

/**
 * Messages (Instagram DM pattern): conversation list with unread
 * badges and last-message previews, then a chat thread with read
 * receipts. Group conversations are the community's shared thread
 * (Facebook group chat pattern). Blocked members cannot be messaged;
 * message reports go to the existing admin queue.
 *
 * Before the social-growth migration is applied the list shows a
 * "being prepared" notice instead of an error.
 */
export function MessagesScreen({ target, onUnreadChange, onOpenMember }: {
  /** Open this conversation immediately (member profile / meetup). */
  target?: MessageTarget | null;
  onUnreadChange?: (count: number) => void;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const s = copy.social;
  const [conversations, setConversations] = useState<ConversationSummary[] | null>(null);
  const [available, setAvailable] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<MessageSearchHit[]>([]);
  // Batch unit 4: unread-only collection and device-pinned
  // conversations (localStorage only, no schema change; pins are
  // a personal list preference like Instagram DM pins).
  const [unreadOnly, setUnreadOnly] = useState(false);
  // Batch unit 53: oldest-unread-first cleanup order.
  const [unreadOldestFirst, setUnreadOldestFirst] = useState(false);
  const [pinNotice, setPinNotice] = useState<string | null>(null);
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => {
    try {
      return parsePinnedConversationIds(
        localStorage.getItem(PINNED_CONVERSATIONS_KEY),
      );
    } catch { return []; }
  });

  function handleTogglePinConversation(id: string) {
    const result = togglePinnedConversation(pinnedIds, id);
    if (!result.changed) {
      setPinNotice(copy.batch4Tools.pinFull
        .replace('{count}', String(MAX_PINNED_CONVERSATIONS)));
      return;
    }
    setPinNotice(null);
    setPinnedIds(result.ids);
    try {
      localStorage.setItem(PINNED_CONVERSATIONS_KEY, JSON.stringify(result.ids));
    } catch {
      // Storage unavailable (private mode): pins last this session.
    }
  }

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      const result = await listConversations();
      setConversations(result.conversations);
      setAvailable(result.available);
      onUnreadChange?.(
        result.conversations.reduce((sum, c) => sum + c.unreadCount, 0),
      );
    } catch {
      setLoadFailed(true);
    }
  }, [onUnreadChange]);

  useEffect(() => { void load(); }, [load]);

  // Entry points (member profile "Message", meetup "Group chat") open
  // the thread directly, creating the conversation if needed.
  useEffect(() => {
    if (!target) return;
    let cancelled = false;
    setStartError(null);
    (async () => {
      try {
        const id = target.kind === 'direct'
          ? await startDirectConversation(target.userId)
          : await startCommunityConversation(target.communityId);
        if (cancelled) return;
        await load();
        if (!cancelled) setOpenId(id);
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : '';
        if (message === 'social-unavailable') setAvailable(false);
        else if (message === 'blocked') setStartError(s.blockedStart);
        else if (message === 'not-member') setStartError(s.notMember);
        else setStartError(s.startError);
      }
    })();
    return () => { cancelled = true; };
    // s is copy for the current locale; re-running on locale change
    // would reopen the thread, so only the target drives this effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, load]);

  // Message-body search across my conversations (debounced). Query
  // text is never stored; hits open their thread.
  useEffect(() => {
    if (query.trim().length < 2) { setHits([]); return; }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      searchMyMessages(query)
        .then((result) => { if (!cancelled) setHits(result); })
        .catch(() => { if (!cancelled) setHits([]); });
    }, 300);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [query]);

  const open = (conversations ?? []).find((c) => c.id === openId) ?? null;
  const filteredConversations = filterConversations(conversations ?? [], query);
  const unreadSummary = summarizeUnread(conversations ?? []);
  const visibleConversations = unreadOnly
    ? (unreadOldestFirst
      ? sortUnreadOldestFirst(unreadConversations(filteredConversations))
      : unreadConversations(filteredConversations))
    : filteredConversations;
  const { pinned: pinnedConversations, rest: restConversations } = unreadOnly
    ? { pinned: [] as ConversationSummary[], rest: visibleConversations }
    : sortConversationsWithPins(visibleConversations, pinnedIds);
  const titleByConversation = new Map(
    (conversations ?? []).map((c) => [c.id, c.title]),
  );

  if (open) {
    return (
      <ChatThread
        conversation={open}
        onBack={() => { setOpenId(null); void load(); }}
        onOpenMember={onOpenMember}
      />
    );
  }

  return (
    <section className="messages-screen">
      <p className="meetup-label">{s.messagesEyebrow}</p>
      <h2 className="meetup-title">{s.messagesTitle}</h2>
      <input
        type="search"
        className="chat-search-input"
        value={query}
        placeholder={copy.messageTools.searchConversations}
        aria-label={copy.messageTools.searchConversations}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="feed-chips messages-filters" role="group"
        aria-label={s.messagesTitle}>
        <button type="button" aria-pressed={unreadOnly}
          className={unreadOnly ? 'feed-chip is-on' : 'feed-chip'}
          onClick={() => setUnreadOnly((on) => !on)}>
          {copy.batch4Tools.unreadOnly}
          {unreadSummary.unreadMessages > 0 && (
            <span className="notification-filter-count">
              {unreadSummary.unreadMessages}
            </span>
          )}
        </button>
        {unreadOnly && unreadSummary.unreadMessages > 0 && (
          <span className="messages-unread-summary" role="status">
            {copy.batch4Tools.unreadSummary
              .replace('{conversations}', String(unreadSummary.unreadConversations))
              .replace('{count}', String(unreadSummary.unreadMessages))}
          </span>
        )}
      </div>
      {conversations !== null && available && !loadFailed && (
        <Suspense fallback={null}>
          <UnreadCleanupPanel
            conversations={conversations}
            pinnedIds={pinnedIds}
            oldestFirst={unreadOldestFirst}
            onToggleOldestFirst={() => {
              setUnreadOldestFirst((on) => !on);
              setUnreadOnly(true);
            }}
            onOpenConversation={(id) => setOpenId(id)}
          />
        </Suspense>
      )}
      {conversations !== null && available && !loadFailed && (
        <Suspense fallback={null}>
          <MessageWeekPanel conversations={conversations} />
        </Suspense>
      )}
      {conversations !== null && available && !loadFailed && (
        <Suspense fallback={null}>
          <MyMessageMonthPanel
            conversations={conversations}
            onOpenConversation={(id) => setOpenId(id)}
          />
        </Suspense>
      )}
      {conversations !== null && available && !loadFailed && (
        <Suspense fallback={null}>
          <MwtPanel
            conversations={conversations}
            onOpenConversation={(id) => setOpenId(id)}
          />
        </Suspense>
      )}
      {pinNotice && <p className="feed-compose-error" role="alert">{pinNotice}</p>}
      {startError && <p className="feed-compose-error" role="alert">{startError}</p>}
      {!available ? (
        <p className="feed-empty">{s.unavailable}</p>
      ) : loadFailed ? (
        <section className="feed-error" role="alert">
          <p>{s.loadError}</p>
          <button type="button" onClick={() => void load()}>{s.retry}</button>
        </section>
      ) : conversations === null ? (
        <div className="feed-skeleton" role="status" aria-label={s.loading}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="feed-skeleton-card">
              <div className="feed-skeleton-line short" />
              <div className="feed-skeleton-line" />
            </div>
          ))}
        </div>
      ) : conversations.length === 0 ? (
        <>
          <p className="feed-empty">{s.empty}</p>
          <p className="feed-sample-note">{s.emptyHint}</p>
        </>
      ) : visibleConversations.length === 0 && hits.length === 0 ? (
        <p className="feed-empty">
          {unreadOnly && !query.trim()
            ? copy.batch4Tools.unreadEmpty
            : copy.messageTools.searchNoResults}
        </p>
      ) : (
        <>
        {pinnedConversations.length > 0 && (
          <p className="meetup-label chat-search-hits-label">
            {copy.batch4Tools.pinnedConversations}
          </p>
        )}
        <ul className="conversation-list">
          {[...pinnedConversations, ...restConversations].map((conversation, index) => (
            <Fragment key={conversation.id}>
            {pinnedConversations.length > 0
              && index === pinnedConversations.length && (
              <li className="conversation-section-label" aria-hidden="true">
                {copy.batch4Tools.allConversations}
              </li>
            )}
            <li className="conversation-item">
              <button
                type="button"
                className="conversation-row"
                onClick={() => setOpenId(conversation.id)}
                aria-label={conversation.unreadCount > 0
                  ? `${conversation.title} · ${s.unread.replace('{count}', String(conversation.unreadCount))}`
                  : conversation.title}
              >
                {conversation.avatarUrl
                  ? <img className="feed-avatar conversation-avatar" src={conversation.avatarUrl} alt="" loading="lazy" decoding="async" />
                  : (
                    <span className="feed-avatar conversation-avatar" aria-hidden="true">
                      {(conversation.title || 'M').slice(0, 1).toUpperCase()}
                    </span>
                  )}
                <span className="conversation-main">
                  <strong>
                    {conversation.title || s.messagesTitle}
                    {conversation.kind === 'community' && (
                      <span className="conversation-kind">
                        {s.groupChat} · {s.groupMembers.replace('{count}', String(conversation.memberCount))}
                      </span>
                    )}
                  </strong>
                  <span className={conversation.unreadCount > 0 ? 'is-unread' : ''}>
                    {conversation.lastMessage
                      ? `${conversation.lastMessageMine ? s.youPrefix : ''}${conversation.lastMessage}`
                      : s.chatEmpty}
                  </span>
                </span>
                <span className="conversation-meta">
                  {conversation.lastMessageAt && (
                    <span>{relativeTime(conversation.lastMessageAt, locale)}</span>
                  )}
                  {conversation.unreadCount > 0 && (
                    <span className="feed-bell-badge conversation-badge" aria-hidden="true">
                      {conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}
                    </span>
                  )}
                </span>
              </button>
              <button
                type="button"
                className={pinnedIds.includes(conversation.id)
                  ? 'conversation-pin is-on' : 'conversation-pin'}
                aria-pressed={pinnedIds.includes(conversation.id)}
                aria-label={pinnedIds.includes(conversation.id)
                  ? copy.batch4Tools.unpinConversation
                  : copy.batch4Tools.pinConversation}
                onClick={() => handleTogglePinConversation(conversation.id)}
              >
                {pinnedIds.includes(conversation.id) ? '★' : '☆'}
              </button>
            </li>
            </Fragment>
          ))}
        </ul>
        {hits.length > 0 && (
          <>
            <p className="meetup-label chat-search-hits-label">
              {copy.messageTools.searchHits.replace('{query}', query.trim())}
            </p>
            <ul className="conversation-list">
              {hits.map((hit) => (
                <li key={hit.messageId}>
                  <button
                    type="button"
                    className="conversation-row"
                    onClick={() => setOpenId(hit.conversationId)}
                  >
                    <span className="conversation-main">
                      <strong>{titleByConversation.get(hit.conversationId) || s.messagesTitle}</strong>
                      <span>{quotePreview(hit.body)}</span>
                    </span>
                    <span className="conversation-meta">
                      <span>{relativeTime(hit.createdAt, locale)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        </>
      )}
    </section>
  );
}

function ChatThread({ conversation, onBack, onOpenMember }: {
  conversation: ConversationSummary;
  onBack: () => void;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const s = copy.social;
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(conversation.blockedByMe);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [chatQuery, setChatQuery] = useState('');
  const [activeMatch, setActiveMatch] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<GroupChatAnnouncement | null>(null);
  const [announcementDraft, setAnnouncementDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const messageRefs = useRef(new Map<string, HTMLLIElement>());

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      const result = await getMessages(conversation.id);
      setMessages(result.messages);
      await markConversationRead(conversation.id);
    } catch {
      setLoadFailed(true);
    }
  }, [conversation.id]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);
  useEffect(() => {
    if (conversation.kind !== 'community') return;
    let cancelled = false;
    getGroupChatAnnouncement(conversation)
      .then((result) => {
        if (cancelled) return;
        setAnnouncement(result);
        setAnnouncementDraft(result.announcement ?? '');
      })
      .catch(() => { if (!cancelled) setAnnouncement(null); });
    return () => { cancelled = true; };
  }, [conversation]);

  async function handleSend() {
    if (!draft.trim() || sending) return;
    setSending(true); setSendError(null);
    try {
      await sendMessage(conversation.id, draft, replyTo?.id ?? null);
      setDraft('');
      setReplyTo(null);
      await load();
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setSendError(
        message === 'reply-unavailable' ? copy.messageTools.replyUnavailable
          : message === 'cannot-send' ? s.cannotSend
          : message === 'rate-limited' ? s.rateLimited
            : message === 'suspended' ? s.suspended
              : s.sendError,
      );
    } finally {
      setSending(false);
    }
  }

  async function handleDelete(message: ChatMessage) {
    setActionError(null);
    try {
      await deleteMessage(message.id);
      setMessages((prev) => (prev ?? []).filter((m) => m.id !== message.id));
    } catch {
      setActionError(s.deleteError);
    }
  }

  async function handleBlockToggle() {
    if (!conversation.otherUserId) return;
    setActionError(null);
    try {
      if (blocked) {
        await unblockMember(conversation.otherUserId);
        setBlocked(false);
      } else {
        await blockMember(conversation.otherUserId);
        setBlocked(true);
      }
    } catch {
      setActionError(blocked ? copy.safety.unblockError : copy.safety.blockError);
    }
  }

  async function handleLeave() {
    setActionError(null);
    try {
      await leaveConversation(conversation.id);
      onBack();
    } catch {
      setActionError(s.leaveError);
    }
  }

  async function handlePinToggle(message: ChatMessage) {
    setActionError(null);
    try {
      await setMessagePinned(message.id, !message.pinned);
      setMessages((prev) => (prev ?? []).map((m) => (
        m.id === message.id ? { ...m, pinned: !m.pinned } : m
      )));
    } catch (error) {
      const text = error instanceof Error ? error.message : '';
      setActionError(text === 'pin-unavailable'
        ? copy.messageTools.pinUnavailable : copy.messageTools.pinError);
    }
  }

  async function handleAnnouncementSave(next: string | null) {
    setActionError(null);
    try {
      await setGroupChatAnnouncement(conversation.id, next);
      setAnnouncement((prev) => (prev ? { ...prev, announcement: next } : prev));
      setAnnouncementDraft(next ?? '');
    } catch (error) {
      const text = error instanceof Error ? error.message : '';
      setActionError(text === 'announcement-unavailable'
        ? copy.messageTools.announcementUnavailable
        : copy.messageTools.announcementError);
    }
  }

  const matchIds = findMessageMatches(messages ?? [], chatQuery);
  const pinned = pinnedMessages(messages ?? []);

  function jumpToMessage(id: string) {
    setActiveMatch(id);
    messageRefs.current.get(id)?.scrollIntoView({ block: 'center', behavior: preferredScrollBehavior() });
  }

  return (
    <section className="messages-screen chat-screen">
      <button type="button" className="feed-back" onClick={onBack}>
        <span aria-hidden="true">‹</span> {s.backToList}
      </button>
      <header className="chat-head">
        {conversation.avatarUrl
          ? <img className="feed-avatar conversation-avatar" src={conversation.avatarUrl} alt="" loading="lazy" decoding="async" />
          : (
            <span className="feed-avatar conversation-avatar" aria-hidden="true">
              {(conversation.title || 'M').slice(0, 1).toUpperCase()}
            </span>
          )}
        <div className="chat-head-main">
          {conversation.kind === 'direct' && conversation.otherUserId && onOpenMember ? (
            <button
              type="button"
              className="chat-title-button"
              onClick={() => onOpenMember(conversation.otherUserId!)}
            >
              <strong>{conversation.title}</strong>
              {conversation.username && <span>@{conversation.username}</span>}
            </button>
          ) : (
            <>
              <strong>{conversation.title}</strong>
              {conversation.kind === 'community' && (
                <span>
                  {s.groupChat} · {s.groupMembers.replace('{count}', String(conversation.memberCount))}
                </span>
              )}
            </>
          )}
        </div>
        <span className="safety-actions">
          {conversation.kind === 'direct' && conversation.otherUserId && (
            <button type="button" className="safety-action"
              onClick={() => void handleBlockToggle()}>
              {blocked ? copy.safety.unblock : copy.safety.block}
            </button>
          )}
          <button type="button" className="safety-action"
            onClick={() => void handleLeave()}>
            {s.leave}
          </button>
        </span>
      </header>

      {conversation.kind === 'community' && announcement?.announcement && (
        <p className="chat-announcement" role="note">
          <strong>{copy.messageTools.announcement}</strong>
          <span>{announcement.announcement}</span>
        </p>
      )}
      {conversation.kind === 'community' && announcement?.canManage && (
        <div className="chat-announcement-form">
          <input
            value={announcementDraft}
            maxLength={500}
            placeholder={copy.messageTools.announcementPlaceholder}
            aria-label={copy.messageTools.announcement}
            onChange={(event) => setAnnouncementDraft(event.target.value)}
          />
          <button type="button" className="safety-action"
            onClick={() => void handleAnnouncementSave(announcementDraft)}>
            {copy.messageTools.announcementSave}
          </button>
          {announcement.announcement && (
            <button type="button" className="safety-action"
              onClick={() => void handleAnnouncementSave(null)}>
              {copy.messageTools.announcementClear}
            </button>
          )}
        </div>
      )}
      <Suspense fallback={null}>
        <ConversationSummaryPanel messages={messages} />
      </Suspense>
      {conversation.kind === 'community' && (
        <Suspense fallback={null}>
          <GroupChatSummaryPanel messages={messages} />
        </Suspense>
      )}
      {pinned.length > 0 && (
        <ul className="chat-pinned-list" aria-label={copy.messageTools.pinned}>
          {pinned.map((message) => (
            <li key={message.id}>
              <button type="button" onClick={() => jumpToMessage(message.id)}>
                <strong>{copy.messageTools.pinned}</strong>
                <span>{quotePreview(message.body)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="chat-search">
        <input
          type="search"
          className="chat-search-input"
          value={chatQuery}
          placeholder={copy.messageTools.searchInChat}
          aria-label={copy.messageTools.searchInChat}
          onChange={(event) => { setChatQuery(event.target.value); setActiveMatch(null); }}
        />
        {chatQuery.trim() && (
          <>
            <span className="chat-search-count" role="status">
              {matchIds.length > 0
                ? copy.messageTools.searchMatchCount.replace('{count}', String(matchIds.length))
                : copy.messageTools.searchNoMatch}
            </span>
            <button type="button" className="safety-action"
              aria-label={copy.messageTools.searchPrev}
              disabled={matchIds.length === 0}
              onClick={() => { const id = stepMatch(matchIds, activeMatch, -1); if (id) jumpToMessage(id); }}>
              ‹
            </button>
            <button type="button" className="safety-action"
              aria-label={copy.messageTools.searchNext}
              disabled={matchIds.length === 0}
              onClick={() => { const id = stepMatch(matchIds, activeMatch, 1); if (id) jumpToMessage(id); }}>
              ›
            </button>
          </>
        )}
      </div>

      {actionError && <p className="feed-compose-error" role="alert">{actionError}</p>}

      {loadFailed ? (
        <section className="feed-error" role="alert">
          <p>{s.loadError}</p>
          <button type="button" onClick={() => void load()}>{s.retry}</button>
        </section>
      ) : messages === null ? (
        <div className="feed-skeleton" role="status" aria-label={s.loading}>
          <div className="feed-skeleton-card">
            <div className="feed-skeleton-line" />
            <div className="feed-skeleton-line short" />
          </div>
        </div>
      ) : messages.length === 0 ? (
        <p className="feed-empty">{s.chatEmpty}</p>
      ) : (
        <ul className="chat-list">
          {messages.map((message, index) => {
            const lastMine = message.mine
              && !(messages[index + 1]?.mine);
            return (
              <li
                key={message.id}
                ref={(node) => {
                  if (node) messageRefs.current.set(message.id, node);
                  else messageRefs.current.delete(message.id);
                }}
                className={[
                  message.mine ? 'chat-row is-mine' : 'chat-row',
                  matchIds.includes(message.id) ? 'is-search-match' : '',
                  activeMatch === message.id ? 'is-active-match' : '',
                ].filter(Boolean).join(' ')}
              >
                <div className="chat-bubble-wrap">
                  {conversation.kind === 'community' && !message.mine && (
                    <span className="chat-sender">{message.senderName}</span>
                  )}
                  {message.replyTo && (
                    <button
                      type="button"
                      className="chat-quote"
                      onClick={() => jumpToMessage(message.replyTo!.id)}
                    >
                      <strong>{message.replyTo.senderName || copy.messageTools.quotedDeleted}</strong>
                      <span>{quotePreview(message.replyTo.body)}</span>
                    </button>
                  )}
                  <p className="chat-bubble">
                    {message.pinned && (
                      <span className="chat-pinned-badge">{copy.messageTools.pinned} · </span>
                    )}
                    {message.body}
                  </p>
                  <span className="chat-meta">
                    {relativeTime(message.createdAt, locale)}
                    {lastMine && conversation.kind === 'community' && message.readCount > 0 && (
                      <> · {copy.messageTools.readCount.replace('{count}', String(message.readCount))}</>
                    )}
                    {lastMine && conversation.kind === 'direct' && message.readByOther && <> · {s.read}</>}
                  </span>
                </div>
                <span className="chat-actions">
                  <button type="button" className="safety-action"
                    onClick={() => setReplyTo(message)}>
                    {copy.messageTools.reply}
                  </button>
                  <button type="button" className="safety-action"
                    onClick={() => void handlePinToggle(message)}>
                    {message.pinned ? copy.messageTools.unpin : copy.messageTools.pin}
                  </button>
                  {message.mine ? (
                    <button type="button" className="safety-action"
                      onClick={() => void handleDelete(message)}>
                      {s.deleteMessage}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="safety-action"
                      onClick={() => setReportTarget({
                        targetType: 'message',
                        targetId: message.id,
                        snapshot: {
                          body: message.body,
                          senderId: message.senderId,
                          senderName: message.senderName,
                          conversationId: conversation.id,
                          authorId: message.senderId,
                        },
                      })}
                    >
                      {copy.safety.reportMessage}
                    </button>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <div ref={bottomRef} />

      {sendError && <p className="feed-compose-error" role="alert">{sendError}</p>}
      {blocked ? (
        <p className="feed-sample-note">{s.blockedNote}</p>
      ) : (
        <>
        {replyTo && (
          <p className="chat-replying">
            <span>
              <strong>
                {copy.messageTools.replyingTo.replace(
                  '{name}', replyTo.senderName || conversation.title,
                )}
              </strong>
              {quotePreview(replyTo.body)}
            </span>
            <button type="button" className="safety-action"
              aria-label={copy.messageTools.cancelReply}
              onClick={() => setReplyTo(null)}>
              ×
            </button>
          </p>
        )}
        <div className="chat-composer">
          <textarea
            value={draft}
            maxLength={2000}
            rows={2}
            placeholder={s.composerPlaceholder}
            aria-label={s.composerPlaceholder}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void handleSend();
              }
            }}
          />
          <button
            type="button"
            className="feed-publish chat-send"
            disabled={!draft.trim() || sending}
            onClick={() => void handleSend()}
          >
            {sending ? s.sending : s.send}
          </button>
        </div>
        </>
      )}

      {reportTarget && (
        <ReportDialog target={reportTarget} onClose={() => setReportTarget(null)} />
      )}
    </section>
  );
}
