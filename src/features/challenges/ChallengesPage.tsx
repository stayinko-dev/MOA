import { useEffect, useState, type FormEvent } from 'react';
import type { getSupabaseClient } from '../../lib/supabase/client';
import { Button } from '../../components/ui/Button';
import { createChallenge, joinChallenge, leaveChallenge, loadChallengeProgress, loadChallenges, loadMyChallengeCheckins, recordChallengeCheckin, type ChallengeCard, type ChallengeCheckinRecord, type ChallengeDraft, type ChallengeProgress } from './challengesApi';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
type Props = { client: Client; userId: string; onBack: () => void; onGoHome: () => void; onOpenCommunities: () => void; onOpenExplore: () => void; onOpenProfile: () => void };
const topics = ['Language Exchange', 'Travel', 'Cooking', 'Restaurants', 'Beauty', 'Fitness', 'Help', 'Housing'];
const isoToday = () => new Date().toISOString().slice(0, 10);

export function ChallengesPage({ client, userId, onBack, onGoHome, onOpenCommunities, onOpenExplore, onOpenProfile }: Props) {
  const [challenges, setChallenges] = useState<ChallengeCard[]>([]);
  const [progress, setProgress] = useState<Record<string, ChallengeProgress>>({});
  const [checkins, setCheckins] = useState<Record<string, ChallengeCheckinRecord[]>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [checkinOpen, setCheckinOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState<ChallengeDraft>({ title: '', description: '', topic: 'Fitness', dailyGoal: '', startsOn: isoToday(), endsOn: isoToday(), targetDays: 1, maxParticipants: null });

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const rows = await loadChallenges(client);
      setChallenges(rows);
      const active = rows.filter((row) => row.membership_status === 'active' || row.membership_status === 'completed');
      const results = await Promise.all(active.map(async (row) => {
        const [memberProgress, memberCheckins] = await Promise.all([
          loadChallengeProgress(client, row.id),
          loadMyChallengeCheckins(client, row.id, userId),
        ]);
        return [row.id, { progress: memberProgress, checkins: memberCheckins }] as const;
      }));
      setProgress(Object.fromEntries(results.map(([id, value]) => [id, value.progress])));
      setCheckins(Object.fromEntries(results.map(([id, value]) => [id, value.checkins])));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Challenges could not be loaded.');
    } finally { setLoading(false); }
  }

  useEffect(() => { void refresh(); }, [client, userId]);

  async function submitChallenge(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy('create'); setError('');
    try {
      await createChallenge(client, draft);
      setCreating(false);
      setDraft({ title: '', description: '', topic: 'Fitness', dailyGoal: '', startsOn: isoToday(), endsOn: isoToday(), targetDays: 1, maxParticipants: null });
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Challenge could not be created.'); }
    finally { setBusy(null); }
  }

  async function join(row: ChallengeCard) {
    setBusy(`join:${row.id}`); setError('');
    try { await joinChallenge(client, row.id); await refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not join this challenge.'); }
    finally { setBusy(null); }
  }

  async function leave(row: ChallengeCard) {
    setBusy(`leave:${row.id}`); setError('');
    try { await leaveChallenge(client, row.id); setCheckinOpen(null); await refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not leave this challenge.'); }
    finally { setBusy(null); }
  }

  async function submitCheckin(event: FormEvent<HTMLFormElement>, row: ChallengeCard) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(`checkin:${row.id}`); setError('');
    try {
      const photoValue = data.get('photo');
      const result = await recordChallengeCheckin(client, row.id, { note: String(data.get('note') || ''), photo: photoValue instanceof File && photoValue.size ? photoValue : null }, userId);
      setProgress((state) => ({ ...state, [row.id]: result }));
      setCheckinOpen(null);
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Your check-in could not be saved.'); }
    finally { setBusy(null); }
  }

  return <div className="challenge-screen">
    <main className="challenge-main">
      <header className="challenge-heading"><button type="button" className="challenge-back" onClick={onBack}>← Explore</button><span className="home-feed-eyebrow">SMALL STEPS, SHARED MOMENTUM</span><div className="challenge-title-row"><div><h1>Challenges</h1><p>Make a little progress together, one day at a time.</p></div><Button type="button" onClick={() => setCreating((value) => !value)}>{creating ? 'Close' : '＋ Create'}</Button></div></header>

      {error && <div className="home-feed-alert" role="alert"><span>{error}</span><button type="button" onClick={() => void refresh()}>Retry</button></div>}
      {creating && <form className="challenge-form" onSubmit={(event) => void submitChallenge(event)}>
        <h2>Create a challenge</h2>
        <label>Challenge name<input required minLength={2} maxLength={80} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="A week of morning walks" /></label>
        <label>Daily goal<input required minLength={2} maxLength={140} value={draft.dailyGoal} onChange={(event) => setDraft({ ...draft, dailyGoal: event.target.value })} placeholder="Walk for 10 minutes" /></label>
        <label>About this challenge<textarea maxLength={500} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} placeholder="Tell people what to expect." /></label>
        <div className="challenge-form-grid"><label>Topic<select value={draft.topic} onChange={(event) => setDraft({ ...draft, topic: event.target.value })}>{topics.map((topic) => <option key={topic}>{topic}</option>)}</select></label><label>Days to complete<input type="number" min={1} max={365} required value={draft.targetDays} onChange={(event) => setDraft({ ...draft, targetDays: Number(event.target.value) })} /></label></div>
        <div className="challenge-form-grid"><label>Starts<input type="date" min={isoToday()} required value={draft.startsOn} onChange={(event) => setDraft({ ...draft, startsOn: event.target.value })} /></label><label>Ends<input type="date" min={draft.startsOn} required value={draft.endsOn} onChange={(event) => setDraft({ ...draft, endsOn: event.target.value })} /></label></div>
        <label>Participant limit <span className="challenge-optional">Optional</span><input type="number" min={2} max={1000} value={draft.maxParticipants ?? ''} onChange={(event) => setDraft({ ...draft, maxParticipants: event.target.value ? Number(event.target.value) : null })} placeholder="No limit" /></label>
        <Button type="submit" disabled={busy === 'create'}>{busy === 'create' ? 'Creating…' : 'Create challenge'}</Button>
      </form>}

      {loading ? <div className="home-feed-loading" role="status">Loading challenges…</div> : challenges.length === 0 ? <section className="explore-empty"><span aria-hidden="true">✳</span><h2>Your next small win starts here.</h2><p>Create a challenge or explore one built around what you love.</p><Button type="button" onClick={() => setCreating(true)}>Create a challenge</Button></section> : <section className="challenge-list" aria-label="Available challenges">
        {challenges.map((row) => {
          const membership = row.membership_status;
          const mine = progress[row.id];
          const full = row.max_participants !== null && row.active_members >= row.max_participants;
          const ended = row.ends_on < isoToday();
          const notStarted = row.starts_on > isoToday();
          return <article className="challenge-card" key={row.id}>
            <div className="challenge-card-top"><span className="home-feed-topic">{row.topic}</span><span className="challenge-members">{row.active_members}{row.max_participants ? ` / ${row.max_participants}` : ''} members</span></div>
            <h2>{row.title}</h2><p className="challenge-daily-goal"><span aria-hidden="true">✦</span>{row.daily_goal}</p>
            {row.description && <p className="challenge-description">{row.description}</p>}
            <div className="challenge-meta"><span>{new Date(`${row.starts_on}T00:00:00`).toLocaleDateString()} – {new Date(`${row.ends_on}T00:00:00`).toLocaleDateString()}</span><span>Complete {row.target_days} days</span></div>
            {mine && <div className="challenge-progress"><div><strong>{mine.checkin_count} / {row.target_days}</strong><span>{mine.current_streak} day streak · Best {mine.best_streak} days</span></div><div className="challenge-progress-track"><span style={{ width: `${Math.min(100, mine.checkin_count / row.target_days * 100)}%` }} /></div>{mine.is_complete && <span className="challenge-badge">✦ Challenge badge earned</span>}</div>}
            {checkins[row.id]?.length > 0 && <div className="challenge-checkin-history"><h3>Your recent check-ins</h3>{checkins[row.id].map((item) => <article key={item.id}><div><strong>{new Date(item.created_at).toLocaleDateString()}</strong><p>{item.note}</p></div>{item.photo_url && <img src={item.photo_url} alt="Your challenge check-in" loading="lazy" />}</article>)}</div>}
            <div className="challenge-actions">{membership === 'active' ? <>{!ended && <Button type="button" disabled={notStarted || busy === `checkin:${row.id}`} onClick={() => setCheckinOpen(checkinOpen === row.id ? null : row.id)}>{notStarted ? `Starts ${new Date(`${row.starts_on}T00:00:00`).toLocaleDateString()}` : 'Daily check-in'}</Button>}{!ended && <button type="button" className="challenge-secondary-action" disabled={busy === `leave:${row.id}`} onClick={() => void leave(row)}>Leave</button>}{ended && <span className="challenge-completed-label">Challenge ended</span>}</> : membership === 'completed' ? <span className="challenge-completed-label">Completed</span> : membership === 'left' ? <Button type="button" disabled={full || ended || busy === `join:${row.id}`} onClick={() => void join(row)}>{ended ? 'Ended' : full ? 'Full' : 'Rejoin'}</Button> : <Button type="button" disabled={full || ended || busy === `join:${row.id}`} onClick={() => void join(row)}>{ended ? 'Ended' : full ? 'Full' : 'Join challenge'}</Button>}</div>
            {checkinOpen === row.id && membership === 'active' && !notStarted && !ended && <form className="challenge-checkin-form" onSubmit={(event) => void submitCheckin(event, row)}><label>What did you do today?<textarea name="note" required minLength={2} maxLength={1000} placeholder="Share a quick note about your progress." /></label><p className="challenge-private-note">Your check-in is private to you. Share a post separately if you want everyone to see it.</p><label>Personal photo <span className="challenge-optional">Optional · only you can see it</span><input type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/heic" /></label><Button type="submit" disabled={busy === `checkin:${row.id}`}>{busy === `checkin:${row.id}` ? 'Saving…' : 'Save check-in'}</Button></form>}
          </article>;
        })}
      </section>}
    </main>
    <nav className="home-feed-bottom-nav" aria-label="Primary navigation"><button type="button" onClick={onGoHome}><span aria-hidden="true">⌂</span><small>Home</small></button><button type="button" onClick={onOpenCommunities}><span aria-hidden="true">♧</span><small>Communities</small></button><button className="is-active" type="button" aria-current="page" onClick={onOpenExplore}><span aria-hidden="true">⌕</span><small>Explore</small></button><button type="button" onClick={onOpenProfile}><span aria-hidden="true">◉</span><small>Profile</small></button></nav>
  </div>;
}

