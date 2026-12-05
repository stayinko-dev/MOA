# MOA Foundation and Account Onboarding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an Expo React Native iOS/Android foundation and a real Supabase email/social-auth plus profile-onboarding slice.

**Architecture:** Keep `outputs/index.html` as a rollback/reference artifact. The native app lives in `native/` and uses Expo Router, React Native, native safe areas, persistent Supabase sessions, auth state/actions, onboarding, and an incremental SQL migration. Do not apply a migration to any remote project until its current schema is inspected and backed up; account deletion runs through a server-side Edge Function.

**Tech Stack:** Expo SDK 58, React Native 0.88, React, TypeScript, Expo Router, Supabase JS/Auth with SQLite-backed persistence, Supabase Postgres/RLS/Edge Functions, Vitest/React Native Testing Library for app flows.

**Spec:** `docs/superpowers/specs/2026-11-27-moa-full-rebuild-design.md`

## Global Constraints

- English is the default UI language; Korean is supported.
- Mobile-first layout; controls are at least 44px and the app respects safe areas and reduced motion.
- Auth providers are email, Google, Apple, and Kakao; external provider setup is required before live OAuth can pass.
- Supabase credentials come from environment configuration; never expose a service-role key in browser code.
- Existing Supabase project is the development candidate, but inspect it read-only and confirm backup before any migration.
- Existing prototype remains available at `outputs/index.html` until the new app slice is reviewable.
- No fake login, successful signup, profile save, or deletion state when the backend request fails or is unconfigured.
- Production data, real payments, and production deployments are outside this first plan.

## Review Focus

- Missing Supabase environment values must show a clear unavailable state without crashing or pretending to authenticate. (Task 2 configuration test.)
- Expired or refreshed sessions must resolve to the correct account on reload. (Task 2 auth tests.)
- Case-insensitive duplicate usernames must be rejected by the database even during concurrent signup. (Task 3 database/RLS test.)
- A signed-in user must not read or modify another user's private profile fields. (Task 3 RLS test.)
- Account deletion must not accept an arbitrary target user ID or a client-supplied service credential. (Task 4 Edge Function authorization test.)

---

## Scope boundary

The approved MOA design contains several independently deliverable systems. This plan covers only the first self-contained vertical slice: app foundation, authentication, consent, and profile onboarding. The social feed, meetups, challenges, explore/activities, admin safety, messaging/growth, and creator monetization each need a separate implementation plan before their work begins. Within this first slice, tasks are ordered so each can be reviewed independently.

## File Map

- Create: `native/package.json` and `native/package-lock.json` — Expo scripts and app dependencies.
- Create: `native/app.json` and `native/tsconfig.json` — native identifiers, deep-link scheme, and strict TypeScript settings.
- Create: `native/app/_layout.tsx` and `native/app/(tabs)/_layout.tsx` — native routes and tab navigation.
- Create: `native/constants/theme.ts` — brand, spacing, typography, and surface tokens.
- Create: native screen files for Home, Explore, Create, Activity, Profile, and Login.
- Create: `native/lib/supabase.ts` — typed singleton client with SQLite-backed persistence and explicit missing-env state.
- Create: `src/features/auth/authApi.ts` — sign-up, sign-in, OAuth, sign-out, reset, and session subscription.
- Create: `native/lib/AuthProvider.tsx` — auth session context and status.
- Create: `native/app/login.tsx` — English login and signup UI.
- Create: `src/features/profile/profileApi.ts` — profile read/write, username availability, and avatar upload.
- Create: `src/features/profile/OnboardingScreen.tsx` — profile, region, interests, languages, visibility, consent form.
- Create: `src/features/profile/DeleteAccountDialog.tsx` — recent reauthentication and explicit account/data deletion confirmation.
- Create: `native/components/{BrandHeader,Screen}.tsx` — native shell/header/safe-area layout.
- Modify: `.gitignore` — exclude local env secrets while allowing `.env.example`.
- Create: `.env.example` — placeholder Supabase URL and anon key only.
- Add native-focused test setup and auth/profile screen integration coverage.
- Create: `supabase/migrations/202611270001_profile_onboarding.sql` — additive profile/consent/RLS migration, reviewed against the selected development DB before apply.
- Create: `supabase/migrations/202611270002_profile_media.sql` — private avatar bucket and owner-scoped upload/read/delete policies, only if no equivalent bucket exists.
- Create: `supabase/functions/delete-account/index.ts` — authenticated deletion endpoint.
- Create: `supabase/functions/delete-account/index.test.ts` — authorization tests.
- Modify: `README.md` — new app setup, environment names, provider setup, and preview instructions.

