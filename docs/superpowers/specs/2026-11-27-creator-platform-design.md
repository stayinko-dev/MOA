# MOA Creator Platform — Product and Technical Design

Date: 2026-11-27
Status: Draft for user approval

## Intent

Reorient MOA from the current interest-meetup and free-challenge prototype into a creator discovery and monetization platform. Users should be able to discover creators, understand what is free or paid before opening content, subscribe to a creator or buy one item, support creators with tips, and manage the content and subscriptions they have access to.

The product should retain MOA's social DNA (profiles, posts, comments, follows, notifications, and messages) while making creator-to-fan relationships and paid content the primary journey. English-first and mobile-first are the defaults, with tablet and desktop layouts supported. **Launch-market assumption: U.S.-first, global-ready**, based on the user's earlier U.S.-launch and English UI preference. Confirm the actual market before live payments.

The user confirmed that adult and age-restricted creator content should be allowed. Product design therefore includes content ratings, age-gated discovery and detail views, and protected media access. Exact eligible content categories, age-verification method, and required legal/operations policy remain to be decided before launch.

## Goals

- Establish a consistent brand palette, type scale, spacing, iconography, and responsive layout.
- Make the Home feed, story strip, post cards, header, sidebar, and mobile navigation feel like one product.
- Let users browse creator categories, search creators, view popular creators, and open full creator profiles.
- Show creator subscription tiers, benefits, free previews, and locked content clearly.
- Support authoring text/photo/video posts and setting each item to free or paid.
- Present subscription, one-time purchase, and tip flows with clear status and receipts once a payment provider is selected.
- Provide creator/fan messages, comments, notifications, and a saved-content library.
- Build authentication, database, API, moderation/admin, entitlements, and privacy controls into a real-service foundation.

## Non-goals for the first implementation pass

- Do not charge, store card details, claim settlement, or simulate a successful real transaction before a provider and region are chosen.
- Do not expose a paid post merely because the client hides or blurs its media. The backend must authorize the content and media URL.
- Do not invent commission, tax, refund, payout, age, or creator eligibility policies. Keep such values configurable and mark unsettled policy as pending.
- Do not discard social features that still support creator discovery and fan relationships.
- Do not migrate or overwrite production Supabase data without a verified backup and explicit migration review.

## Current project and constraints

- The active preview is `outputs/index.html`, a single-file HTML/CSS/JS prototype with browser-local sample state.
- `supabase/schema.sql` is an un-applied MOA 2.0 draft, not verified against the user's current Supabase project.
- There is no confirmed payment provider, deployment secret configuration, server API, or production data migration in the workspace.
- The codebase is currently static; introducing a front-end framework or build pipeline is a separate decision and is not assumed in this design.
- `work/backups/moafans-pre-moa2.html` is a local copy of the prior prototype.

## Decisions recorded and implementation calls

- User selected the staged hybrid approach: creator UX first, service foundations next, live payments after provider and launch policies are selected.
- Adult and age-restricted content is allowed. The design assumes an 18+ access gate and protected media; exact category definitions and verification vendor are deferred until U.S. launch policy review.
- U.S.-first with global-ready structure is the working launch assumption, based on the user's earlier U.S.-first direction. No currency, fee, tax, or payout values are assumed.
- Use the existing MOA Supabase project as the intended development candidate, but inspect it read-only and back it up before any database change. The user has not yet completed dashboard sign-in, so this inspection remains outstanding.
- Keep the existing HTML/CSS/JavaScript stack for the first UX increment and refactor into reusable components/files only as needed. Do not introduce a framework or build pipeline without evidence the current stack blocks the staged implementation.
- Keep checkout and settlement disabled until provider, merchant model, age/content requirements, fees, refund/cancellation, payout, and tax rules are confirmed.

## Approaches considered

