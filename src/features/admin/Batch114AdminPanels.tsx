import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  B114_ACCOUNT_CHECKS, B114_DELETE_STEPS, B114_SIGNUP_STEPS,
  B114_TWO_ACCOUNT_STEPS, summarizeB114AccountChecks,
  summarizeB114Beta, summarizeB114DeleteFlow,
  summarizeB114ErrorAccumulation, summarizeB114GateProgress,
  summarizeB114MasterSql, summarizeB114Placeholders,
  summarizeB114Push, summarizeB114RealData,
  summarizeB114Scheduled, summarizeB114SignupFlow,
  summarizeB114TwoAccount, type B114BetaEntry,
} from '../batch/batch114Tools';
import { loadBatch114Data, type Batch114Data } from './batch114Data';

const CHECKS_KEY = 'moa:b114-account-checks';
const BETA_KEY = 'moa:b114-beta-records';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch { return fallback; }
}

/**
 * Batch unit 114 admin panels, lazy-loaded out of the admin chunk:
 * launch-gate closing checks (master SQL readiness, error
 * accumulation, real-account checklist, policy placeholders, gate
 * progress, beta records, two-account/signup/delete guides, real
 * data, push and scheduled readiness). Unreadable sources show
 * preparing, never a fake zero. Checklist and beta records live
 * on this device only and say so.
 */
