# Community Invite Retry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Make community invite creation idempotent across uncertain network responses and give hosts a direct retry action.

**Architecture:** The browser creates a 32-byte random token and stable UUID request key. A development-only SQL migration hashes the token, serializes requests per creator/key, and returns the supplied token only for an exact match. React keeps pending request values in a component ref and retries the existing operation.

**Tech Stack:** React, TypeScript, Vitest, Supabase PostgreSQL, PL/pgSQL, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-11-community-invite-retry-design.md`

## Global Constraints

- Keep the public GitHub `main` branch and production Supabase project unchanged.
- Add no production dependency; do not store raw invite tokens in the database or browser storage.
- Keep challenge features excluded.
- Keep the GitHub pull request in draft until development database validation and release gates pass.

## Review Focus

- Exact retry after a lost RPC response: same key and token returns the same link (SQL test).
- Same key with another community or token: reject instead of returning the wrong invitation (SQL test).
- A non-manager cannot create an invitation (SQL test).
- A transient UI failure exposes a retry that repeats invite creation/share, not list reload (React test).
- Invalid or malformed client token/request data is rejected before inserting a row (SQL/API tests).

---

### Task 1: Client and UI retry contract

**Files:**
- Modify: `src/features/communities/communitiesApi.ts`
- Modify: `src/features/communities/communitiesApi.test.ts`
- Modify: `src/features/communities/CommunitiesPage.tsx`
- Modify: `src/features/communities/CommunitiesPage.test.tsx`

**Interfaces:**
- Produce `CommunityInviteRequest = { requestId: string; token: string }`.
- Change `createCommunityInvite(client, communityId, request)` to pass `request_key` and `invite_token` to the RPC and return only the matching token.

- [x] Add an API test for the RPC payload and malformed returned token.
- [x] Run the focused API test and confirm the current implementation fails.
- [x] Add a UI test for a lost response followed by a same-request retry; assert the exact request object is reused and the visible retry invokes invitation creation again.
- [x] Run the focused UI test and confirm the current UI fails.
- [x] Implement stable in-memory request reuse and wire the global error action to the original invite action; keep AbortError as an intentional share cancel.
- [x] Run both focused test files and verify they pass.

### Task 2: Server idempotency and database verification

**Files:**
- Create: `supabase/migrations/20261216_community_invite_idempotency.sql`
- Create: `supabase/tests/community_invite_idempotency_setup.sql`
- Create: `supabase/tests/community_invite_idempotency_assertions.sql`
- Modify: `.github/workflows/ci.yml`
- Modify: `docs/supabase-development-setup.md`

**Interfaces:**
- RPC accepts named arguments `target_community`, `request_key`, and `invite_token`; optional `valid_days` and `invite_max_uses` keep current defaults.
- Existing token redemption RPC and hash-only token column remain intact.

- [x] Add PostgreSQL assertions for exact retry, changed token/community conflict, non-manager denial, and redemption.
- [x] Run the SQL fixture through the migration in GitHub CI and verify the new assertions fail against the old server behavior.
- [x] Implement a unique `(created_by, request_key)` key, per-key advisory lock, hash comparison, manager check, and hash-only insert; revoke the legacy random-token RPC from authenticated callers.
- [x] Add the migration after `20261209_community_invites.sql` in development order.
- [x] Serialize invite creation per creator and enforce 10 new invitations per rolling 24 hours while allowing exact retries at the limit.
- [x] Run all CI jobs on the migration head and verify the PostgreSQL assertions pass.

### Task 3: Final review and synchronization

**Files:**
- Review all changed files from Tasks 1–2.

- [x] Run `npm test -- --run` and `npm run build`.
- [x] Check that GitHub Actions passes on the reviewed feature-branch head.
- [x] Synchronize only the reviewed files to PR #12 using the current head as an expected ref; keep the PR draft and do not apply migrations to Supabase.
- [x] Record the verified commit and remaining development-DB acceptance gate in the PR.