1. **Visual demo only.** Build all screens with local sample state. Fast, but it would leave auth and access control as a façade and would not reach the user's stated service-operating goal.
2. **Full production commerce immediately.** Implement auth, creator content, checkout, payouts, refunds, and admin at once. This is blocked by missing provider/market/policy decisions and carries avoidable migration and financial risk.
3. **Staged hybrid (selected).** First build the responsive creator/fan product experience and demonstrate non-financial interactions. In parallel, design and connect Supabase auth/data/API foundations with server-enforced entitlements. Add real checkout and settlement only after provider, launch market, fees, and payout rules are selected. This preserves visible progress while keeping payment claims truthful and access secure.

## Product structure and flows

### Navigation

- **Home:** Stories/creator updates, feed filters (For You/Following/Latest), regular posts, creator recommendations, and clear free/paid badges.
- **Explore:** Search creators and content; browse categories; show a curated popular-creators module and category results.
- **Create:** Post composer, media selection, content visibility (Free or Paid), price/offer selector when supported, and preview-before-publish.
- **Messages:** Inbox and one-to-one creator/fan conversations, unread state, report/block actions, and clear empty/loading/error states.
- **Notifications:** Likes, comments, follows, purchases/subscription status events, and creator announcements.
- **Library:** Saved free posts and unlocked purchases/subscriptions, grouped by creator and access status.
- **Profile:** Viewer profile and a separate creator-facing profile editor/dashboard, including social stats and creator offerings.

Use a five-item mobile bar with Home, Explore, Create, Inbox, Profile. Notifications and Library are reachable from the header/profile. Desktop uses a sticky header and left navigation, with a constrained central feed and optional discovery sidebar. Tablet collapses the sidebar and keeps feed/content cards readable. Navigation labels and controls must not rely on icons alone.

### Creator discovery and profile

- Categories are data-driven and searchable; do not hard-code sample creators as real users.
- Search returns creators and public content. The popular module is visibly curated/sample until a real ranking source is implemented.
- Creator detail contains avatar/cover, name/handle, bio, category, follower metrics, follow action, subscription tiers, free previews, and locked post cards.
- The page explains what a tier unlocks and its billing interval. Do not imply a price/interval is active until backed by a configured offer.

### Content creation and access

- Post supports text, up to five images or one video, caption, topic/category, and Free/Paid visibility.
- Paid content has an explicit preview and offer reference; the full asset is fetched only after backend entitlement succeeds.
- Content detail includes media, creator, comments, unlock CTA, purchase/subscription status, and a clear unavailable state.
- Creator edit/delete is author-only. Media storage paths are private by default and issued through authorized access.

### Monetization screens

- Creator setup: tier title, benefits, price, interval, offer status, and preview. Initial tier/price values are sample-only.
- Fan offers: subscribe, one-time unlock, and tip. These remain disabled/demo-labelled until the payment provider is configured.
- Account billing: active/cancelled subscriptions, purchase history, receipts/status, and cancellation entry point.
- Creator earnings: gross/pending/available amounts, fees, refunds, and payout state sourced only from provider/webhook-backed records. No invented balances.
- Payment events are idempotent and verified server-side. The browser never writes entitlements or marks a payment successful.

### Communication and safety

- Messages: private inbox/thread, delivered/read state if supported, block/report, and notification preferences.
- Comments: threaded or flat replies (initial call: flat replies with one level of response for scope), edit/delete own comment, report, and creator moderation.
- Notifications: read/unread state and deep links to the related post, message, creator, or billing record.
- Library: saved posts versus purchased/unlocked content are distinct lists with clear access rules.
- Admin: role-protected review queues for reports, users, creators, posts, and payment disputes/status; audited actions and least-privilege access.
- Age-restricted content: 18+ labels, safe default previews, age-gated full media, and moderation review. The backend must verify age authorization and content entitlement before issuing private media access; a client-side blur or profile toggle is not enforcement.

## Data and service design

