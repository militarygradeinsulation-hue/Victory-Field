import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  GitBranch,
  GraduationCap,
  Handshake,
  History,
  Mic,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  BOARD_MEMBERS,
  type AcademyLesson,
  type DecisionTrailEntry,
  type EntertainerAct,
  type SeasonScheduleItem,
} from '../data/indySchedule';
import type { HistoricalGame } from '../data/historicalGames';
import { formatMoney } from '../data/franchiseData';
import {
  AVAILABLE_AI_VOICES,
  VOICE_STYLE_PROMPTS,
  type CommentatorPersona,
  type VoiceEngineStatus,
  type VoiceStylePreset,
} from '../engine/commentator';
import type { FranchiseState } from '../types/franchise';
import type { VenueDrawerTab } from '../types/stadium';
import { HistoricalGamesPanel, type HistoricalPlaybackSnapshot } from './HistoricalGamesPanel';
import { IndyAiHubPanel } from './IndyAiHubPanel';

export type StudioTab =
  | 'schedule'
  | 'historical'
  | 'ai-hub'
  | 'entertainers'
  | 'trail'
  | 'board'
  | 'academy'
  | 'voice';

interface LiveIndySyncResult {
  summary: string;
  sources: { url: string; title?: string }[];
  syncedAt: string;
}

interface FranchiseStudioModalProps {
  open: boolean;
  initialTab?: StudioTab;
  onClose: () => void;
  franchise: FranchiseState;
  schedule: SeasonScheduleItem[];
  entertainers: EntertainerAct[];
  decisionTrail: DecisionTrailEntry[];
  boardReport: {
    score: number;
    label: string;
    memberMoods: { id: string; score: number; note: string }[];
  };
  lessons: AcademyLesson[];
  completedLessonIds: string[];
  onCompleteLesson: (lessonId: string) => void;
  onSaveLessonDraft: (lessonId: string, updated: Partial<Pick<AcademyLesson, 'conceptSummary' | 'victoryFieldExample' | 'sourceNote'>>) => void;
  onNegotiateEntertainer: (
    actId: string,
    offerFee: number,
    perks: { vipSuite: boolean; radioPromo: boolean; revShare: boolean },
    targetDay: number,
  ) => { status: 'accepted' | 'counter' | 'rejected'; message: string; counterFee?: number };
  voiceStatus: VoiceEngineStatus;
  voiceConfig: { personaVoices: Record<CommentatorPersona, string>; stylePreset: VoiceStylePreset };
  onUpdateVoice: (persona: CommentatorPersona, voiceId: string) => void;
  onUpdateStylePreset: (preset: VoiceStylePreset) => void;
  onPreviewVoice: (text: string, persona: CommentatorPersona, voiceId?: string) => void;
  historicalPlayback: HistoricalPlaybackSnapshot;
  onStartHistoricalGame: (game: HistoricalGame, startIndex?: number, autoPlay?: boolean) => void;
  onPlayHistoricalIndex: (index: number) => void;
  onNextHistoricalPlay: () => void;
  onPrevHistoricalPlay: () => void;
  onToggleHistoricalAuto: (auto: boolean) => void;
  onStopHistoricalGame: () => void;
  onFocusLandmark: (landmarkId: string) => void;
  onOpenDrawer: (tab: VenueDrawerTab) => void;
}

