# App runtime recovery design

## Intent

Prevent a React render failure, including a rejected lazy-loaded screen, from leaving MOA as a blank page. Users need a clear explanation and a direct way to reload the app; the error screen must not claim that a preceding save succeeded or failed when its status is unknown.

## Goals and non-goals

- Catch render and lazy-import errors above the locale and authentication providers.
- Show a branded, accessible fallback with a reload action and plain-language uncertainty guidance.
- Keep product state, authentication, routing, and data untouched by the fallback itself.
- Do not add a telemetry service or log user content, auth tokens, or stack traces.
- Override React DOM's `onCaughtError` default at the root so caught exceptions are not printed with user content to the browser console.
- This boundary does not catch rejected event-handler promises, network errors already handled by screens, or server-side failures.

## Approaches

1. Add a `try/catch` around individual lazy screens. Rejected because it duplicates handling across every screen and misses provider/render failures.
2. Add one top-level React error boundary around the app. Chosen because it covers lazy screens and provider render failures with one tested recovery surface.
3. Add a remote error reporting SDK. Deferred because there is no approved operations provider or privacy review, and it is unnecessary for the blank-screen recovery behavior.

## Behavior

- On a descendant render error, replace the app with a semantic alert screen headed “We hit a snag”.
- Explain that the screen could not be displayed and ask the user to check whether a recent action completed before submitting it again.
- The primary “Reload MOA” action reloads the current page, allowing service-worker update checks to run as normal.
- The fallback is English-first, responsive, keyboard accessible, and styled with existing MOA design tokens.
- Declare `lang="en"` on the fallback because the app can be in Korean when a rendering error occurs; meet 4.5:1 normal-text contrast against the card surface.
- Keep the error boundary state until reload; do not attempt an automatic retry loop.

## Verification

- A component test forces a child render error, verifies the accessible fallback copy and reload action, and confirms the reload callback runs.
- The existing app entry, complete web test suite, TypeScript check, and production build must pass.
