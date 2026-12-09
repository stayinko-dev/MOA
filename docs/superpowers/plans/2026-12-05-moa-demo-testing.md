# MOA Demo and Feature Test Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let visitors enter a safe local MOA demo, exercise core social flows, and run a visible feature/error checklist from the deployed web app.

**Architecture:** Add a versioned demo state store and a DemoProvider that is separate from Supabase Auth. A responsive demo application will expose Home, Explore, Create, Activity, Profile, and Test Center views; checks run against an isolated fixture state, while user demo actions persist only in this browser.

**Tech Stack:** Existing React 19, TypeScript, Vite, Vitest, Testing Library, CSS, and browser localStorage.

**Spec:** `docs/superpowers/specs/2026-12-05-moa-demo-testing-design.md`

## Global Constraints

- Demo ID is `demo@moa.test`; demo password is `moa-demo-2026`.
- Demo mode never creates or fabricates a Supabase session and sends no demo content to Supabase.
- Demo state is local to this browser and can be reset from the Test Center.
- Real Supabase sign-in remains available and unchanged when configured.
- The UI must clearly state that demo behavior is not a live backend test.

## Review Focus

- Incorrect demo credentials must not start a session; test exact-match and empty credentials.
- Corrupt or unavailable localStorage must not crash the app; test malformed JSON and storage exceptions.
- Blank or whitespace-only posts/comments must not be saved; test both inputs.
- A test run must not mutate the tester's persistent demo state; compare persisted state before and after the run.
- A demo session restored after reload must remain visibly marked as demo; test provider initialization from persisted state.

---

### Task 1: Demo state, credentials, and browser storage

**Files:**
- Create: `src/features/demo/demoState.ts`
- Create: `src/features/demo/demoStore.test.ts`
- Test: `src/features/demo/demoStore.test.ts`

**Interfaces:**
- Export `DEMO_CREDENTIALS` with `email: 'demo@moa.test'` and `password: 'moa-demo-2026'`.
- Export `DemoState` (including `isDemo`), `DemoPost`, `DemoComment`, `DemoProfile`, `createInitialDemoState()`, `demoReducer(state, action)`, `readDemoState(storage)`, and `writeDemoState(storage, state)`.
- `demoReducer` actions: `session/start`, `session/end`, `post/create`, `post/toggle-like`, `post/add-comment`, `user/toggle-follow`, `post/toggle-save`, `profile/update`, and `demo/reset`.
- `readDemoState` returns seeded data with `isDemo: false` on missing, corrupt, or inaccessible storage; `writeDemoState` returns a success boolean and never throws.

- [ ] Write tests for deterministic fixtures and every reducer action, including invalid blank post/comment actions.
- [ ] Run `npm test -- --run src/features/demo/demoStore.test.ts` and verify new tests fail before implementation.
- [ ] Implement the fixture state and reducer with stable sample accounts and topics.
- [ ] Implement versioned localStorage read/write wrappers that handle parse and access errors.
- [ ] Rerun the focused test and verify it passes.

### Task 2: Separate local demo session from real authentication

**Files:**
- Create: `src/features/demo/DemoProvider.tsx`
- Create: `src/features/demo/DemoProvider.test.tsx`
- Modify: `src/App.tsx`
- Modify: `src/features/auth/AuthScreen.tsx`
- Test: `src/features/demo/DemoProvider.test.tsx`
- Test: `src/features/auth/AuthScreen.test.tsx`

**Interfaces:**
- `DemoProvider` exposes `{ state, isDemo, startDemo(email, password), logoutDemo(), resetDemo(), dispatchDemo(action) }` through `useDemo()`.
- `startDemo` validates `DEMO_CREDENTIALS`; it returns `true` only on a match and never calls Supabase.
- `AuthScreen` accepts `onStartDemo(email, password)` and displays the sample credentials plus a **Start demo** button.

- [ ] Test correct, incorrect, and empty demo credentials; assert no Supabase client method is called.
- [ ] Test that demo mode restores from local storage and logout clears only `isDemo`, preserving posts and profile data.
- [ ] Test the login screen renders the ID/password and invokes the demo entry callback.
- [ ] Run focused auth/demo tests and verify the expected failures.
- [ ] Implement the provider and connect it in `App.tsx` without changing real auth behavior.
- [ ] Rerun focused tests and verify real Supabase and demo status select distinct app paths.

### Task 3: Browsable demo social flows and Test Center

**Files:**
- Create: `src/features/demo/DemoApp.tsx`
- Create: `src/features/demo/DemoApp.test.tsx`
- Modify: `src/App.tsx`
- Modify: `src/styles/global.css`
- Test: `src/features/demo/DemoApp.test.tsx`

**Interfaces:**
- `DemoApp` receives `{ state, dispatchDemo, onLogout, onReset }`.
- Views: `Home`, `Explore`, `Create`, `Activity`, `Profile`, and `Test Center`.
- Test Center exposes **Run all checks**, individual run buttons, result state (`Not run`, `Pass`, `Fail`), a readable failure detail, last-run time, and **Reset demo data**.
- Automated demo checks operate on a fresh fixture and cover demo state, create/validate post, like/unlike, comment validation, follow/unfollow, topic/search filtering, profile update, and persistence round-trip.

- [ ] Write interaction tests for navigation and the core UI behaviors, including empty post/comment errors.
- [ ] Write a test proving Test Center run leaves the persisted demo state byte-for-byte unchanged.
- [ ] Run focused DemoApp tests and verify they fail before the view exists.
- [ ] Build responsive views with the current MOA design tokens and clear `DEMO MODE · browser-only` status.
- [ ] Connect all demo actions to `demoReducer`; filter Explore by keyword and topic; show the current author's posts in Profile.
- [ ] Implement isolated individual and all-check execution with visible Pass/Fail details and reset confirmation.
- [ ] Rerun focused DemoApp tests and verify all interactions and reports pass.

### Task 4: Production build and deployment verification

**Files:**
- Verify: `src/features/demo/demoStore.test.ts`
- Verify: `src/features/demo/DemoProvider.test.tsx`
- Verify: `src/features/demo/DemoApp.test.tsx`
- Verify: GitHub Pages site `https://stayinko-dev.github.io/MOA/`

- [ ] Run `npm test -- --run` and verify the full web test suite passes.
- [ ] Run `npm run build` and verify TypeScript and the production Vite build pass.
- [ ] Publish the approved source to the public MOA repository and wait for the Pages workflow to finish successfully.
- [ ] Open the deployed page, start the demo, run all checks, and verify the Demo badge and report render.
- [ ] Report any backend-only functions that remain unavailable separately from demo UI results.
