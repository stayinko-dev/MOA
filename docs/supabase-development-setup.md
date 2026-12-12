# Supabase development setup

Use the MOA **development** project only. Production must not be linked while reviewing or applying these migrations.

## Current state

- No database migrations have been applied from this workspace.
- The most recent CLI project-list check stopped before accessing any project because `SUPABASE_ACCESS_TOKEN` is not configured (`AccessTokenRequiredError`). In the user's terminal, run `npx supabase login` and complete the CLI's interactive authentication; never paste the access token into chat. This does not apply or change any migration.
- The current schema starts with `supabase/migrations/20261208_moa_mvp_core.sql`.
- `supabase/functions/delete-account/index.ts` contains the server-side account deletion function. It refuses deletion until the report-retention migration is present, requires a sign-in within 15 minutes, and preserves media referenced by moderation evidence.
- `supabase/functions/export-account/index.ts` returns the caller's account-owned records and signed media links that expire after 24 hours. It requires a sign-in within 15 minutes and excludes full report snapshots to avoid exposing other members' data.
- The SQL files are not yet wired to the Supabase CLI migration tracker. Review and apply each file in the Supabase Dashboard SQL Editor, in filename order, after confirming the project ref is the development ref.
- Keep Supabase's `private` schema out of the Data API exposed-schema list. The block-check helper is granted only so RLS policies can evaluate both sides of a block; exposing that schema would turn it into an RPC surface.
- `.env.local` is intentionally not committed. Configure `VITE_SUPABASE_URL` and the public `VITE_SUPABASE_PUBLISHABLE_KEY` locally (the client also accepts the legacy `VITE_SUPABASE_ANON_KEY`). Never put a service-role key in browser code or a public repository. Anonymous access to account tables should remain denied; validate feature access after signing in with authenticated test users.

## Migration order

The challenge prototype is excluded from the current commercial scope. Do not apply `20261211_challenges.sql` or deploy challenge-related code.

1. `20261208_moa_mvp_core.sql`
2. `20261208_moa_mvp_storage.sql`
3. `20261209_communities_authenticated_grants.sql`
4. `20261209_community_invites.sql`
5. `20261209_community_membership_policies.sql`
6. `20261209_community_rooms_events.sql`
7. `20261209_follow_relationships_authenticated.sql`
8. `20261209_member_block_controls.sql`
9. `20261209_moderation_reports.sql`
10. `20261209_notifications.sql`
11. `20261209_post_interactions_authenticated_grants.sql`
12. `20261209_posts_authenticated_grants.sql`
13. `20261209_profiles_authenticated_grants.sql`
14. `20261210_admin_content_tools.sql`
15. `20261212_reported_media_retention.sql`
16. `20261213_reported_media_owner_index.sql`
17. `20261214_report_submission_idempotency.sql`
18. `20261215_user_write_rate_limits.sql`
19. `20261216_community_invite_idempotency.sql`

Before running each file, check the SQL editor's project indicator and compare its project ref with the development project. Stop if the ref is unclear. Review SQL errors after each file; do not rerun a partially completed file until its effects have been inspected.

## After applying in development

- Verify tables, RLS policies, and storage policies exist; confirm all user-owned table policies bind writes to `auth.uid()`.
- Sign in as two ordinary users and one admin. Check private/follower/public profiles, posts, media, follows, blocks, comments, reports, admin snapshots, community membership, notifications, and RSVP capacity using both allowed and denied cases.
- Confirm blocked-member listing returns only the requesting member's own blocked accounts. Confirm report snapshots are immutable and admin media URLs only resolve for reported content.
- After migration 18 passes the PostgreSQL CI fixture, apply it to the development project only. Confirm the tested per-user server limits: 20 posts/hour, 60 comments/hour, 30 community posts/hour, 5 communities/day, and 10 events/day. Retry submissions with the same row ID must remain idempotent, forged owner IDs must be rejected, client timestamps must not backdate a write, and deleting content must not clear the private rate-limit event ledger. The ledger prunes events older than one day during later writes and cascades on account deletion. Production remains unchanged.
- Migration 19 also limits a creator to 10 new community invitation links per rolling 24 hours. An exact retry of a previously accepted request remains valid at the cap; the per-creator database lock prevents concurrent unique request IDs from exceeding it. Confirm the PostgreSQL fixture passes before applying migration 19 in development.
- Confirm both sides of a block lose profile access even when a legacy active follow row exists; blocking must remove both follow directions and prevent new follows.
- Confirm report-referenced media remains available as moderation evidence after the source post/profile/community is deleted, and the owner cannot delete evidence media through another permissive storage policy.
- Verify post deletion with a Storage timeout after the post row is deleted: the browser must retain the owner-scoped cleanup paths for retry, ordinary media must eventually be removed, and report-referenced evidence must remain intact.
- As an admin, update a report status and confirm the before/after event appears in `admin_audit_logs`; as a regular user, confirm that table returns no rows and report status cannot be changed.
- As an admin, filter and sort posts, preview their text and signed media, hide and restore a post, and confirm the event is written to `admin_audit_logs`. As a regular user, confirm hidden posts are not returned. Verify feed views increment at most once per viewer per UTC day.
- Deploy `manage-member` only to development. As an admin, list a member, suspend and restore the test account, and confirm both changes appear in `admin_audit_logs`. Confirm a regular account is denied, admin accounts cannot be suspended, and the test account cannot sign in while suspended.
- As an admin, filter and sort posts, preview their text and signed media, hide and restore a post, and confirm the event is written to `admin_audit_logs`. As a regular user, confirm hidden posts are not returned. Verify feed views increment at most once per viewer per UTC day.
- Deploy `delete-account` and `export-account` to the development project only after the checks above pass: `supabase functions deploy delete-account --project-ref <DEVELOPMENT_PROJECT_REF>` and `supabase functions deploy export-account --project-ref <DEVELOPMENT_PROJECT_REF>`. The service-role secret must remain in the Edge Function environment and must never be added to `.env.local` or browser code.
- Record the migration filenames, SQL editor result, project ref, and test account roles in the release checklist. Never copy test data to production.

The React report/block screens are present, but those two features are not live until these development database steps and cross-account checks pass.


