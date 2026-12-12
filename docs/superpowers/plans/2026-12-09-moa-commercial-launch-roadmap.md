# MOA Commercial Web Launch Roadmap

**Goal:** Turn the existing MOA project into a reliable, secure, mobile-first web app/PWA that can be offered to real users.

**Current direction:** Responsive web/PWA is the launch product. The Expo `native/` app stays a separate later client until the web product and backend contracts are stable.

**Architecture:** React feature screens and typed data services are the active web client. Supabase is the source of truth for account-owned content. Database changes stay in the development project until policies and flows are reviewed and verified.

**Release gates:** No public launch until auth, profile privacy, posts/media, moderation, backups, privacy/terms, production environment separation, and recovery/incident procedures have been reviewed. Do not represent a feature as live when it only works in local preview data.

## Current evidence

- The deployed web entry is React/Vite. User feeds, communities, profiles, Activities, report moderation, and content moderation use React. Legacy browser-local demo screens and seeded fake content have been removed.
- Auth, profile editing, the account owner's archive, public member profiles, Home, Explore, community discovery, member-only community rooms, and the notification center use React. Community room posts/events and capacity-aware RSVP functions are implemented locally; their migrations are still unapplied in the development project.
- Feature screens require the development Supabase project and are not considered live until cross-account checks pass.
- Read-only development smoke check (2026-12-11) against ref `cjqolkchlxkhpwmkneya`: the test member account authenticated. Reads for `profiles`, `follows`, and `blocks` returned 200. `posts`, `post_media`, `post_topics`, `comments`, `likes`, `saved_posts`, `communities`, `community_members`, `community_posts`, `community_events`, `event_rsvps`, and `reports` returned 403 / `42501` (table privileges denied). `community_invites`, `notifications`, `admin_audit_logs`, and `post_views` returned 404 / `PGRST205` (missing from the PostgREST schema cache). The admin test account was rejected again with HTTP 400; provision an administrator account with server-managed `app_metadata.role=admin` before validating the console. This was read-only except for the auth service recording the member test sign-in; that session was revoked after the checks. No application rows, Storage objects, or schema were changed. Production remains untouched. The Supabase CLI still requires the owner to run `npx supabase login` before migrations can be applied.
- Shareable post and public-profile links are now routed through sign-in/email/OAuth redirects; older shared posts are fetched directly, while inaccessible posts and non-public profiles respect visibility.
- GitHub Pages last succeeded on the existing `main` commit. The public `codex/commercial-launch-mvp` feature branch backs draft PR [#12](https://github.com/stayinko-dev/MOA/pull/12), which remains unmerged and undeployed; production remains untouched. All three GitHub Actions checks passed for reviewed head `8596f46023a6336388383c477781f4b5b8a7b0ae`; keep the PR draft until development Supabase and launch gates pass.
- Supabase CLI read-only project listing currently fails with `AccessTokenRequiredError`; an interactive `npx supabase login` in the user's terminal is required before development migrations and authenticated cross-account verification can proceed. No database writes were attempted.
- Native Expo app is separate and is not the current web launch target. Challenges are excluded from MOA's product and database scope.

## Phases and acceptance criteria

### Phase 0 — Build and deploy foundation

- [x] Mobile-first responsive React/Vite entry and GitHub Pages base path.
- [x] Add installable PWA manifest, app icon, service worker registration, and offline app-shell fallback.
- [x] Sync the current React build to draft PR #12 in the intended public GitHub repository; keep `main` untouched.
- [x] Reconnect the source checkout to Git metadata and synchronize the reviewed feature branch; its pull-request CI passes.
- [ ] Confirm the GitHub Pages build against the reviewed release commit after the release branch is approved; the Pages workflow deploys only `main` and now fails unless its Supabase URL is the approved development project.
- [ ] Verify install flow and cold/offline start on current iOS Safari and Android Chrome. Automated tests cover installation-time app-shell caching and offline navigation fallback; real-device install, cold-start, update, and media behavior remain.

### Phase 1 — Replace prototype shell with production React flows

- [x] Move the signed-in Home feed and post composer into React; connect topic search, photo/video uploads, likes, comments, saves, follows, and profile-name matching to the feed service.
- [x] Move community discovery, topic search, community creation, open/approval joins, and invite-link redemption flows into React feature modules.
- [x] Move the signed-in account owner's profile, post/media archive, saved posts, follow counts, interests, and edit flow into React.
- [x] Move people, posts, and communities search into a React Explore screen with live follow and join actions.
- [x] Add an Active creators discovery section ranked by recent public posting activity, with public-profile links and follow actions using existing profile and relationship data.
- [x] Move member-only community discussion, member roster, events, and RSVPs into React.
- [x] Move Activities and notifications into React feature modules; add a bell badge, unread/all filters, exact unread count, read state, and target routing for posts and communities.
- [x] Add public member profiles with privacy-aware loading, visible posts, follow/request state, and routes from Explore, feed authors, and follow notifications.
- [x] Add shareable post, community-invite, and public-profile deep links; preserve allowed targets through auth redirects and fetch shared posts outside the current feed page.
- [x] Add a dedicated public Shorts feed with vertical snap scrolling, muted in-view playback, creator profiles, follows, likes, comments, saves, sharing, reporting, and a fixed five-destination mobile navigation.
- [x] Keep authentication and navigation in React outside the retired prototype iframe; use deep links and shareable URLs.
- [ ] Complete loading, empty, permission-denied, retry, upload progress, and failure states for every network action. Feed actions, Explore search/follow/join, public-profile follow/block/share, Activities, Profile, admin-list retries, safe community join/leave/approval/RSVP retries, and post/comment/community creation now retain drafts and use stable request IDs for exact retries. Notification read, moderation, post-delete/media-cleanup, Home/Shorts sharing, community-invite redemption, and per-video Shorts comment errors now retry the original action; remaining mutation flows still need a complete audit.
- [x] Show staged Home media-publish status, keep the draft and selected file on failure, and prevent closing the composer while publishing; use indeterminate progress instead of a fabricated percentage.
- [x] Remove legacy demo/sample screens, seeded fake content, and demo credentials from the product.

### Phase 2 — Development backend and data correctness

- [ ] Review schema and RLS table-by-table before applying each migration in the development project.
- [ ] Apply and verify the community grants and hashed invite-token RPCs only in `moa-development`.
- [ ] Validate owner-only post/media writes, visibility reads, follow/private-profile rules, and likes/comments/saves using separate accounts.
- [x] Add stable cursor-based server pagination to the Home feed.
- [x] Make like, save, and follow inserts duplicate-safe without requiring broader UPDATE grants.
- [x] Enforce client upload type and size limits for post media.
- [ ] Validate reliable orphan-media cleanup and user data export/deletion. Post deletion now keeps owner-scoped media paths in browser storage until Storage cleanup succeeds, so exact retries can finish after the post row cascades away; report-protected media remains retained. Server export/deletion functions require recent authentication and preserve reported evidence; development migrations, deployment, server-side orphan cleanup, and multi-account validation remain.
- [x] Add community event scheduling and capacity-aware RSVP/waitlist services against the existing schema; keep the migration unapplied pending development validation.
- [x] Prepare recipient-only notifications with database triggers; keep the migration unapplied pending development validation.
- [x] Add user report submission and a React admin review surface with reason/status filters, server-captured original snapshots, signed original media previews, status-only updates, and server-side duplicate/daily submission limits; its migration is prepared but unapplied.
- [x] Record admin report status changes atomically with before/after values and display recent audit history; the migration is prepared but unapplied.
- [x] Replace the admin iframe with a Korean React console for report review and content management; add visibility filters, likes/views/comments sorting, original media previews, audited hide/restore, and per-member daily view tracking. Migration is prepared but unapplied.
- [x] Add paginated admin member review and an admin-only Edge Function for account suspension/restoration with audit logging; deploy and validate only after development access is connected.
- [ ] Keep production project untouched until development acceptance is recorded. The Pages deployment workflow now validates the exact development Supabase ref before building or deploying; live project separation and acceptance remain pending.

### Phase 3 — Trust, safety, and operations

- [ ] Validate report snapshot access, retained evidence after account deletion, admin audit visibility, and original-media previews in the development database; ensure submitted evidence remains immutable under live RLS.
- [x] Add profile block/unblock controls, a profile-settings blocked-member list, and a development migration that removes follow edges in both directions, rejects new follows across a block, and exposes only the caller's blocked names; migration is unapplied.
- [ ] Add abuse controls, rate limits, audit events, error reporting, backup verification, and incident/runbook ownership.
- [ ] Define age/accessibility/privacy controls and legal review for the initial launch regions before enabling adult or paid features.

### Phase 4 — Launch readiness

- [ ] Complete English-first copy and localization QA, WCAG-oriented keyboard/screen-reader checks, and mobile device/browser checks. Keyboard focus entry, Tab trapping, Escape handling, and focus restoration now cover the seven app dialogs with automated coverage; screen-reader behavior and real mobile device/browser checks remain.
- [ ] Measure Core Web Vitals, establish media retention limits, and review video delivery cost. Lazy-loading authentication and profile views reduced the measured initial JS chunk from 501.14 KB (143.55 KB gzip) to 461.41 KB (133.17 KB gzip); field vitals and media costs still need measurement.
- [x] Compress eligible JPEG/PNG/WebP uploads to smaller WebP files before upload, with a 1920px edge cap and original-file fallbacks; HEIC and video remain unchanged.
- [ ] Set production Supabase, OAuth providers, domain, email deliverability, monitoring, backup restore, and support contact separately from development.
- [ ] Review policies, terms, privacy notice, community rules, refunds (if applicable), analytics consent, and account deletion with qualified counsel for launch regions.
- [ ] Run a staged invite-only beta, resolve launch blockers, then publish the public launch build.

## Immediate implementation order

1. Connect the development project, apply the ordered migrations from `docs/supabase-development-setup.md`, then validate policies and RPCs with separate user/admin accounts; production remains untouched.
2. Add integrated development credentials and verify signup, profile, post/media, Explore, community, reporting, and blocking actions under RLS.
3. Apply the reviewed admin content migration to development and verify sorting, hidden-post visibility, view recording, member suspension, and audit controls with admin and member accounts.
4. Keep the PWA branch isolated from public deployment until backend validation and launch gates pass.

## Latest local verification

- Shared browser-side image compression now covers both feed uploads and community covers; JPEG, PNG, and WebP covers are resized to at most 1920 px and uploaded as smaller WebP when encoding succeeds, with original-file fallback. Regression test checks the uploaded file and storage path.
- Active creators discovery queries public posts and public profiles, then reads the signed-in viewer's follow states. Tests cover public-only query filters, ranking, profile navigation, and follow actions; cross-account privacy behavior still needs live RLS validation.
- The Shorts feed queries only public video posts and public-profile authors, then reuses the existing signed-media, like, comment, save, follow, and report services. Its feed/actions tests pass; live RLS and media playback still need device testing against the development project.
- OAuth signup now requires both agreements before redirecting, carries the selected policy versions through the OAuth callback, records them in the authenticated user's metadata before opening the app, and keeps the session gated with a retry action if persistence fails. This is version metadata for MVP traceability, not an immutable consent ledger; legal and policy review remains a launch gate.
- OAuth redirect gating and persistence/retry regressions, including the Supabase `USER_UPDATED` callback race, are covered. Focused auth tests: 3 files, 22 tests passed. Full web test suite: 27 files, 137 tests passed. `npm run build` passes TypeScript checking and the production Vite build.
- Explore and public profile retry controls now replay the failed idempotent follow/join/block/share action instead of accidentally reloading search or profile data. Regression tests verify the intended mutation is called again without an unrelated fetch.
- Community-room posts and events now use stable client-generated UUID primary keys; retrying the same unchanged draft recovers an already inserted row after a lost response, while mismatched key collisions are rejected. These changes use the existing schema and RLS; the SQL-backed behavior still requires development Supabase verification.
- `npm run build` passes, including TypeScript checking and the production Vite build. The full GitHub Actions workflow is required for every reviewed feature-branch head before merge.
- Home feed exposes in-place retries for likes, saves, follows, pagination, posts, and comments. Post/comment requests keep a stable UUID across retries and reject collisions with different saved content.
- If a post deletion commits but its response is lost, the owner-filtered retry now treats the missing post row as already deleted; a regression test covers this uncertain-response path.
- Media paths are saved under a per-user/per-post browser key before the delete cascade. If Storage cleanup returns an error after the post is deleted, the feed exposes a direct cleanup retry and the next attempt can use the saved paths; report-protected files are retained. API and UI regression tests cover this sequence; cross-device/server cleanup still needs development validation.
- Notification mark-read and mark-all-read errors now retry those mutations directly instead of refreshing the notification list. Regression tests verify the failed mutation is attempted again.
- Report submission carries a stable request UUID across exact retries; a PostgreSQL-backed migration test confirms the original report ID is returned and a changed target with the same key is rejected. The new migration remains unapplied until development DB review.
- Admin report, post visibility, and member status failures now offer a direct retry of the same target status; status retries are idempotent in the prepared RPC/Edge Function. Report status changes also remove the item from the current status filter after success. Three regression tests cover these flows.
- Admin overview, post, and member list retry buttons now repeat their failed data request without changing the selected section.
- Korean welcome copy no longer references challenge features; its regression test is included in the full suite.
- Community membership and RSVP actions expose exact retries backed by duplicate-safe database operations; invite-link copy failures retry the clipboard action without replaying another community mutation. Community-room post/event creation and community creation with cover uploads now retry against stable IDs and verified existing rows.
- Shorts comment drafts and request IDs are retained independently per video, so switching videos after a failed request does not lose the safe retry path.
- Feed and community idempotency behavior is covered by local API tests; these flows still need validation against the development Supabase RLS and Storage policies.
- A comment is reported as saved once its insert succeeds; a follow-up profile lookup failure now uses the safe “MOA member” label instead of inviting a duplicate comment retry.
- PostgreSQL-backed CI now verifies both sides of block privacy across profile/post RLS, removes legacy follow edges, rejects cross-block follows, and exercises report-submission idempotency. The block helper remains in the unexposed `private` schema; development migrations are still unapplied.
- Removed the unused signed-in iframe bridge and its Explore link; the initial JS bundle is about 492 KB and the previous Vite dynamic-import warning is gone.
- Explore, Activities, and Profile now translate common development permission/schema/network failures into user-facing recovery guidance with in-place retries; the wider all-actions error-state audit remains open.
- Production build and GitHub Pages `/MOA/` base-path build both passed with TypeScript checks.
- Community-room, notification, report, and block migrations are prepared only; their PostgreSQL behavior has not been executed against the development database. No schema grants or migration were applied.
- Profile-photo saves now reuse a stable per-draft Storage path across retries. Ambiguous profile-update network failures no longer delete an image that may already be referenced by the saved profile; signed-URL refresh failures no longer misreport a confirmed profile update as failed. The regression is in `ProfileSettings.test.tsx`.
- A top-level React error boundary now catches render failures, including rejected lazy-loaded screens, and presents a branded recovery screen. It moves keyboard focus to the error summary and asks users to verify uncertain actions before repeating them. It does not catch event-handler promises or replace feature-level network error handling.
- The English fallback declares `lang="en"`, its guidance has at least 4.5:1 contrast against the surface token, and the React root suppresses default logging of caught exception contents. Component and root-level regression tests cover each behavior.








