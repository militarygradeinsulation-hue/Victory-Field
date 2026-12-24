import { useState } from 'react';
import {
  Award,
  Calendar,
  History,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Users,
} from 'lucide-react';
import { HISTORICAL_INDIANS_GAMES, type HistoricalGame } from '../data/historicalGames';

export interface HistoricalPlaybackSnapshot {
  active: boolean;
  game: HistoricalGame | null;
  playIndex: number;
  autoPlay: boolean;
  phase: 'idle' | 'playing' | 'cooldown';
}

interface HistoricalGamesPanelProps {
  playback: HistoricalPlaybackSnapshot;
  onStartGame: (game: HistoricalGame, startIndex?: number, autoPlay?: boolean) => void;
  onPlayIndex: (index: number) => void;
  onNextPlay: () => void;
  onPrevPlay: () => void;
  onToggleAuto: (auto: boolean) => void;
  onStopReplay: () => void;
  onWatchIn3D?: () => void;
}

const OUTCOME_BADGE: Record<string, string> = {
  WALKOFF: 'bg-amber-500 text-slate-950 font-extrabold',
  HR: 'bg-[#b51e2e] text-white font-bold',
  '3B': 'bg-emerald-500 text-slate-950 font-bold',
  '2B': 'bg-emerald-600/80 text-white font-bold',
  '1B': 'bg-sky-600/80 text-white font-semibold',
  BB: 'bg-indigo-500/70 text-white font-semibold',
  K: 'bg-slate-600 text-slate-100 font-semibold',
  OUT: 'bg-white/15 text-slate-200',
};

