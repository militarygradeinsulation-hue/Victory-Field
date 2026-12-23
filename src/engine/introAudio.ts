const DB_NAME = 'vf-intro-audio-db';
const STORE_NAME = 'tracks';
const TRACK_KEY = 'intro-theme';
export const DEFAULT_INTRO_AUDIO_URL = '/assets/music/victory_field_intro.mp3';
export const FALLBACK_INTRO_AUDIO_URL = '/assets/music/stars_stripes.mp3';

export interface IntroAudioSource {
  url: string;
  label: string;
  isObjectUrl: boolean;
  source: 'bundled' | 'custom';
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveCustomIntroAudio(file: File): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ blob: file, name: file.name, forDefault: DEFAULT_INTRO_AUDIO_URL }, TRACK_KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function clearCustomIntroAudio(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(TRACK_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function loadCustomIntroAudio(): Promise<IntroAudioSource | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(TRACK_KEY);
      req.onsuccess = () => {
        const entry = req.result as { blob?: Blob; name?: string; forDefault?: string } | undefined;
        if (entry?.blob instanceof Blob && entry.blob.size > 0 && entry.forDefault === DEFAULT_INTRO_AUDIO_URL) {
          resolve({
            url: URL.createObjectURL(entry.blob),
            label: entry.name || 'Custom Intro Theme',
            isObjectUrl: true,
            source: 'custom',
          });
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function hasAudioFile(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    if (!res.ok) return false;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    // Vite SPA serves index.html with 200 OK when the file does not exist.
    return ct.startsWith('audio/') || ct === 'video/mp4' || ct === 'application/octet-stream';
  } catch {
    return false;
  }
}

export async function resolveIntroAudioSource(): Promise<IntroAudioSource | null> {
  const custom = await loadCustomIntroAudio();
  if (custom) return custom;
  if (await hasAudioFile(DEFAULT_INTRO_AUDIO_URL)) {
    return {
      url: DEFAULT_INTRO_AUDIO_URL,
      label: 'Victory Field Intro Theme',
      isObjectUrl: false,
      source: 'bundled',
    };
  }
  if (await hasAudioFile(FALLBACK_INTRO_AUDIO_URL)) {
    return {
      url: FALLBACK_INTRO_AUDIO_URL,
      label: 'Opening Anthem',
      isObjectUrl: false,
      source: 'bundled',
    };
  }
  return null;
}

export function fadeOutAndStopAudio(audio: HTMLAudioElement, durationMs = 550): void {
  const startVol = audio.volume;
  if (audio.paused || startVol <= 0.01 || durationMs <= 0) {
    audio.pause();
    audio.currentTime = 0;
    return;
  }
  const startTime = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, Math.max(0, (now - startTime) / durationMs));
    audio.volume = Math.max(0, Math.min(1, startVol * (1 - t)));
    if (t < 1 && !audio.paused) {
      window.requestAnimationFrame(step);
    } else {
      audio.pause();
      audio.currentTime = 0;
      audio.volume = Math.max(0, Math.min(1, startVol));
    }
  };
  window.requestAnimationFrame(step);
}