export default function Batch114AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch114Tools;
  const [data, setData] = useState<Batch114Data | null>(null);
  const [checks, setChecks] = useState<Record<string, boolean>>(
    () => readJson(CHECKS_KEY, {}));
  const [beta, setBeta] = useState<B114BetaEntry[]>(
    () => readJson(BETA_KEY, []));

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch114Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const master = useMemo(
    () => (data ? summarizeB114MasterSql(data.probes) : null), [data]);
  const errors = useMemo(
    () => summarizeB114ErrorAccumulation(data?.errors ?? null), [data]);
  const account = useMemo(
    () => summarizeB114AccountChecks(checks), [checks]);
  const placeholders = useMemo(
    () => (data ? summarizeB114Placeholders(data.policyDocs) : null),
    [data]);
  const gates = useMemo(() => summarizeB114GateProgress(), []);
  const betaSummary = useMemo(() => summarizeB114Beta(beta), [beta]);
  const twoAccount = useMemo(
    () => (data ? summarizeB114TwoAccount(data.probes) : null), [data]);
  const signup = useMemo(
    () => (data ? summarizeB114SignupFlow(data.probes) : null), [data]);
  const deletion = useMemo(
    () => (data ? summarizeB114DeleteFlow(data) : null), [data]);
  const real = useMemo(
    () => (data ? summarizeB114RealData(data) : null), [data]);
  const push = useMemo(
    () => (data ? summarizeB114Push(data) : null), [data]);
  const scheduled = useMemo(
    () => summarizeB114Scheduled(data?.scheduled ?? null), [data]);

  if (!data) return <p role="status">{copy.ops.loading}</p>;

  const fill = (template: string, values: Record<string, string | number>) => (
    Object.entries(values).reduce(
      (out, [key, value]) => out.replace(`{${key}}`, String(value)), template)
  );
  const preparing = <p className="feed-sample-note">{text.preparing}</p>;
  const note = (value: string) => (
    <p className="feed-sample-note">{value}</p>);
  const toggleCheck = (id: string) => {
    const next = { ...checks, [id]: !checks[id] };
    setChecks(next);
    try { window.localStorage.setItem(CHECKS_KEY, JSON.stringify(next)); }
    catch { /* device storage is best-effort */ }
  };
  const addBeta = (pass: boolean) => {
    const next = [...beta, { at: new Date().toISOString(), pass }]
      .slice(-100);
    setBeta(next);
    try { window.localStorage.setItem(BETA_KEY, JSON.stringify(next)); }
    catch { /* device storage is best-effort */ }
  };
  const stepList = (ids: readonly string[], labels: Record<string, string>) => (
    ids.map((id, index) => (
      <p key={id} className="feed-sample-note">
        {fill(text.stepRow, { n: index + 1, a: labels[id] ?? id })}
      </p>
    ))
  );

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      {note(text.body)}

      <h4 className="home-section-title">{text.masterT}</h4>
      {master === null ? preparing : (
        <>
          {note(fill(text.masterS, {
            r: master.masterReady, b: master.masterBlocked,
            u: master.masterUnknown, p: master.masterPercent,
            n: master.readable, t: master.total,
          }))}
          {master.master.map((row) => (
            <p key={row.table} className="feed-sample-note">
              {fill(text.tableRow, {
                a: row.table,
                s: row.readable === null ? text.unknown
                  : row.readable ? text.ready : text.blocked,
              })}
            </p>
          ))}
          {note(text.masterNote)}
        </>
      )}

      <h4 className="home-section-title">{text.errT}</h4>
      {errors === null ? preparing : (
        <>
          {note(fill(text.errS, {
            n: errors.total, d: errors.last24h, w: errors.last7d,
            s: errors.server,
            a: errors.latestAgeDays ?? text.unknown,
            y: errors.accumulating ? text.yes : text.no,
          }))}
          {note(text.errNote)}
        </>
      )}

      <h4 className="home-section-title">{text.accountT}</h4>
      {note(fill(text.accountS, {
        d: account.done, t: account.total, p: account.percent,
      }))}
      {B114_ACCOUNT_CHECKS.map((id) => (
        <p key={id} className="feed-sample-note">
          <label>
            <input
              type="checkbox"
              checked={checks[id] === true}
              onChange={() => toggleCheck(id)}
            />
            {' '}{(text.checks as Record<string, string>)[id] ?? id}
          </label>
        </p>
      ))}
      {note(text.deviceNote)}

      <h4 className="home-section-title">{text.termsT}</h4>
      {placeholders === null ? preparing : (
        <>
          {note(fill(text.termsS, {
            n: placeholders.total ?? text.unknown,
            k: placeholders.known, u: placeholders.unknown,
            y: placeholders.clean ? text.yes : text.no,
          }))}
          {placeholders.rows.map((row) => (
            <p key={row.id} className="feed-sample-note">
              {fill(text.row, {
                a: (text.docs as Record<string, string>)[row.id] ?? row.id,
                n: row.count ?? text.unknown,
              })}
            </p>
          ))}
          {note(text.termsNote)}
        </>
      )}

      <h4 className="home-section-title">{text.gateT}</h4>
      {note(fill(text.gateS, {
        d: gates.done, p: gates.pending, o: gates.owner,
        t: gates.total, x: gates.donePercent,
      }))}
      {gates.remainingIds.map((id) => (
        <p key={id} className="feed-sample-note">
          {fill(text.row, { a: id, n: text.remaining })}
        </p>
      ))}
      {note(text.gateNote)}

      <h4 className="home-section-title">{text.betaT}</h4>
      {note(fill(text.betaS, {
        n: betaSummary.total, p: betaSummary.passed,
        f: betaSummary.failed,
        x: betaSummary.passPercent ?? text.unknown,
      }))}
      <p className="feed-sample-note">
        <button type="button" onClick={() => addBeta(true)}>
          {text.betaPass}
        </button>
        {' '}
        <button type="button" onClick={() => addBeta(false)}>
          {text.betaFail}
        </button>
      </p>
      {note(text.deviceNote)}

      <h4 className="home-section-title">{text.twoT}</h4>
      {twoAccount === null ? preparing : (
        <>
          {note(fill(text.twoS, {
            r: twoAccount.readyTables, b: twoAccount.blockedTables,
          }))}
          {stepList(B114_TWO_ACCOUNT_STEPS,
            text.twoSteps as Record<string, string>)}
          {note(text.twoNote)}
        </>
      )}

      <h4 className="home-section-title">{text.signupT}</h4>
      {signup === null ? preparing : (
        <>
          {note(fill(text.signupS, {
            p: signup.profilesReadable === null ? text.unknown
              : signup.profilesReadable ? text.ready : text.blocked,
            n: signup.notificationsReadable === null ? text.unknown
              : signup.notificationsReadable ? text.ready : text.blocked,
          }))}
          {stepList(B114_SIGNUP_STEPS,
            text.signupSteps as Record<string, string>)}
          {note(text.signupNote)}
        </>
      )}

      <h4 className="home-section-title">{text.deleteT}</h4>
      {deletion === null ? preparing : (
        <>
          {note(fill(text.deleteS, {
            a: deletion.auditReadable ? text.ready : text.blocked,
            n: deletion.auditRows ?? text.unknown,
          }))}
          {stepList(B114_DELETE_STEPS,
            text.deleteSteps as Record<string, string>)}
          {note(text.deleteNote)}
        </>
      )}

      <h4 className="home-section-title">{text.realT}</h4>
      {real === null ? preparing : (
        <>
          {note(fill(text.realS, {
            k: real.known, u: real.unknown,
            n: real.totalRows ?? text.unknown,
          }))}
          {real.sources.map((row) => (
            <p key={row.id} className="feed-sample-note">
              {fill(text.row, {
                a: (text.sources as Record<string, string>)[row.id] ?? row.id,
                n: row.rows ?? text.unknown,
              })}
            </p>
          ))}
          {note(text.realNote)}
        </>
      )}

      <h4 className="home-section-title">{text.pushT}</h4>
      {push === null ? preparing : (
        <>
          {note(fill(text.pushS, {
            d: push.done, t: push.total,
            n: push.subscriptions ?? text.unknown,
            v: push.vapidConfigured ? text.yes : text.no,
          }))}
          {push.steps.map((row) => (
            <p key={row.id} className="feed-sample-note">
              {fill(text.tableRow, {
                a: (text.pushSteps as Record<string, string>)[row.id] ?? row.id,
                s: row.done ? text.ready : text.blocked,
              })}
            </p>
          ))}
          {note(text.pushNote)}
        </>
      )}

      <h4 className="home-section-title">{text.schedT}</h4>
      {scheduled === null ? preparing : (
        <>
          {note(fill(text.schedS, {
            n: scheduled.scheduled, d: scheduled.due,
            u: scheduled.upcoming,
          }))}
          {note(text.schedNote)}
        </>
      )}
    </section>
  );
}
