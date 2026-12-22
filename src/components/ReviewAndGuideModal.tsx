import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Download,
  HelpCircle,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import { computeReviewSummary } from '../data/liveEvents';
import type {
  ChallengeItem,
  FranchiseState,
  ScoreHistoryEntry,
} from '../types/franchise';

type GuideTab = 'challenges' | 'guide' | 'review';

interface ReviewAndGuideModalProps {
  open: boolean;
  initialTab?: GuideTab;
  onClose: () => void;
  franchise: FranchiseState;
  challenges: ChallengeItem[];
  scoreHistory: ScoreHistoryEntry[];
  replayUsed: boolean;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  onExportScenario: () => void;
  onImportScenario: (file: File) => void;
}

export function ReviewAndGuideModal({
  open,
  initialTab = 'challenges',
  onClose,
  franchise,
  challenges,
  scoreHistory,
  replayUsed,
  reducedMotion,
  onToggleReducedMotion,
  onExportScenario,
  onImportScenario,
}: ReviewAndGuideModalProps) {
  const [tab, setTab] = useState<GuideTab>(initialTab);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const summary = computeReviewSummary(franchise, challenges, scoreHistory, replayUsed);
  const bestScores = [...scoreHistory].sort((a, b) => b.score - a.score).slice(0, 6);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(6, 10, 18, 0.74)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Challenges, Guide, and Scenario Export"
    >
      <div
        className="flex max-h-[86dvh] w-full max-w-[700px] flex-col overflow-hidden rounded-2xl border border-[#d4a34b]/30 shadow-2xl"
        style={{ backgroundColor: '#0c1524' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {([
              ['challenges', 'Challenges & Scores', Trophy],
              ['guide', 'Guide & Accessibility', HelpCircle],
              ['review', 'Review & Export', CheckCircle2],
            ] as const).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === id
                    ? 'bg-[#d4a34b] text-slate-950'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <button
            onClick={onClose}
            aria-label="Close guide"
            className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 text-slate-100">
          {tab === 'challenges' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#d4a34b]">
                  Optional Ballpark Challenges
                </h3>
                <div className="mt-2 space-y-2">
                  {challenges.map((c) => {
                    const pct = Math.min(100, Math.round((c.progress / Math.max(1, c.target)) * 100));
                    return (
                      <div
                        key={c.id}
                        className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            {c.completed ? (
                              <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-400 shrink-0" />
                            ) : (
                              <Circle className="mt-0.5 h-4 w-4 text-slate-500 shrink-0" />
                            )}
                            <div>
                              <div className="text-xs font-bold text-white">{c.title}</div>
                              <div className="text-[11px] text-slate-400">{c.description}</div>
                            </div>
                          </div>
                          <span className="font-mono text-[11px] text-[#fbbf24] tabular-nums shrink-0">
                            {Math.min(c.progress, c.target)}/{c.target}
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full transition-all ${c.completed ? 'bg-emerald-400' : 'bg-[#d4a34b]'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#d4a34b]">
                  Local Best-Score History
                </h3>
                {bestScores.length === 0 ? (
                  <p className="mt-1.5 rounded-xl border border-dashed border-white/15 bg-white/5 p-3 text-xs text-slate-400">
                    No completed rounds yet. Tap <strong>Bat (B)</strong> and finish an HR Derby or 3-Inning game to save your high scores locally.
                  </p>
                ) : (
                  <div className="mt-2 overflow-hidden rounded-xl border border-white/10">
                    <table className="w-full text-left text-xs tabular-nums">
                      <thead className="bg-white/8 text-[10px] uppercase tracking-wider text-slate-400">
                        <tr>
                          <th className="px-3 py-2">Mode</th>
                          <th className="px-3 py-2">Difficulty</th>
                          <th className="px-3 py-2 text-right">Score</th>
                          <th className="px-3 py-2 text-right">HR</th>
                          <th className="px-3 py-2 text-right">Hits</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/8">
                        {bestScores.map((s) => (
                          <tr key={s.id} className="bg-white/2">
                            <td className="px-3 py-2 font-medium capitalize">{s.mode}</td>
                            <td className="px-3 py-2 text-slate-400 capitalize">{s.difficulty}</td>
                            <td className="px-3 py-2 text-right font-mono font-bold text-[#fbbf24]">{s.score}</td>
                            <td className="px-3 py-2 text-right font-mono">{s.homeRuns}</td>
                            <td className="px-3 py-2 text-right font-mono">{s.hits}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'guide' && (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <h3 className="font-bold text-[#fbbf24]">How to Play (Owner + Batter Loop)</h3>
                <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-slate-300">
                  <li>Watch the live in-game clock, weather shifts, rush-hour traffic, and construction alerts.</li>
                  <li>Respond quickly to concourse rushes, staff no-shows, and weather drops before fan buzz dips.</li>
                  <li>Open <strong>Office (O)</strong> to tune ticket price, hire staff, run promos, and sign sponsors.</li>
                  <li>Tap <strong>Bat (B)</strong> anytime for unscored <strong>Practice</strong>, <strong>HR Derby</strong>, or a <strong>3-Inning Match</strong>.</li>
                  <li>Use <strong>Replay (R)</strong> after any hit for slow-mo broadcast review from smooth camera follow angles.</li>
                </ol>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <h3 className="font-bold text-[#fbbf24]">Keyboard &amp; Touch Controls</h3>
                <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-slate-300">
                  <div><kbd className="rounded bg-white/12 px-1.5 py-0.5 font-mono">O</kbd> Owner&apos;s Office</div>
                  <div><kbd className="rounded bg-white/12 px-1.5 py-0.5 font-mono">B</kbd> Enter / Exit Batting</div>
                  <div><kbd className="rounded bg-white/12 px-1.5 py-0.5 font-mono">Space</kbd> Pitch / Swing</div>
                  <div><kbd className="rounded bg-white/12 px-1.5 py-0.5 font-mono">R</kbd> Instant Replay</div>
                  <div><kbd className="rounded bg-white/12 px-1.5 py-0.5 font-mono">P</kbd> Pause / Resume Round</div>
                  <div><kbd className="rounded bg-white/12 px-1.5 py-0.5 font-mono">H</kbd> Show / Hide Dock</div>
                  <div className="col-span-2 text-slate-400">Drag/pinch 3D scene to orbit &amp; zoom; tap players, stands, or seats to jump in.</div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
                <div>
                  <div className="font-bold text-white">Reduced Motion Mode</div>
                  <div className="text-[11px] text-slate-400">
                    Turns off auto-orbit, camera swoop pulses, and flashing indicators.
                  </div>
                </div>
                <button
                  onClick={onToggleReducedMotion}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                    reducedMotion
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-white/12 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  {reducedMotion ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-3 text-[11px] text-amber-100">
                <strong>Data honesty note:</strong> Game clock, traffic delays, road friction, weather events, finances, audio, and commentator voices run 100% locally in your browser with zero paid AI calls and no cloud account sync. Only the optional neighborhood map loads live Google Maps tiles.
              </div>
            </div>
          )}

          {tab === 'review' && (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-[#d4a34b]/35 bg-[#164030]/40 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#fbbf24]">
                  Recommended Next Step
                </div>
                <p className="mt-1 text-sm font-medium text-white">{summary.nextAction}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <div className="font-bold text-emerald-400">Completed ({summary.completed.length})</div>
                  <ul className="mt-1.5 space-y-1 text-[11px] text-slate-300">
                    {summary.completed.length === 0 ? (
                      <li className="text-slate-500">Just getting started!</li>
                    ) : (
                      summary.completed.map((item) => (
                        <li key={item} className="flex items-start gap-1.5">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))
                    )}
                  </ul>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <div className="font-bold text-amber-300">Still Open ({summary.missing.length})</div>
                  <ul className="mt-1.5 space-y-1 text-[11px] text-slate-300">
                    {summary.missing.length === 0 ? (
                      <li className="text-emerald-300">Everything complete!</li>
                    ) : (
                      summary.missing.map((item) => (
                        <li key={item} className="flex items-start gap-1.5">
                          <Circle className="mt-0.5 h-3.5 w-3.5 text-amber-300 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <h3 className="font-bold text-white">Scenario Export &amp; Reload (JSON)</h3>
                <p className="mt-1 text-[11px] text-slate-400">
                  Capture the exact clock, weather, traffic bottleneck, active alert, franchise finances, challenges, and scores to share or reload anytime.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    onClick={onExportScenario}
                    className="flex items-center gap-1.5 rounded-lg bg-[#d4a34b] px-3 py-2 text-xs font-bold text-slate-950 hover:bg-[#e5b55c] transition-colors cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export Scenario JSON</span>
                  </button>
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="flex items-center gap-1.5 rounded-lg bg-white/12 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Load Scenario JSON</span>
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onImportScenario(f);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
