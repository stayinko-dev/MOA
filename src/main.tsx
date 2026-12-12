import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { appRootOptions } from './lib/runtime/appRootOptions';
import './styles/global.css';
import './styles/shorts.css';

createRoot(document.getElementById('root')!, appRootOptions).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    let hasControlledPage = Boolean(navigator.serviceWorker.controller);
    let isReloadingForUpdate = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hasControlledPage && !isReloadingForUpdate) {
        isReloadingForUpdate = true;
        window.location.reload();
        return;
      }

      hasControlledPage = true;
    });

    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, {
      scope: import.meta.env.BASE_URL,
      updateViaCache: 'none',
    }).then((registration) => {
      let lastUpdateCheck = 0;
      const checkForUpdate = () => {
        if (document.visibilityState !== 'visible' || Date.now() - lastUpdateCheck < 60_000) return;
        lastUpdateCheck = Date.now();
        void registration.update().catch((error: unknown) => {
          console.warn('MOA could not check for an app update.', error);
        });
      };

      checkForUpdate();
      document.addEventListener('visibilitychange', checkForUpdate);
      window.addEventListener('focus', checkForUpdate);
    }).catch((error: unknown) => {
      console.warn('MOA could not register its offline app shell.', error);
    });
  }, { once: true });
}
