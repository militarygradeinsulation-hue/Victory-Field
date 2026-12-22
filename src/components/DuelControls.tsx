import { useEffect, useRef, useState } from 'react';
import type { KidGameState } from '../types/stadium';

const PITCH_COLORS: Record<string, string> = {
  'Four-Seam': '#ef4444', Sinker: '#f97316', Cutter: '#eab308', Slider: '#22c55e', Curveball: '#3b82f6',
  Changeup: '#a855f7', Splitter: '#ec4899', Knuckleball: '#94a3b8',
};

interface Props {
  state: KidGameState;
  target: { x: number; y: number } | null;
  onThrow: (type: string, x: number, y: number, meter: number) => void;
}

/**
 * Pitcher's Duel controls: choose a pitch, then stop the command meter.
 * The needle sweeps faster as the pitcher tires; stopping it near the center
 * gives tight location and a little extra velocity.
 */
export function DuelControls({ state, target, onThrow }: Props) {
  const d = state.duel;
  const [pitch, setPitch] = useState<string>(d?.arsenal[0] ?? 'Four-Seam');
  const [meter, setMeter] = useState(0);
  const [running, setRunning] = useState(false);
  const raf = useRef(0);
  const t0 = useRef(0);
  const value = useRef(0);

  const speed = (state.difficulty === 'easy' ? 1.6 : state.difficulty === 'allstar' ? 2.3 : 3.0) * (1 + (d?.fatigue ?? 0) * 0.6);

  useEffect(() => {
    if (!running) return;
    t0.current = performance.now();
    const loop = (now: number) => {
      const v = Math.sin(((now - t0.current) / 1000) * speed * Math.PI);
      value.current = v;
      setMeter(v);
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, [running, speed]);

  useEffect(() => {
    if (state.phase !== 'ready') setRunning(false);
  }, [state.phase]);

  if (!d) return null;
  const ready = state.phase === 'ready';
  const tgt = target ?? { x: 0, y: 2.55 };

  const primary = () => {
    if (!ready) return;
    if (!running) {
      setRunning(true);
      return;
    }
    setRunning(false);
    onThrow(pitch, tgt.x, tgt.y, value.current);
  };

  return (
    <div className="mt-2 flex flex-col gap-1.5">
      <div className="flex flex-wrap gap-1">
        {d.arsenal.map((p) => (
          <button
            key={p}
            onClick={() => setPitch(p)}
            disabled={!ready}
            className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${pitch === p ? 'text-slate-950' : 'bg-white/8 text-slate-200 hover:bg-white/15'}`}
            style={pitch === p ? { backgroundColor: PITCH_COLORS[p] ?? '#fbbf24' } : undefined}
          >
            {p}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <div className="relative h-4 flex-1 overflow-hidden rounded-full border border-white/15 bg-slate-900" aria-label="Command meter">
          <div className="absolute inset-y-0 left-[38%] w-[24%] bg-emerald-600/70" />
          <div className="absolute inset-y-0 left-[46%] w-[8%] bg-amber-400/90" />
          <div className="absolute top-1/2 h-3.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded bg-white shadow" style={{ left: `${50 + meter * 48}%` }} />
        </div>
        <button
          onClick={primary}
          disabled={!ready}
          className="rounded-lg bg-[#b51e2e] px-4 py-2 text-sm font-bold tracking-wide text-white hover:bg-[#cf2538] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {running ? 'RELEASE' : 'WIND UP'}
        </button>
      </div>
    </div>
  );
}
