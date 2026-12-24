import { useEffect, useState } from 'react';
import { Check, Flame, Lightbulb, Lock, Pause, Play, RotateCcw, SlidersHorizontal, Trophy, X } from 'lucide-react';
import { StrikeZonePad } from './StrikeZonePad';
import { DuelControls } from './DuelControls';
import type { AimZone, DifficultyMode, KidGameState, PlayableGameMode } from '../types/stadium';

interface KidsGameHudProps {
  state: KidGameState;
  unlockedIds?: string[];
  coachTip?: string;
  onPitch: () => void;
  onSwing: () => void;
  onRestart: () => void;
  onTogglePause: () => void;
  onReplay: () => void;
  onChangeDifficulty: (d: DifficultyMode) => void;
  onChangeMode: (m: PlayableGameMode) => void;
  onChangeAim: (a: AimZone) => void;
  onExit: () => void;
  onAim?: (x: number, y: number) => void;
  onThrowDuel?: (type: string, x: number, y: number, meter: number) => void;
  onOpenCareer?: () => void;
}

export function KidsGameHud({
  state,
  unlockedIds,
  coachTip,
  onPitch,
  onSwing,
  onRestart,
  onTogglePause,
  onReplay,
  onChangeDifficulty,
  onChangeMode,
  onChangeAim,
  onExit,
  onAim,
  onThrowDuel,
  onOpenCareer,
}: KidsGameHudProps) {
  const [showOptions, setShowOptions] = useState(false);
  const [target, setTarget] = useState<{ x: number; y: number } | null>(null);
  const isDuel = state.mode === 'duel';
  const isCareer = state.mode === 'career' || !!state.career;

  // Arrow keys / WASD nudge the aim circle
  useEffect(() => {
    if (!state.active || isDuel || !(state.reach && state.reach > 0) || !onAim) return;
    const onKey = (e: KeyboardEvent) => {
      const step = e.shiftKey ? 0.2 : 0.08;
      const k = e.key.toLowerCase();
      let dx = 0;
      let dy = 0;
      if (k === 'arrowleft' || k === 'a') dx = -step;
      else if (k === 'arrowright' || k === 'd') dx = step;
      else if (k === 'arrowup' || k === 'w') dy = step;
      else if (k === 'arrowdown' || k === 's') dy = -step;
      else return;
      e.preventDefault();
      onAim((state.aimX ?? 0) + dx, (state.aimY ?? 2.45) + dy);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.active, state.reach, state.aimX, state.aimY, isDuel, onAim]);

  if (!state.active) return null;

  const progressPct = Math.min(100, Math.max(0, (state.timingProgress / 1.15) * 100));
  const sweetLeftPct = (state.sweetStart / 1.15) * 100;
  const sweetWidthPct = ((state.sweetEnd - state.sweetStart) / 1.15) * 100;
  const isDerby = state.mode === 'derby';
  const sweetMid = (state.sweetStart + state.sweetEnd) / 2;
  const timingDelta = state.timingProgress - sweetMid;
  const timingAbs = Math.abs(timingDelta);
  const swingGrade =
    state.phase === 'result' || state.phase === 'finished'
      ? state.lastDistanceFt <= 0 && state.lastPoints <= 0
        ? (timingDelta < 0 ? 'EARLY' : 'LATE')
        : timingAbs < 0.05
          ? 'PERFECT'
          : timingAbs < 0.12
            ? 'GOOD'
            : timingDelta < 0
              ? 'EARLY'
              : 'LATE'
      : null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(0.625rem,env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-1.5 px-2.5 sm:px-4">
      {/* Optional Compact Settings Popover (keeps main batting view completely clear) */}
      {showOptions && (
        <div
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-lg border border-white/14 px-2.5 py-2 shadow-xl"
          style={{ backgroundColor: 'rgba(11, 17, 26, 0.94)' }}
        >
          <div className="flex flex-wrap items-center justify-center gap-0.5 rounded-md bg-white/8 p-0.5">
            <button
              onClick={() => {
                onChangeMode('practice');
                setShowOptions(false);
              }}
              className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                state.mode === 'practice' ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              Practice
            </button>
            <button
              onClick={() => {
                onChangeMode('derby');
                setShowOptions(false);
              }}
              className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                isDerby ? 'bg-[#b51e2e] text-white' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              HR Derby
            </button>
            <button
              disabled={unlockedIds !== undefined && !unlockedIds.includes('mode_targets')}
              onClick={() => {
                onChangeMode('targets');
                setShowOptions(false);
              }}
              title={
                unlockedIds !== undefined && !unlockedIds.includes('mode_targets')
                  ? 'Unlock after 1 on-field round or 100 XP'
                  : 'Target Blitz Challenge'
              }
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                unlockedIds !== undefined && !unlockedIds.includes('mode_targets')
                  ? 'text-slate-500 cursor-not-allowed'
                  : state.mode === 'targets'
                    ? 'bg-amber-400 text-slate-950 font-semibold cursor-pointer'
                    : 'text-slate-300 hover:bg-white/10 cursor-pointer'
              }`}
            >
              {unlockedIds !== undefined && !unlockedIds.includes('mode_targets') && <Lock className="h-3 w-3" />}
              Target Blitz
            </button>
            <button
              onClick={() => {
                onChangeMode('match');
                setShowOptions(false);
              }}
              className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                state.mode === 'match' ? 'bg-[#b51e2e] text-white' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              3-Inning Game
            </button>
            <button
              disabled={unlockedIds !== undefined && !unlockedIds.includes('mode_clutch')}
              onClick={() => {
                onChangeMode('clutch');
                setShowOptions(false);
              }}
              title={
                unlockedIds !== undefined && !unlockedIds.includes('mode_clutch')
                  ? 'Unlock after 2 rounds, 2 HRs, or 240 XP'
                  : 'Bot 9th Walk-Off Clutch'
              }
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                unlockedIds !== undefined && !unlockedIds.includes('mode_clutch')
                  ? 'text-slate-500 cursor-not-allowed'
                  : state.mode === 'clutch'
                    ? 'bg-rose-500 text-white font-semibold cursor-pointer'
                    : 'text-slate-300 hover:bg-white/10 cursor-pointer'
              }`}
            >
              {unlockedIds !== undefined && !unlockedIds.includes('mode_clutch') && <Lock className="h-3 w-3" />}
              9th Clutch
            </button>
            <button
              onClick={() => {
                onChangeMode('duel');
                setShowOptions(false);
              }}
              className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                isDuel ? 'bg-[#b51e2e] text-white' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              Pitcher&apos;s Duel
            </button>
            {onOpenCareer && (
              <button
                onClick={() => {
                  onOpenCareer();
                  setShowOptions(false);
                }}
                className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                  isCareer ? 'bg-[#d4a34b] text-slate-950 font-semibold' : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                Career
              </button>
            )}
          </div>
          {!isCareer && <div className="flex items-center gap-0.5 rounded-md bg-white/8 p-0.5">
            {(['easy', 'allstar', 'pro'] as DifficultyMode[]).map((d) => {
              const proLocked = d === 'pro' && unlockedIds !== undefined && !unlockedIds.includes('diff_pro');
              return (
                <button
                  key={d}
                  disabled={proLocked}
                  onClick={() => {
                    onChangeDifficulty(d);
                    setShowOptions(false);
                  }}
                  title={proLocked ? 'Unlock after 3 rounds or 340 XP' : undefined}
                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    proLocked
                      ? 'text-slate-500 cursor-not-allowed'
                      : state.difficulty === d
                        ? 'bg-[#164030] text-white cursor-pointer'
                        : 'text-slate-300 hover:bg-white/10 cursor-pointer'
                  }`}
                >
                  {proLocked && <Lock className="h-3 w-3" />}
                  {d === 'easy' ? 'Easy' : d === 'allstar' ? 'All-Star' : 'Pro'}
                </button>
              );
            })}
          </div>}
        </div>
      )}

      {/* Info + strike zone pad row */}
      <div className="flex w-full max-w-[500px] items-end justify-between gap-2">
        <div className="pointer-events-auto flex min-w-0 max-w-[60%] flex-col gap-1">
          {state.career && (
            <div className="rounded-lg border border-white/12 px-2.5 py-1.5 text-[11px]" style={{ backgroundColor: 'rgba(11,17,26,0.85)' }}>
              <div className="mb-0.5 flex items-center gap-1 font-semibold text-[#d4a34b]">
                <Trophy className="h-3 w-3" /> {state.career.title}
              </div>
              {state.career.objectives.map((o, i) => (
                <div key={i} className={`flex items-center gap-1 ${o.done ? 'text-emerald-300' : 'text-slate-300'}`}>
                  {o.done ? <Check className="h-3 w-3 shrink-0" /> : <span className="h-3 w-3 shrink-0 rounded-full border border-slate-500" />}
                  <span className="truncate">{o.label}</span>
                </div>
              ))}
            </div>
          )}
          {(state.opponent || isDuel) && state.mode !== 'practice' && (
            <div className="truncate rounded-md px-2 py-1 text-[10px] text-slate-300" style={{ backgroundColor: 'rgba(11,17,26,0.7)' }}>
              {isDuel && state.duel
                ? `AB: ${state.duel.batter.name} (${state.duel.batter.pos}, bats ${state.duel.batter.bats}) · K ${state.duel.k} · BB ${state.duel.bb} · H ${state.duel.h} · ${state.duel.pitchCount} pitches`
                : `P: ${state.opponent?.name}${state.stats && state.stats.pa > 0 ? ` · You ${state.stats.h}-for-${state.stats.ab}${state.stats.hr ? `, ${state.stats.hr} HR` : ''}${state.stats.bb ? `, ${state.stats.bb} BB` : ''}` : ''}`}
            </div>
          )}
          {state.playLabel && state.phase === 'result' && (
            <div className="truncate rounded-md px-2 py-1 font-mono text-[10px] text-[#fbbf24]" style={{ backgroundColor: 'rgba(11,17,26,0.7)' }}>
              {state.playLabel}
            </div>
          )}
          {state.scouting && !isDuel && state.phase !== 'pitching' && (
            <div className="truncate rounded-md px-2 py-1 text-[10px] italic text-sky-200" style={{ backgroundColor: 'rgba(11,17,26,0.7)' }}>
              Scouting: {state.scouting}
            </div>
          )}
        </div>
        <StrikeZonePad
          state={state}
          mode={isDuel ? 'pitch' : 'bat'}
          mirror={isDuel}
          onAim={onAim}
          onSwing={onSwing}
          target={isDuel ? (target ?? { x: 0, y: 2.55 }) : null}
          onTarget={(x, y) => setTarget({ x, y })}
        />
      </div>

      {/* Sleek Single-Band Batting Dock tucked cleanly at the bottom edge */}
      <div
        className="pointer-events-auto w-full max-w-[500px] rounded-xl border border-white/14 px-3 py-2 shadow-2xl"
        style={{ backgroundColor: 'rgba(11, 17, 26, 0.88)' }}
      >
        {/* Top Micro Row: Score + Aim + Options + Exit */}
        <div className="flex items-center justify-between gap-2 tabular-nums">
          <div className="flex items-center gap-2 text-xs text-slate-200 min-w-0 truncate">
            {state.mode === 'practice' ? (
              <>
                <span className="font-mono font-bold text-sky-300">PRACTICE</span>
                <span className="text-slate-500">·</span>
                <span className="font-mono text-[#fbbf24]">{state.homeRuns} HR</span>
                <span className="text-slate-500">·</span>
                <span className="font-mono text-slate-300">Unscored</span>
              </>
            ) : state.mode === 'targets' ? (
              <>
                <span className="font-mono font-bold text-amber-300">TARGETS</span>
                <span className="text-slate-500">·</span>
                <span className="font-mono font-bold text-white">{state.score}</span>
                <span className="text-slate-500">·</span>
                <span className="font-mono text-emerald-300">
                  {state.targetChallenge?.targetsHit ?? 0} hit
                  {(state.targetChallenge?.combo ?? 0) > 1 ? ` (x${state.targetChallenge?.combo})` : ''}
                </span>
                <span className="text-slate-500">·</span>
                <span className="font-mono text-sky-300">{state.pitchesLeft} left</span>
                {state.targetChallenge?.targetName && (
                  <>
                    <span className="hidden sm:inline text-slate-500">·</span>
                    <span className="hidden sm:inline font-mono text-[10px] text-amber-200">
                      {state.targetChallenge.targetName}
                    </span>
                  </>
                )}
              </>
            ) : state.mode === 'clutch' ? (
              <>
                <span className="font-mono font-bold text-rose-300">CLUTCH</span>
                <span className="text-slate-500">·</span>
                <span className="font-mono font-bold text-white">
                  {state.homeScore}–{state.awayScore}
                </span>
                <span className="text-slate-500">·</span>
                <span className="font-mono text-[#fbbf24]">Bot 9</span>
                <span className="text-slate-500">·</span>
                <span className="font-mono text-sky-300">
                  {state.balls}-{state.strikes} ({state.outs}O)
                </span>
              </>
            ) : isDerby ? (
              <>
                <span className="font-mono font-bold text-white">{state.score.toLocaleString()} ft</span>
                <span className="text-slate-500">·</span>
                <span className="font-mono text-[#fbbf24]">{state.homeRuns} HR</span>
                <span className="text-slate-500">·</span>
                <span className={`font-mono ${(state.timeLeft ?? 0) <= 15 ? 'text-rose-300' : 'text-sky-300'}`}>
                  {state.timeLeft !== undefined
                    ? `${Math.floor(state.timeLeft / 60)}:${String(Math.floor(state.timeLeft % 60)).padStart(2, '0')}`
                    : `${state.pitchesLeft} left`}
                </span>
                {state.bestScore > 0 && (
                  <span className="hidden sm:inline font-mono text-[10px] text-slate-400">
                    Best {state.bestScore}
                  </span>
                )}
                {state.streak >= 2 && (
                  <span className="inline-flex items-center gap-0.5 font-mono text-[#fbbf24]">
                    <Flame className="h-3 w-3" />
                    {state.streak}
                  </span>
                )}
              </>
            ) : (
              <>
                <span className="font-mono font-bold text-white">
                  {state.homeScore}–{state.awayScore}
                </span>
                <span className="text-slate-500">·</span>
                <span className="font-mono text-[#fbbf24]">Inn {state.inning}</span>
                <span className="text-slate-500">·</span>
                <span className="font-mono text-sky-300">
                  {state.balls}-{state.strikes} ({state.outs}O)
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {!isDuel && <div className="flex items-center gap-0.5 rounded bg-white/8 p-0.5">
              {([
                ['lf', 'LF'],
                ['cf', 'CF'],
                ['rf', 'RF'],
              ] as [AimZone, string][]).map(([zone, label]) => (
                <button
                  key={zone}
                  onClick={() => onChangeAim(zone)}
                  title={`Aim ${label}`}
                  className={`rounded px-1.5 py-0.5 text-[10px] font-mono font-semibold cursor-pointer transition-colors ${
                    state.aim === zone ? 'bg-[#d4a34b] text-slate-950' : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>}
            <button
              onClick={onReplay}
              aria-label="Instant replay"
              title="Instant Replay (R)"
              className="rounded p-1 text-slate-300 hover:bg-white/10 hover:text-[#fbbf24] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={onTogglePause}
              aria-label={state.paused ? 'Resume' : 'Pause'}
              title="Pause / Resume (P)"
              className={`rounded p-1 transition-colors cursor-pointer ${
                state.paused ? 'bg-[#d4a34b] text-slate-950' : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {state.paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={() => setShowOptions((v) => !v)}
              aria-label="Batting options"
              title="Mode & difficulty"
              className={`rounded p-1 transition-colors cursor-pointer ${
                showOptions ? 'bg-white/20 text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={onExit}
              aria-label="Exit batting"
              title="Exit batting"
              className="rounded p-1 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {isDuel && onThrowDuel && <DuelControls state={state} target={target} onThrow={onThrowDuel} />}
        {isDuel && (
          <div className="mt-1 truncate text-[11px] text-slate-200">{state.lastBanner}</div>
        )}
        {/* Thin Timing Meter + Primary Action Side by Side */}
        {!isDuel && <div className="mt-2 flex items-center gap-2.5">
          <div className="flex-1 min-w-0">
            <div className="relative h-4 w-full overflow-hidden rounded-full border border-white/15 bg-slate-900">
              <div
                className="absolute top-0 bottom-0 bg-emerald-600/75"
                style={{ left: `${sweetLeftPct}%`, width: `${sweetWidthPct}%` }}
              />
              <div
                className="absolute top-0 bottom-0 bg-amber-400/85"
                style={{
                  left: `${sweetLeftPct + sweetWidthPct * 0.28}%`,
                  width: `${sweetWidthPct * 0.44}%`,
                }}
              />
              {state.phase === 'pitching' && (
                <div
                  className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#b51e2e] bg-white shadow"
                  style={{ left: `${progressPct}%` }}
                />
              )}
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-[11px] leading-none">
              <span className="text-slate-200 truncate">{state.lastBanner}</span>
              {state.phase === 'pitching' && (
                <span className="font-mono shrink-0 text-[11px] font-bold tracking-wide" style={{ color: state.pitchInfo?.revealed ? state.pitchInfo.color : '#7dd3fc' }}>
                  {state.pitchInfo?.revealed ? `${state.pitchInfo.mph} MPH · ${state.pitchInfo.type.toUpperCase()}` : 'READING PITCH...'}
                </span>
              )}
              {state.phase === 'result' && state.lastDistanceFt > 0 && (
                <span className="font-mono text-[#fbbf24] shrink-0">{state.lastDistanceFt} ft</span>
              )}
            </div>
            {state.hintText && (
              <div className="mt-1 truncate text-[10px] text-slate-400">
                {state.paused ? 'PAUSED - tap Play or press P to resume.' : state.hintText}
              </div>
            )}
          </div>

          <div className="shrink-0">
            {state.phase === 'ready' && (
              <button
                onClick={onPitch}
                className="rounded-lg bg-[#164030] px-4 py-2 text-sm font-bold tracking-wide text-white hover:bg-[#1e5440] active:bg-[#1e5440] transition-colors whitespace-nowrap cursor-pointer"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                PITCH
              </button>
            )}
            {state.phase === 'result' && (
              <div className="flex items-center gap-2 px-1 py-1">
                {swingGrade && (
                  <span
                    className={`rounded px-2 py-1 text-[10px] font-black tracking-wider ${
                      swingGrade === 'PERFECT'
                        ? 'bg-amber-400 text-slate-950'
                        : swingGrade === 'GOOD'
                          ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-400/30'
                          : 'bg-white/10 text-slate-200 border border-white/10'
                    }`}
                  >
                    {swingGrade}
                  </span>
                )}
                <div className="text-xs font-mono font-semibold text-[#fbbf24] tabular-nums whitespace-nowrap">
                  {state.lastPoints > 0 ? `+${state.lastPoints}` : state.lastDistanceFt > 0 ? `${state.lastDistanceFt} ft` : 'Next...'}
                </div>
              </div>
            )}
            {state.phase === 'finished' && (
              <button
                onClick={onRestart}
                className="flex items-center gap-1 rounded-lg bg-[#d4a34b] px-3 py-2 text-xs font-bold text-slate-950 hover:bg-[#e3b55f] transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Again</span>
              </button>
            )}
          </div>
        </div>}
        {coachTip && (
          <div className="mt-1.5 flex items-center gap-1.5 border-t border-white/10 pt-1 text-[10.5px] text-emerald-200">
            <Lightbulb className="h-3 w-3 shrink-0 text-amber-300" />
            <span className="truncate">{coachTip}</span>
          </div>
        )}
      </div>
    </div>
  );
}
