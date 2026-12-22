import { useState } from 'react';
import { Check, ChevronRight, Lock, Star, X } from 'lucide-react';
import { CAREER, PERKS, PERK_MAX, isUnlocked, xpLevel, type CareerLevel, type CareerSave, type PerkId, type StoryLine } from '../data/careerData';

export interface CareerResult {
  level: CareerLevel;
  won: boolean;
  stars: number;
  objectives: { label: string; done: boolean }[];
  xpGained: number;
  pointsGained: number;
}

interface Props {
  save: CareerSave;
  result: CareerResult | null;
  onClose: () => void;
  onPlay: (level: CareerLevel) => void;
  onSpendPerk: (id: PerkId) => void;
  onRename: (name: string) => void;
  onDismissResult: () => void;
}

const WEATHER_LABEL: Record<string, string> = { clear: 'Clear', partly: 'Partly cloudy', overcast: 'Overcast', fog: 'Fog', rain: 'Rain', storm: 'Storm', snow: 'Snow' };
const fmtHour = (h: number) => `${((Math.floor(h) + 11) % 12) + 1}:${String(Math.round((h % 1) * 60)).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;

function Dialogue({ lines, name, onDone, doneLabel }: { lines: StoryLine[]; name: string; onDone?: () => void; doneLabel?: string }) {
  const [i, setI] = useState(0);
  const line = lines[Math.min(i, lines.length - 1)];
  const last = i >= lines.length - 1;
  return (
    <div className="rounded-xl border border-white/12 bg-white/5 p-4">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#d4a34b]">{line.who === 'You' ? name : line.who}</div>
      <p className="mt-1 text-[15px] leading-relaxed text-slate-100">{line.text}</p>
      <div className="mt-3 flex items-center justify-between">
        <span className="font-mono text-[11px] text-slate-500">
          {i + 1}/{lines.length}
        </span>
        <div className="flex gap-2">
          {!last && onDone && (
            <button onClick={onDone} className="rounded-md px-3 py-2 text-xs text-slate-400 hover:text-white cursor-pointer">
              Skip
            </button>
          )}
          {(!last || onDone) && <button
            onClick={() => (last ? onDone?.() : setI(i + 1))}
            className="flex items-center gap-1 rounded-md bg-[#d4a34b] px-4 py-2 text-xs font-bold text-slate-950 hover:bg-[#e3b55f] cursor-pointer"
          >
            {last ? doneLabel : 'Next'} <ChevronRight className="h-3.5 w-3.5" />
          </button>}
        </div>
      </div>
    </div>
  );
}

function Stars({ n, size = 'h-4 w-4' }: { n: number; size?: string }) {
  return (
    <span className="inline-flex gap-0.5">
      {[0, 1, 2].map((i) => (
        <Star key={i} className={`${size} ${i < n ? 'fill-[#fbbf24] text-[#fbbf24]' : 'text-slate-600'}`} />
      ))}
    </span>
  );
}

export function CareerHub({ save, result, onClose, onPlay, onSpendPerk, onRename, onDismissResult }: Props) {
  const [selected, setSelected] = useState<CareerLevel | null>(null);
  const [stage, setStage] = useState<'story' | 'brief'>('story');
  const totalStars = CAREER.reduce((s, l) => s + (save.stars[l.id] ?? 0), 0);
  const lvl = xpLevel(save.xp);
  const xpInto = save.xp % 250;

  const body = (() => {
    if (result) {
      const idx = CAREER.findIndex((l) => l.id === result.level.id);
      const next = result.won ? CAREER[idx + 1] : undefined;
      return (
        <div className="flex flex-col gap-3">
          <div className="text-center">
            <div className="text-xs uppercase tracking-wide text-slate-400">Chapter {result.level.chapter}</div>
            <h3 className="text-2xl font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
              {result.won ? 'Chapter complete' : 'Not this time'}
            </h3>
            <div className="mt-1">
              <Stars n={result.stars} size="h-6 w-6" />
            </div>
          </div>
          <ul className="flex flex-col gap-1">
            {result.objectives.map((o, i) => (
              <li key={i} className="flex items-center gap-2 text-sm">
                <span className={`grid h-5 w-5 place-items-center rounded-full ${o.done ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-slate-500'}`}>
                  {o.done ? <Check className="h-3.5 w-3.5" /> : <X className="h-3 w-3" />}
                </span>
                <span className={o.done ? 'text-slate-100' : 'text-slate-400'}>
                  {o.label}
                  {i === 0 ? ' (required)' : ''}
                </span>
              </li>
            ))}
          </ul>
          {(result.xpGained > 0 || result.pointsGained > 0) && (
            <div className="rounded-lg bg-white/5 px-3 py-2 text-sm text-slate-200">
              +{result.xpGained} XP{result.pointsGained > 0 ? ` · +${result.pointsGained} perk point${result.pointsGained > 1 ? 's' : ''}!` : ''}
            </div>
          )}
          <Dialogue key={result.level.id + String(result.won)} lines={result.won ? result.level.win : result.level.lose} name={save.name} />
          <div className="flex flex-wrap justify-end gap-2">
            <button onClick={onDismissResult} className="rounded-md px-3 py-2 text-sm text-slate-300 hover:text-white cursor-pointer">
              Chapters
            </button>
            <button
              onClick={() => {
                onDismissResult();
                onPlay(result.level);
              }}
              className="rounded-md bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20 cursor-pointer"
            >
              Replay
            </button>
            {next && (
              <button
                onClick={() => {
                  onDismissResult();
                  setSelected(next);
                  setStage('story');
                }}
                className="flex items-center gap-1 rounded-md bg-[#b51e2e] px-4 py-2 text-sm font-bold text-white hover:bg-[#cf2538] cursor-pointer"
              >
                Next chapter <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      );
    }

    if (selected) {
      const l = selected;
      return (
        <div className="flex flex-col gap-3">
          <button onClick={() => setSelected(null)} className="self-start text-xs text-slate-400 hover:text-white cursor-pointer">
            ← All chapters
          </button>
          <div>
            <div className="text-xs uppercase tracking-wide text-[#d4a34b]">
              Chapter {l.chapter} · {l.kind === 'bat' ? 'At the plate' : 'On the mound'}
            </div>
            <h3 className="text-2xl font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
              {l.title}
            </h3>
            <div className="text-sm text-slate-400">{l.setting}</div>
          </div>
          {stage === 'story' ? (
            <Dialogue key={l.id} lines={l.intro} name={save.name} onDone={() => setStage('brief')} doneLabel="Game plan" />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                {[
                  ['Difficulty', l.difficulty === 'easy' ? 'Easy' : l.difficulty === 'allstar' ? 'All-Star' : 'Pro'],
                  ['First pitch', fmtHour(l.hour)],
                  ['Weather', WEATHER_LABEL[l.weather]],
                  ['Score', `You ${l.setup.home} · Them ${l.setup.away}`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-white/5 px-2.5 py-2">
                    <div className="text-[10px] uppercase tracking-wide text-slate-500">{k}</div>
                    <div className="font-semibold text-slate-100">{v}</div>
                  </div>
                ))}
              </div>
              {l.pitcher && (
                <div className="rounded-lg border border-white/10 p-3">
                  <div className="text-xs uppercase tracking-wide text-slate-500">Opposing pitcher</div>
                  <div className="font-semibold text-white">
                    {l.pitcher.name} <span className="text-slate-400">({l.pitcher.hand}HP, {l.pitcher.team})</span>
                  </div>
                  <div className="text-sm text-slate-300">{l.pitcher.bio}</div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {l.pitcher.repertoire.map((r) => (
                      <span key={r.type} className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-slate-200">
                        {r.type}
                      </span>
                    ))}
                    <span className="rounded bg-[#b51e2e]/30 px-1.5 py-0.5 font-mono text-[11px] text-red-200">
                      Adapts: {Math.round(l.pitcher.smarts * 100)}%
                    </span>
                  </div>
                </div>
              )}
              {l.lineup && (
                <div className="rounded-lg border border-white/10 p-3 text-sm text-slate-300">
                  <div className="text-xs uppercase tracking-wide text-slate-500">Due up</div>
                  {l.lineup.slice(0, 3).map((h) => `${h.name} (${h.pos}, bats ${h.bats})`).join(' · ')}
                  <div className="mt-1 text-xs text-slate-400">Your pitches: {l.arsenal?.join(', ')}</div>
                </div>
              )}
              <div>
                <div className="text-xs uppercase tracking-wide text-slate-500">Objectives</div>
                <ul className="mt-1 flex flex-col gap-1 text-sm text-slate-200">
                  {l.objectives.map((o, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <Star className={`h-3.5 w-3.5 ${i === 0 ? 'fill-[#fbbf24] text-[#fbbf24]' : 'text-[#fbbf24]'}`} />
                      {o.label}
                      {i === 0 && <span className="text-xs text-slate-500">required</span>}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={() => setStage('story')} className="rounded-md px-3 py-2 text-sm text-slate-300 hover:text-white cursor-pointer">
                  Story
                </button>
                <button
                  onClick={() => onPlay(l)}
                  className="rounded-md bg-[#b51e2e] px-5 py-2 text-sm font-bold tracking-wide text-white hover:bg-[#cf2538] cursor-pointer"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  PLAY BALL
                </button>
              </div>
            </>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-3">
        <div className="rounded-xl border border-white/10 bg-white/5 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-sm text-slate-300">
              Player
              <input
                value={save.name}
                maxLength={18}
                onChange={(e) => onRename(e.target.value)}
                className="w-40 rounded-md border border-white/15 bg-slate-900 px-2 py-1.5 text-base text-white outline-none focus:border-[#d4a34b]"
              />
            </label>
            <div className="text-sm text-slate-300">
              <Star className="mr-1 inline h-4 w-4 fill-[#fbbf24] text-[#fbbf24]" />
              {totalStars}/{CAREER.length * 3}
            </div>
          </div>
          <div className="mt-2 text-xs text-slate-400">
            Level {lvl + 1} · {save.xp} XP · {save.points} perk point{save.points === 1 ? '' : 's'} to spend
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-[#d4a34b]" style={{ width: `${(xpInto / 250) * 100}%` }} />
          </div>
          <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {PERKS.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/60 px-2.5 py-1.5">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white">
                    {p.label} <span className="font-mono text-xs text-[#fbbf24]">{save.perks[p.id]}/{PERK_MAX}</span>
                  </div>
                  <div className="truncate text-[11px] text-slate-400">{p.desc}</div>
                </div>
                <button
                  onClick={() => onSpendPerk(p.id)}
                  disabled={save.points <= 0 || save.perks[p.id] >= PERK_MAX}
                  aria-label={`Upgrade ${p.label}`}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-[#d4a34b] text-lg font-bold text-slate-950 disabled:bg-white/10 disabled:text-slate-500 cursor-pointer"
                >
                  +
                </button>
              </div>
            ))}
          </div>
        </div>
        <ol className="flex flex-col gap-1.5">
          {CAREER.map((l, i) => {
            const open = isUnlocked(save, i);
            return (
              <li key={l.id}>
                <button
                  disabled={!open}
                  onClick={() => {
                    setSelected(l);
                    setStage(save.seenIntro[l.id] ? 'brief' : 'story');
                  }}
                  className="flex w-full items-center gap-3 rounded-lg border border-white/8 bg-white/[0.04] px-3 py-2.5 text-left hover:bg-white/10 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#164030] font-mono text-sm font-bold text-white">
                    {open ? l.chapter : <Lock className="h-3.5 w-3.5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-white">{l.title}</span>
                    <span className="block truncate text-xs text-slate-400">
                      {l.kind === 'pitch' ? 'Pitching · ' : ''}
                      {l.setting}
                    </span>
                  </span>
                  <Stars n={save.stars[l.id] ?? 0} />
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    );
  })();

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center" role="dialog" aria-label="Career mode">
      <div
        className="relative max-h-[92dvh] w-full max-w-[620px] overflow-y-auto rounded-t-2xl border border-white/12 p-4 shadow-2xl sm:rounded-2xl sm:p-5"
        style={{ backgroundColor: 'rgba(11,17,26,0.97)' }}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-[0.12em] text-[#d4a34b]">Career</div>
            <h2 className="text-xl font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
              Road to Victory Field
            </h2>
          </div>
          <button onClick={onClose} aria-label="Close career" className="rounded-md p-2 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>
        {body}
      </div>
    </div>
  );
}
