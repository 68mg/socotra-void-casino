import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/index.css';
import { store } from './services/store';
import { forfeitOpenRounds } from './services/wallet';
import { initSession } from './services/session';

// Rounds left open by a previous page load are forfeited (published rule).
forfeitOpenRounds();

// Lightweight client error monitoring, visible to staff in Administration → Overview.
function logError(message: string) {
  store.set((s) => ({ ...s, admin: { ...s.admin, errors: [{ ts: Date.now(), message: message.slice(0, 300) }, ...s.admin.errors].slice(0, 50) } }));
}
window.addEventListener('error', (e) => logError(e.message));
window.addEventListener('unhandledrejection', (e) => logError(String((e.reason as Error)?.message ?? e.reason)));

void initSession();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
