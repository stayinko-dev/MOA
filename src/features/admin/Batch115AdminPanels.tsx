import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { B114BetaEntry } from '../batch/batch114Tools';
import {
  B115_BETA_SCENARIOS, B115_DELETE_RECORD_STEPS,
  B115_PERMISSION_STEPS, B115_SIGNUP_RECORD_STEPS,
  summarizeB115BetaScenarios, summarizeB115ErrorAlert,
  summarizeB115MasterVerification, summarizeB115PlaceholderLocations,
  summarizeB115PushChecklist, summarizeB115RealAccountSummary,
  summarizeB115Record, summarizeB115ScheduledChecklist,
  type B115Record,
} from '../batch/batch115Tools';
import { loadBatch115Data, type Batch115Data } from './batch115Data';

const CHECKS_KEY = 'moa:b114-account-checks';
const BETA_KEY = 'moa:b114-beta-records';
const PERMISSION_KEY = 'moa:b115-permission-record';
const SIGNUP_KEY = 'moa:b115-signup-record';
const DELETE_KEY = 'moa:b115-delete-record';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch { return fallback; }
}

function saveJson(key: string, value: unknown) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); }
  catch { /* device storage is best-effort */ }
}

/**
 * Batch unit 115 admin panels, lazy-loaded out of the admin chunk:
 * launch-gate closing round 2 (placeholder locations, beta
 * scenarios, real-account summary, master SQL verification guide,
 * error alert criteria, device-only permission/signup/deletion
 * result records, push and scheduled checklists). Unreadable
 * sources show preparing, never a fake zero.
 */