## Task 1: Create the Expo native and test foundation

**Interfaces:** Expo Router mounts the native route tree; native npm scripts are `start`, `ios`, `android`, `web`, and `typecheck`.

- [x] **Step 1: Scaffold the Expo React Native app and lock dependencies**

Create the Expo app under `native/` with iOS and Android bundle identifiers, a `moafans` deep-link scheme, strict TypeScript, and a generated lockfile. Keep `outputs/index.html` and the former web scaffold untouched for reference.

- [x] **Step 2: Add native runtime and auth persistence**

Configure Expo Router, native safe areas, Supabase JS, and SQLite-backed persistent auth storage. Add `.env.example` without real credentials.

- [x] **Step 3: Implement native product routes**

Build Home, Explore, Create, Activity, Profile, login, and password recovery routes using native controls and safe-area layout.

- [x] **Step 4: Connect initial account and posting actions**

Implement email signup/login/reset, Google/Apple/Kakao OAuth browser handoff, profile save, text post publishing, feed loading, likes, and comments. Social OAuth and database calls require the Supabase project configuration.

- [x] **Step 5: Verify native foundation**

Run `npm test`, `npm run typecheck`, and `npx expo export --platform android`. Device runtime and remote Supabase flows remain pending until the development credentials/schema are available.

## Task 2: Implement accessible bilingual auth screens and environment guard

**Interfaces:** `src/lib/supabase/client.ts` exports `supabaseConfig: { configured: boolean }` and `getSupabaseClient(): SupabaseClient | null`. `src/features/auth/authApi.ts` exports `signUpWithEmail`, `signInWithEmail`, `signInWithProvider`, `sendPasswordReset`, and `signOut` as Promise-returning functions that preserve Supabase errors. `AuthProvider` exposes `{ session, status, error }` where status is `loading | signedOut | signedIn | unavailable`.

- [ ] **Step 1: Write the auth state and error tests**

In `src/features/auth/authApi.test.ts`, add named tests `returns_unavailable_without_supabase_env`, `signs_up_with_email_and_requires_verification`, `prevents_duplicate_email_signup`, `signs_in_with_email`, `starts_google_apple_and_kakao_oauth`, `sends_password_reset`, `signs_out`, and `restores_session_after_refresh`. Assert that unavailable configuration never returns an authenticated session.

- [ ] **Step 2: Implement Supabase client configuration**

Read `VITE_SUPABASE_URL` and prefer `VITE_SUPABASE_PUBLISHABLE_KEY`, with `VITE_SUPABASE_ANON_KEY` as a compatibility fallback; return null when absent or malformed. Add `.env.example` containing placeholder values only, and ignore local `.env*` secrets.

- [ ] **Step 3: Implement auth API and session provider**

Use Supabase Auth methods for email, Google, Apple, and Kakao OAuth. Subscribe to `onAuthStateChange`, clean up the subscription, and restore session through `getSession`. Normalize provider errors without hiding their cause.

- [ ] **Step 4: Implement login, signup, reset, and consent UI**

In `AuthScreen.tsx`, provide labelled email/password fields, password reset, email signup, OAuth buttons, terms/privacy consent checkboxes with version labels, loading states, disabled duplicate submits, and visible error/success messages. Do not claim email verification until Supabase returns the corresponding state.

- [ ] **Step 5: Verify auth tests and app build**

Run `npm test -- --run`, `npm run typecheck`, and `npm run build`. OAuth live callback testing remains pending until the provider callback URLs and credentials exist in Supabase Auth.

## Task 3: Implement account/profile onboarding

**Interfaces:** `src/features/profile/profileApi.ts` exports `getMyProfile(userId)`, `isUsernameAvailable(username)`, `uploadMyAvatar(userId, file)`, and `saveMyProfile(userId, profile)`. The profile input is `{ username, displayName, bio, country, city, language, interests, visibility, avatarPath? }`; visibility is `public | followers | private` and language is `en | ko`.

