# MOAFANS social & growth unit (P2) — scope and analysis

Implemented in this unit: 1:1 messages (conversation list, chat thread,
read receipts, block enforcement), community group chat, friend and
community invite links with referral recording, rule-based achievements
on profiles, interest-overlap recommendations, message reports in the
existing admin queue, and conversation/message/referral counts in the
admin dashboard.

Schema: `supabase/migrations/20261214_social_growth_unit.sql`
(idempotent, **not applied** — apply manually in the Supabase SQL editor
after review, like the previous units). Until it is applied, Messages
and invites show a "being prepared" notice; achievements and
recommendations read existing tables and work either way.

## How the pieces connect

- **Messages** follow the Instagram DM pattern: header entry point with
  an unread badge, conversation list with previews, thread with read
  receipts ("Read" on my last message once the other side's
  `last_read_at` passes it). Group chat follows the Facebook group
  pattern: one shared thread per community, opened from the meetup
  detail by active members; participant rows sync from membership.
- **Blocking** is enforced in the database, not just the UI: the
  direct-conversation RPC refuses blocked pairs, and the messages
  insert policy refuses sends when a block exists in either direction
  (direct) or when the sender is no longer an active member (group).
  Suspended members cannot send when the admin safety unit is applied.
  A rate limit (30 messages / 10 min) mirrors the post/comment guards.
- **Reports**: a message report is a normal `reports` row
  (`target_type = 'message'`) with the body in `content_snapshot`, so
  the existing admin queue, author suspension, and audit log apply.
  Admins can delete a reported message from the report detail.
- **Invites/referrals**: each member gets a stable 8-character code.
  Links are `?invite=CODE` (friend) or `?invite=CODE&community=ID`
  (community). The code is captured to local storage on landing,
  survives signup + email confirmation, and is claimed after sign-in:
  one `referrals` row per member, plus joining the invited community
  under its existing join policy (open → active, approval → pending).
  Invite-only (`join_policy = 'invite'`) communities are not bypassed
  by a link; that needs a token table with expiry/revocation and is a
  deliberate follow-up, not silently implied.
- **Achievements** are rules over real counts (posts, followers,
  communities, RSVPs, challenge badges, invited friends). No points
  table; nothing to farm or backfill. Referral counts are only shown
  on my own profile because they are not public data.
- **Recommendations** are transparent rules: public members sharing my
  declared interests (same city breaks ties), public communities in my
  interest topics I have not joined. The UI says exactly that.

## Deliberately not built (and what each would actually take)

### Auto-translation
Needs a translation provider (e.g. DeepL/Google/Azure) with per-character
billing, an Edge Function to hold the API key, a translations cache
table keyed by (content, target language) so each post/message is paid
for once, language detection, and a "show original / translated" UI on
posts, comments, and messages. Cost scales with content volume and
cache misses; at MOAFANS's current size the fixed integration + key
management is the real cost, not the per-character price. Privacy:
message bodies would leave Supabase to a third party, which needs a
policy decision and disclosure. Recommendation: wait until there is
real cross-language traffic to justify it; the EN/KO UI already covers
the interface.

### AI matching / recommendations
Needs behavioural signals MOAFANS does not collect (views, dwell, message
graph), an embedding or ranking pipeline, offline evaluation, and
ongoing cost per recommendation refresh — plus a privacy story for
profiling members. With the current member count, interest-overlap
rules are more accurate than a cold-start model and are explainable.
Recommendation: keep rules until there are enough members that
overlap lists get long; then rank within the rule set before adding
any model.

### Activity analytics (admin)
The dashboard now counts conversations, messages, and referrals from
real tables. Time-series analytics (DAU/WAU, retention cohorts,
funnel from invite → signup → first post) need an events table with a
retention/privacy decision, daily aggregation (pg_cron or an Edge
Function), and chart UI. Writing events for every action also changes
the privacy posture of the app. Recommendation: decide the 3–5
questions analytics must answer first; instrument only those events.

### Push notifications for messages
In-app unread badges exist. Real push needs a service worker push
subscription table, VAPID keys, an Edge Function sender, and per-user
opt-in handling (the notification preferences unit already models
categories). Separate unit; the message tables here do not block it.

### Admin reading of message bodies
The migration grants admins a select policy on `conversations` /
`messages` / `referrals` so dashboard counts are exact, following the
pattern of the earlier units. Reported content is reviewed through
report snapshots. If that is too broad, replace those policies with a
security-definer count function and drop admin select; the client only
needs the counts. This is a product/privacy decision to make before
applying, and it is called out in the migration header.

## Known limits in this unit

- No realtime subscription: the thread reloads after sending and when
  reopened; the list refreshes on entry. Supabase Realtime on
  `messages` is the natural next step and needs no schema change.
- No message editing, reactions, media, or typing indicators.
- Conversation list previews/unread counts are computed from the most
  recent 500 messages across my conversations; very heavy users would
  need a per-conversation aggregate (or the `last_message_at` +
  a stored preview column) later.
- Achievements for another member only count what RLS lets me see, so
  they can under-report; they are never over-reported.
