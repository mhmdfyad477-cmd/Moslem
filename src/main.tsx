import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    if (import.meta.env.DEV) {
      // Clear any previously installed SW/caches in dev mode so Vite module updates are never stale
      try {
        const hadController = Boolean(navigator.serviceWorker.controller);
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((reg) => reg.unregister()));
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((key) => caches.delete(key)));
        }
        if (hadController && !sessionStorage.getItem('muslim_sw_dev_cleaned')) {
          sessionStorage.setItem('muslim_sw_dev_cleaned', '1');
          window.location.reload();
          return;
        }
      } catch {
        // Ignore cleanup failures
      }
      return;
    }

    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .catch(() => {
        // Service worker registration fallback if unsupported in sandboxed context
      });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