export function HistoricalGamesPanel({
  playback,
  onStartGame,
  onPlayIndex,
  onNextPlay,
  onPrevPlay,
  onToggleAuto,
  onStopReplay,
  onWatchIn3D,
}: HistoricalGamesPanelProps) {
  const [selectedId, setSelectedId] = useState<string>(
    playback.game?.id ?? HISTORICAL_INDIANS_GAMES[0].id,
  );
  const selectedGame =
    HISTORICAL_INDIANS_GAMES.find((g) => g.id === selectedId) ?? HISTORICAL_INDIANS_GAMES[0];
  const isPlayingThisGame = playback.active && playback.game?.id === selectedGame.id;

  return (
    <div className="space-y-4">
      {/* Banner + Active Replay Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d4a34b]/35 bg-[#102033] p-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#fef3c7]">
            <History className="h-4 w-4 text-[#d4a34b]" />
            Classic Victory Field games
          </div>
          <p className="mt-0.5 text-[11px] text-slate-300">
            Pick a classic game to replay it in 3D, play by play, with full lineups, uniforms and pitch speeds. Players and visiting clubs are fictional.
          </p>
        </div>

        {playback.active && playback.game && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onPrevPlay}
              disabled={playback.playIndex <= 0}
              className="rounded-md bg-white/10 p-1.5 text-white hover:bg-white/20 disabled:opacity-40 cursor-pointer"
              title="Previous Play"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onToggleAuto(!playback.autoPlay)}
              className="flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/20 cursor-pointer"
            >
              {playback.autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playback.autoPlay ? 'Pause Auto' : 'Auto Play'}
            </button>
            <button
              type="button"
              onClick={onNextPlay}
              className="rounded-md bg-white/10 p-1.5 text-white hover:bg-white/20 cursor-pointer"
              title="Next Play"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onStopReplay}
              className="flex items-center gap-1 rounded-md bg-[#b51e2e] px-2.5 py-1.5 text-[11px] font-bold text-white hover:brightness-110 cursor-pointer"
            >
              <Square className="h-3 w-3" />
              Exit Replay
            </button>
          </div>
        )}
      </div>

      {/* Game Selector Grid */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {HISTORICAL_INDIANS_GAMES.map((g) => {
          const isSelected = g.id === selectedGame.id;
          const isRunning = playback.active && playback.game?.id === g.id;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setSelectedId(g.id)}
              className={`flex flex-col justify-between rounded-xl border p-3 text-left transition cursor-pointer ${
                isSelected
                  ? 'border-[#d4a34b] bg-[#164030]/60 shadow-lg'
                  : 'border-white/10 bg-white/5 hover:bg-white/10'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-amber-300">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {g.date}
                  </span>
                  {isRunning && (
                    <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 font-bold text-emerald-300">
                      LIVE IN 3D
                    </span>
                  )}
                </div>
                <div className="mt-1 text-xs font-bold text-white">{g.title}</div>
                <div className="mt-1 text-[11px] text-slate-300">vs. {g.opponent}</div>
              </div>
              <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 text-[10px] font-mono text-slate-300">
                <span className="font-bold text-[#fef3c7]">{g.finalScore}</span>
                <span>Att: {g.attendance}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Game Details + 3D Launch + Play-by-Play */}
      <div className="grid gap-3 lg:grid-cols-[1fr_1.45fr]">
        {/* Left: Lineups & Matchup */}
        <div className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-3.5">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#d4a34b]">
              {selectedGame.date} · {selectedGame.weatherSummary}
            </div>
            <h3 className="mt-0.5 text-sm font-bold text-white">{selectedGame.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">{selectedGame.featuredHeadline}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onStartGame(selectedGame, 0, true);
                onWatchIn3D?.();
              }}
              className="flex items-center gap-1.5 rounded-lg bg-[#d4a34b] px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-[#e5b864] cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              {isPlayingThisGame ? 'Restart Full 3D Replay' : 'Watch Replay in 3D'}
            </button>
            <button
              type="button"
              onClick={() => onStartGame(selectedGame, 0, false)}
              className="rounded-lg border border-white/15 bg-white/8 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
            >
              Step Manually
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-lg border border-white/10 bg-black/25 p-2.5">
              <div className="flex items-center gap-1 font-bold text-emerald-300">
                <Users className="h-3 w-3" />
                Indy Lineup
              </div>
              <div className="mt-1 text-[10px] text-amber-200/90">
                SP: #{selectedGame.indiansPitcher.number} {selectedGame.indiansPitcher.name}
              </div>
              <div className="mt-1.5 space-y-0.5 font-mono text-[10px] text-slate-200">
                {selectedGame.indiansLineup.slice(0, 6).map((p, idx) => (
                  <div key={p.name} className="flex justify-between">
                    <span>
                      {idx + 1}. #{p.number} {p.name}
                    </span>
                    <span className="text-slate-400">
                      {p.pos} ({p.hand})
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-white/10 bg-black/25 p-2.5">
              <div className="flex items-center gap-1 font-bold text-sky-300">
                <Award className="h-3 w-3" />
                {selectedGame.opponentShort} Lineup
              </div>
              <div className="mt-1 text-[10px] text-sky-200/90">
                P: #{selectedGame.opponentPitcher.number} {selectedGame.opponentPitcher.name}
              </div>
              <div className="mt-1.5 space-y-0.5 font-mono text-[10px] text-slate-200">
                {selectedGame.opponentLineup.slice(0, 6).map((p, idx) => (
                  <div key={p.name} className="flex justify-between">
                    <span>
                      {idx + 1}. #{p.number} {p.name}
                    </span>
                    <span className="text-slate-400">
                      {p.pos} ({p.hand})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Interactive Play-by-Play Log */}
        <div className="flex flex-col rounded-xl border border-white/10 bg-white/5 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-[#fef3c7]">
              Play-by-Play Sequence ({selectedGame.plays.length} key moments)
            </span>
            <span className="text-[10px] text-slate-400">Click any play to execute it in 3D</span>
          </div>

          <div className="max-h-[300px] space-y-1.5 overflow-y-auto pr-1">
            {selectedGame.plays.map((ev, idx) => {
              const isCurrent = isPlayingThisGame && playback.playIndex === idx;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => {
                    if (isPlayingThisGame) {
                      onPlayIndex(idx);
                    } else {
                      onStartGame(selectedGame, idx, playback.autoPlay);
                    }
                  }}
                  className={`w-full rounded-lg border p-2.5 text-left transition cursor-pointer ${
                    isCurrent
                      ? 'border-[#d4a34b] bg-[#d4a34b]/15'
                      : 'border-white/8 bg-black/25 hover:border-white/25 hover:bg-white/8'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-mono text-[10px]">
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-amber-200">
                        {ev.isTop ? 'TOP' : 'BOT'} {ev.inning}
                      </span>
                      <span className={`rounded px-1.5 py-0.5 ${OUTCOME_BADGE[ev.outcome] ?? OUTCOME_BADGE.OUT}`}>
                        {ev.outcome}
                      </span>
                      <span className="text-slate-300">
                        {ev.pitchMph} mph {ev.pitchType}
                      </span>
                      {ev.exitMph && <span className="text-emerald-300">EV {ev.exitMph} mph</span>}
                    </div>
                    <span className="font-mono text-[10px] text-slate-400">
                      {selectedGame.opponentShort} {ev.scoreAwayAfter} – IND {ev.scoreHomeAfter}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-white">
                    #{ev.batterNumber} {ev.batterName} ({ev.batterHand}) vs. #{ev.pitcherNumber} {ev.pitcherName}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-300">{ev.call}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

    </div>
  );
}
