import type { RootOptions } from 'react-dom/client';

// React DOM's default onCaughtError writes the full Error object to console.error.
// Render failures may include user-provided text, so the app keeps caught details private.
export const appRootOptions: RootOptions = {
  onCaughtError: () => undefined,
};
