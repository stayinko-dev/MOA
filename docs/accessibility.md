# MOAFANS accessibility

Target: WCAG 2.2 AA for the web app. Ivory-luxury tokens stay; the
muted text token was darkened so small text passes AA on every ground.

## Enforced in code

- Skip link to `#main-content` on every screen (auth, feed, admin).
- Visible focus: 3px espresso-gold outline on `:focus-visible`,
  stronger under `prefers-contrast: more`, `Highlight` in
  forced-colors mode.
- Modal focus trap (`useFocusTrap`): focus moves in on open, Tab
  cycles inside, Escape closes, focus returns to the opener. Applied
  to the email-notice and email-confirmed popups, the report dialog,
  the delete-post confirm and the create sheet.
- Touch targets at least 44px: chips, text buttons, like/back,
  bell, inputs, consent rows, policy links.
- Contrast: `--text` #2b2118, `--text-muted` #6f604c and
  `--accent-dark` #85622a are all ≥ 4.5:1 on ivory, surface and
  accent-soft (locked by `accessibility.test.ts`).
- Text scaling: root font size respects the browser setting,
  `text-size-adjust: 100%`, no fixed heights that clip at 200%,
  modals scroll within the viewport.
- Form errors: `TextField` links hint and error together via
  `aria-describedby`, sets `aria-invalid` only on error, and the
  error itself is `role="alert"`.
- The install banner is a `region`, not a dialog — it never traps
  focus or blocks the form behind it.
- `prefers-reduced-motion` disables animation and smooth scroll.
- Loading skeletons are `aria-hidden`; only the `role="status"`
  label is announced (batch unit 23 recheck).
- `LazyImage` defaults to decorative `alt=""` so a missing alt can
  never read a file name aloud; meaningful images pass real alt.
- `EmptyState` takes a `headingLevel` so its title matches the
  surrounding outline instead of always rendering an `h3`.
- The error boundary moves focus to its heading and offers
  try-again (remount) before the stronger page reload.

- Keyboard shortcuts (batch unit 28): single keys h/e/c/g/m/n/d,
  `/` focuses Explore search, `?` opens the shortcut list (also in
  MY settings). They never fire while typing, with Ctrl/Cmd/Alt,
  on key repeat, or while a dialog is open. Nav and header buttons
  carry `aria-keyshortcuts`.
- Screen-reader labels (batch unit 28): decorative back glyphs
  (`‹`) are `aria-hidden` so the visible label is the accessible
  name; icon-only controls keep explicit `aria-label`s, locked by
  `batch28Tools.test.ts`.
- Touch targets (batch unit 28): chips, bell/message buttons,
  photo remove/tools, star rating, region input, favourite-remove
  and text/back links raised to the 44px floor in the batch-28
  block at the end of `global.css` (visual size unchanged where
  possible; only hit areas grow).

## Manual audit (admin → Operations)

Recorded on the admin device like the smoke check. Before marking
done, check on the live app:

1. Keyboard only: Tab through sign-in, feed, create sheet, report.
2. Screen reader (VoiceOver/TalkBack): labels on icon buttons,
   dialog titles, form errors announced.
3. Text at 200%: no clipped buttons or overlapping nav labels.
4. Touch: chips, like, bell easy to hit one-handed.

Known limits: photo alt text comes from post context only; Shorts
video has no captions yet; native app parity is a later unit.
