import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import { persistence } from './app/persistence';
import { App } from './ui/App';

void persistence;
registerSW({ immediate: true });

// Toolbar for /design review: dev server only, and hidden from Playwright so tests and screenshots stay clean.
const Agentation =
  import.meta.env.DEV && !navigator.webdriver
    ? lazy(() => import('agentation').then((m) => ({ default: m.Agentation })))
    : null;

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
createRoot(root).render(
  <StrictMode>
    <App />
    {Agentation && (
      <Suspense fallback={null}>
        <Agentation />
      </Suspense>
    )}
  </StrictMode>,
);
