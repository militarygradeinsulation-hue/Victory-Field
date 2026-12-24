import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import * as profileStore from './data/profileStore';
import { ensureSlots, installStorageGuard, startAutoSnapshot } from './data/profileStore';

// Local players: guard storage writes, create the player index (old saves become Player 1), save on hide/close
installStorageGuard();
ensureSlots();
startAutoSnapshot();
if (/[?&]debug\b/.test(window.location.search)) (window as unknown as { __vfProfiles: unknown }).__vfProfiles = profileStore;

// Register global Google Maps Platform auth/quota listener before React mounts
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};
const origError = console.error;
console.error = (...args: unknown[]) => {
  origError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

createRoot(document.getElementById('root')!).render(<App />);
