# PWA, share meta, robots/sitemap (batch unit 25)

## What shipped

- **Offline**: the service worker (`public/sw.js`, cache `moa-shell-v4`)
  is network-first for navigations, refreshes the cached app shell on
  every successful load, and offline serves that shell before the
  offline page. Supabase API/auth traffic is still never cached.
  In-app, `OfflineBanner` shows a persistent notice while offline and
  a brief "back online" confirmation; `public/offline.html` reloads
  itself when the connection returns.
- **Install guidance**: "Not now" silences the install prompt for 30
  days, then it may offer once more (`shouldShowInstall` in
  `src/features/batch/batch25Tools.ts`). The legacy dismissal flag is
  respected, and `appinstalled` hides the prompt immediately.
- **Share meta**: `index.html` carries canonical, hreflang (ko/en),
  Open Graph, Twitter card, robots meta and WebSite JSON-LD, all
  pointing at the canonical live URL.
- **robots/sitemap**: `public/robots.txt` and `public/sitemap.xml`
  list only the public pages (home, terms, privacy, community
  policy). Member content is behind sign-in and never listed;
  prototype/demo/offline pages are disallowed. The admin smoke check
  and `npm run smoke` now verify both files plus the home share-meta
  markers.

## Honest limits (follow-ups, not done here)

- **robots.txt on a project site**: crawlers read `robots.txt` from
  the domain root (`stayinko-dev.github.io/robots.txt`), which this
  repo does not control. `/MOA/robots.txt` is advisory until MOAFANS
  moves to its own domain. The sitemap URL can still be submitted
  directly in Google Search Console / Naver Search Advisor.
- **og:image is an SVG icon**: several messengers (KakaoTalk
  included) ignore SVG share images. A 1200×630 PNG share image with
  the ivory-luxury look is the follow-up; swap the `og:image` /
  `twitter:image` URLs in `index.html` when it exists.
- **SPA indexing**: only the first screen and policy pages are
  crawlable HTML. Per-meetup/group share cards would need
  prerendering or a server, which GitHub Pages cannot do.
