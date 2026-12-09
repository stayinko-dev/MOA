# MOA 2.0 — Connect. Share. Experience.

## Responsive web app in development

The active web app is the React/Vite project in `src/`. Signed-in users land on React Home, community discovery, member-only rooms/events, Explore, profiles, and Notifications. Admin accounts open the React report review center; older admin tools remain in `public/admin-demo.html` during migration. Run `npm install`, configure `.env.local` from `.env.example`, then start with `npm run dev`. The Expo project in [`native/`](native/README.md) is a separate native-app track. `outputs/index.html` is an older visual reference.

Mobile-first social app concept centered on interest-based posts, meetups, and free challenges.

## Preview

Run the web app locally with `npm run dev` or use the configured development preview. The preview requires a Supabase-authenticated account. Some sample cards and meetup interactions are still browser-local; do not assume every screen is backed by shared data.

## Product scope

- Home: For You, Following, Latest; text, photo, and short-video posts; replies, likes, follows, reposts, saves, reports.
- Explore: one search for posts, meetups, and challenges, filtered by interests.
- Meetups: interest-based groups, public or approval-based joining, group posts, events, RSVP, and members.
- Challenges: free challenges, membership, dated check-ins, progress, and completion badges.
- Activities: notification center for likes, comments, follows, community requests, and event RSVPs; joined groups, events, and challenges remain planned. Profile: interests, followers, and posts.
- English and Korean UI shell.

MOA 2.0 removes the dedicated Shorts feed and the Help Matching and Housing services. Short videos remain a media type within ordinary posts. Paid challenges, payments, realtime rooms/chat, and complex recommendations are deferred.

## Supabase preparation

### Web sign-in

1. Copy `.env.example` to `.env.local` and fill in the Supabase project URL and publishable key for local development.
2. In Supabase Authentication → URL Configuration, set the Site URL to `https://stayinko-dev.github.io/MOA/` and allow that URL as a redirect. Add `http://localhost:5173/` while testing locally.
3. In the GitHub repository, add Actions variables named `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. The Pages workflow passes them into the Vite build.
4. Enable Email in Supabase Auth. For Google, Apple, or Kakao, configure each provider in Supabase and its provider console, including the callback URL Supabase shows.
5. Build and deploy again after setting the Actions variables. Without them, the site shows the sign-in screen in an unavailable state.

The web entry uses Supabase Auth for email signup, email login, OAuth, password reset, session persistence, and logout. The publishable key is designed for browser use; never put the `service_role` key in browser code, Actions variables, or this public repository.

### PWA behavior

The web build includes a web app manifest and registers a scoped service worker in production. On GitHub Pages the app is scoped to `/MOA/`; on a custom domain it is scoped to `/`. The service worker caches the app shell and same-origin static files for a cold offline launch. Supabase data and private media are not cached offline. Use the browser's **Install app** or **Add to Home Screen** action to install it; the browser decides when to show that option.

React screens use the Supabase client for profile edits, posts, photo/video media, likes, comments, saved posts, follow relationships, community discovery/membership/rooms/events, notifications, user reports, and profile block controls with a blocked-member list. The Korean-language React admin console includes report review, original evidence previews, persistent audit history, and post filtering/sorting, media preview, hide/restore, and view counting. Server-side account export and deletion functions are prepared: export returns the caller's account-owned records and expiring signed media links, while deletion requires a fresh sign-in, removes account-owned media, preserves media referenced by safety reports, then deletes the auth user so relational data cascades. The migrations in `supabase/migrations/` are prepared locally but have **not** been applied to the development database. They add grants, RLS policies, hashed invite tokens, capacity-safe RSVP functions, recipient-only notification access, server-captured report snapshots, duplicate and daily report limits, reporter anonymization on account deletion, report and post moderation audit history, daily unique authenticated post views, follow cleanup when a user blocks another member, and a caller-scoped blocked-member directory. Review them before applying to the development database. These flows are not operational until they pass live development RLS validation.

Keep all schema and permission changes in the development Supabase project until they are reviewed and validated. The existing policies are intended to restrict post writes to the owner and reads by visibility; verify them in the dashboard after the pending migrations are approved.

See [the development Supabase setup guide](docs/supabase-development-setup.md) for the prepared migration order, environment-variable boundaries, and cross-account validation checklist. The older `supabase/schema.sql` file is retained as a reference and must not be applied.