export function FranchiseStudioModal({
  open,
  initialTab = 'schedule',
  onClose,
  franchise,
  schedule,
  entertainers,
  decisionTrail,
  boardReport,
  lessons,
  completedLessonIds,
  onCompleteLesson,
  onSaveLessonDraft,
  onNegotiateEntertainer,
  voiceStatus,
  voiceConfig,
  onUpdateVoice,
  onUpdateStylePreset,
  onPreviewVoice,
  historicalPlayback,
  onStartHistoricalGame,
  onPlayHistoricalIndex,
  onNextHistoricalPlay,
  onPrevHistoricalPlay,
  onToggleHistoricalAuto,
  onStopHistoricalGame,
  onFocusLandmark,
  onOpenDrawer,
}: FranchiseStudioModalProps) {
  const [tab, setTab] = useState<StudioTab>(initialTab);
  const [syncingIndy, setSyncingIndy] = useState(false);
  const [indySync, setIndySync] = useState<LiveIndySyncResult | null>(null);
  const [indySyncError, setIndySyncError] = useState<string | null>(null);

  // Entertainer negotiation state
  const [selectedActId, setSelectedActId] = useState<string>(entertainers[0]?.id ?? 'ent-brass');
  const selectedAct = entertainers.find((a) => a.id === selectedActId) ?? entertainers[0];
  const [offerFee, setOfferFee] = useState<number>(Math.round((selectedAct?.askingFee ?? 10000) * 0.85));
  const [perkVip, setPerkVip] = useState(false);
  const [perkRadio, setPerkRadio] = useState(false);
  const [perkShare, setPerkShare] = useState(false);
  const [targetDay, setTargetDay] = useState<number>(schedule[0]?.day ?? 1);
  const [negFeedback, setNegFeedback] = useState<{ status: string; message: string; counterFee?: number } | null>(null);

  // Academy state
  const [activeLessonId, setActiveLessonId] = useState<string>(lessons[0]?.id ?? 'les-pricing');
  const [pickedOption, setPickedOption] = useState<string | null>(null);
  const [resourceSearch, setResourceSearch] = useState('');
  const [academyMode, setAcademyMode] = useState<'learn' | 'resources' | 'instructor'>('learn');
  const activeLesson = lessons.find((l) => l.id === activeLessonId) ?? lessons[0];
  const [draftSummary, setDraftSummary] = useState(activeLesson?.conceptSummary ?? '');
  const [draftExample, setDraftExample] = useState(activeLesson?.victoryFieldExample ?? '');
  const [draftSource, setDraftSource] = useState(activeLesson?.sourceNote ?? '');

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (activeLesson) {
      setDraftSummary(activeLesson.conceptSummary);
      setDraftExample(activeLesson.victoryFieldExample);
      setDraftSource(activeLesson.sourceNote);
    }
  }, [activeLesson?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Voice optimizer state
  const [testLine, setTestLine] = useState(
    'And a towering drive to deep left-center! Watch the fans rise at Victory Field—while Hot Corner Dogs clears out fast!',
  );
  const [testPersona, setTestPersona] = useState<CommentatorPersona>('pbp');

  const filteredResources = useMemo(() => {
    const q = resourceSearch.trim().toLowerCase();
    return lessons.filter(
      (l) =>
        !q ||
        l.title.toLowerCase().includes(q) ||
        l.topic.toLowerCase().includes(q) ||
        l.sourceNote.toLowerCase().includes(q) ||
        l.conceptSummary.toLowerCase().includes(q),
    );
  }, [lessons, resourceSearch]);

  if (!open) return null;

  const handleSelectAct = (act: EntertainerAct) => {
    setSelectedActId(act.id);
    setOfferFee(Math.round(act.askingFee * 0.85));
    setNegFeedback(null);
  };

  const handleSyncLiveIndy = async () => {
    setSyncingIndy(true);
    setIndySyncError(null);
    try {
      const resp = await fetch('/api/indy-events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          focus: 'downtown sports, Gen Con, Indiana State Fair, Indy 500, school calendar, and road closures',
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as Partial<LiveIndySyncResult> & { error?: string };
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      setIndySync({
        summary: data.summary || '',
        sources: data.sources || [],
        syncedAt: data.syncedAt || new Date().toISOString(),
      });
    } catch (err: unknown) {
      setIndySyncError(err instanceof Error ? err.message : 'Unable to sync live Indianapolis events.');
    } finally {
      setSyncingIndy(false);
    }
  };

  const handleExportBoardPacket = () => {
    const packet = {
      generatedAt: new Date().toISOString(),
      franchiseDay: franchise.day,
      cash: franchise.cash,
      attendanceFillPct: franchise.fillPct,
      buzz: franchise.buzz,
      reputation: franchise.reputation,
      equitySoldPct: franchise.equitySoldPct,
      boardConfidence: boardReport,
      recentDecisions: decisionTrail.slice(0, 12),
      completedLessons: completedLessonIds,
    };
    const blob = new Blob([JSON.stringify(packet, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `victory-field-board-packet-day-${franchise.day}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadWorksheet = () => {
    const md = [
      `# Victory Field Business Playbook & Study Guide`,
      `Exported: ${new Date().toLocaleString()}`,
      `Progress: ${completedLessonIds.length}/${lessons.length} lessons completed`,
      '',
      ...lessons.map(
        (l) =>
          `## ${l.order}. ${l.title} (${l.topic})\n- Objective: ${l.objective}\n- Concept: ${l.conceptSummary}\n- Victory Field Example: ${l.victoryFieldExample}\n- Source: ${l.sourceNote}\n`,
      ),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'victory-field-business-workbook.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectLesson = (l: AcademyLesson) => {
    setActiveLessonId(l.id);
    setPickedOption(null);
    setDraftSummary(l.conceptSummary);
    setDraftExample(l.victoryFieldExample);
    setDraftSource(l.sourceNote);
  };

  const tabs: { id: StudioTab; label: string; icon: React.ReactNode }[] = [
    { id: 'schedule', label: 'Schedule', icon: <Calendar className="h-3.5 w-3.5" /> },
    { id: 'historical', label: 'Replay Games', icon: <History className="h-3.5 w-3.5" /> },
    { id: 'ai-hub', label: 'Indy AI Hub', icon: <Sparkles className="h-3.5 w-3.5" /> },
    { id: 'entertainers', label: 'Entertainers', icon: <Handshake className="h-3.5 w-3.5" /> },
    { id: 'trail', label: `Trail (${decisionTrail.length})`, icon: <GitBranch className="h-3.5 w-3.5" /> },
    { id: 'board', label: `Board ${boardReport.score}`, icon: <Users className="h-3.5 w-3.5" /> },
    { id: 'academy', label: `Learn ${completedLessonIds.length}/${lessons.length}`, icon: <GraduationCap className="h-3.5 w-3.5" /> },
    { id: 'voice', label: 'Voice', icon: <Mic className="h-3.5 w-3.5" /> },
  ];

  const nextLesson = lessons.find((l) => !completedLessonIds.includes(l.id));
  const selectedOptionObj = activeLesson?.options.find((o) => o.id === pickedOption);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-5"
      style={{ backgroundColor: 'rgba(6, 10, 18, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Victory Field Franchise Studio"
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-[980px] flex-col overflow-hidden rounded-2xl border border-[#d4a34b]/35 text-white shadow-2xl"
        style={{ backgroundColor: '#0c1524' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#f3efe6] sm:text-base">
              <Sparkles className="h-4 w-4 shrink-0 text-[#d4a34b]" />
              Franchise Studio · Indy Schedule, Trail &amp; Voice
            </h2>
            <p className="truncate text-[11px] text-slate-400">
              Real Indianapolis calendar context, cause-and-effect trail, talent deals, investor board &amp; AI broadcast voice
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            aria-label="Close Franchise Studio"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-white/10 px-3 py-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[#164030] text-[#fef3c7] ring-1 ring-[#d4a34b]'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* ---------------- TAB 1: SEASON SCHEDULE & LIVE INDY EVENTS ---------------- */}
          {tab === 'schedule' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#fef3c7]">
                    2026 Indianapolis Season Schedule &amp; Conflict Radar
                  </div>
                  <div className="text-[11px] text-slate-300">
                    Reference data anchored to real 2026 Indy dates (Indy 500, Gen Con, State Fair, pro football and basketball, and school days).
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSyncLiveIndy}
                  disabled={syncingIndy}
                  className="flex shrink-0 items-center gap-1.5 rounded-lg bg-[#d4a34b] px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-[#e5b864] disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncingIndy ? 'animate-spin' : ''}`} />
                  {syncingIndy ? 'Syncing…' : 'Sync Live Indy Events'}
                </button>
              </div>

              {indySyncError && (
                <div className="rounded-lg border border-amber-400/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
                  Live sync unavailable: {indySyncError} (Showing verified 2026 reference schedule below.)
                </div>
              )}

              {indySync && (
                <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/30 p-3">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-200">
                    <span>Live Google Search Sync — Indianapolis Downtown Events</span>
                    <span className="font-mono text-[10px] font-normal text-emerald-300/80">
                      Synced {new Date(indySync.syncedAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <div className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-200">
                    {indySync.summary}
                  </div>
                  {indySync.sources.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {indySync.sources.map((s) => (
                        <a
                          key={s.url}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-300/30 bg-white/5 px-2 py-0.5 text-[10px] text-emerald-200 hover:bg-white/10"
                        >
                          <ExternalLink className="h-2.5 w-2.5" />
                          {s.title || new URL(s.url).hostname}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                {schedule.map((item) => {
                  const isToday = item.day === franchise.day;
                  const bookedEnt = entertainers.find((e) => e.hiredForDay === item.day);
                  return (
                    <div
                      key={item.day}
                      className={`rounded-xl border p-3 ${
                        item.competingEvent?.severity === 'high'
                          ? 'border-rose-500/45 bg-rose-950/25'
                          : isToday
                            ? 'border-[#d4a34b]/60 bg-[#164030]/40'
                            : 'border-white/10 bg-white/5'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#d4a34b]">
                              Day {item.day} · {item.dateLabel} ({item.weekday})
                            </span>
                            {isToday && (
                              <span className="rounded bg-[#d4a34b] px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                                CURRENT
                              </span>
                            )}
                            {item.schoolDay && (
                              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200">
                                IPS School Night (-12% families)
                              </span>
                            )}
                            {item.needsEntertainer && !bookedEnt && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                                Needs Entertainer
                              </span>
                            )}
                            {bookedEnt && (
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                                Booked: {bookedEnt.name}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-sm font-semibold text-white">
                            vs {item.opponent} · <span className="text-slate-300">{item.homeTheme}</span>
                          </div>
                        </div>

                        {item.needsEntertainer && !bookedEnt && (
                          <button
                            type="button"
                            onClick={() => {
                              setTargetDay(item.day);
                              setTab('entertainers');
                            }}
                            className="rounded-lg border border-amber-300/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                          >
                            Book Talent
                          </button>
                        )}
                      </div>

                      {item.competingEvent && (
                        <div className="mt-2 rounded-lg border border-white/10 bg-black/25 p-2 text-xs">
                          <div className="flex flex-wrap items-center gap-1.5 font-semibold text-amber-200">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              Conflict: {item.competingEvent.name} ({item.competingEvent.venue})
                            </span>
                            <span className="font-mono text-rose-300">
                              {item.competingEvent.attendanceImpactPct}% pull
                            </span>
                            {item.competingEvent.trafficSpike && (
                              <span className="text-[10px] text-amber-300">· Downtown Traffic Spike</span>
                            )}
                          </div>
                          <div className="mt-1 text-[11px] text-slate-300">
                            <span className="font-semibold text-emerald-300">Suggested Counter:</span>{' '}
                            {item.competingEvent.suggestion}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ---------------- TAB 2: ENTERTAINER HIRING & NEGOTIATION ---------------- */}
          {tab === 'entertainers' && selectedAct && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Available Talent Roster
                </div>
                {entertainers.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => handleSelectAct(act)}
                    className={`flex w-full flex-col rounded-xl border p-3 text-left transition ${
                      selectedAct.id === act.id
                        ? 'border-[#d4a34b] bg-[#164030]/40'
                        : 'border-white/10 bg-white/5 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white">{act.name}</span>
                      <span className="font-mono text-xs font-bold text-[#fbbf24]">
                        Ask {formatMoney(act.askingFee)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-300">
                      {act.genre} · Popularity {act.popularity}/100 · +{act.seatsPull.toLocaleString()} fans
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[10px]">
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-slate-200">
                        +{act.buzzBoost} buzz
                      </span>
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-slate-200">
                        +{act.concessionLiftPct}% food sales
                      </span>
                      {act.schoolNightFriendly && (
                        <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-sky-200">
                          School-Night Fit
                        </span>
                      )}
                      {act.hiredForDay && (
                        <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 font-semibold text-emerald-200">
                          Booked Day {act.hiredForDay} ({formatMoney(act.agreedFee ?? act.askingFee)})
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>

              {/* Negotiation Table */}
              <div className="rounded-xl border border-[#d4a34b]/35 bg-white/5 p-4 space-y-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#d4a34b]">
                    Contract Negotiation Desk
                  </div>
                  <h3 className="mt-0.5 text-base font-bold text-white">{selectedAct.name}</h3>
                  <p className="mt-1 text-xs text-slate-300">{selectedAct.pitch}</p>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300">
                    Target Homestand Day
                  </label>
                  <select
                    value={targetDay}
                    onChange={(e) => setTargetDay(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b111a] px-2.5 py-1.5 text-xs text-white"
                  >
                    {schedule.map((s) => (
                      <option key={s.day} value={s.day}>
                        Day {s.day} · {s.dateLabel} — {s.homeTheme}
                        {s.competingEvent ? ` (vs ${s.competingEvent.name})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">Your Cash Offer</span>
                    <span className="font-mono text-sm font-bold text-[#fbbf24]">
                      {formatMoney(offerFee)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={Math.round(selectedAct.askingFee * 0.5)}
                    max={Math.round(selectedAct.askingFee * 1.1)}
                    step={250}
                    value={offerFee}
                    onChange={(e) => setOfferFee(Number(e.target.value))}
                    className="vf-slider mt-1.5 w-full"
                  />
                  <div className="mt-0.5 flex justify-between text-[10px] text-slate-400">
                    <span>Aggressive ({formatMoney(Math.round(selectedAct.askingFee * 0.5))})</span>
                    <span>Full Ask ({formatMoney(selectedAct.askingFee)})</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-300">
                    Trade Non-Cash Perks (Lowers Minimum Cash Needed!)
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 text-xs">
                    <input type="checkbox" checked={perkVip} onChange={(e) => setPerkVip(e.target.checked)} />
                    <span>VIP Hospitality Suite (+$1.1k perceived value)</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 text-xs">
                    <input type="checkbox" checked={perkRadio} onChange={(e) => setPerkRadio(e.target.checked)} />
                    <span>Radio &amp; Jumbotron Cross-Promo (+$950 perceived value)</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 text-xs">
                    <input type="checkbox" checked={perkShare} onChange={(e) => setPerkShare(e.target.checked)} />
                    <span>5% Merch Stand Split (+$1.4k perceived value)</span>
                  </label>
                </div>

                <div className="rounded-lg bg-black/30 p-2 text-[11px] text-slate-300">
                  Estimated return: +{selectedAct.seatsPull.toLocaleString()} fans ≈{' '}
                  <span className="font-mono font-semibold text-emerald-300">
                    {formatMoney(selectedAct.seatsPull * (franchise.ticketPrice + 10))}
                  </span>{' '}
                  gross revenue vs {formatMoney(offerFee)} cash offer.
                </div>

                <button
                  type="button"
                  disabled={Boolean(selectedAct.hiredForDay)}
                  onClick={() => {
                    const res = onNegotiateEntertainer(
                      selectedAct.id,
                      offerFee,
                      { vipSuite: perkVip, radioPromo: perkRadio, revShare: perkShare },
                      targetDay,
                    );
                    setNegFeedback(res);
                    if (res.counterFee) setOfferFee(res.counterFee);
                  }}
                  className="w-full rounded-xl bg-[#d4a34b] py-2 text-xs font-bold text-slate-950 transition hover:bg-[#e5b864] disabled:opacity-50"
                >
                  {selectedAct.hiredForDay ? `Already Booked for Day ${selectedAct.hiredForDay}` : 'Submit Offer'}
                </button>

                {negFeedback && (
                  <div
                    className={`rounded-lg border p-2.5 text-xs ${
                      negFeedback.status === 'accepted'
                        ? 'border-emerald-400/45 bg-emerald-950/40 text-emerald-200'
                        : negFeedback.status === 'counter'
                          ? 'border-amber-400/45 bg-amber-950/40 text-amber-200'
                          : 'border-rose-400/45 bg-rose-950/40 text-rose-200'
                    }`}
                  >
                    <div className="font-bold uppercase">{negFeedback.status}</div>
                    <div className="mt-0.5">{negFeedback.message}</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ---------------- TAB 3: CAUSE & EFFECT DECISION TRAIL ---------------- */}
          {tab === 'trail' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-slate-300">
                <strong className="text-[#fef3c7]">Cause-and-Effect Trail:</strong> Every major move logs what actually happened—plus a side-by-side <em>&ldquo;What Would&apos;ve Happened&rdquo;</em> counterfactual and the business lesson behind it.
              </div>

              {decisionTrail.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-white/5 p-6 text-center text-xs text-slate-400">
                  Make a scenario choice, resolve a live bottleneck, negotiate with an entertainer, or sign a sponsor to start building your causal decision trail!
                </div>
              ) : (
                <div className="space-y-2.5">
                  {decisionTrail.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-white/12 bg-white/5 p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-[#164030] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#fef3c7]">
                            Day {entry.day} · {entry.category}
                          </span>
                          <span className="text-xs font-bold text-white">{entry.title}</span>
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[10px] tabular-nums">
                          <span className={entry.cashDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                            {entry.cashDelta >= 0 ? '+' : ''}
                            {formatMoney(entry.cashDelta)}
                          </span>
                          <span className={entry.buzzDelta >= 0 ? 'text-sky-300' : 'text-amber-300'}>
                            {entry.buzzDelta >= 0 ? '+' : ''}
                            {entry.buzzDelta} buzz
                          </span>
                          <span className={entry.boardDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                            Board {entry.boardDelta >= 0 ? '+' : ''}
                            {entry.boardDelta}
                          </span>
                        </div>
                      </div>

                      <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                        <div className="rounded-lg border border-emerald-400/30 bg-emerald-950/30 p-2 text-xs">
                          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-300">
                            <ArrowRight className="h-3 w-3" /> Because You Chose: {entry.chosenLabel}
                          </div>
                          <div className="mt-1 text-slate-200">{entry.happened}</div>
                        </div>
                        <div className="rounded-lg border border-amber-400/25 bg-amber-950/25 p-2 text-xs">
                          <div className="text-[10px] font-bold uppercase text-amber-300">
                            If You Did Instead: {entry.alternativeLabel}
                          </div>
                          <div className="mt-1 text-slate-300">{entry.wouldHaveHappened}</div>
                        </div>
                      </div>

                      <div className="mt-2 rounded-lg bg-black/25 px-2.5 py-1.5 text-[11px] text-sky-200">
                        <strong>Business Lesson:</strong> {entry.businessLesson}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ---------------- TAB 4: INVESTOR BOARD KPI SHOWCASE ---------------- */}
          {tab === 'board' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d4a34b]/40 bg-[#164030]/40 p-4">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#d4a34b]">
                    Investor Board Confidence
                  </div>
                  <div className="mt-0.5 flex items-baseline gap-2">
                    <span className="font-mono text-3xl font-bold text-white tabular-nums">
                      {boardReport.score}/100
                    </span>
                    <span className="text-sm font-semibold text-emerald-300">{boardReport.label}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-300">
                    Next Board Review in {5 - ((franchise.day - 1) % 5)} game day(s) · Equity sold: {franchise.equitySoldPct}%
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleExportBoardPacket}
                  className="flex items-center gap-1.5 rounded-lg bg-[#d4a34b] px-3 py-2 text-xs font-bold text-slate-950 hover:bg-[#e5b864]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Board Packet
                </button>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-4">
                {[
                  { label: 'Seat Fill %', value: `${franchise.fillPct}%`, target: 'Target 65%' },
                  { label: 'Cash Reserve', value: formatMoney(franchise.cash), target: 'Target $80k+' },
                  { label: 'Fan Buzz', value: `${franchise.buzz}/100`, target: 'Target 65+' },
                  {
                    label: 'Active Sponsors',
                    value: String(franchise.sponsors.filter((s) => s.active).length),
                    target: 'Target 2+',
                  },
                ].map((k) => (
                  <div key={k.label} className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">{k.label}</div>
                    <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">{k.value}</div>
                    <div className="text-[10px] text-emerald-300/80">{k.target}</div>
                  </div>
                ))}
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                {BOARD_MEMBERS.map((m) => {
                  const mood = boardReport.memberMoods.find((x) => x.id === m.id);
                  const sc = mood?.score ?? 50;
                  return (
                    <div key={m.id} className="rounded-xl border border-white/10 bg-white/5 p-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-bold text-white">{m.name}</div>
                          <div className="text-[10px] text-slate-400">{m.title}</div>
                        </div>
                        <span
                          className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
                            sc >= 75
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : sc >= 55
                                ? 'bg-amber-500/20 text-amber-200'
                                : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {sc}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className={sc >= 75 ? 'h-full bg-emerald-400' : sc >= 55 ? 'h-full bg-amber-400' : 'h-full bg-rose-400'}
                          style={{ width: `${sc}%` }}
                        />
                      </div>
                      <p className="mt-2 text-[11px] text-slate-300">{mood?.note}</p>
                      <p className="mt-1 text-[10px] text-slate-400">Focus: {m.focus}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ---------------- TAB 5: BUSINESS ACADEMY ---------------- */}
          {tab === 'academy' && activeLesson && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {([
                    ['learn', 'Learning Path'],
                    ['resources', 'Resource Shelf'],
                    ['instructor', 'Instructor Drafts'],
                  ] as const).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setAcademyMode(m)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        academyMode === m ? 'bg-[#d4a34b] text-slate-950' : 'bg-white/10 text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-300">
                  <Award className="h-3.5 w-3.5 text-[#d4a34b]" />
                  <span>
                    {completedLessonIds.length}/{lessons.length} completed
                    {nextLesson ? ` · Next: ${nextLesson.title}` : ' · All complete!'}
                  </span>
                </div>
              </div>

              {academyMode === 'learn' && (
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-1.5">
                    {lessons.map((l) => {
                      const done = completedLessonIds.includes(l.id);
                      return (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => selectLesson(l)}
                          className={`flex w-full items-start gap-2 rounded-xl border p-2.5 text-left text-xs transition ${
                            l.id === activeLesson.id
                              ? 'border-[#d4a34b] bg-[#164030]/40'
                              : 'border-white/10 bg-white/5 hover:border-white/25'
                          }`}
                        >
                          <CheckCircle2
                            className={`mt-0.5 h-4 w-4 shrink-0 ${done ? 'text-emerald-400' : 'text-slate-500'}`}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-white">
                              {l.order}. {l.title}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {l.topic} · ~{l.minutes} min
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-4 md:col-span-2">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#d4a34b]">
                        {activeLesson.topic} · Objective
                      </div>
                      <h3 className="text-base font-bold text-white">{activeLesson.title}</h3>
                      <p className="mt-1 text-xs text-emerald-200">{activeLesson.objective}</p>
                    </div>

                    <p className="text-xs leading-relaxed text-slate-200">{activeLesson.conceptSummary}</p>
                    <div className="rounded-lg border border-sky-400/25 bg-sky-950/30 p-2.5 text-xs text-sky-100">
                      <strong>At Victory Field:</strong> {activeLesson.victoryFieldExample}
                    </div>

                    <div className="space-y-2 border-t border-white/10 pt-3">
                      <div className="text-xs font-bold text-[#fef3c7]">
                        Practice Check: {activeLesson.quizQuestion}
                      </div>
                      {activeLesson.options.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setPickedOption(opt.id);
                            if (opt.correct) onCompleteLesson(activeLesson.id);
                          }}
                          className={`w-full rounded-lg border px-3 py-2 text-left text-xs transition ${
                            pickedOption === opt.id
                              ? opt.correct
                                ? 'border-emerald-400 bg-emerald-950/50 text-emerald-100'
                                : 'border-rose-400 bg-rose-950/50 text-rose-100'
                              : 'border-white/12 bg-black/25 text-slate-200 hover:bg-white/10'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}

                      {selectedOptionObj && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/30 p-2.5 text-xs">
                          <span className={selectedOptionObj.correct ? 'text-emerald-300' : 'text-amber-200'}>
                            {selectedOptionObj.explanation}
                          </span>
                          {!selectedOptionObj.correct && (
                            <button
                              type="button"
                              onClick={() => setPickedOption(null)}
                              className="rounded bg-white/10 px-2 py-1 text-[10px] font-semibold text-white"
                            >
                              Retry
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {academyMode === 'resources' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={resourceSearch}
                        onChange={(e) => setResourceSearch(e.target.value)}
                        placeholder="Search lessons, topics, or sources…"
                        className="w-full rounded-lg border border-white/15 bg-black/30 py-1.5 pl-8 pr-3 text-xs text-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleDownloadWorksheet}
                      className="flex items-center gap-1.5 rounded-lg bg-[#d4a34b] px-3 py-1.5 text-xs font-bold text-slate-950"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Download Study Guide (.md)
                    </button>
                  </div>
                  <div className="space-y-2">
                    {filteredResources.map((r) => (
                      <div key={r.id} className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs">
                        <div className="font-bold text-white">{r.title}</div>
                        <div className="mt-0.5 text-slate-300">{r.conceptSummary}</div>
                        <div className="mt-1 text-[10px] text-amber-200/80">Source: {r.sourceNote}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {academyMode === 'instructor' && (
                <div className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-4 text-xs">
                  <div className="rounded-lg border border-amber-400/30 bg-amber-950/30 px-3 py-2 text-[11px] text-amber-200">
                    Local-only workspace: edit lesson drafts and preview assessments on this device. No external enrollment or grading service is connected.
                  </div>
                  <select
                    value={activeLesson.id}
                    onChange={(e) => {
                      const found = lessons.find((l) => l.id === e.target.value);
                      if (found) selectLesson(found);
                    }}
                    className="w-full rounded-lg border border-white/15 bg-black/30 px-2.5 py-1.5 text-white"
                  >
                    {lessons.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.order}. {l.title}
                      </option>
                    ))}
                  </select>
                  <textarea
                    value={draftSummary}
                    onChange={(e) => setDraftSummary(e.target.value)}
                    rows={3}
                    className="w-full rounded-lg border border-white/15 bg-black/30 p-2 text-white"
                    placeholder="Lesson concept summary"
                  />
                  <textarea
                    value={draftExample}
                    onChange={(e) => setDraftExample(e.target.value)}
                    rows={2}
                    className="w-full rounded-lg border border-white/15 bg-black/30 p-2 text-white"
                    placeholder="Victory Field example"
                  />
                  <input
                    type="text"
                    value={draftSource}
                    onChange={(e) => setDraftSource(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-black/30 px-2.5 py-1.5 text-white"
                    placeholder="Editable source citation"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onSaveLessonDraft(activeLesson.id, {
                        conceptSummary: draftSummary,
                        victoryFieldExample: draftExample,
                        sourceNote: draftSource,
                      })
                    }
                    className="rounded-lg bg-emerald-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    Save Local Draft
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ---------------- TAB 6: HUMAN AI VOICE STUDIO & TONE OPTIMIZER ---------------- */}
          {tab === 'voice' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 p-3">
                <div>
                  <div className="text-sm font-bold text-white">Human Broadcast Voice Studio</div>
                  <div className="text-[11px] text-slate-300">
                    Powered by Gemini 3.8 TTS via server route <span className="font-mono">/api/tts</span> for natural, human cadence (with smart local fallback if offline).
                  </div>
                </div>
                <span
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    voiceStatus === 'human-ai'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : voiceStatus === 'browser-fallback'
                        ? 'bg-amber-500/20 text-amber-200'
                        : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {voiceStatus === 'human-ai'
                    ? 'Active: Human AI Voice'
                    : voiceStatus === 'browser-fallback'
                      ? 'Fallback: Local Browser Voice'
                      : 'Voice Muted'}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {(['pbp', 'analyst', 'hint', 'radio'] as CommentatorPersona[]).map((p) => (
                  <div key={p} className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <div className="text-xs font-bold text-white">
                      {p === 'pbp'
                        ? 'Jack (Play-by-Play)'
                        : p === 'analyst'
                          ? 'Maya (Ops Analyst)'
                          : p === 'hint'
                            ? 'Suite Advisor'
                            : 'WVF 1070 Indy Radio'}
                    </div>
                    <select
                      value={voiceConfig.personaVoices[p]}
                      onChange={(e) => onUpdateVoice(p, e.target.value)}
                      className="mt-2 w-full rounded-lg border border-white/15 bg-black/30 px-2 py-1.5 text-xs text-white"
                    >
                      {AVAILABLE_AI_VOICES.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label} — {v.role}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div>
                <div className="mb-1.5 text-xs font-bold text-slate-300">Delivery Tone Preset</div>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(VOICE_STYLE_PROMPTS) as VoiceStylePreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onUpdateStylePreset(preset)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        voiceConfig.stylePreset === preset
                          ? 'bg-[#164030] text-[#fef3c7] ring-1 ring-[#d4a34b]'
                          : 'bg-white/8 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Voice Tone Optimizer Preview & Rubric */}
              <div className="rounded-xl border border-white/10 bg-white/5 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#fef3c7]">Tone Preview &amp; Quality Profile</span>
                  <div className="flex gap-2 font-mono text-[10px]">
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300">
                      Warmth: {voiceStatus === 'browser-fallback' ? '68%' : '94%'}
                    </span>
                    <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-sky-300">
                      Clarity: {voiceStatus === 'browser-fallback' ? '76%' : '96%'}
                    </span>
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-200">
                      Pacing: {voiceConfig.stylePreset === 'Excited Play-by-Play' ? 'Upbeat' : 'Natural'}
                    </span>
                  </div>
                </div>
                <textarea
                  value={testLine}
                  onChange={(e) => setTestLine(e.target.value)}
                  rows={2}
                  className="w-full rounded-lg border border-white/15 bg-black/30 p-2 text-xs text-white"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <select
                    value={testPersona}
                    onChange={(e) => setTestPersona(e.target.value as CommentatorPersona)}
                    className="rounded-lg border border-white/15 bg-black/30 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="pbp">Test as Jack (Play-by-Play)</option>
                    <option value="analyst">Test as Maya (Ops Analyst)</option>
                    <option value="hint">Test as Suite Advisor</option>
                    <option value="radio">Test as WVF 1070 Indy Radio</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => onPreviewVoice(testLine, testPersona)}
                    className="flex items-center gap-1.5 rounded-lg bg-[#d4a34b] px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-[#e5b864]"
                  >
                    <Mic className="h-3.5 w-3.5" />
                    Test Human Voice
                  </button>
                </div>
              </div>
            </div>
          )}
          {tab === 'historical' && (
            <HistoricalGamesPanel
              playback={historicalPlayback}
              onStartGame={onStartHistoricalGame}
              onPlayIndex={onPlayHistoricalIndex}
              onNextPlay={onNextHistoricalPlay}
              onPrevPlay={onPrevHistoricalPlay}
              onToggleAuto={onToggleHistoricalAuto}
              onStopReplay={onStopHistoricalGame}
              onWatchIn3D={onClose}
            />
          )}

          {tab === 'ai-hub' && (
            <IndyAiHubPanel
              onFocusLandmark={onFocusLandmark}
              onJumpToHistoricalTab={() => setTab('historical')}
              onJumpToAcademyTab={() => setTab('academy')}
              onOpenDrawer={onOpenDrawer}
              onCloseModal={onClose}
            />
          )}
        </div>
      </div>
    </div>
  );
}
