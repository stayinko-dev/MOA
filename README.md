# MOA 2.0 — Connect. Share. Experience.

## Responsive web app in development

The active web app is the React/Vite project in `src/`. Signed-in users land on the React Home feed; community discovery and membership are now React screens. Community rooms/events and older screens remain in `public/moa-prototype.html` during migration. Run `npm install`, configure `.env.local` from `.env.example`, then start with `npm run dev`. The Expo project in [`native/`](native/README.md) is a separate native-app track. `outputs/index.html` is an older visual reference.

Mobile-first social app concept centered on interest-based posts, meetups, and free challenges.

## Preview

Run the web app locally with `npm run dev` or use the configured development preview. The preview requires a Supabase-authenticated account. Some sample cards and meetup interactions are still browser-local; do not assume every screen is backed by shared data.

## Product scope

- Home: For You, Following, Latest; text, photo, and short-video posts; replies, likes, follows, reposts, saves, reports.
- Explore: one search for posts, meetups, and challenges, filtered by interests.
- Meetups: interest-based groups, public or approval-based joining, group posts, events, RSVP, and members.
- Challenges: free challenges, membership, dated check-ins, progress, and completion badges.
- Activities: joined groups, events, and challenges. Profile: interests, followers, and posts.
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

React screens use the Supabase client for profile edits, posts, photo/video media, likes, comments, saved posts, follow relationships, and community discovery/membership. The migrations `20261209_posts_authenticated_grants.sql`, `20261209_post_interactions_authenticated_grants.sql`, `20261209_follow_relationships_authenticated.sql`, `20261209_communities_authenticated_grants.sql`, `20261209_community_membership_policies.sql`, and `20261209_community_invites.sql` are prepared under `supabase/migrations/` but have **not** been applied. The follow migration changes the insert policy; invite links use hashed tokens and restricted RPCs. Review these files before applying to the development database. The post and community permissions need development setup and live RLS validation before those flows can be considered operational.

Keep all schema and permission changes in the development Supabase project until they are reviewed and validated. The existing policies are intended to restrict post writes to the owner and reads by visibility; verify them in the dashboard after the pending migrations are approved.

