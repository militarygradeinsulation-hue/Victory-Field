import { useEffect, useRef, useState } from 'react';
import { X, Plus, Download, Upload, Trash2, Pencil, Check, AlertTriangle } from 'lucide-react';
import {
  activeSlot,
  createSlot,
  deleteSlot,
  downloadExport,
  importSlot,
  listSlots,
  onStorageHealth,
  recolorSlot,
  renameSlot,
  SLOT_COLORS,
  switchSlot,
  type SaveSlot,
  type StorageHealth,
} from '../data/profileStore';

const initials = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || 'P';

export function SlotAvatar({ slot, size = 40 }: { slot: Pick<SaveSlot, 'name' | 'color'>; size?: number }) {
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full font-black text-white ring-2 ring-white/25" style={{ width: size, height: size, background: slot.color, fontSize: size * 0.38 }} aria-hidden="true">
      {initials(slot.name)}
    </span>
  );
}

interface Props {
  open: boolean;
  onClose: () => void;
  /** after switching or deleting the active player: reload the game */
  onReload: () => void;
  onRenamedActive: (name: string) => void;
}

/** Local players on this device: pick, create, rename, recolor, delete, export and import. */
export function ProfilePicker({ open, onClose, onReload, onRenamedActive }: Props) {
  const [slots, setSlots] = useState<SaveSlot[]>([]);
  const [activeId, setActiveId] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(SLOT_COLORS[1]);
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const refresh = () => {
    setSlots([...listSlots()].sort((a, b) => b.lastPlayed - a.lastPlayed));
    setActiveId(activeSlot().id);
  };
  useEffect(() => {
    if (open) {
      refresh();
      setMsg(null);
      setConfirmDel(null);
    }
  }, [open]);
  if (!open) return null;

  const pick = (id: string) => {
    if (id === activeId) return onClose();
    if (switchSlot(id)) onReload();
    else setMsg('Could not switch players. Storage may be blocked.');
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center" role="dialog" aria-label="Players on this device">
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-[#0b1628] text-white shadow-2xl ring-1 ring-white/10 sm:rounded-2xl">
        <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
          <h2 className="text-lg font-bold">Players on this device</h2>
          <button onClick={onClose} aria-label="Close" className="ml-auto flex h-11 w-11 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-col gap-3 overflow-y-auto p-4">
          <p className="text-xs text-slate-400">Each player keeps their own skills, unlocks, career, club, best scores and settings. Saves stay in this browser; export one to move it to another device.</p>
          {msg && (
            <div className="rounded-lg bg-amber-500/15 px-3 py-2 text-sm text-amber-200 ring-1 ring-amber-400/30" role="alert">
              {msg}
            </div>
          )}
          <ul className="flex flex-col gap-2">
            {slots.map((s) => {
              const isActive = s.id === activeId;
              return (
                <li key={s.id} className={`rounded-xl p-3 ring-1 ${isActive ? 'bg-white/8 ring-[#d4a34b]/60' : 'bg-white/4 ring-white/10'}`}>
                  <div className="flex items-center gap-3">
                    <SlotAvatar slot={s} />
                    <div className="min-w-0 flex-1">
                      {editing === s.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            renameSlot(s.id, editName);
                            if (isActive) onRenamedActive(editName.trim() || s.name);
                            setEditing(null);
                            refresh();
                          }}
                          className="flex gap-1.5"
                        >
                          <label className="sr-only" htmlFor={`rn-${s.id}`}>
                            New name
                          </label>
                          <input id={`rn-${s.id}`} autoFocus value={editName} maxLength={16} onChange={(e) => setEditName(e.target.value)} className="min-w-0 flex-1 rounded-lg bg-white/10 px-2 py-1.5 text-sm ring-1 ring-white/20" />
                          <button type="submit" aria-label="Save name" className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 cursor-pointer">
                            <Check className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </form>
                      ) : (
                        <div className="truncate font-semibold">
                          {s.name} {isActive && <span className="ml-1 rounded bg-[#d4a34b] px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-950">Playing</span>}
                        </div>
                      )}
                      <div className="text-[11px] text-slate-400">Last played {new Date(s.lastPlayed).toLocaleDateString()}</div>
                    </div>
                    {!isActive && editing !== s.id && (
                      <button onClick={() => pick(s.id)} className="min-h-[44px] rounded-lg bg-[#b51e2e] px-4 py-2 text-sm font-semibold cursor-pointer">
                        Play
                      </button>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <button
                      onClick={() => {
                        setEditing(s.id);
                        setEditName(s.name);
                      }}
                      className="flex min-h-[36px] items-center gap-1 rounded-lg bg-white/8 px-2.5 py-1.5 text-xs hover:bg-white/14 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Rename
                    </button>
                    <button onClick={() => setMsg(downloadExport(s.id) ? `Exported ${s.name}.` : 'Export failed.')} className="flex min-h-[36px] items-center gap-1 rounded-lg bg-white/8 px-2.5 py-1.5 text-xs hover:bg-white/14 cursor-pointer">
                      <Download className="h-3.5 w-3.5" aria-hidden="true" /> Export
                    </button>
                    <div className="flex items-center gap-1" role="radiogroup" aria-label={`Color for ${s.name}`}>
                      {SLOT_COLORS.slice(0, 6).map((c) => (
                        <button
                          key={c}
                          role="radio"
                          aria-checked={s.color === c}
                          aria-label={`Color ${c}`}
                          onClick={() => {
                            recolorSlot(s.id, c);
                            refresh();
                          }}
                          className={`h-6 w-6 rounded-full cursor-pointer ${s.color === c ? 'ring-2 ring-white' : ''}`}
                          style={{ background: c }}
                        />
                      ))}
                    </div>
                    {confirmDel === s.id ? (
                      <span className="ml-auto flex items-center gap-1.5 text-xs">
                        <AlertTriangle className="h-4 w-4 text-rose-300" aria-hidden="true" /> Delete {s.name} forever?
                        <button
                          onClick={() => {
                            const reload = deleteSlot(s.id);
                            setConfirmDel(null);
                            if (reload) onReload();
                            else refresh();
                          }}
                          className="min-h-[36px] rounded-lg bg-rose-600 px-2.5 py-1.5 font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                        <button onClick={() => setConfirmDel(null)} className="min-h-[36px] rounded-lg bg-white/10 px-2.5 py-1.5 cursor-pointer">
                          Keep
                        </button>
                      </span>
                    ) : (
                      <button onClick={() => setConfirmDel(s.id)} className="ml-auto flex min-h-[36px] items-center gap-1 rounded-lg bg-white/8 px-2.5 py-1.5 text-xs text-rose-200 hover:bg-rose-500/20 cursor-pointer">
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const slot = createSlot(newName || `Player ${slots.length + 1}`, newColor);
              setNewName('');
              if (switchSlot(slot.id)) onReload();
              else refresh();
            }}
            className="rounded-xl bg-white/4 p-3 ring-1 ring-white/10"
          >
            <div className="mb-2 text-sm font-semibold">New player</div>
            <div className="flex items-center gap-2">
              <SlotAvatar slot={{ name: newName || 'New', color: newColor }} size={36} />
              <label className="sr-only" htmlFor="new-player-name">
                Name
              </label>
              <input id="new-player-name" value={newName} maxLength={16} onChange={(e) => setNewName(e.target.value)} placeholder="Name" className="min-w-0 flex-1 rounded-lg bg-white/10 px-3 py-2 text-sm ring-1 ring-white/20" />
              <button type="submit" className="flex min-h-[44px] items-center gap-1 rounded-lg bg-[#b51e2e] px-3 py-2 text-sm font-semibold cursor-pointer">
                <Plus className="h-4 w-4" aria-hidden="true" /> Create
              </button>
            </div>
            <div className="mt-2 flex gap-1.5" role="radiogroup" aria-label="Color for the new player">
              {SLOT_COLORS.map((c) => (
                <button type="button" key={c} role="radio" aria-checked={newColor === c} aria-label={`Color ${c}`} onClick={() => setNewColor(c)} className={`h-7 w-7 rounded-full cursor-pointer ${newColor === c ? 'ring-2 ring-white' : ''}`} style={{ background: c }} />
              ))}
            </div>
          </form>

          <button onClick={() => fileRef.current?.click()} className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/8 px-3 py-2 text-sm font-medium ring-1 ring-white/15 hover:bg-white/14 cursor-pointer">
            <Upload className="h-4 w-4" aria-hidden="true" /> Import a player from a file
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="Import player file"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              if (f.size > 8_000_000) return setMsg('That file is too large to be a save.');
              const res = importSlot(await f.text());
              if (res.ok) {
                setMsg(`Imported ${res.slot.name}. Tap Play to load them.`);
                refresh();
              } else setMsg(res.error);
            }}
          />
        </div>
      </div>
    </div>
  );
}

/** Shown when the browser blocks storage or runs out of room. */
export function StorageNotice() {
  const [h, setH] = useState<StorageHealth>('ok');
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const off = onStorageHealth((x) => {
      setH(x);
      if (x !== 'ok') setHidden(false);
    });
    return () => {
      off();
    };
  }, []);
  if (h === 'ok' || hidden) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-[95] flex items-center justify-center gap-2 bg-amber-500 px-3 py-2 text-sm font-medium text-slate-950" role="alert">
      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
      {h === 'full'
        ? 'Storage is full, so new progress is not being saved. Export your player or free space in your browser settings.'
        : 'This browser is blocking storage, so progress only lasts until you close the page.'}
      <button onClick={() => setHidden(true)} aria-label="Dismiss" className="ml-2 flex h-8 w-8 items-center justify-center rounded hover:bg-black/10 cursor-pointer">
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
