# MOA 2.0 — Connect. Share. Experience.

## Native app in development

The active rebuild is an Expo / React Native app for iOS and Android in [`native/`](native/README.md). Start it from that folder with `npm install` followed by `npm start`. The static prototype at `outputs/index.html` remains available for reference; it is not the native app.

Mobile-first social app concept centered on interest-based posts, meetups, and free challenges.

## Preview

Open [`outputs/index.html`](outputs/index.html) in a browser. It is a front-end prototype with sample content and browser-local interactions. Accounts, shared posts, media storage, private group access, and notifications are **not connected** to Supabase yet. Do not treat preview interactions as persisted multi-user data.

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

The public web entry now uses Supabase Auth for email signup, email login, OAuth, password reset, session persistence, and logout. The publishable key is designed for browser use; never put the `service_role` key in browser code, Actions variables, or this public repository.

This is an authentication connection only. Posts, likes, comments, profile edits, and media in the interactive HTML prototype are still browser-local and are not synchronized to Supabase or across devices. The existing SQL schema has not been applied to or verified against the user's project. Connect and validate those features separately, including RLS, before treating the app as a multi-user cloud service.

The schema includes initial RLS policies and a private `moa-media` bucket. It has not been applied to or verified against the user's Supabase project. Review and migrate it in a development project first; application logic still needs to be wired to these tables.