- [ ] **Step 1: Write onboarding validation and API tests**

In `profileApi.test.ts`, add `rejects_invalid_username`, `normalizes_username_before_availability_check`, `rejects_case_insensitive_duplicate_username`, `limits_interests_to_ten`, `rejects_non_image_or_oversized_avatar`, `requires_terms_and_privacy_consent`, and `saves_profile_for_authenticated_user`. Assert duplicate and constraint errors remain visible to the user.

- [ ] **Step 2: Draft additive migration and RLS policies**

In `202611270001_profile_onboarding.sql`, reconcile existing `profiles` columns, add only missing country/city/visibility and consent-version records, create a case-insensitive username unique index, and add owner-only profile insert/update plus consent insert policies. Do not drop existing objects. Include a rollback note and SQL verification queries.

- [ ] **Step 3: Review the migration against the development project read-only**

Use the selected MOA Supabase project dashboard/CLI to inspect current tables, columns, RLS policies, Auth providers, and storage without modifying anything. Save a schema-only backup and compare it to the draft. If project access or backup cannot be confirmed, stop before applying SQL and report the exact missing access.

- [ ] **Step 4: Implement profile API and onboarding form**

Create profile methods that use the authenticated session and rely on RLS; validate avatar files as image-only and within the upload limit, then upload to the private avatar bucket using the caller-owned path. Create `OnboardingScreen.tsx` for username, display name, bio, avatar, country, city, language, up to ten interests, visibility, and explicit consent versions. Provide an edit mode that loads the current profile without changing its owner identity.

- [ ] **Step 5: Apply and verify migration only in the confirmed development environment**

After the schema diff and backup are reviewed, apply the additive migration to the development project. Verify an authenticated user can insert/update their own row, cannot update another user's row, and cannot create a case-insensitive duplicate username. Do not touch production.

- [ ] **Step 6: Verify the onboarding flow**

Run the unit suite and a browser flow with two test accounts: signup → verification state → sign in → onboarding → reload → profile still belongs to the same user. Verify consent and private profile controls persist. Record provider/setup or permission blockers rather than simulating completion.

## Task 4: Implement server-side account deletion

**Interfaces:** Edge Function accepts authenticated `DELETE /functions/v1/delete-account` with no target user ID in the body. It derives the user from the validated JWT, requires recent reauthentication, removes user-owned storage objects and rows according to the reviewed retention policy, and only then deletes the Auth user with server-side credentials.

- [ ] **Step 1: Write function tests**

Create `delete-account/index.test.ts` with `rejects_missing_auth`, `rejects_invalid_jwt`, `ignores_client_target_user_id`, `requires_recent_reauthentication`, `removes_only_callers_data`, and `does_not_report_success_when_cleanup_fails`.

- [ ] **Step 2: Implement the function with least privilege**

Read service credentials only from Supabase function secrets. Validate the JWT, derive `auth.uid`, require recent reauthentication, perform idempotent cleanup, redact logs, and return a truthful success/error result. Keep payment/audit retention exceptions disabled until their policy is approved.

- [ ] **Step 3: Verify in a development project with two accounts**

Delete one disposable test account and verify the second account's profile, posts, and media remain intact. Do not delete the user's real account during verification.

## Task 5: Finish setup documentation and first-slice handoff

- [ ] **Step 1: Update README**

Document local setup, `VITE_SUPABASE_URL`, preferred `VITE_SUPABASE_PUBLISHABLE_KEY` and legacy anon-key fallback, OAuth callback configuration for Google/Apple/Kakao, development migration review/apply flow, Edge Function secrets, test commands, and known unconfigured states.

- [ ] **Step 2: Run first-slice verification**

Run `npm test -- --run`, `npm run typecheck`, and `npm run build`. Confirm responsive auth/onboarding screens at phone and desktop widths and complete the two-account RLS checks. Summarize any unavailable external provider checks separately.

- [ ] **Step 3: Review changed files and hand off**

Inspect the final diff for secrets, destructive SQL, or auth state that can be forged in the client. Keep `outputs/index.html` as a reference artifact and provide the next separate plan for Home feed/post interactions.





