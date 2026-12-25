# OG share image, icons/splash, dark mode (batch unit 26)

## What shipped

- **OG PNG**: `og-image.png` (1200×630, ivory ground, espresso serif
  MOAFANS + gold dot, Korean tagline) is now the `og:image` /
  `twitter:image` (`summary_large_image`), replacing the SVG icon
  several messengers ignore. Width/height/type meta included.
- **PNG icons**: `icons/icon-192.png`, `icon-512.png`,
  `icon-maskable-512.png` (safe-zone padding, full bleed) lead the
  manifest icon list (SVG kept after), and
  `icons/apple-touch-icon.png` (180) is the apple-touch-icon.
- **How the PNGs ship**: binary files cannot ride the text snapshot
  push, so the images travel as base64 in
  `scripts/generate-share-images.mjs` and are written into `dist`
  during `npm run build` (what GitHub Pages runs), with PNG
  signature + dimension verification. `npm run images:generate`
  regenerates them manually.
- **Dark mode**: token-based (`:root[data-theme='dark']` in
  `src/styles/tokens.css` — deep espresso ground, ivory text, gold
  lifted for contrast). MY settings offers Light / Dark / System;
  the choice is saved on-device (`moa:theme`), applied before first
  paint by an inline script in `index.html` (no flash), follows OS
  changes while on System, and updates the `theme-color` meta.
  Ivory light remains the default for everyone who never chose.
  Hardcoded light surfaces in `global.css` were moved to tokens.
- **Splash check**: web splash comes from the manifest
  (`background_color`/`theme_color` ivory + PNG icons). Native
  (`native/app.json`) icon/splash/adaptive-icon files exist at the
  right sizes (1024 icon/splash, 512 adaptive); their background
  color was aligned from `#F8F5F1` to the ivory token `#f7f3ec`.

## Honest limits

- **Native icon artwork** is still the older asset set; replacing
  the binary PNGs needs a direct commit (snapshot push is text
  only). Sizes/config are correct; artwork refresh is a follow-up.
- **Per-meetup/group share cards** still need prerendering or a
  server; the OG card is site-wide.
- Dark mode covers token-driven surfaces; sample/demo and prototype
  pages keep their light look.
