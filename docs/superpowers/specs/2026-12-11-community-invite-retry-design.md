# Community invite retry design

## Intent

Community hosts should be able to retry invitation-link creation after a timeout without generating multiple usable invites or seeing a misleading “Reload communities” action. The database must continue storing only a SHA-256 token hash; raw invite tokens remain with the requesting browser so a lost response can be retried safely.

## Goals

- A retry of an uncertain invite-create request returns the exact same token.
- Reusing a request key with a different community or token is rejected.
- Token hashes remain the only invitation secrets stored in the public table.
- The UI retries the original invite/share operation and retains the same request data until the server confirms creation.
- Existing invites remain redeemable; no challenge functionality is included.

## Approaches

1. Keep server-generated tokens and retry by creating another invite. Rejected because response loss can leave multiple usable invites and makes recovery ambiguous.
2. Store raw tokens server-side so a retry can retrieve them. Rejected because it weakens the current hash-only token storage model.
3. **Chosen:** generate a cryptographically random token in the client, send it with a stable request UUID, store only its hash plus the request UUID, and return the same client token for an exact retry. A serialized SECURITY DEFINER RPC enforces ownership, request-key matching, and manager authorization. This retains hash-only storage and makes retries deterministic.

## Constraints and non-goals

- Keep the current React/Vite and Supabase architecture; add no dependencies.
- Migration is development-only until reviewed and must not be applied to production.
- Preserve existing invite expiry, max-use, and redemption behavior.
- Limit each creator to 10 newly created invite links in a rolling 24-hour window. Serialize creates per creator so unique request IDs cannot race the limit; exact retries of an existing request remain allowed at the limit.
- Do not persist raw tokens to the database or browser storage.
- A page reload discards an unconfirmed in-memory request; the user can begin a fresh invitation afterward. This does not expose a token or create a second invite on an in-session retry.

## Acceptance

- UI tests prove a timed-out request can be retried with the same request UUID and token, and that the retry button repeats the invite action.
- PostgreSQL tests prove exact retries return the same token (including at the daily limit), changed payloads with a reused key are rejected, non-managers cannot create invites, the 10-per-day limit is enforced, and successful tokens remain redeemable through the existing function.
- The development setup document lists the migration after the existing invite schema migration.
