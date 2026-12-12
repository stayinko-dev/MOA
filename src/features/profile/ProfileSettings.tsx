import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { getSupabaseClient } from '../../lib/supabase/client';
import { loadBlockedMembers, unblockMember, type BlockedMember } from './blockedMembersApi';
import { deleteAccount, exportAccountData } from './accountApi';
import { useDialogAccessibility } from '../../components/useDialogAccessibility';

type ProfileRow = {
  id: string;
  username: string;
  display_name: string;
  avatar_path: string | null;
  bio: string;
  country_code: string | null;
  city: string | null;
  language: 'en' | 'ko';
  interests: string[];
  visibility: 'public' | 'followers' | 'private';
};

type ProfileSettingsProps = { userId: string; email?: string; onBack: () => void };
const interestOptions = ['Language Exchange', 'Travel', 'Cooking', 'Restaurants', 'Beauty', 'Fitness', 'Help', 'Housing', 'Books', 'Cafes', 'Movies', 'Music'];

export function ProfileSettings({ userId, email, onBack }: ProfileSettingsProps) {
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [city, setCity] = useState('');
  const [language, setLanguage] = useState<'en' | 'ko'>('en');
  const [visibility, setVisibility] = useState<'public' | 'followers' | 'private'>('public');
  const [interests, setInterests] = useState<string[]>([]);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarUploadId, setAvatarUploadId] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [blockedMembers, setBlockedMembers] = useState<BlockedMember[]>([]);
  const [blockedLoadError, setBlockedLoadError] = useState('');
  const [blockedActionError, setBlockedActionError] = useState('');
  const [blockedRetryMemberId, setBlockedRetryMemberId] = useState<string | null>(null);
  const [blockedLoading, setBlockedLoading] = useState(true);
  const [blockedRetryCount, setBlockedRetryCount] = useState(0);
  const [blockedBusy, setBlockedBusy] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [exportBusy, setExportBusy] = useState(false);
  const [exportMessage, setExportMessage] = useState('');
  const deleteDialogRef = useDialogAccessibility<HTMLElement>(() => setDeleteOpen(false), deleting, deleteOpen);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      const client = getSupabaseClient();
      if (!client) { setError('Supabase is not configured.'); setLoading(false); return; }
      const { data, error: loadError } = await client.from('profiles')
        .select('id, username, display_name, avatar_path, bio, country_code, city, language, interests, visibility')
        .eq('id', userId).maybeSingle();
      if (!active) return;
      if (loadError) setError(loadError.message);
      else if (!data) setError('Your profile record is missing. Please sign out and create your account again.');
      else {
        const row = data as ProfileRow;
        setProfile(row);
        setUsername(row.username ?? '');
        setDisplayName(row.display_name || email?.split('@')[0] || '');
        setBio(row.bio ?? '');
        setCountryCode(row.country_code ?? '');
        setCity(row.city ?? '');
        setLanguage(row.language ?? 'en');
        setVisibility(row.visibility ?? 'public');
        setInterests(row.interests ?? []);
        if (row.avatar_path) {
          const { data: signed, error: imageError } = await client.storage.from('moa-media').createSignedUrl(row.avatar_path, 3600);
          if (active && !imageError) setAvatarUrl(signed.signedUrl);
        }
      }
      if (active) setLoading(false);
    }
    void loadProfile();
    return () => { active = false; };
  }, [email, userId]);

  useEffect(() => {
    let active = true;
    const client = getSupabaseClient();
    setBlockedLoading(true);
    setBlockedLoadError('');
    if (!client) {
      setBlockedLoadError('Supabase is not configured.');
      setBlockedLoading(false);
      return () => { active = false; };
    }
    void loadBlockedMembers(client)
      .then((members) => { if (active) setBlockedMembers(members); })
      .catch((cause) => { if (active) setBlockedLoadError(cause instanceof Error ? cause.message : 'Blocked members could not be loaded.'); })
      .finally(() => { if (active) setBlockedLoading(false); });
    return () => { active = false; };
  }, [userId, blockedRetryCount]);

  function toggleInterest(interest: string) {
    setInterests((current) => current.includes(interest)
      ? current.filter((item) => item !== interest)
      : current.length < 10 ? [...current, interest] : current);
  }

  function chooseAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setError('');
    if (file && !['image/jpeg', 'image/png', 'image/webp', 'image/heic'].includes(file.type)) {
      setError('Choose a JPEG, PNG, WebP, or HEIC image.');
      event.target.value = '';
      setAvatarFile(null);
      setAvatarUploadId(null);
      return;
    }
    if (file && file.size > 50 * 1024 * 1024) {
      setError('The image must be 50 MB or smaller.');
      event.target.value = '';
      setAvatarFile(null);
      setAvatarUploadId(null);
      return;
    }
    setAvatarFile(file);
    setAvatarUploadId(file ? crypto.randomUUID() : null);
    if (file) setAvatarUrl(URL.createObjectURL(file));
  }

  async function removeBlock(memberId: string) {
    const client = getSupabaseClient();
    if (!client) { setBlockedActionError('Supabase is not configured.'); setBlockedRetryMemberId(memberId); return; }
    setBlockedBusy(memberId); setBlockedActionError(''); setBlockedRetryMemberId(null);
    try {
      await unblockMember(client, userId, memberId);
      setBlockedMembers((current) => current.filter((member) => member.blocked_id !== memberId));
    } catch (cause) {
      setBlockedActionError(cause instanceof Error ? cause.message : 'The member could not be unblocked.');
      setBlockedRetryMemberId(memberId);
    }
    finally { setBlockedBusy(null); }
  }

  async function confirmDeleteAccount() {
    if (deletePhrase !== 'DELETE') { setDeleteError('Type DELETE exactly to confirm.'); return; }
    const client = getSupabaseClient();
    if (!client) { setDeleteError('Supabase is not configured.'); return; }
    setDeleting(true); setDeleteError('');
    try { await deleteAccount(client); }
    catch (cause) { setDeleteError(cause instanceof Error ? cause.message : 'Your account could not be deleted.'); setDeleting(false); }
  }

  async function downloadAccountExport() {
    const client = getSupabaseClient();
    if (!client) { setExportMessage('Supabase is not configured.'); return; }
    setExportBusy(true); setExportMessage('');
    try {
      const data = await exportAccountData(client);
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `moa-account-data-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportMessage('Your account data download has started. Signed media links expire after 24 hours.');
    } catch (cause) { setExportMessage(cause instanceof Error ? cause.message : 'Your account data could not be exported.'); }
    finally { setExportBusy(false); }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    const normalizedUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9_.]{3,30}$/.test(normalizedUsername)) {
      setError('Use 3–30 characters: letters, numbers, periods, or underscores.');
      return;
    }
    if (!profile) { setError('Your profile could not be loaded.'); return; }

    const client = getSupabaseClient();
    if (!client) { setError('Supabase is not configured.'); return; }
    setSaving(true);
    let uploadedPath: string | null = null;
    try {
      const { data: existing, error: usernameError } = await client.from('profiles')
        .select('id').eq('username', normalizedUsername).neq('id', userId).limit(1);
      if (usernameError) throw usernameError;
      if (existing?.length) { setError('That username is already taken.'); setSaving(false); return; }

      let avatarPath = profile.avatar_path;
      if (avatarFile) {
        if (!avatarUploadId) throw new Error('Choose your profile photo again, then retry.');
        const extension = avatarFile.name.split('.').pop()?.toLowerCase() || 'jpg';
        uploadedPath = `${userId}/avatars/${avatarUploadId}.${extension}`;
        const { error: uploadError } = await client.storage.from('moa-media').upload(uploadedPath, avatarFile, {
          upsert: true,
          contentType: avatarFile.type,
        });
        if (uploadError) throw uploadError;
        avatarPath = uploadedPath;
      }

      const { data, error: updateError } = await client.from('profiles').update({
        username: normalizedUsername,
        display_name: displayName.trim(),
        avatar_path: avatarPath,
        bio: bio.trim(),
        country_code: countryCode.trim().toUpperCase() || null,
        city: city.trim() || null,
        language,
        interests,
        visibility,
        updated_at: new Date().toISOString(),
      }).eq('id', userId).select('id, username, display_name, avatar_path, bio, country_code, city, language, interests, visibility').maybeSingle();

      if (updateError) {
        // A returned database error means the update transaction was rejected. A thrown
        // transport error is ambiguous, so leave the stable upload in place for exact retry.
        if (uploadedPath) {
          try { await client.storage.from('moa-media').remove([uploadedPath]); } catch { /* Retrying the same path is safe. */ }
        }
        throw updateError;
      }
      if (!data) {
        if (uploadedPath) {
          try { await client.storage.from('moa-media').remove([uploadedPath]); } catch { /* Retrying the same path is safe. */ }
        }
        throw new Error('No profile row was updated. Sign out and sign in again, then retry.');
      }
      const saved = data as ProfileRow;
      setProfile(saved);
      setAvatarFile(null);
      setAvatarUploadId(null);
      setMessage('Profile saved to your account.');
      if (saved.avatar_path) {
        try {
          const { data: signed } = await client.storage.from('moa-media').createSignedUrl(saved.avatar_path, 3600);
          if (signed?.signedUrl) setAvatarUrl(signed.signedUrl);
        } catch {
          // The profile update is already confirmed; keep the local preview and report success.
        }
      }
    } catch (saveError) {
      const dbError = saveError as { code?: string; message?: string };
      setError(dbError.code === '23505' ? 'That username is already taken.' : dbError.message || 'Your profile could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="profile-settings">
      <div className="profile-settings-shell">
        <div className="profile-settings-heading">
          <button className="profile-back-button" type="button" onClick={onBack} aria-label="Back to MOA">←</button>
          <div><span className="profile-eyebrow">YOUR MOA PROFILE</span><h1>Edit profile</h1></div>
          <span className="profile-email">{email}</span>
        </div>

        {error && <p className="profile-alert" role="alert">{error}</p>}
        {message && <p className="profile-success" role="status">{message}</p>}
        {loading ? <p className="profile-loading" role="status">Loading your profile…</p> : (
          <form className="profile-settings-card" onSubmit={(event) => void saveProfile(event)}>
            <section className="profile-photo-row" aria-label="Profile photo">
              {avatarUrl ? <img className="profile-photo" src={avatarUrl} alt="Your profile" /> : <div className="profile-photo profile-photo-placeholder">{(displayName || username || 'M').slice(0, 1).toUpperCase()}</div>}
              <div><strong>Profile photo</strong><p>Use a clear image so people can recognize you.</p><label className="profile-upload-button">Choose photo<input type="file" accept="image/jpeg,image/png,image/webp,image/heic" onChange={chooseAvatar} /></label></div>
            </section>

            <div className="profile-fields-grid">
              <label className="profile-field"><span>Username</span><div className="profile-username-input"><span>@</span><input value={username} maxLength={30} autoComplete="username" required onChange={(event) => setUsername(event.target.value)} /></div></label>
              <label className="profile-field"><span>Display name</span><input value={displayName} maxLength={60} autoComplete="nickname" onChange={(event) => setDisplayName(event.target.value)} /></label>
              <label className="profile-field profile-field-wide"><span>Bio</span><textarea value={bio} maxLength={300} rows={3} placeholder="A little about what you love" onChange={(event) => setBio(event.target.value)} /><small>{bio.length}/300</small></label>
              <label className="profile-field"><span>Country code</span><input value={countryCode} maxLength={2} placeholder="US" onChange={(event) => setCountryCode(event.target.value.replace(/[^a-z]/gi, '').slice(0, 2))} /></label>
              <label className="profile-field"><span>City</span><input value={city} maxLength={80} placeholder="New York" onChange={(event) => setCity(event.target.value)} /></label>
              <label className="profile-field"><span>Language</span><select value={language} onChange={(event) => setLanguage(event.target.value as 'en' | 'ko')}><option value="en">English</option><option value="ko">한국어</option></select></label>
              <label className="profile-field"><span>Profile visibility</span><select value={visibility} onChange={(event) => setVisibility(event.target.value as ProfileRow['visibility'])}><option value="public">Public</option><option value="followers">Followers only</option><option value="private">Private</option></select></label>
            </div>

            <fieldset className="profile-interests"><legend>Interests <small>Choose up to 10</small></legend><div>{interestOptions.map((interest) => <button type="button" key={interest} aria-pressed={interests.includes(interest)} className={interests.includes(interest) ? 'is-selected' : ''} onClick={() => toggleInterest(interest)}>{interest}</button>)}</div></fieldset>
            <section className="profile-blocked-members" aria-labelledby="blocked-members-title">
              <div><h2 id="blocked-members-title">Blocked members</h2><p>Blocked accounts cannot view your profile or posts, and their posts are hidden from you.</p></div>
              {blockedLoadError && <div className="profile-alert" role="alert"><span>Blocked list unavailable: {blockedLoadError}</span><button type="button" onClick={() => setBlockedRetryCount((count) => count + 1)}>Retry blocked members</button></div>}
              {blockedActionError && <p className="profile-alert" role="alert">Could not unblock @{blockedMembers.find((member) => member.blocked_id === blockedRetryMemberId)?.username ?? 'member'}: {blockedActionError}</p>}
              {blockedLoading && <p role="status">Loading blocked members…</p>}
              {!blockedLoading && !blockedLoadError && !blockedMembers.length && <p className="profile-blocked-empty">No blocked members.</p>}
              {blockedMembers.map((member) => <div className="profile-blocked-row" key={member.blocked_id}><span><strong>{member.display_name || member.username}</strong><small>@{member.username}</small></span><button type="button" disabled={blockedBusy === member.blocked_id} onClick={() => void removeBlock(member.blocked_id)}>{blockedBusy === member.blocked_id ? 'Saving…' : blockedRetryMemberId === member.blocked_id ? 'Retry unblock' : 'Unblock'}</button></div>)}
            </section>
            <section className="profile-danger-zone" aria-labelledby="delete-account-title">
              <div><h2 id="delete-account-title">Your account data</h2><p>Download a copy of your MOA data or permanently delete your account. Evidence already captured in safety reports may be retained for moderation.</p>{exportMessage && <p role="status">{exportMessage}</p>}</div>
              <div className="profile-account-actions"><button type="button" disabled={exportBusy} onClick={() => void downloadAccountExport()}>{exportBusy ? 'Preparing…' : 'Download my data'}</button><button type="button" onClick={() => { setDeletePhrase(''); setDeleteError(''); setDeleteOpen(true); }}>Delete my account</button></div>
            </section>
            <footer className="profile-settings-footer"><span>Your profile changes are saved to your Supabase account.</span><button className="profile-save-button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button></footer>
          </form>
        )}
      </div>
      {deleteOpen && <div className="home-feed-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleting) setDeleteOpen(false); }}>
        <section ref={deleteDialogRef} className="home-feed-composer account-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="account-delete-dialog-title" tabIndex={-1}>
          <header><div><span className="home-feed-eyebrow">PERMANENT ACCOUNT ACTION</span><h2 id="account-delete-dialog-title">Delete your MOA account?</h2></div><button type="button" aria-label="Close delete account dialog" disabled={deleting} onClick={() => setDeleteOpen(false)}>×</button></header>
          <p>This permanently removes your profile, posts, memberships, and account data. Media saved as evidence in moderation reports is retained for safety review.</p>
          <label>Type DELETE to confirm<input autoComplete="off" value={deletePhrase} onChange={(event) => setDeletePhrase(event.target.value)} /></label>
          <p className="account-delete-reauth-note">For security, sign in again if your current session is older than 15 minutes.</p>
          {deleteError && <p className="profile-alert" role="alert">{deleteError}</p>}
          <footer><button type="button" disabled={deleting} onClick={() => setDeleteOpen(false)}>Cancel</button><button type="button" disabled={deleting || deletePhrase !== 'DELETE'} onClick={() => void confirmDeleteAccount()}>{deleting ? 'Deleting…' : 'Permanently delete'}</button></footer>
        </section>
      </div>}
    </main>
  );
}
