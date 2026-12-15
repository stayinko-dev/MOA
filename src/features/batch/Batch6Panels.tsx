import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import {
  getChallenges, type Challenge,
} from '../challenges/challengesApi';
import {
  HOST_CHECKLIST_DEFAULT_IDS, MAX_CUSTOM_CHECKLIST_ITEMS,
  addCustomChecklistItem, challengeReminder, checklistProgress,
  hostChecklistKey, parseHostChecklist, removeCustomChecklistItem,
  serializeHostChecklist, toggleChecklistItem,
  type HostChecklistDefaultId, type HostChecklistState,
} from './batch6Tools';

/**
 * Batch unit 6 panels, no migration:
 * 1. Host prep checklist inside the meetup host tools, stored on
 *    this device per meetup and never reported.
 * 2. Challenge check-in reminder card for home and MY; home passes
 *    its loaded rows, MY loads its own.
 * 3. Group new-post badge shown on group cards.
 */

function readChecklist(meetupId: string): HostChecklistState {
  try {
    return parseHostChecklist(localStorage.getItem(hostChecklistKey(meetupId)));
  } catch {
    return parseHostChecklist(null);
  }
}

export function HostChecklistPanel({ meetupId }: { meetupId: string }) {
  const { copy } = useLocale();
  const text = copy.batch6Tools;
  const [state, setState] = useState<HostChecklistState>(
    () => readChecklist(meetupId),
  );
  const [draft, setDraft] = useState('');
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    setState(readChecklist(meetupId));
    setDraft('');
    setNote(null);
  }, [meetupId]);

  function update(next: HostChecklistState) {
    setState(next);
    try {
      localStorage.setItem(
        hostChecklistKey(meetupId), serializeHostChecklist(next),
      );
    } catch { /* device storage unavailable; state still shows */ }
  }

  const defaultLabel: Record<HostChecklistDefaultId, string> = {
    venue: text.itemVenue,
    attendees: text.itemAttendees,
    announcement: text.itemAnnouncement,
    materials: text.itemMaterials,
    photos: text.itemPhotos,
  };
  const progress = checklistProgress(state);

  function handleAdd() {
    const result = addCustomChecklistItem(
      state, `custom-${Date.now()}`, draft,
    );
    if (!result.changed) {
      if (draft.trim()
        && state.custom.length >= MAX_CUSTOM_CHECKLIST_ITEMS) {
        setNote(text.checklistAddFull.replace(
          '{count}', String(MAX_CUSTOM_CHECKLIST_ITEMS),
        ));
      }
      return;
    }
    setNote(null);
    setDraft('');
    update(result.state);
  }

  return (
    <div className="host-checklist">
      <h4>{text.checklistTitle}</h4>
      <p className="host-checklist-hint">{text.checklistHint}</p>
      <div className="host-checklist-progress">
        <span>{text.checklistProgress
          .replace('{done}', String(progress.done))
          .replace('{total}', String(progress.total))}</span>
        <div className="host-checklist-bar" role="progressbar"
          aria-valuemin={0} aria-valuemax={100}
          aria-valuenow={progress.percent}
          aria-label={text.checklistTitle}>
          <span style={{ width: `${progress.percent}%` }} />
        </div>
      </div>
      {progress.allDone && (
        <p className="host-checklist-done" role="status">
          {text.checklistAllDone}
        </p>
      )}
      <ul className="host-checklist-items">
        {HOST_CHECKLIST_DEFAULT_IDS.map((id) => (
          <li key={id}>
            <label>
              <input type="checkbox"
                checked={state.done.includes(id)}
                onChange={() => update(toggleChecklistItem(state, id))} />
              <span className={state.done.includes(id) ? 'is-done' : ''}>
                {defaultLabel[id]}
              </span>
            </label>
          </li>
        ))}
        {state.custom.map((item) => (
          <li key={item.id}>
            <label>
              <input type="checkbox"
                checked={state.done.includes(item.id)}
                onChange={() => update(toggleChecklistItem(state, item.id))} />
              <span className={state.done.includes(item.id) ? 'is-done' : ''}>
                {item.label}
              </span>
            </label>
            <button type="button" className="host-checklist-remove"
              aria-label={text.checklistRemove.replace('{label}', item.label)}
              onClick={() => update(removeCustomChecklistItem(state, item.id))}>
              ×
            </button>
          </li>
        ))}
      </ul>
      <div className="host-checklist-add">
        <input value={draft} maxLength={40}
          placeholder={text.checklistAddPlaceholder}
          aria-label={text.checklistAddPlaceholder}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              handleAdd();
            }
          }} />
        <button type="button" className="feed-chip"
          disabled={!draft.trim()} onClick={handleAdd}>
          {text.checklistAdd}
        </button>
      </div>
      {note && <p className="host-checklist-note" role="status">{note}</p>}
    </div>
  );
}

export function ChallengeReminderCard({ challenges, onOpenChallenge }: {
  /** Home passes loaded rows; omit on MY to load here. */
  challenges?: Challenge[] | null;
  onOpenChallenge?: (challengeId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch6Tools;
  const [loaded, setLoaded] = useState<Challenge[] | null>(null);

  useEffect(() => {
    if (challenges !== undefined) return;
    let cancelled = false;
    getChallenges()
      .then((result) => { if (!cancelled) setLoaded(result.challenges); })
      .catch(() => { if (!cancelled) setLoaded([]); });
    return () => { cancelled = true; };
  }, [challenges]);

  const rows = challenges !== undefined ? challenges : loaded;
  if (!rows) return null;
  const reminder = challengeReminder(rows);
  if (reminder.activeTotal === 0) return null;

  if (reminder.allDone) {
    return (
      <section className="challenge-reminder is-done"
        aria-label={text.reminderAllDone}>
        <p>{text.reminderAllDone}</p>
      </section>
    );
  }

  const shown = reminder.pending.slice(0, 3);
  const more = reminder.pending.length - shown.length;
  return (
    <section className="challenge-reminder" aria-label={text.reminderTitle}>
      <h3>{text.reminderTitle}</h3>
      <p>{text.reminderBody.replace(
        '{count}', String(reminder.pending.length),
      )}</p>
      <ul className="challenge-reminder-list">
        {shown.map((challenge) => (
          <li key={challenge.id}>
            <button type="button" className="challenge-reminder-item"
              onClick={() => onOpenChallenge?.(challenge.id)}>
              <span className="challenge-reminder-main">
                <strong>{challenge.title}</strong>
                {challenge.myStreak > 0 && (
                  <span>{text.reminderStreak.replace(
                    '{count}', String(challenge.myStreak),
                  )}</span>
                )}
              </span>
              <span className="challenge-reminder-go">{text.reminderGo}</span>
            </button>
          </li>
        ))}
      </ul>
      {more > 0 && (
        <p className="challenge-reminder-more">
          {text.reminderMore.replace('{count}', String(more))}
        </p>
      )}
    </section>
  );
}

export function GroupNewPostBadge({ count, groupName }: {
  count: number;
  groupName: string;
}) {
  const { copy } = useLocale();
  if (count <= 0) return null;
  return (
    <span className="group-new-badge"
      aria-label={copy.batch6Tools.groupNewPostsLabel
        .replace('{name}', groupName)
        .replace('{count}', String(count))}>
      {copy.batch6Tools.groupNewPosts.replace('{count}', String(count))}
    </span>
  );
}
