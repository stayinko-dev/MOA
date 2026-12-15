import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/global.css';
import { installGlobalErrorHandlers } from './features/ops/errorReporting';
import { recordPerformanceSnapshot } from './features/ops/performance';
import { initTheme } from './lib/theme';
import { initDisplay } from './lib/display';

installGlobalErrorHandlers();
initTheme();
initDisplay();

// Remember this device's load timing for the admin operations
// panel. Deferred until after load so measuring never slows the
// first screen; nothing leaves the device.
window.addEventListener('load', () => {
  window.setTimeout(recordPerformanceSnapshot, 0);
});

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// PWA: cache the app shell for install/offline. Production only, so local
// development never serves stale code. The worker never caches Supabase
// API/auth traffic (see public/sw.js).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      /* Install is an enhancement; the site works without it. */
    });
  });
}
