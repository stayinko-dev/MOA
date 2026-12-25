import { useCallback, useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import {
  createRoomInquiry, getRoomInquiries, updateRoomFeatures,
  updateRoomInquiry,
  type Group, type RoomInquiry, type RoomInquiryStatus,
} from './meetupsApi';
import {
  ROOM_FEATURE_KEYS, normalizeRoomFeatures, roomUrl,
  type RoomFeatureFlags, type RoomFeatureKey,
} from './roomFeatures';
import { parseCountInput } from './numberInput';

const NEXT_STATUS: RoomInquiryStatus[] = [
  'received', 'reviewing', 'quote_sent', 'reservation_requested',
  'confirmed', 'completed', 'rejected',
];

/** Host feature toggles + business inquiry panel (room spec). */
export function RoomSpecPanels({ group, onChanged }: {
  group: Group;
  onChanged: (patch: Partial<Group>) => void;
}) {
  const { copy } = useLocale();
  const r = copy.roomSpec;
  const manager = group.myRole === 'host' || group.myRole === 'moderator';
  const [flags, setFlags] = useState<RoomFeatureFlags>(() =>
    normalizeRoomFeatures(group.roomFeatures, group));
  const [accent, setAccent] = useState(group.accentColor ?? '#c9a45c');
  const board = flags.board; const chat = flags.chat;
  const service = flags.products; const inquiryOn = flags.reservation;
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inquiries, setInquiries] = useState<RoomInquiry[]>([]);
  const [body, setBody] = useState('');
  const [startsOn, setStartsOn] = useState('');
  const [endsOn, setEndsOn] = useState('');
  const [drafts, setDrafts] = useState<Record<string, {
    status: RoomInquiryStatus; quote: string; reply: string;
  }>>({});

  const load = useCallback(async () => {
    if (!(group.roomFeatures?.reservation ?? group.inquiryEnabled)) return;
    setInquiries(await getRoomInquiries(group.id));
  }, [group.id, group.inquiryEnabled, group.roomFeatures?.reservation]);

  useEffect(() => { void load(); }, [load]);

  async function saveFeatures() {
    setError(null); setNote(null);
    try {
      await updateRoomFeatures(group.id, {
        boardEnabled: board, chatEnabled: chat,
        serviceEnabled: service, inquiryEnabled: inquiryOn,
        roomFeatures: flags, accentColor: accent,
        joinPolicy: flags.joinApproval ? 'approval' : 'open',
      });
      onChanged({
        boardEnabled: board, chatEnabled: chat,
        serviceEnabled: service, inquiryEnabled: inquiryOn,
        roomFeatures: flags, accentColor: accent,
        joinPolicy: flags.joinApproval ? 'approval' : 'open',
      });
      setNote(r.featureSaved);
    } catch {
      setError(r.featureError);
    }
  }

  async function sendInquiry() {
    setError(null); setNote(null);
    try {
      await createRoomInquiry({
        communityId: group.id, body,
        startsOn: startsOn || null, endsOn: endsOn || null,
      });
      setBody(''); setStartsOn(''); setEndsOn('');
      setNote(r.inquirySent);
      await load();
    } catch {
      setError(r.inquiryError);
    }
  }

  async function saveInquiry(item: RoomInquiry) {
    const draft = drafts[item.id];
    if (!draft) return;
    const quoteAmount = parseCountInput(draft.quote);
    if (quoteAmount === undefined) { setError(r.inquiryError); return; }
    try {
      await updateRoomInquiry(item.id, {
        status: draft.status,
        quoteAmount,
        reply: draft.reply,
      });
      await load();
    } catch {
      setError(r.inquiryError);
    }
  }

  const toggle = (
    label: string, value: boolean, set: (v: boolean) => void,
  ) => (
    <button type="button" aria-pressed={value}
      className={value ? 'feed-chip is-on' : 'feed-chip'}
      onClick={() => set(!value)}>{label}</button>
  );

  return (
    <section className="group-detail-info" aria-label={r.featureSettings}>
      <h3>{r.roomHome}</h3>
      <p className="meetup-field-hint">
        {group.visibility === 'private' ? r.privateRoomProtect : r.publicRoomNote}
      </p>
      <p className="meetup-meta">{r.roomUrl}: {roomUrl(window.location.href, group.id)}</p>
      <button type="button" className="feed-chip" onClick={() => {
        void navigator.clipboard?.writeText(roomUrl(window.location.href, group.id))
          .then(() => setNote(r.linkCopied)).catch(() => undefined);
      }}>{r.copyRoomUrl}</button>
      <h3>{r.enabledMenus}</h3>
      <div className="feed-chips" aria-label={r.enabledMenus}>
        {ROOM_FEATURE_KEYS.filter((key) => key !== 'calendar' && key !== 'offlineMeetups'
          && normalizeRoomFeatures(group.roomFeatures, group)[key])
          .map((key) => (
            <span key={key} className="feed-chip is-on"
              style={{ borderColor: group.accentColor ?? undefined }}>
              {r.features[key]}
            </span>
          ))}
      </div>
      <p className="meetup-field-hint">{r.enabledOnlyNote}</p>
      {(flags.dues || flags.paidMembership || flags.products) && (
        <p className="meetup-field-hint">{r.settingOnly}</p>
      )}
      <h3>{r.businessCases}</h3>
      <ul>
        <li>{r.caseSalon}</li><li>{r.caseYoga}</li><li>{r.caseEquipment}</li>
      </ul>
      <h3>{r.pricingTitle}</h3>
      <ul>
        <li>{r.planFree}</li><li>{r.planPlus}</li>
        <li>{r.planPro}</li><li>{r.planBusiness}</li>
      </ul>
      <p className="meetup-field-hint">{r.pricingNote} {r.feesNote}</p>
      {manager && (
        <>
          <h3>{r.featureSettings}</h3>
          <div className="feed-chips">
            {ROOM_FEATURE_KEYS.filter((key) => key !== 'calendar' && key !== 'offlineMeetups').map((key: RoomFeatureKey) => (
              <span key={key}>{toggle(r.features[key], flags[key],
                (v) => setFlags((prev) => ({ ...prev, [key]: v })))}</span>
            ))}
          </div>
          <label className="profile-field">
            <span>{r.accent}</span>
            <input type="color" value={accent}
              onChange={(e) => setAccent(e.target.value)} />
          </label>
          <p className="meetup-field-hint">{r.featureNote}</p>
          <button type="button" className="feed-chip is-on"
            disabled={!board && !chat}
            onClick={() => void saveFeatures()}>{r.save}</button>
        </>
      )}
      {(group.roomFeatures?.products ?? group.serviceEnabled) && group.description && (
        <p className="profile-bio">{group.description}</p>
      )}
      {(group.roomFeatures?.reservation ?? group.inquiryEnabled) && !manager && (
        <>
          <h3>{r.inquiryTitle}</h3>
          <label className="profile-field">
            <span>{r.inquiryTitle}</span>
            <textarea value={body} rows={3} maxLength={2000}
              placeholder={r.inquiryPlaceholder}
              onChange={(e) => setBody(e.target.value)} />
          </label>
          <p className="feed-field-label">{r.inquiryDates}</p>
          <div className="feed-chips">
            <input type="date" aria-label={r.inquiryDates}
              value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
            <input type="date" aria-label={r.inquiryDates}
              value={endsOn} onChange={(e) => setEndsOn(e.target.value)} />
          </div>
          <button type="button" className="feed-publish"
            disabled={body.trim().length < 2}
            onClick={() => void sendInquiry()}>{r.inquirySend}</button>
        </>
      )}
      {(group.roomFeatures?.reservation ?? group.inquiryEnabled) && (
        <>
          <h3>{r.myInquiries}</h3>
          {inquiries.length === 0
            ? <p className="feed-empty">{r.noInquiries}</p>
            : inquiries.map((item) => {
              const draft = drafts[item.id] ?? {
                status: item.status,
                quote: item.quoteAmount?.toString() ?? '',
                reply: item.reply,
              };
              return (
                <article key={item.id} className="home-card">
                  <strong>{r.status[item.status]}</strong>
                  <p>{item.body}</p>
                  {(item.startsOn || item.endsOn) && (
                    <p className="meetup-meta">
                      {item.startsOn ?? ''} – {item.endsOn ?? ''}
                    </p>
                  )}
                  {item.quoteAmount !== null && (
                    <p className="meetup-meta">
                      {r.quoteAmount}: {item.quoteAmount.toLocaleString()}
                    </p>
                  )}
                  {item.reply && <p>{item.reply}</p>}
                  {manager && (
                    <>
                      <div className="feed-chips">
                        {NEXT_STATUS.map((status) => (
                          <button key={status} type="button"
                            aria-pressed={draft.status === status}
                            className={draft.status === status
                              ? 'feed-chip is-on' : 'feed-chip'}
                            onClick={() => setDrafts((prev) => ({
                              ...prev, [item.id]: { ...draft, status },
                            }))}>{r.status[status]}</button>
                        ))}
                      </div>
                      <label className="profile-field">
                        <span>{r.quoteAmount}</span>
                        <input inputMode="numeric" value={draft.quote}
                          onChange={(e) => setDrafts((prev) => ({
                            ...prev,
                            [item.id]: { ...draft, quote: e.target.value },
                          }))} />
                      </label>
                      <label className="profile-field">
                        <span>{r.replyPlaceholder}</span>
                        <textarea value={draft.reply} rows={2}
                          placeholder={r.replyPlaceholder}
                          onChange={(e) => setDrafts((prev) => ({
                            ...prev,
                            [item.id]: { ...draft, reply: e.target.value },
                          }))} />
                      </label>
                      <button type="button" className="feed-chip is-on"
                        onClick={() => void saveInquiry(item)}>{r.save}</button>
                    </>
                  )}
                  {item.mine && item.status === 'quote_sent' && (
                    <button type="button" className="feed-chip is-on"
                      onClick={() => void updateRoomInquiry(item.id, {
                        status: 'reservation_requested',
                      }).then(load)}>{r.requestReservation}</button>
                  )}
                  {item.mine && !['confirmed', 'completed', 'cancelled']
                    .includes(item.status) && (
                    <button type="button" className="feed-chip"
                      onClick={() => void updateRoomInquiry(item.id, {
                        status: 'cancelled',
                      }).then(load)}>{r.cancelInquiry}</button>
                  )}
                </article>
              );
            })}
        </>
      )}
      {note && <p className="meetup-join-note" role="status">{note}</p>}
      {error && <p className="feed-compose-error" role="alert">{error}</p>}
    </section>
  );
}