export default function Batch115AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch115Tools;
  const [data, setData] = useState<Batch115Data | null>(null);
  const [permission, setPermission] = useState<B115Record>(
    () => readJson(PERMISSION_KEY, {}));
  const [signup, setSignup] = useState<B115Record>(
    () => readJson(SIGNUP_KEY, {}));
  const [deletion, setDeletion] = useState<B115Record>(
    () => readJson(DELETE_KEY, {}));

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch115Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const checks = useMemo<Record<string, boolean>>(
    () => readJson(CHECKS_KEY, {}), []);
  const beta = useMemo<B114BetaEntry[]>(() => readJson(BETA_KEY, []), []);
  const placeholders = useMemo(
    () => (data ? summarizeB115PlaceholderLocations(data.policyDocs) : null),
    [data]);
  const scenarios = useMemo(
    () => summarizeB115BetaScenarios(beta), [beta]);
  const realAccount = useMemo(() => summarizeB115RealAccountSummary({
    checks, beta, permission, signup, deletion,
  }), [checks, beta, permission, signup, deletion]);
  const master = useMemo(
    () => (data ? summarizeB115MasterVerification(data) : null), [data]);
  const alert = useMemo(
    () => summarizeB115ErrorAlert(data?.errors ?? null), [data]);
  const push = useMemo(
    () => (data ? summarizeB115PushChecklist(data) : null), [data]);
  const scheduled = useMemo(
    () => summarizeB115ScheduledChecklist(data?.scheduled ?? null), [data]);

  if (!data) return <p role="status">{copy.ops.loading}</p>;

  const fill = (template: string, values: Record<string, string | number>) => (
    Object.entries(values).reduce(
      (out, [key, value]) => out.replace(`{${key}}`, String(value)), template)
  );
  const preparing = <p className="feed-sample-note">{text.preparing}</p>;
  const note = (value: string) => (
    <p className="feed-sample-note">{value}</p>);

  const recordPanel = (
    title: string, steps: readonly string[],
    labels: Record<string, string>, record: B115Record,
    setRecord: (next: B115Record) => void, storageKey: string,
  ) => {
    const summary = summarizeB115Record(record, steps);
    const mark = (id: string, value: 'pass' | 'fail') => {
      const next = { ...record };
      if (next[id] === value) delete next[id];
      else next[id] = value;
      setRecord(next);
      saveJson(storageKey, next);
    };
    return (
      <>
        <h4 className="home-section-title">{title}</h4>
        {note(fill(text.recordS, {
          p: summary.passed, f: summary.failed,
          n: summary.pending, x: summary.percent,
        }))}
        {steps.map((id) => (
          <p key={id} className="feed-sample-note">
            {fill(text.recordRow, {
              a: labels[id] ?? id,
              s: record[id] === 'pass' ? text.pass
                : record[id] === 'fail' ? text.fail : text.pending,
            })}
            {' '}
            <button type="button" onClick={() => mark(id, 'pass')}>
              {text.pass}
            </button>
            {' '}
            <button type="button" onClick={() => mark(id, 'fail')}>
              {text.fail}
            </button>
          </p>
        ))}
        {note(text.deviceNote)}
      </>
    );
  };

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      {note(text.body)}

      <h4 className="home-section-title">{text.placeT}</h4>
      {placeholders === null ? preparing : (
        <>
          {note(fill(text.placeS, {
            n: placeholders.total ?? text.unknown,
            k: placeholders.known, u: placeholders.unknown,
            y: placeholders.clean ? text.yes : text.no,
          }))}
          {placeholders.rows.map((row) => (
            <p key={row.id} className="feed-sample-note">
              {fill(text.placeRow, {
                a: (text.docs as Record<string, string>)[row.id] ?? row.id,
                n: row.lines === null ? text.unknown
                  : row.lines.length ? row.lines.join(', ') : text.none,
              })}
            </p>
          ))}
          {note(text.placeNote)}
        </>
      )}

      <h4 className="home-section-title">{text.betaT}</h4>
      {note(fill(text.betaS, {
        t: scenarios.scenarios, n: scenarios.recorded,
        p: scenarios.passed, f: scenarios.failed,
        x: scenarios.passPercent ?? text.unknown,
      }))}
      {B115_BETA_SCENARIOS.map((id, index) => (
        <p key={id} className="feed-sample-note">
          {fill(text.stepRow, {
            n: index + 1,
            a: (text.scenarios as Record<string, string>)[id] ?? id,
          })}
        </p>
      ))}
      {note(text.betaNote)}

      <h4 className="home-section-title">{text.realT}</h4>
      {note(fill(text.realS, {
        d: realAccount.accountDone, t: realAccount.accountTotal,
        p: realAccount.accountPercent, n: realAccount.betaRuns,
        a: realAccount.recordPassed, f: realAccount.recordFailed,
        u: realAccount.recordPending,
      }))}
      {note(text.realNote)}

      <h4 className="home-section-title">{text.masterT}</h4>
      {master === null ? preparing : (
        <>
          {note(fill(text.masterS, {
            c: master.expectedChecks, r: master.masterReady,
            b: master.masterBlocked, u: master.masterUnknown,
            p: master.masterPercent,
            n: master.placeholderTotal ?? text.unknown,
          }))}
          {note((text.masterSteps as Record<string, string>)[master.nextStep])}
          {note(text.masterNote)}
        </>
      )}

      <h4 className="home-section-title">{text.alertT}</h4>
      {alert === null ? preparing : (
        <>
          {note(fill(text.alertS, {
            d: alert.last24h, w: alert.last7d, s: alert.server24h,
            l: (text.levels as Record<string, string>)[alert.level],
          }))}
          {note(text.alertNote)}
        </>
      )}

      {recordPanel(text.permT, B115_PERMISSION_STEPS,
        text.permSteps as Record<string, string>,
        permission, setPermission, PERMISSION_KEY)}
      {recordPanel(text.signupT, B115_SIGNUP_RECORD_STEPS,
        text.signupSteps as Record<string, string>,
        signup, setSignup, SIGNUP_KEY)}
      {recordPanel(text.deleteT, B115_DELETE_RECORD_STEPS,
        text.deleteSteps as Record<string, string>,
        deletion, setDeletion, DELETE_KEY)}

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
            d: scheduled.done, t: scheduled.total,
            n: scheduled.scheduled, u: scheduled.due,
            c: scheduled.upcoming,
          }))}
          {scheduled.steps.map((row) => (
            <p key={row.id} className="feed-sample-note">
              {fill(text.tableRow, {
                a: (text.schedSteps as Record<string, string>)[row.id] ?? row.id,
                s: row.done ? text.ready : text.blocked,
              })}
            </p>
          ))}
          {note(text.schedNote)}
        </>
      )}
    </section>
  );
}
