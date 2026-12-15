import { useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { downloadMyData } from './dataExportApi';
import { BACKUP_STAMP_KEY } from '../batch/Batch30Panels';

/**
 * Privacy rights in MY: download my data, read what the export holds,
 * and find the correction/deletion paths. Account deletion itself
 * stays in DeleteAccountSection right below this block.
 */
export function DataRightsSection() {
  const { copy } = useLocale();
  const text = copy.dataRights;
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  async function handleDownload() {
    if (busy) return;
    setBusy(true); setNote(null); setFailed(false);
    try {
      const { recorded } = await downloadMyData();
      // Device-only backup stamp for the batch30 guide panel.
      try { localStorage.setItem(BACKUP_STAMP_KEY, new Date().toISOString()); } catch { /* private mode */ }
      setNote(recorded ? text.done : text.doneUnrecorded);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const base = import.meta.env.BASE_URL;
  return (
    <section className="data-rights" aria-labelledby="data-rights-title">
      <h3 id="data-rights-title" className="profile-posts-title">{text.title}</h3>
      <p className="data-rights-body">{text.body}</p>
      <ul className="data-rights-list">
        {text.includes.map((item) => <li key={item}>{item}</li>)}
      </ul>
      <p className="data-rights-note">{text.excludes}</p>
      <button
        type="button"
        className="data-rights-download"
        disabled={busy}
        onClick={() => void handleDownload()}
      >
        {busy ? text.preparing : text.download}
      </button>
      {note && <p className="profile-saved" role="status">{note}</p>}
      {failed && <p className="feed-compose-error" role="alert">{text.error}</p>}
      <p className="data-rights-body">{text.rights}</p>
      <p className="profile-policy-links">
        <a href={`${base}privacy.html`} target="_blank" rel="noreferrer">
          {text.privacyLink}
        </a>
        {' · '}
        <a href={`${base}privacy.html#ko`} target="_blank" rel="noreferrer">
          {text.contactLink}
        </a>
      </p>
      <p className="data-rights-note">{text.deletionHint}</p>
    </section>
  );
}