Keep the existing MOA Supabase project as the intended development candidate, per the user's preference, but inspect it read-only before proposing migrations. The dashboard currently requires sign-in, so the project ID, current tables, policies, and existing-data status have **not** been inspected. No Supabase data or settings were changed. Add normalized entities for creator profiles, categories, posts/media/access mode, subscription tiers, provider products/prices, subscriptions, one-time purchases, tips, entitlement grants, age authorization/consent records as appropriate, messages/conversations, saved items, reports/blocks, webhook events, payout ledger, and admin audit records. Use UUIDs and UTC timestamps; render local time in the app.

RLS protects user-owned profile edits, posts, messages, saved items, and reports. Paid assets and entitlement checks require a trusted server/API or Edge Function; never authorize solely from client state. Webhook signatures, event-idempotency, secret handling, refund/cancellation state transitions, rate limits, and audit logging are launch requirements. Database migrations must be incremental and tested on a separate development project before production.

## Responsive design system

- Retain MOA wordmark but refine the current green/ivory palette into named tokens for background, surface, text, muted text, border, accent, success, warning, and paywall states.
- Define type roles for display, section heading, body, metadata, and action; keep readable line length and 4.5:1 minimum text contrast.
- Use shared button, creator avatar, category chip, post card, creator card, tier card, paywall/preview, dialog/drawer, toast, skeleton, and empty/error state components.
- Mobile first: safe-area-aware sticky header/bottom navigation, minimum 44px controls, composer/dialog as bottom sheet, responsive media crop, and keyboard-safe forms.
- Tablet: two-column content/discovery when space allows. Desktop: sticky sidebar + feed + discovery/creator context. Avoid stretched phone cards.
- Motion is purposeful and reduced under `prefers-reduced-motion`; avoid decorative effects that impair content or accessibility.

## Delivery phases

1. **Design system and main screens:** tokens, responsive shell, home/story/feed/post card, header/sidebar/mobile navigation.
2. **Creator discovery and profiles:** categories, search/popular creators, creator detail, tier benefits, free previews.
3. **Content system:** composer, image/video selection, visibility settings, content detail, locked preview/unlock states.
4. **Monetization foundation:** tier/offer schema and UI for subscription, single purchase, tips, transaction history, subscription management. Provider-specific checkout and settlement wait for the launch decisions below.
5. **Communication:** messages, comments, notifications, library, report/block surfaces.
6. **Service operation:** Supabase auth/data/API integration, RLS and protected media, webhooks/payment connection, admin and operations tools, moderation and launch verification.

The staged approach means visual/content work can proceed first, while authentication and schema are connected before any private or paid feature is treated as real. Payment implementation is the final dependent step, not a clickable fake success flow.

## Decisions still needed before implementation expands beyond the visual prototype

- **Builder assumption from conversation:** launch U.S.-first, English UI; later international expansion. This sets only initial product configuration, not legal, tax, or payout policy.
- Adult and age-restricted content is allowed. Before implementing age-sensitive gates, define allowed categories and choose an age-verification/compliance approach for the launch market.
- Select payment provider and permitted merchant/payout model before enabling checkout or creator settlement.
- Confirm creator revenue-share/fees, refund and cancellation policy, payout timing/minimum, and tax responsibility before surfacing real earnings.
- Confirm the active Supabase project and inspect its schema/data before connecting or migrating. The dashboard is currently at sign-in, so this read-only inspection remains outstanding.

## Acceptance criteria for the first approved build increment

- Home/discovery/profile/composer layouts adapt cleanly from phone to desktop.
- Search and category selection produce coherent creator/post results from marked sample data.
- Creator profile differentiates free previews from locked posts; a locked post cannot expose its full asset.
- Composer supports text, images/video, and free/paid selection in sample mode with validation.
- Tier, subscription, unlock, tip, billing, and earnings screens explain their demo/unconfigured state and never report a real transaction as complete.
- Messages, notifications, and library have navigable list/detail and empty/loading/error states.
- Supabase data operations use authenticated identity; private content and media access are denied without server-verified entitlement.
- No production migration, real charge, payout, or secret exposure occurs as part of the initial UI pass.
