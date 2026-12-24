/**
 * Local save slots: several people can play on one device, each with their own progress.
 *
 * How it works: the active player's data lives in the game's normal keys (vf-*, victory-field-*),
 * so every system keeps reading and writing as before. Every player's data is also kept under
 * `vfp:<profileId>:<key>`. Switching copies the active player into their namespace, clears the
 * working keys, copies the next player in, and reloads the page, so nothing leaks between players.
 */

export interface SaveSlot {
  id: string;
  name: string;
  color: string;
  createdAt: number;
  lastPlayed: number;
}

interface SlotIndex {
  version: 1;
  active: string;
  slots: SaveSlot[];
}

export const SLOT_COLORS = ['#b51e2e', '#1d4ed8', '#059669', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#4b5563'];
export const INDEX_KEY = 'vf-profiles';
const NS = 'vfp:';
/** Device settings, not player data. */
const DEVICE_KEYS = new Set([INDEX_KEY, 'vf-gfx-low', 'vf-storage-probe']);
export const EXPORT_FORMAT = 'victory-field-player';

export function isPlayerKey(k: string) {
  return (k.startsWith('vf-') || k.startsWith('victory-field')) && !DEVICE_KEYS.has(k) && !k.startsWith(NS);
}

// ---------- storage health ----------

export type StorageHealth = 'ok' | 'blocked' | 'full';
let health: StorageHealth = 'ok';
const listeners = new Set<(h: StorageHealth) => void>();
export function onStorageHealth(fn: (h: StorageHealth) => void) {
  listeners.add(fn);
  fn(health);
  return () => listeners.delete(fn);
}
function setHealth(h: StorageHealth) {
  if (health === h) return;
  health = h;
  listeners.forEach((fn) => fn(h));
}
export function getStorageHealth() {
  return health;
}

function store(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    setHealth('blocked');
    return null;
  }
}

/**
 * Watch every write in the app: a full or blocked storage raises a notice instead of failing
 * silently. Existing code already catches the error, so the game never crashes.
 */
export function installStorageGuard() {
  const ls = store();
  if (!ls) return;
  try {
    ls.setItem('vf-storage-probe', '1');
    ls.removeItem('vf-storage-probe');
  } catch (e) {
    setHealth(isQuota(e) ? 'full' : 'blocked');
  }
  const proto = Object.getPrototypeOf(ls) as Storage;
  const orig = proto.setItem;
  if ((orig as unknown as { __vfGuard?: boolean }).__vfGuard) return;
  const guarded = function (this: Storage, key: string, value: string) {
    try {
      orig.call(this, key, value);
      if (health === 'full') setHealth('ok');
    } catch (e) {
      setHealth(isQuota(e) ? 'full' : 'blocked');
      throw e;
    }
  };
  (guarded as unknown as { __vfGuard: boolean }).__vfGuard = true;
  proto.setItem = guarded;
}

function isQuota(e: unknown) {
  const err = e as { name?: string; code?: number };
  return err?.name === 'QuotaExceededError' || err?.name === 'NS_ERROR_DOM_QUOTA_REACHED' || err?.code === 22 || err?.code === 1014;
}

function safeSet(ls: Storage, k: string, v: string) {
  try {
    ls.setItem(k, v);
    return true;
  } catch {
    return false;
  }
}

// ---------- index ----------

function readIndex(): SlotIndex | null {
  const ls = store();
  if (!ls) return null;
  try {
    const raw = ls.getItem(INDEX_KEY);
    if (!raw) return null;
    const idx = JSON.parse(raw) as SlotIndex;
    if (!idx || !Array.isArray(idx.slots) || !idx.slots.length) return null;
    if (!idx.slots.some((s) => s.id === idx.active)) idx.active = idx.slots[0].id;
    return idx;
  } catch {
    return null;
  }
}

function writeIndex(idx: SlotIndex) {
  const ls = store();
  if (ls) safeSet(ls, INDEX_KEY, JSON.stringify(idx));
}

function newId() {
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function workingKeys(ls: Storage) {
  const out: string[] = [];
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    if (k && isPlayerKey(k)) out.push(k);
  }
  return out;
}

function nsKeys(ls: Storage, id: string) {
  const pre = `${NS}${id}:`;
  const out: string[] = [];
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    if (k && k.startsWith(pre)) out.push(k);
  }
  return out;
}

/**
 * First run: create the index. Any saves already on the device (career, club, scores...)
 * become "Player 1", so nobody loses progress.
 */
export function ensureSlots(): SlotIndex {
  const existing = readIndex();
  if (existing) return existing;
  const now = Date.now();
  const idx: SlotIndex = { version: 1, active: 'p1', slots: [{ id: 'p1', name: 'Player 1', color: SLOT_COLORS[0], createdAt: now, lastPlayed: now }] };
  writeIndex(idx);
  snapshotActive();
  return idx;
}

export function listSlots() {
  return ensureSlots().slots;
}

export function activeSlot(): SaveSlot {
  const idx = ensureSlots();
  return idx.slots.find((s) => s.id === idx.active) ?? idx.slots[0];
}

/** Copy the active player's working keys into their namespace. */
export function snapshotActive() {
  const ls = store();
  const idx = readIndex();
  if (!ls || !idx) return;
  const id = idx.active;
  const keep = new Set(workingKeys(ls));
  nsKeys(ls, id).forEach((k) => {
    if (!keep.has(k.slice(`${NS}${id}:`.length))) ls.removeItem(k);
  });
  keep.forEach((k) => {
    const v = ls.getItem(k);
    if (v !== null) safeSet(ls, `${NS}${id}:${k}`, v);
  });
  const slot = idx.slots.find((s) => s.id === id);
  if (slot) {
    slot.lastPlayed = Date.now();
    writeIndex(idx);
  }
}

