# MOA Demo and Feature Test Mode

## Intent

Give the owner and friends a safe way to explore the deployed MOA web UI and run repeatable feature checks while Supabase is not configured for the public site.

## Current state

The deployed web app currently shows the authentication screen, and a signed-in user only sees a generic welcome card. Without `VITE_SUPABASE_URL` and a publishable key, auth and backend actions are unavailable. The Expo app contains some Supabase-backed feed operations, but those cannot be exercised from the current web deployment.

## Approaches

1. **Browser-only demo mode (recommended default):** Seed a clearly marked demo identity and sample data in the browser. It is immediately usable on GitHub Pages and cannot write to Supabase. This validates UI behavior and local state only.
2. **Supabase staging demo account:** Connect a real development Supabase project, create a demo account, and validate RLS and server persistence. This tests more of the live stack, but needs project configuration and careful test-data cleanup.
3. **Test report only:** Add a diagnostic screen without a browsable demo experience. This is quick but does not let a tester manually exercise social flows.

Proceed with approach 1 unless the owner chooses the staging account approach.

## Goals

- Provide the displayed demo credentials `demo@moa.test` / `moa-demo-2026` and a one-click **Start demo** action.
- Make the demo identity visibly distinct from a real signed-in account.
- Let the tester create a post, like/unlike, comment, follow/unfollow, search sample content, edit a profile, and sign out.
- Keep demo records in browser `localStorage` only, with a reset-demo-data action.
- Add a Test Center with individual checks and **Run all checks**, showing pass/fail, a short error detail, and the last run time.
- Use predictable sample data and state that checks cover the demo UI, not Supabase, email delivery, OAuth, or cross-device persistence.
- Preserve the existing real Supabase auth path when its environment is configured.

## Non-goals

- Creating a real Supabase account or publishing a shared backend password.
- Claiming backend, OAuth-provider, email, or security-policy checks passed in demo mode.
- Exposing service credentials or adding test-only credentials to GitHub secrets.

## Acceptance criteria

- The login page offers Start demo and shows the demo ID and password with a clear local-demo label.
- Starting demo opens a responsive MOA feed as the demo user without making an auth request.
- Core social actions update the visible UI and survive reload in that browser.
- Test Center can run all checks or one check, reports failures with readable details, and offers reset.
- No demo content is sent to Supabase; the UI states that clearly.
- With Supabase configured, normal sign-in and sign-out continue to use the real auth provider.

## Implementation choices

- Add a separate demo-session provider/state path instead of fabricating a Supabase session.
- Keep the testing code and demo state isolated from live auth/API modules.
- Reuse the current Vite/React web app and its existing visual tokens.
- Add focused component tests for demo login, local persistence, core actions, and check reporting.
