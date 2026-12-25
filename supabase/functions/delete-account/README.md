# delete-account Edge Function

Deletes the MOAFANS account of whoever the caller's JWT belongs to: storage
objects in the private `moa-media` bucket, report snapshots about the
member's content, and finally the auth user (the database cascades from
`profiles`). See the header comment in `index.ts` for the full order and
what cascades.

## Deploy (project owner)

```bash
supabase login
supabase functions deploy delete-account --project-ref <project-ref>
```

- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected by the
  platform; do not add secrets and never ship the service role key to the
  client.
- Keep JWT verification enabled (the default; do not pass
  `--no-verify-jwt`). The handler also resolves the token itself.
- No database migration is required: the applied core schema already
  cascades every member table from `profiles`, and `profiles` from
  `auth.users`.

Until this function is deployed, the profile screen's delete flow reports
that deletion is unavailable and points members to the contact channel in
the privacy policy; nothing is deleted.

## Test after deploying

Use a throwaway account, never a real member:

1. Sign up, add a profile photo, publish a photo post, comment, like,
   follow someone, RSVP to a meetup.
2. Profile → Delete account → type the username and password → delete.
3. Confirm sign-in with that account fails, the profile/posts are gone,
   and `moa-media` no longer holds objects under the old user id folder
   (Storage → moa-media in the dashboard).
4. Repeat with an OAuth-only account (no password step should appear).
