# App Runtime Recovery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace an uncaught React render failure with an accessible MOA recovery screen and a deliberate reload action.

**Architecture:** Add one class-based React error boundary above the app providers. Render a branded static fallback that asks users to verify uncertain recent actions before retrying; reload the current document only when the user chooses the button.

**Tech Stack:** React, TypeScript, Vitest, React Testing Library, existing global CSS tokens.

**Spec:** `docs/superpowers/specs/2026-12-11-app-runtime-recovery-design.md`

## Global Constraints

- Do not add dependencies, telemetry vendors, database changes, or network requests.
- Do not claim unsaved or uncertain work is preserved or lost.
- Keep fallback language English-first and controls keyboard accessible with at least 44px target size.

## Review Focus

- A lazy-loaded page throws during render: catch it at the app root and display fallback.
- The user uses keyboard only: fallback exposes a heading, alert, and focusable reload button.
- Reload is activated: call the injected reload function once; do not auto-loop.
- A prior write may have succeeded despite a lost response: tell the user to check status before repeating it.
- A rendering exception contains a sentinel secret: production root handling must not write it to the browser console.
- Users have selected Korean: the English fallback still declares English for assistive-technology pronunciation.
- Recovery body text is normal-sized text: measured contrast against the surface token must be at least 4.5:1.
- Normal app render remains unchanged: existing App tests and the full suite pass.

---

### Task 1: Add and wire the root recovery boundary

**Files:**
- Create: `src/components/AppErrorBoundary.tsx`
- Create: `src/components/AppErrorBoundary.test.tsx`
- Create: `src/lib/runtime/appRootOptions.ts`
- Modify: `src/App.tsx`
- Modify: `src/main.tsx`
- Modify: `src/styles/global.css`
- Test: `src/components/AppErrorBoundary.test.tsx`

**Interfaces:**
- `AppErrorBoundary` accepts `children: ReactNode` and optional `onReload?: () => void`; the production default reloads `window.location`.

- [x] **Step 1: Write failing tests** forcing a descendant render error and a rejected lazy module; assert the “We hit a snag” heading, uncertainty guidance, focus transfer, no out-of-base-path brand link, English language declaration, 4.5:1 contrast, no console leak with a sentinel exception, and user-triggered reload.
- [x] **Step 2: Run the focused test** with `npm test -- --run src/components/AppErrorBoundary.test.tsx`; confirmed initial failures for the absent boundary, initial-mount focus, root link, and contrast threshold.
- [x] **Step 3: Implement the boundary and fallback** in `AppErrorBoundary.tsx`, wrap the locale/auth providers in `App.tsx`, set English language and focus on the fallback, set `onCaughtError` at the root to omit exception details, and style fallback text with accessible contrast and a 44px minimum button target.
- [x] **Step 4: Run focused and full verification** with `npm test -- --run src/components/AppErrorBoundary.test.tsx`, `npm test -- --run`, and `npm run build`; focused 3/3 passed, full suite 30 files/153 tests passed, production typecheck/build passed.
- [x] **Step 5: Record the completed recovery behavior** in the commercial launch roadmap, including the precise scope limitation that event-handler/network errors still use feature-level handling.