/** Save now and when the page is hidden or closed. */
export function startAutoSnapshot() {
  const fn = () => snapshotActive();
  window.addEventListener('beforeunload', fn);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && fn());
  window.setInterval(fn, 30000);
}

/** Load another player's data into the working keys. The caller reloads the page. */
export function switchSlot(id: string): boolean {
  const ls = store();
  const idx = readIndex();
  if (!ls || !idx || !idx.slots.some((s) => s.id === id)) return false;
  if (id === idx.active) return true;
  snapshotActive();
  workingKeys(ls).forEach((k) => ls.removeItem(k));
  const pre = `${NS}${id}:`;
  nsKeys(ls, id).forEach((k) => {
    const v = ls.getItem(k);
    if (v !== null) safeSet(ls, k.slice(pre.length), v);
  });
  idx.active = id;
  const slot = idx.slots.find((s) => s.id === id);
  if (slot) slot.lastPlayed = Date.now();
  writeIndex(idx);
  return true;
}

export function createSlot(name: string, color: string): SaveSlot {
  const idx = ensureSlots();
  const now = Date.now();
  const slot: SaveSlot = { id: newId(), name: name.trim().slice(0, 16) || `Player ${idx.slots.length + 1}`, color, createdAt: now, lastPlayed: now };
  idx.slots.push(slot);
  writeIndex(idx);
  // seed the player name so their profile starts with it
  const ls = store();
  if (ls) safeSet(ls, `${NS}${slot.id}:vf-profile`, JSON.stringify({ name: slot.name }));
  return slot;
}

export function renameSlot(id: string, name: string) {
  const idx = ensureSlots();
  const slot = idx.slots.find((s) => s.id === id);
  if (!slot) return;
  slot.name = name.trim().slice(0, 16) || slot.name;
  writeIndex(idx);
}

export function recolorSlot(id: string, color: string) {
  const idx = ensureSlots();
  const slot = idx.slots.find((s) => s.id === id);
  if (!slot) return;
  slot.color = color;
  writeIndex(idx);
}

/** Delete a player. Deleting the active one switches to another (or a fresh Player 1); returns true if the page must reload. */
export function deleteSlot(id: string): boolean {
  const ls = store();
  const idx = ensureSlots();
  if (!ls) return false;
  const wasActive = idx.active === id;
  let reload = false;
  if (wasActive) {
    const other = idx.slots.find((s) => s.id !== id);
    if (other) {
      switchSlot(other.id);
    } else {
      // last player: clear the working keys and start a fresh Player 1
      workingKeys(ls).forEach((k) => ls.removeItem(k));
      const fresh = createSlot('Player 1', SLOT_COLORS[0]);
      const i2 = readIndex()!;
      i2.active = fresh.id;
      writeIndex(i2);
    }
    reload = true;
  }
  nsKeys(ls, id).forEach((k) => ls.removeItem(k));
  const after = readIndex()!;
  after.slots = after.slots.filter((s) => s.id !== id);
  writeIndex(after);
  return reload;
}

export interface PlayerExport {
  format: typeof EXPORT_FORMAT;
  version: 1;
  exportedAt: string;
  slot: Pick<SaveSlot, 'name' | 'color'>;
  data: Record<string, string>;
}

export function exportSlot(id: string): PlayerExport | null {
  const ls = store();
  const idx = ensureSlots();
  const slot = idx.slots.find((s) => s.id === id);
  if (!ls || !slot) return null;
  if (id === idx.active) snapshotActive();
  const pre = `${NS}${id}:`;
  const data: Record<string, string> = {};
  nsKeys(ls, id).forEach((k) => {
    const v = ls.getItem(k);
    if (v !== null) data[k.slice(pre.length)] = v;
  });
  return { format: EXPORT_FORMAT, version: 1, exportedAt: new Date().toISOString(), slot: { name: slot.name, color: slot.color }, data };
}

export function downloadExport(id: string) {
  const exp = exportSlot(id);
  if (!exp) return false;
  const blob = new Blob([JSON.stringify(exp, null, 1)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `victory-field-${exp.slot.name.replace(/[^A-Za-z0-9_-]+/g, '_') || 'player'}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  return true;
}

/** Validate and add an exported player as a new slot. Only game keys are accepted. */
export function importSlot(text: string): { ok: true; slot: SaveSlot } | { ok: false; error: string } {
  let obj: PlayerExport;
  try {
    obj = JSON.parse(text) as PlayerExport;
  } catch {
    return { ok: false, error: 'That file is not a Victory Field save.' };
  }
  if (!obj || obj.format !== EXPORT_FORMAT || typeof obj.data !== 'object' || !obj.data) return { ok: false, error: 'That file is not a Victory Field save.' };
  const ls = store();
  if (!ls) return { ok: false, error: 'Saving is blocked in this browser.' };
  const idx = ensureSlots();
  let name = String(obj.slot?.name ?? 'Imported').slice(0, 16);
  if (idx.slots.some((s) => s.name === name)) name = `${name.slice(0, 13)} 2`;
  const color = SLOT_COLORS.includes(obj.slot?.color) ? obj.slot.color : SLOT_COLORS[1];
  const slot = createSlot(name, color);
  for (const [k, v] of Object.entries(obj.data)) {
    if (typeof v !== 'string' || !isPlayerKey(k) || v.length > 2_000_000) continue;
    if (!safeSet(ls, `${NS}${slot.id}:${k}`, v)) {
      deleteSlot(slot.id);
      return { ok: false, error: 'Not enough storage space to import this save.' };
    }
  }
  return { ok: true, slot };
}
