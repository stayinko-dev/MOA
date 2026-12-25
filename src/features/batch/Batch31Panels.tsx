import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDate } from '../../lib/datetime';
import {
  buildRulesAnnouncement, buildSuppliesAnnouncement, latestRules,
  latestSupplies, normalizeSupplyItems, parseTickedItems,
  RULE_TEMPLATE_IDS, SUPPLY_PRESET_IDS, suppliesTickKey,
  weatherGuidance, type MarkedPost, type RuleTemplateId,
  type SupplyPresetId,
} from './batch31Tools';

/**
 * Batch unit 31 panels, no migration:
 * 1. Weather guidance: links out to public weather
 *    searches only. MOAFANS shows no forecast of its own.
 * 2. Supplies list: managers build and post through the
 *    existing announcement flow; members tick the newest
 *    shared list on this device only.
 * 3. Group rules: managers post an edited template through
 *    the same announcement flow; members read the newest
 *    shared rules. Nothing auto-posts.
 */

export function WeatherGuidePanel({ startsAt, location }: {
  startsAt: string;
  location: string | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch31Tools;
  const guide = weatherGuidance({ startsAt, location });
  if (guide.tier === 'past') return null;
  const tierText = guide.tier === 'today' ? text.weatherToday
    : guide.tier === 'soon' ? text.weatherSoon
      : guide.tier === 'week' ? text.weatherWeek : text.weatherFar;
  const linkLabel = (key: string): string => key === 'naver'
    ? text.weatherNaver : key === 'google'
      ? text.weatherGoogle : text.weatherKma;
  return (
    <section className="meetup-section batch31-card" aria-labelledby="batch31-weather-title">
      <h3 id="batch31-weather-title">{text.weatherTitle}</h3>
      <p>{tierText}</p>
      <p className="meetup-field-hint">{text.weatherNote}</p>
      {guide.place ? (
        <div className="batch31-links">
          {guide.links.map((link) => (
            <a
              key={link.key}
              className="feed-chip"
              href={link.url}
              target="_blank"
              rel="noreferrer"
            >
              {linkLabel(link.key)}
            </a>
          ))}
        </div>
      ) : (
        <p className="feed-empty">{text.weatherNoPlace}</p>
      )}
      <p className="meetup-field-hint">{text.weatherRainPlan}</p>
    </section>
  );
}

export function SuppliesPanel({ meetupId, announcements, isManager, onPost }: {
  meetupId: string;
  announcements: MarkedPost[] | null;
  isManager: boolean;
  onPost: (body: string) => Promise<void>;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch31Tools;
  const latest = latestSupplies(announcements);
  const [picked, setPicked] = useState<string[]>([]);
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [ticked, setTicked] = useState<string[]>([]);

  useEffect(() => {
    if (!latest) { setTicked([]); return; }
    try {
      setTicked(parseTickedItems(
        localStorage.getItem(suppliesTickKey(meetupId, latest.postedAt))));
    } catch {
      setTicked([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meetupId, latest?.postedAt]);

  function toggleTick(item: string) {
    if (!latest) return;
    const next = ticked.includes(item)
      ? ticked.filter((value) => value !== item)
      : [...ticked, item];
    setTicked(next);
    try {
      localStorage.setItem(
        suppliesTickKey(meetupId, latest.postedAt), JSON.stringify(next));
    } catch { /* device-only convenience */ }
  }

  function togglePreset(id: SupplyPresetId) {
    const label = text.supplyPresets[id];
    setPicked((prev) => prev.includes(label)
      ? prev.filter((value) => value !== label)
      : normalizeSupplyItems([...prev, label]));
  }

  async function handlePost() {
    const body = buildSuppliesAnnouncement(
      text.suppliesAnnouncementTitle, picked);
    if (!body || busy) return;
    setBusy(true); setNote(null);
    try {
      await onPost(body);
      setPicked([]);
      setNote(text.suppliesPosted);
    } catch {
      setNote(text.suppliesPostError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="meetup-section batch31-card" aria-labelledby="batch31-supplies-title">
      <h3 id="batch31-supplies-title">{text.suppliesTitle}</h3>
      {latest ? (
        <>
          <p className="meetup-field-hint">
            {text.suppliesPostedAt.replace(
              '{date}', formatDate(latest.postedAt, locale))}
          </p>
          <ul className="batch31-checklist">
            {latest.items.map((item) => (
              <li key={item}>
                <label>
                  <input
                    type="checkbox"
                    checked={ticked.includes(item)}
                    onChange={() => toggleTick(item)}
                  />
                  <span>{item}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="meetup-field-hint">{text.suppliesTickNote}</p>
        </>
      ) : (
        <p className="feed-empty">{text.suppliesEmpty}</p>
      )}
      {isManager && (
        <div className="batch31-builder">
          <h4>{text.suppliesBuilderTitle}</h4>
          <p className="meetup-field-hint">{text.suppliesBuilderHint}</p>
          <div className="batch31-chips">
            {SUPPLY_PRESET_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className="feed-chip"
                aria-pressed={picked.includes(text.supplyPresets[id])}
                onClick={() => togglePreset(id)}
              >
                {text.supplyPresets[id]}
              </button>
            ))}
          </div>
          <div className="batch31-custom">
            <input
              value={custom}
              maxLength={60}
              placeholder={text.suppliesCustomPlaceholder}
              aria-label={text.suppliesCustomPlaceholder}
              onChange={(event) => setCustom(event.target.value)}
            />
            <button
              type="button"
              className="feed-chip"
              disabled={!custom.trim()}
              onClick={() => {
                setPicked((prev) =>
                  normalizeSupplyItems([...prev, custom]));
                setCustom('');
              }}
            >
              {text.suppliesAdd}
            </button>
          </div>
          {picked.length > 0 && (
            <ul className="batch31-picked">
              {picked.map((item) => (
                <li key={item}>
                  <span>{item}</span>
                  <button
                    type="button"
                    className="safety-action"
                    aria-label={text.suppliesRemoveLabel.replace('{item}', item)}
                    onClick={() => setPicked((prev) =>
                      prev.filter((value) => value !== item))}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="meetup-field-hint">
            {text.suppliesSelected.replace('{count}', String(picked.length))}
          </p>
          <button
            type="button"
            className="feed-publish"
            disabled={busy || picked.length === 0}
            onClick={() => void handlePost()}
          >
            {busy ? text.suppliesPosting : text.suppliesPost}
          </button>
          {note && <p role="status">{note}</p>}
        </div>
      )}
    </section>
  );
}

export function GroupRulesPanel({ announcements, isManager, onPost }: {
  announcements: MarkedPost[] | null;
  isManager: boolean;
  onPost: (body: string) => Promise<void>;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch31Tools;
  const latest = latestRules(announcements);
  const [templateId, setTemplateId] = useState<RuleTemplateId>('basic');
  const [draft, setDraft] = useState(
    () => text.ruleTemplates.basic.lines.join('\n'));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  function pickTemplate(id: RuleTemplateId) {
    setTemplateId(id);
    setDraft(text.ruleTemplates[id].lines.join('\n'));
  }

  async function handlePost() {
    const body = buildRulesAnnouncement(
      text.rulesAnnouncementTitle, draft.split('\n'));
    if (!body || busy) return;
    setBusy(true); setNote(null);
    try {
      await onPost(body);
      setNote(text.rulesPosted);
    } catch {
      setNote(text.rulesPostError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="meetup-section batch31-card" aria-labelledby="batch31-rules-title">
      <h3 id="batch31-rules-title">{text.rulesTitle}</h3>
      {latest ? (
        <>
          <p className="meetup-field-hint">
            {text.rulesPostedAt.replace(
              '{date}', formatDate(latest.postedAt, locale))}
          </p>
          <ol className="batch31-rules">
            {latest.lines.map((line) => <li key={line}>{line}</li>)}
          </ol>
        </>
      ) : (
        <p className="feed-empty">{text.rulesEmpty}</p>
      )}
      {isManager && (
        <div className="batch31-builder">
          <h4>{text.rulesBuilderTitle}</h4>
          <p className="meetup-field-hint">{text.rulesBuilderHint}</p>
          <div className="batch31-chips">
            {RULE_TEMPLATE_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className="feed-chip"
                aria-pressed={templateId === id}
                onClick={() => pickTemplate(id)}
              >
                {text.ruleTemplates[id].label}
              </button>
            ))}
          </div>
          <label className="profile-field">
            <span>{text.rulesEditLabel}</span>
            <textarea
              value={draft}
              rows={5}
              maxLength={3000}
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="feed-publish"
            disabled={busy || !draft.trim()}
            onClick={() => void handlePost()}
          >
            {busy ? text.rulesPosting : text.rulesPost}
          </button>
          {note && <p role="status">{note}</p>}
        </div>
      )}
    </section>
  );
}
