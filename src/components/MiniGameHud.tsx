import { useEffect, useRef, useState } from 'react';
import { X, RotateCcw, Trophy, Home } from 'lucide-react';
import type { MiniGameState } from '../engine/miniGames';
import { PITCHES, type PitchType } from '../engine/batting/pitches';

interface Props {
  state: MiniGameState;
  best?: number;
  lowerIsBetter?: boolean;
  reducedMotion: boolean;
  onFieldTarget: (nx: number, nz: number) => void;
  onDive: () => void;
  onThrow: (type: string, meter: number) => void;
  onRunTap: () => void;
  onRunTurn: () => void;
  onRestart: () => void;
  onExit: () => void;
  onMenu: () => void;
}

const TITLES = { fielding: 'Outfield Catch Challenge', pitchtarget: 'Pitching Targets', baserun: 'Base-Running Race' } as const;

export function MiniGameHud(p: Props) {
  const s = p.state;
  if (!s.kind) return null;
  const finished = s.phase === 'finished';
  return (
    <div className="pointer-events-none fixed inset-0 z-[55] flex flex-col">
      <div className="pointer-events-auto mx-auto mt-3 flex w-[min(96vw,640px)] items-center gap-3 rounded-xl bg-[#0b1628]/90 px-3 py-2 text-white shadow-xl ring-1 ring-white/10 backdrop-blur">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#d4a34b]">{TITLES[s.kind]}</div>
          <div className="truncate text-sm font-semibold" aria-live="polite">{s.banner}</div>
        </div>
        <div className="text-right leading-tight">
          <div className="text-xl font-black tabular-nums">{s.kind === 'baserun' ? `${(s.elapsed ?? 0).toFixed(2)}s` : s.score.toLocaleString()}</div>
          <div className="text-[11px] text-slate-400">{s.kind === 'baserun' ? `Base ${Math.min(4, s.nextBase ?? 1)} of 4` : `Round ${s.round}/${s.rounds}`}</div>
        </div>
        <button onClick={p.onExit} aria-label="Exit mini-game" className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      {s.hint && s.round <= 1 && !finished && <div className="mx-auto mt-2 rounded-lg bg-black/55 px-3 py-1.5 text-xs text-slate-100">{s.hint}</div>}

      <div className="flex-1" />

      {!finished && s.kind === 'fielding' && <FieldingPad s={s} onTarget={p.onFieldTarget} onDive={p.onDive} />}
      {!finished && s.kind === 'pitchtarget' && <PitchPad s={s} onThrow={p.onThrow} reducedMotion={p.reducedMotion} />}
      {!finished && s.kind === 'baserun' && <RunPad s={s} onTap={p.onRunTap} onTurn={p.onRunTurn} />}

      {finished && (
        <div className="pointer-events-auto mx-auto mb-[14vh] w-[min(92vw,380px)] rounded-2xl bg-[#0b1628]/95 p-5 text-center text-white shadow-2xl ring-1 ring-[#d4a34b]/60">
          <Trophy className="mx-auto h-8 w-8 text-[#f2b33d]" aria-hidden="true" />
          <div className="mt-1 text-xl font-black">{s.banner}</div>
          {p.best !== undefined && p.best > 0 && (
            <div className="mt-1 text-sm text-slate-300">
              Best: {p.lowerIsBetter ? `${p.best.toFixed(2)} s` : p.best.toLocaleString()}
            </div>
          )}
          {s.kind === 'baserun' && s.splits && s.splits.length > 0 && (
            <div className="mt-1 text-xs text-slate-400">Splits: {s.splits.map((x) => x.toFixed(2)).join(' · ')}</div>
          )}
          <div className="mt-4 flex gap-2">
            <button onClick={p.onRestart} className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#b51e2e] px-3 py-2 font-semibold cursor-pointer">
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Again
            </button>
            <button onClick={p.onMenu} className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 font-semibold cursor-pointer">
              <Home className="h-4 w-4" aria-hidden="true" /> Menu
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Top-down outfield map: home plate at the bottom, the wall arc at the top. Tap to send the fielder. */
function FieldingPad({ s, onTarget, onDive }: { s: MiniGameState; onTarget: (nx: number, nz: number) => void; onDive: () => void }) {
  const ref = useRef<SVGSVGElement | null>(null);
  // world (x: -235..235, z: -140..-400) -> pad (0..200, 150..10)
  const px = (x: number) => 100 + (x / 235) * 95;
  const pz = (z: number) => 150 - ((-z - 140) / 260) * 140;
  const tap = (e: React.PointerEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const x = ((e.clientX - r.left) / r.width) * 200;
    const y = ((e.clientY - r.top) / r.height) * 160;
    onTarget((x - 100) / 95, (150 - y) / 140);
  };
  return (
    <div className="pointer-events-auto mx-auto mb-4 flex w-[min(96vw,520px)] items-end gap-3">
      <svg ref={ref} viewBox="0 0 200 160" onPointerDown={tap} className="w-full touch-none rounded-xl bg-[#0b1628]/80 ring-1 ring-white/15" role="img" aria-label="Outfield map. Tap where the outfielder should run.">
        <path d="M100 158 L5 60 Q100 -10 195 60 Z" fill="#2f7d3a" stroke="#ffffff55" strokeWidth="1" />
        <path d="M5 60 Q100 -10 195 60" fill="none" stroke="#f2c230" strokeWidth="2" />
        <line x1="100" y1="158" x2="5" y2="60" stroke="#fff" strokeWidth="0.8" />
        <line x1="100" y1="158" x2="195" y2="60" stroke="#fff" strokeWidth="0.8" />
        {s.landX !== undefined && s.landZ !== undefined && <circle cx={px(s.landX)} cy={pz(s.landZ)} r="7" fill="none" stroke="#fde047" strokeWidth="1.5" strokeDasharray="3 2" />}
        {s.targetX !== undefined && s.targetZ !== undefined && <circle cx={px(s.targetX)} cy={pz(s.targetZ)} r="4" fill="none" stroke="#38bdf8" strokeWidth="1.5" />}
        {s.ballX !== undefined && s.ballZ !== undefined && s.phase === 'live' && <circle cx={px(s.ballX)} cy={pz(Math.min(-140, s.ballZ))} r="2.4" fill="#ffffff" />}
        {s.fielderX !== undefined && s.fielderZ !== undefined && <circle cx={px(s.fielderX)} cy={pz(s.fielderZ)} r="4" fill="#b51e2e" stroke="#fff" strokeWidth="1" />}
      </svg>
      <button onClick={onDive} className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[#b51e2e] text-lg font-black text-white shadow-xl ring-2 ring-white/30 active:scale-95 cursor-pointer">
        DIVE
      </button>
    </div>
  );
}

function PitchPad({ s, onThrow, reducedMotion }: { s: MiniGameState; onThrow: (type: string, meter: number) => void; reducedMotion: boolean }) {
  const [type, setType] = useState<string>(s.arsenal?.[0] ?? 'Four-Seam');
  const [meter, setMeter] = useState(0);
  const meterRef = useRef(0);
  useEffect(() => {
    if (s.phase !== 'ready') return;
    let raf = 0;
    const t0 = performance.now();
    const speed = reducedMotion ? 0.7 : 1.15;
    const tick = (now: number) => {
      const v = Math.sin(((now - t0) / 1000) * Math.PI * speed);
      meterRef.current = v;
      setMeter(v);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [s.phase, reducedMotion]);
  // plate coords (x -1.2..1.2 ft, y 1..4 ft) -> pad
  const zx = (x: number) => 60 + (x / 1.2) * 50;
  const zy = (y: number) => 130 - ((y - 1) / 3) * 115;
  return (
    <div className="pointer-events-auto mx-auto mb-4 flex w-[min(96vw,560px)] flex-col gap-2">
      <div className="flex items-end gap-3">
        <svg viewBox="0 0 120 140" className="h-40 w-auto shrink-0 rounded-xl bg-[#0b1628]/80 ring-1 ring-white/15" role="img" aria-label="Strike zone with the catcher's target">
          <rect x={zx(-0.71)} y={zy(3.5)} width={zx(0.71) - zx(-0.71)} height={zy(1.6) - zy(3.5)} fill="none" stroke="#fff" strokeWidth="1" />
          {s.marks?.map((m, i) => (
            <circle key={i} cx={zx(m.x)} cy={zy(m.y)} r="3" fill={m.pts >= 80 ? '#22c55e' : m.pts >= 40 ? '#eab308' : '#ef4444'} opacity="0.85" />
          ))}
          {s.aim && (
            <g>
              <circle cx={zx(s.aim.x)} cy={zy(s.aim.y)} r="8" fill="#8b5a2b" stroke="#fde68a" strokeWidth="1.5" />
              <circle cx={zx(s.aim.x)} cy={zy(s.aim.y)} r="3" fill="#fde68a" />
            </g>
          )}
        </svg>
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Pitch type">
            {(s.arsenal ?? []).map((t) => {
              const spec = PITCHES[t as PitchType];
              return (
                <button key={t} role="radio" aria-checked={type === t} onClick={() => setType(t)} className={`min-h-[44px] rounded-lg px-3 py-2 text-xs font-bold cursor-pointer ${type === t ? 'text-slate-950' : 'bg-black/50 text-white ring-1 ring-white/15'}`} style={type === t ? { background: spec?.color ?? '#fff' } : undefined}>
                  {spec?.short ?? t} <span className="font-normal">{t}</span>
                </button>
              );
            })}
          </div>
          <div className="relative h-5 overflow-hidden rounded-full bg-black/60 ring-1 ring-white/15" aria-hidden="true">
            <div className="absolute inset-y-0 left-1/2 w-[12%] -translate-x-1/2 bg-emerald-500/50" />
            <div className="absolute inset-y-0 w-1.5 -translate-x-1/2 rounded bg-white" style={{ left: `${50 + meter * 48}%` }} />
          </div>
          <button disabled={s.phase !== 'ready'} onClick={() => onThrow(type, meterRef.current)} className="min-h-[52px] rounded-xl bg-[#b51e2e] text-lg font-black text-white shadow-xl disabled:opacity-50 cursor-pointer">
            THROW
          </button>
        </div>
      </div>
    </div>
  );
}

function RunPad({ s, onTap, onTurn }: { s: MiniGameState; onTap: () => void; onTurn: () => void }) {
  const toGo = (s.nextBase ?? 1) * 90 - (s.progressFt ?? 0);
  const turnHot = toGo <= 12 && (s.nextBase ?? 1) < 4;
  return (
    <div className="pointer-events-auto mx-auto mb-4 flex w-[min(96vw,560px)] items-end gap-3">
      <div className="flex flex-1 flex-col gap-1.5 rounded-xl bg-[#0b1628]/85 p-3 text-white ring-1 ring-white/15">
        <Bar label="Speed" value={(s.speed ?? 0) / 31} color="#38bdf8" text={`${Math.round((s.speed ?? 0) * 0.68)} mph`} />
        <Bar label="Stamina" value={s.stamina ?? 1} color="#22c55e" />
        <div className="text-xs text-slate-300" aria-live="polite">{s.turnNote ?? 'Tap TURN right as you reach each bag.'}</div>
      </div>
      <button onClick={onTurn} className={`h-20 w-20 shrink-0 rounded-full text-base font-black shadow-xl ring-2 cursor-pointer ${turnHot ? 'bg-amber-400 text-slate-950 ring-white' : 'bg-white/15 text-white ring-white/20'}`}>
        TURN
      </button>
      <button onPointerDown={onTap} className="h-24 w-24 shrink-0 touch-none rounded-full bg-[#b51e2e] text-xl font-black text-white shadow-xl ring-2 ring-white/30 active:scale-95 cursor-pointer">
        RUN
      </button>
    </div>
  );
}

function Bar({ label, value, color, text }: { label: string; value: number; color: string; text?: string }) {
  return (
    <div>
      <div className="flex justify-between text-[11px] text-slate-300">
        <span>{label}</span>
        {text && <span>{text}</span>}
      </div>
      <div className="h-2 overflow-hidden rounded bg-white/10" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
        <div className="h-full rounded" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }} />
      </div>
    </div>
  );
}
