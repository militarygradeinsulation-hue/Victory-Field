import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  Briefcase,
  Building2,
  Camera,
  Download,
  Eye,
  Flame,
  Handshake,
  Lightbulb,
  Lock,
  Megaphone,
  Minus,
  PackagePlus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  computeOperationalExceptions,
  computePriceForecastCurve,
  estimateProjectedDemand,
  exportFranchiseCsv,
  formatMoney,
} from '../data/franchiseData';
import { COMPANY_TIER_CONFIG } from '../data/progression';
import type { CompanyDifficulty, FranchiseState, OwnerTab, SavedAnalyticsView } from '../types/franchise';
import type { CameraPresetId, GameSnapshot } from '../types/stadium';

interface OwnerHubDrawerProps {
  open: boolean;
  onClose: () => void;
  state: FranchiseState;
  game: GameSnapshot;
  weather: string;
  autoSim: boolean;
  opsHeatmapVisible: boolean;
  coachTipsOn?: boolean;
  unlockedIds?: string[];
  onToggleOpsHeatmap: () => void;
  onToggleAutoSim: () => void;
  onRunGameDay: () => void;
  onChangeTicketPrice: (price: number) => void;
  onChangeCompanyTier?: (tier: CompanyDifficulty, resetSeason: boolean) => void;
  onOpenWalkthrough?: () => void;
  onHireOrUpgradeStaff: (staffId: string) => void;
  onLaunchCampaign: (campaignId: string) => void;
  onBookEvent: (eventId: string) => void;
  onSignSponsor: (sponsorId: string) => void;
  onAcceptInvestor: (investorId: string) => void;
  onBuyUpgrade: (upgradeId: string) => void;
  onReallocateShift: (standId: string, delta: number) => void;
  onRestockStand: (standId: string, amountPct: number, cost: number) => void;
  onTriggerMascotSurge: () => void;
  onSaveAnalyticsView: (view: Omit<SavedAnalyticsView, 'id'>) => void;
  onJumpCamera: (preset: CameraPresetId) => void;
  onResetFranchise: () => void;
  onReplayIntro: () => void;
  hasPendingScenario: boolean;
  onOpenScenario: () => void;
  /** Run the Club tier decides which tabs show */
  allowedTabs?: OwnerTab[];
  financePanel?: React.ReactNode;
  tierLabel?: string;
}

export function OwnerHubDrawer({
  open,
  onClose,
  state,
  game,
  weather,
  autoSim,
  opsHeatmapVisible,
  coachTipsOn,
  unlockedIds,
  onToggleOpsHeatmap,
  onToggleAutoSim,
  onRunGameDay,
  onChangeTicketPrice,
  onChangeCompanyTier,
  onOpenWalkthrough,
  onHireOrUpgradeStaff,
  onLaunchCampaign,
  onBookEvent,
  onSignSponsor,
  onAcceptInvestor,
  onBuyUpgrade,
  onReallocateShift,
  onRestockStand,
  onTriggerMascotSurge,
  onSaveAnalyticsView,
  onJumpCamera,
  onResetFranchise,
  onReplayIntro,
  hasPendingScenario,
  onOpenScenario,
  allowedTabs,
  financePanel,
  tierLabel,
}: OwnerHubDrawerProps) {
  const [tab, setTab] = useState<OwnerTab>('overview');
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | 'wins' | 'sellouts'>('all');
  const [periodLimit, setPeriodLimit] = useState<5 | 10 | 40>(10);
  const [showCompare, setShowCompare] = useState<boolean>(true);
  const [drillRowDay, setDrillRowDay] = useState<number | null>(null);

  const proj = useMemo(() => estimateProjectedDemand(state, weather), [state, weather]);
  const forecastCurve = useMemo(() => computePriceForecastCurve(state, weather), [state, weather]);
  const exceptions = useMemo(() => computeOperationalExceptions(state, weather), [state, weather]);

  if (!open) return null;

  const last = state.history[0];
  const pendingEvent = state.events.find((e) => e.id === state.pendingEventId);

  // Apply interactive filters + period slice
  const filteredRows = state.history.filter((row) => {
    if (outcomeFilter === 'wins') return row.won;
    if (outcomeFilter === 'sellouts') return row.fillPct >= 95;
    return true;
  });
  const activeSlice = filteredRows.slice(0, periodLimit);
  const priorSlice = filteredRows.slice(periodLimit, periodLimit * 2);

  const avgFill =
    activeSlice.length > 0
      ? Math.round(activeSlice.reduce((s, r) => s + r.fillPct, 0) / activeSlice.length)
      : state.fillPct;
  const avgNet =
    activeSlice.length > 0
      ? Math.round(activeSlice.reduce((s, r) => s + r.net, 0) / activeSlice.length)
      : 0;
  const priorAvgNet =
    priorSlice.length > 0
      ? Math.round(priorSlice.reduce((s, r) => s + r.net, 0) / priorSlice.length)
      : null;

  const simGamesCount = state.history.filter((r) => (r.source ?? 'seed') === 'simulated').length;
  const criticalStandCount = (state.liveStands ?? []).filter(
    (s) => s.inventoryPct <= 30 || s.queueMin >= 7.5,
  ).length;

  // Elasticity curve SVG geometry
  const maxCurveNet = Math.max(1, ...forecastCurve.map((p) => p.projectedNet));
  const minCurveNet = Math.min(0, ...forecastCurve.map((p) => p.projectedNet));
  const curveSpan = Math.max(1000, maxCurveNet - minCurveNet);
  const bestPoint = forecastCurve.reduce(
    (best, pt) => (pt.projectedNet > best.projectedNet ? pt : best),
    forecastCurve[0],
  );
  const currentCurvePt =
    forecastCurve.reduce((closest, pt) =>
      Math.abs(pt.price - state.ticketPrice) < Math.abs(closest.price - state.ticketPrice) ? pt : closest,
    ) ?? forecastCurve[0];

  const getCurveXY = (price: number, net: number) => {
    const x = ((price - 10) / 42) * 260 + 10;
    const y = 62 - ((net - minCurveNet) / curveSpan) * 52;
    return { x, y };
  };

  // Crowd mood tinting for interactive Victory Field seating chart
  const priceHeat = state.ticketPrice - proj.idealPrice;
  const avgQueue =
    (state.liveStands ?? []).reduce((s, st) => s + st.queueMin, 0) /
    Math.max(1, (state.liveStands ?? []).length);
  const sectionColor = (bias: number) => {
    const eff = state.fillPct + bias - Math.max(0, priceHeat * 2.2) - Math.max(0, (avgQueue - 4.5) * 4);
    if (eff >= 86) return '#d4a34b';
    if (eff >= 60) return '#22a06b';
    if (eff >= 38) return '#3b82f6';
    return '#9f1239';
  };

  const handleExportCsv = () => {
    const csv = exportFranchiseCsv(activeSlice);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `victory-field-s${state.season}-d${state.day}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSavePreset = () => {
    const label = `${outcomeFilter === 'all' ? 'All' : outcomeFilter === 'wins' ? 'Wins' : 'Sellout'} · ${periodLimit}G`;
    onSaveAnalyticsView({
      name: label,
      outcomeFilter,
      periodLimit,
    });
  };

  return (
    <aside
      aria-label="Owner's Luxury Suite"
      className="pointer-events-auto fixed top-0 right-0 bottom-0 z-40 flex w-full sm:w-[448px] flex-col border-l border-[#d4a34b]/25 shadow-2xl"
      style={{ backgroundColor: 'rgba(11, 18, 30, 0.96)' }}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 pt-[max(0.875rem,env(safe-area-inset-top))] pb-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2
              className="text-xl font-bold leading-none tracking-wide text-[#f3efe6]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Owner’s Suite
            </h2>
            <span className="font-mono text-[10px] text-emerald-300/90 tabular-nums">
              {game.homeScore}–{game.awayScore} {game.isTop ? 'T' : 'B'}{game.inning}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
            S{state.season} D{state.day} · {state.wins}–{state.losses} · {state.sellouts} Sellouts ·{' '}
            <span className={simGamesCount > 0 ? 'text-emerald-300' : 'text-amber-300'}>
              {simGamesCount > 0 ? `Live Sim (${simGamesCount}g)` : 'Seed baseline'}
            </span>
          </p>
        </div>
        <button
          onClick={onClose}
          aria-label="Close Owner's Suite"
          className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Key Measures Strip */}
      <div className="grid grid-cols-4 border-b border-white/10 px-3 py-2 text-center tabular-nums">
        <div title="Current franchise operating treasury">
          <div className="text-[10px] text-slate-400">Cash</div>
          <div className="font-mono text-xs sm:text-sm font-bold text-[#fbbf24]">
            {formatMoney(state.cash)}
          </div>
        </div>
        <div title={`Sold / ${state.capacity.toLocaleString()} Victory Field seats`}>
          <div className="text-[10px] text-slate-400">Fill</div>
          <div className="font-mono text-xs sm:text-sm font-bold text-emerald-400">
            {state.fillPct}%
          </div>
        </div>
        <div title="Local Indianapolis hype & fan demand multiplier (0-100)">
          <div className="text-[10px] text-slate-400">Buzz</div>
          <div className="font-mono text-xs sm:text-sm font-bold text-sky-300">
            {state.buzz}
          </div>
        </div>
        <div title="Avg per-fan concession + merch spend">
          <div className="text-[10px] text-slate-400">Spend/Fan</div>
          <div className="font-mono text-xs sm:text-sm font-bold text-white">
            ${proj.spendPerFan.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Tab Bar (5 Concise Sections) */}
      <div className="flex items-center gap-0.5 border-b border-white/10 px-2.5 py-1.5 overflow-x-auto no-scrollbar">
        {([
          ['overview', 'Suite', TrendingUp],
          ['ops', criticalStandCount > 0 ? `Ops (${criticalStandCount})` : 'Ops', PackagePlus],
          ['staff', 'Staff', Users],
          ['marketing', 'Promo', Megaphone],
          ['deals', 'Deals', Handshake],
          ['finance', 'Finance', TrendingUp],
        ] as [OwnerTab, string, typeof TrendingUp][])
          .filter(([id]) => (allowedTabs ? allowedTabs.includes(id) : id !== 'finance'))
          .map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === id
                ? 'bg-[#b51e2e] text-white'
                : id === 'ops' && criticalStandCount > 0
                  ? 'text-amber-300 hover:bg-white/10'
                  : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Scrollable Workspace Body */}
      <div className="vf-scroll flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {tierLabel && <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#d4a34b]">{tierLabel} club</div>}
        {tab === 'finance' && financePanel}
        {tab === 'overview' && (
          <>
            {onChangeCompanyTier && (
              <div className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-200">Company Complexity Tier</span>
                  <span className="text-[10.5px] text-amber-300 font-mono">
                    {COMPANY_TIER_CONFIG[state.companyTier ?? 'minor_league'].label}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['rookie', 'minor_league', 'pro'] as CompanyDifficulty[]).map((t) => {
                    const spec = COMPANY_TIER_CONFIG[t];
                    const isLocked = t === 'pro' && unlockedIds !== undefined && !unlockedIds.includes('tier_pro');
                    const active = (state.companyTier ?? 'minor_league') === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        disabled={isLocked}
                        onClick={() => onChangeCompanyTier(t, false)}
                        title={isLocked ? 'Simulate 4 game days or reach 300 XP to unlock Pro Executive' : spec.tagline}
                        className={`inline-flex items-center justify-center gap-1 rounded px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          isLocked
                            ? 'bg-white/5 text-slate-500 cursor-not-allowed'
                            : active
                              ? 'bg-amber-500 text-slate-950 cursor-default'
                              : 'bg-white/8 text-slate-300 hover:bg-white/16 cursor-pointer'
                        }`}
                      >
                        {isLocked && <Lock className="h-3 w-3" />}
                        {t === 'rookie' ? 'Rookie' : t === 'minor_league' ? 'Minor Lg' : 'Pro'}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {coachTipsOn && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-2 text-[11px] text-emerald-100">
                <div className="flex items-start gap-1.5 min-w-0">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-300 shrink-0 mt-0.5" />
                  <span>
                    Coach Tip: Keep tickets near ~${proj.idealPrice} to build sellout momentum before raising premium pricing.
                  </span>
                </div>
                {onOpenWalkthrough && (
                  <button
                    type="button"
                    onClick={onOpenWalkthrough}
                    className="rounded bg-emerald-500/25 px-2 py-1 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Guide
                  </button>
                )}
              </div>
            )}

            {/* Interactive Victory Field Crowd Mood Seating Map */}
            <section className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
              <div className="flex items-center justify-between text-[11px] mb-1.5">
                <span className="font-semibold text-slate-200">Live Bowl & Crowd Mood Map</span>
                <span className="font-mono text-slate-400 tabular-nums">
                  {state.ticketsSold.toLocaleString()} / {state.capacity.toLocaleString()} · Tap zone
                </span>
              </div>
              <div className="flex items-center gap-3">
                <svg viewBox="0 0 180 120" className="w-40 h-28 shrink-0">
                  {/* Outfield Berm (LF) */}
                  <path
                    d="M 16 42 Q 36 14 78 12 L 82 32 Q 52 34 38 52 Z"
                    fill={sectionColor(10)}
                    opacity={0.85}
                    className="cursor-pointer hover:opacity-100"
                    onClick={() => onJumpCamera('lawn')}
                  >
                    <title>Left Field Berm Lawn — Click to view in 3D</title>
                  </path>
                  {/* Upper Deck */}
                  <path
                    d="M 18 70 Q 90 124 162 70 L 150 62 Q 90 108 30 62 Z"
                    fill={sectionColor(-14)}
                    opacity={0.82}
                    className="cursor-pointer hover:opacity-100"
                    onClick={() => onJumpCamera('upperdeck')}
                  >
                    <title>Upper Deck — Click to view in 3D</title>
                  </path>
                  {/* 3B Lower Bowl */}
                  <path
                    d="M 32 58 Q 52 84 74 92 L 78 78 Q 62 72 48 54 Z"
                    fill={sectionColor(4)}
                    opacity={0.9}
                    className="cursor-pointer hover:opacity-100"
                    onClick={() => onJumpCamera('dugout3b')}
                  >
                    <title>3rd Base Lower Bowl — Click to view in 3D</title>
                  </path>
                  {/* Home Plate Box */}
                  <path
                    d="M 74 94 Q 90 100 106 94 L 102 79 Q 90 84 78 79 Z"
                    fill={sectionColor(12)}
                    opacity={0.95}
                    className="cursor-pointer hover:opacity-100"
                    onClick={() => onJumpCamera('homeplate')}
                  >
                    <title>Home Plate Box — Click to view in 3D</title>
                  </path>
                  {/* 1B Lower Bowl */}
                  <path
                    d="M 106 92 Q 128 84 148 58 L 132 54 Q 118 72 102 78 Z"
                    fill={sectionColor(2)}
                    opacity={0.9}
                    className="cursor-pointer hover:opacity-100"
                    onClick={() => onJumpCamera('dugout1b')}
                  >
                    <title>1st Base Lower Bowl — Click to view in 3D</title>
                  </path>
                  {/* Field Grass + Infield Diamond */}
                  <polygon points="90,20 144,50 90,78 36,50" fill="#1b5e3a" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
                  <polygon points="90,48 106,62 90,75 74,62" fill="#8b5a3c" />
                  <text x="26" y="34" fontSize="6.5" fill="#fef3c7" fontWeight="600">LF</text>
                  <text x="82" y="114" fontSize="6.5" fill="#cbd5e1">UPPER</text>
                </svg>

                <div className="flex-1 min-w-0 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Seat Pace</span>
                    <span className="font-mono text-white tabular-nums">{proj.seats.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Avg Queue</span>
                    <span className={`font-mono tabular-nums ${avgQueue >= 6.5 ? 'text-amber-300' : 'text-emerald-300'}`}>
                      {avgQueue.toFixed(1)}m
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Mood</span>
                    <span className="font-medium text-[#fbbf24] truncate ml-1">{game.crowdMood}</span>
                  </div>
                  <div className="flex items-center gap-2 pt-1 text-[9.5px] text-slate-400">
                    <span className="text-[#d4a34b]">● Packed</span>
                    <span className="text-emerald-400">● Steady</span>
                    <span className="text-rose-400">● Soft</span>
                  </div>
                </div>
              </div>
            </section>

            {/* Ticket Pricing + Live Profit Elasticity Curve */}
            <section className="border-t border-white/10 pt-3">
              <div className="flex items-baseline justify-between text-xs tabular-nums">
                <span className="text-slate-200 font-semibold">Pricing & Profit Forecast</span>
                <span className="font-mono text-base font-bold text-[#f3efe6]">
                  ${state.ticketPrice}
                  <span className="ml-1.5 text-[11px] font-normal text-emerald-300">
                    (best ~${bestPoint.price})
                  </span>
                </span>
              </div>

              <svg viewBox="0 0 280 72" className="mt-2 w-full h-[72px] overflow-visible">
                <line x1="10" y1="62" x2="270" y2="62" stroke="rgba(255,255,255,0.12)" />
                <polyline
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  points={forecastCurve
                    .map((pt) => {
                      const { x, y } = getCurveXY(pt.price, pt.projectedNet);
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
                {/* Optimal profit peak */}
                {(() => {
                  const opt = getCurveXY(bestPoint.price, bestPoint.projectedNet);
                  const cur = getCurveXY(currentCurvePt.price, currentCurvePt.projectedNet);
                  return (
                    <>
                      <circle cx={opt.x} cy={opt.y} r="3.5" fill="#34d399" />
                      <circle cx={cur.x} cy={cur.y} r="4.5" fill="#fbbf24" stroke="#0b121e" strokeWidth="1.5" />
                      <text x={opt.x} y={Math.max(9, opt.y - 6)} textAnchor="middle" fontSize="8" fill="#34d399" fontFamily="monospace">
                        Peak {formatMoney(bestPoint.projectedNet)}
                      </text>
                    </>
                  );
                })()}
              </svg>

              <input
                type="range"
                min={8}
                max={55}
                step={1}
                value={state.ticketPrice}
                onChange={(e) => onChangeTicketPrice(parseInt(e.target.value, 10))}
                className="vf-slider mt-1 w-full"
                aria-label="Ticket price"
              />
              <div className="mt-1 flex justify-between text-[10px] text-slate-500 font-mono tabular-nums">
                <span>$8 Pack Bowl</span>
                <span>Current Net Est: {formatMoney(currentCurvePt.projectedNet)}</span>
                <span>$55 Premium</span>
              </div>
            </section>

            {/* Exception Review Queue */}
            {exceptions.length > 0 && (
              <section className="border-t border-white/10 pt-3 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-amber-300 flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5" />
                    <span>Needs Attention ({exceptions.length})</span>
                  </span>
                  <span className="text-slate-500">Live diagnostics</span>
                </div>
                {exceptions.map((ex) => (
                  <div
                    key={ex.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-white/8 bg-white/[0.03] px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <div className={`text-xs font-medium truncate ${ex.severity === 'critical' ? 'text-rose-300' : 'text-amber-200'}`}>
                        {ex.title}
                      </div>
                      <div className="text-[10.5px] text-slate-400 truncate">{ex.reason}</div>
                    </div>
                    <button
                      onClick={() => setTab(ex.actionTab)}
                      className="rounded bg-white/10 px-2 py-1 text-[10.5px] font-semibold text-white hover:bg-white/20 transition-colors shrink-0 cursor-pointer"
                    >
                      {ex.actionLabel}
                    </button>
                  </div>
                ))}
              </section>
            )}

            {/* Next Event Callout */}
            {pendingEvent && (
              <div className="rounded-lg border border-[#d4a34b]/40 bg-[#d4a34b]/10 px-3 py-2 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-[#fbbf24]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Booked: {pendingEvent.name}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-300">
                  +{pendingEvent.attendanceBoost.toLocaleString()} draw · +{pendingEvent.buzzBoost} buzz next game day
                </p>
              </div>
            )}

            {/* Decision Analytics: Filters, Saved Views, Period Compare & CSV Export */}
            <section className="border-t border-white/10 pt-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200">Game-Day Ledger</span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={handleSavePreset}
                    title="Save current filter view"
                    className="flex items-center gap-1 rounded bg-white/8 px-2 py-1 text-[10px] text-slate-200 hover:bg-white/16 transition-colors cursor-pointer"
                  >
                    <BookmarkPlus className="h-3 w-3 text-[#d4a34b]" />
                    <span>Save View</span>
                  </button>
                  <button
                    onClick={handleExportCsv}
                    title="Download filtered ledger CSV"
                    className="flex items-center gap-1 rounded bg-white/8 px-2 py-1 text-[10px] text-slate-200 hover:bg-white/16 transition-colors cursor-pointer"
                  >
                    <Download className="h-3 w-3 text-emerald-300" />
                    <span>CSV</span>
                  </button>
                </div>
              </div>

              {/* Saved Views strip */}
              <div className="no-scrollbar flex items-center gap-1 overflow-x-auto pb-0.5">
                {(state.savedViews ?? []).map((sv) => {
                  const active = sv.outcomeFilter === outcomeFilter && sv.periodLimit === periodLimit;
                  return (
                    <button
                      key={sv.id}
                      onClick={() => {
                        setOutcomeFilter(sv.outcomeFilter);
                        setPeriodLimit(sv.periodLimit);
                      }}
                      className={`rounded px-2 py-0.5 text-[10.5px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active ? 'bg-[#d4a34b] text-slate-950 font-semibold' : 'bg-white/6 text-slate-300 hover:bg-white/14'
                      }`}
                    >
                      {sv.name}
                    </button>
                  );
                })}
              </div>

              {/* Interactive Outcome + Period Filters */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10.5px]">
                <div className="flex items-center gap-1">
                  {(['all', 'wins', 'sellouts'] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setOutcomeFilter(f)}
                      className={`rounded px-2 py-1 capitalize transition-colors cursor-pointer ${
                        outcomeFilter === f ? 'bg-[#164030] text-white font-semibold' : 'text-slate-400 hover:bg-white/10'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1 font-mono">
                  {([5, 10, 40] as const).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPeriodLimit(p)}
                      className={`rounded px-1.5 py-0.5 transition-colors cursor-pointer ${
                        periodLimit === p ? 'bg-white/20 text-white' : 'text-slate-400 hover:bg-white/10'
                      }`}
                    >
                      {p === 40 ? 'All' : `${p}G`}
                    </button>
                  ))}
                  <button
                    onClick={() => setShowCompare((v) => !v)}
                    className={`rounded px-1.5 py-0.5 transition-colors cursor-pointer ${
                      showCompare ? 'text-sky-300 bg-sky-500/15' : 'text-slate-400'
                    }`}
                  >
                    Δ
                  </button>
                </div>
              </div>

              {/* Period Comparison Summary */}
              {showCompare && (
                <div className="grid grid-cols-3 gap-2 rounded-md bg-white/[0.03] px-2.5 py-1.5 text-[10.5px] tabular-nums">
                  <div>
                    <div className="text-slate-400">Avg Fill</div>
                    <div className="font-mono font-semibold text-white">{avgFill}%</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Avg Net</div>
                    <div className={`font-mono font-semibold ${avgNet >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {formatMoney(avgNet)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">vs Prior</div>
                    <div className="font-mono font-semibold text-sky-300">
                      {priorAvgNet !== null ? `${avgNet >= priorAvgNet ? '+' : ''}${formatMoney(avgNet - priorAvgNet)}` : '—'}
                    </div>
                  </div>
                </div>
              )}

              {/* Click-to-Drilldown Game Records */}
              <div className="space-y-1 max-h-40 overflow-y-auto vf-scroll pr-0.5">
                {activeSlice.map((r, i) => {
                  const expanded = drillRowDay === r.day;
                  return (
                    <div key={`${r.day}-${i}`} className="border-b border-white/8 pb-1">
                      <button
                        onClick={() => setDrillRowDay(expanded ? null : r.day)}
                        className="w-full flex items-center justify-between text-[11px] py-0.5 hover:bg-white/[0.04] rounded px-1 transition-colors tabular-nums cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5 text-slate-300">
                          <span className="font-mono text-slate-400">D{r.day}</span>
                          <span className={r.won ? 'text-emerald-400 font-semibold' : 'text-rose-300'}>
                            {r.won ? 'W' : 'L'}
                          </span>
                          <span className="text-slate-200">{r.fillPct}%</span>
                          <span className="text-[9.5px] text-slate-500">
                            {(r.source ?? 'seed') === 'simulated' ? 'Sim' : 'Seed'}
                          </span>
                        </span>
                        <span className={`font-mono ${r.net >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                          {r.net >= 0 ? '+' : ''}
                          {formatMoney(r.net)}
                        </span>
                      </button>
                      {expanded && (
                        <div className="mt-1 px-2 py-1 text-[10px] text-slate-400 bg-white/[0.03] rounded flex flex-wrap justify-between gap-2 font-mono tabular-nums">
                          <span>Tix +{formatMoney(r.ticketRev)}</span>
                          <span>Ops +{formatMoney(r.concessionRev)}</span>
                          <span>Spon +{formatMoney(r.sponsorRev)}</span>
                          <span>Pay -{formatMoney(r.payroll)}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
                {activeSlice.length === 0 && (
                  <p className="text-[11px] text-slate-500 py-2 text-center">No games match current filter.</p>
                )}
              </div>
            </section>

            {/* Last Game Snapshot + Active Modifiers */}
            {last && (
              <div className="border-t border-white/10 pt-2 text-[11px] text-slate-400 flex items-center justify-between tabular-nums">
                <span>Equity kept: {100 - state.equitySoldPct}%</span>
                <span>Payroll: {formatMoney(proj.payroll)}/game</span>
              </div>
            )}

            {(state.activeModifiers ?? []).length > 0 && (
              <div className="border-t border-white/10 pt-2 space-y-1">
                <div className="text-[10.5px] text-slate-400">Active Business Effects</div>
                {state.activeModifiers.map((m) => (
                  <div key={m.id} className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-sky-300 truncate">{m.label}</span>
                    <span className="font-mono text-slate-400 shrink-0 ml-2">{m.remainingDays}d left</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[11px]">
              <div className="flex items-center gap-3">
                <button
                  onClick={onReplayIntro}
                  className="text-slate-400 hover:text-[#d4a34b] transition-colors cursor-pointer"
                >
                  Replay Story
                </button>
                {hasPendingScenario && (
                  <button
                    onClick={onOpenScenario}
                    className="font-semibold text-sky-300 hover:text-sky-200 transition-colors cursor-pointer"
                  >
                    Open Desk Meeting
                  </button>
                )}
              </div>
              <button
                onClick={onResetFranchise}
                className="flex items-center gap-1 text-slate-500 hover:text-rose-300 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset Save</span>
              </button>
            </div>
          </>
        )}

        {tab === 'ops' && (
          <div className="space-y-3">
            {coachTipsOn && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-2 text-[11px] text-emerald-100">
                <div className="flex items-start gap-1.5 min-w-0">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-300 shrink-0 mt-0.5" />
                  <span>
                    Coach Tip: Move spare shifts to stands with 6+ min queues before spending cash on rush restocks.
                  </span>
                </div>
                {onOpenWalkthrough && (
                  <button
                    type="button"
                    onClick={onOpenWalkthrough}
                    className="rounded bg-emerald-500/25 px-2 py-1 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Guide
                  </button>
                )}
              </div>
            )}
            {/* Live Ops Header Bar: 3D Beacon Heatmap + Reserve Shifts + Mascot Energy */}
            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-white">Live Concourse Dispatch</div>
                  <div className="text-[10.5px] text-slate-400 tabular-nums">
                    Reserve Shifts: <span className="font-mono font-bold text-[#fbbf24]">{state.spareShifts}</span>
                  </div>
                </div>
                <button
                  onClick={onToggleOpsHeatmap}
                  className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    opsHeatmapVisible
                      ? 'bg-[#d4a34b] text-slate-950'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>{opsHeatmapVisible ? '3D Beacons On' : 'Show 3D Map'}</span>
                </button>
              </div>

              {/* Hoot Mascot Energy Gauge */}
              <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-[11px] tabular-nums">
                    <span className="flex items-center gap-1 text-slate-300 font-medium">
                      <Flame className="h-3.5 w-3.5 text-amber-400" />
                      <span>Hoot Energy</span>
                    </span>
                    <span className="font-mono text-amber-300">{Math.round(state.mascotEnergy ?? 0)}%</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full transition-all duration-300 bg-[#d4a34b]"
                      style={{ width: `${Math.min(100, Math.max(0, state.mascotEnergy ?? 0))}%` }}
                    />
                  </div>
                </div>
                <button
                  disabled={(state.mascotEnergy ?? 0) < 55}
                  onClick={onTriggerMascotSurge}
                  className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    (state.mascotEnergy ?? 0) >= 55
                      ? 'bg-[#b51e2e] text-white hover:bg-[#cf2538] cursor-pointer'
                      : 'bg-white/8 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  Hype Wave
                </button>
              </div>
            </div>

            {/* 6 Live Stands & Stores */}
            <div className="space-y-2.5">
              {(state.liveStands ?? []).map((st) => {
                const isLow = st.inventoryPct <= 30;
                const isLong = st.queueMin >= 7.5;
                const restockCost = 1500;
                const canRestock = state.cash >= restockCost && st.inventoryPct < 94;
                return (
                  <div
                    key={st.id}
                    className={`rounded-lg border px-3 py-2 space-y-2 ${
                      isLow || isLong ? 'border-amber-400/45 bg-amber-500/[0.06]' : 'border-white/10 bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-white truncate">{st.name}</span>
                          <span className="text-[10px] text-slate-400">
                            · {st.kind === 'merch' ? 'Merch' : 'Food'}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-3 font-mono text-[10.5px] tabular-nums">
                          <span className={isLow ? 'text-rose-300 font-semibold' : 'text-emerald-300'}>
                            Stock {st.inventoryPct}%
                          </span>
                          <span className={isLong ? 'text-amber-300 font-semibold' : 'text-slate-300'}>
                            Queue {st.queueMin.toFixed(1)}m
                          </span>
                          <span className="text-slate-400">Sales {formatMoney(st.salesToday)}</span>
                        </div>
                      </div>
                      <button
                        onClick={() => onJumpCamera(st.preset)}
                        title={`View ${st.name} in 3D`}
                        className="rounded bg-white/8 p-1.5 text-slate-300 hover:bg-white/18 hover:text-white transition-colors shrink-0 cursor-pointer"
                      >
                        <Camera className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Inventory Bar */}
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${st.inventoryPct}%`,
                          backgroundColor: isLow ? '#ef4444' : st.inventoryPct <= 50 ? '#f59e0b' : '#22c55e',
                        }}
                      />
                    </div>

                    {/* Controls: Shift Reallocator + Emergency Restock */}
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
                        <span>Staff:</span>
                        <button
                          disabled={st.staffAssigned <= 0}
                          onClick={() => onReallocateShift(st.id, -1)}
                          aria-label={`Remove shift from ${st.name}`}
                          className="rounded bg-white/10 p-1 text-slate-200 hover:bg-white/20 disabled:opacity-35 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="font-mono font-bold text-white w-4 text-center tabular-nums">
                          {st.staffAssigned}
                        </span>
                        <button
                          disabled={state.spareShifts <= 0 || st.staffAssigned >= 4}
                          onClick={() => onReallocateShift(st.id, 1)}
                          aria-label={`Add shift to ${st.name}`}
                          className="rounded bg-white/10 p-1 text-slate-200 hover:bg-white/20 disabled:opacity-35 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <button
                        disabled={!canRestock}
                        onClick={() => onRestockStand(st.id, 42, restockCost)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold tabular-nums transition-colors ${
                          canRestock
                            ? 'bg-[#164030] text-white hover:bg-[#1e5440] cursor-pointer'
                            : 'bg-white/8 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        Restock +42% ($1.5K)
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'staff' && (
          <div className="space-y-2.5">
            <p className="text-xs text-slate-400">
              Build your front office and coaching staff. Payroll is deducted every game day ({formatMoney(proj.payroll)}/game).
            </p>
            {state.staff.map((m) => {
              const cost = m.hired ? m.upgradeCost * m.level : m.hireCost;
              const maxed = m.level >= m.maxLevel;
              const canAfford = state.cash >= cost && !maxed;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 border-b border-white/10 pb-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white truncate">{m.role}</span>
                      {m.hired && (
                        <span className="font-mono text-[11px] text-[#fbbf24] shrink-0">
                          Lv {m.level}/{m.maxLevel}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {m.name} · {m.perkLabel}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                      Salary: {formatMoney(m.salaryPerGame)}/lvl per game
                    </div>
                  </div>
                  <button
                    disabled={!canAfford}
                    onClick={() => onHireOrUpgradeStaff(m.id)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                      maxed
                        ? 'bg-white/8 text-slate-500 cursor-default'
                        : canAfford
                          ? 'bg-[#164030] text-white hover:bg-[#1e5440] cursor-pointer'
                          : 'bg-white/8 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {maxed ? 'Maxed' : m.hired ? `Up ${formatMoney(cost)}` : `Hire ${formatMoney(cost)}`}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'marketing' && (
          <div className="space-y-4">
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#d4a34b]">Marketing Campaigns</h3>
                <span className="text-[11px] text-slate-400">Multi-day demand boosts</span>
              </div>
              {state.campaigns.map((c) => {
                const running = c.remainingDays > 0;
                const canAfford = state.cash >= c.cost && !running;
                return (
                  <div key={c.id} className="flex items-start justify-between gap-3 border-b border-white/10 pb-2.5">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">{c.name}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{c.desc}</div>
                      <div className="text-[10px] font-mono text-sky-300 mt-0.5">
                        +{Math.round(c.demandMult * 100)}% demand · +{c.buzzBoost} buzz · {c.durationDays} games
                      </div>
                    </div>
                    <button
                      disabled={!canAfford}
                      onClick={() => onLaunchCampaign(c.id)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                        running
                          ? 'bg-sky-500/20 text-sky-300 cursor-default'
                          : canAfford
                            ? 'bg-[#b51e2e] text-white hover:bg-[#cf2538] cursor-pointer'
                            : 'bg-white/8 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {running ? `${c.remainingDays}d left` : formatMoney(c.cost)}
                    </button>
                  </div>
                );
              })}
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#d4a34b]">Theme Nights & Events</h3>
                <span className="text-[11px] text-slate-400">1 per game day</span>
              </div>
              {state.events.map((e) => {
                const booked = state.pendingEventId === e.id;
                const canAfford = state.cash >= e.cost && !booked && !state.pendingEventId;
                return (
                  <div key={e.id} className="flex items-start justify-between gap-3 border-b border-white/10 pb-2.5">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">{e.name}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{e.desc}</div>
                      <div className="text-[10px] font-mono text-emerald-300 mt-0.5">
                        +{e.attendanceBoost.toLocaleString()} fans · +{e.buzzBoost} buzz · +{Math.round(e.concessionMult * 100)}% food
                      </div>
                    </div>
                    <button
                      disabled={!canAfford}
                      onClick={() => onBookEvent(e.id)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                        booked
                          ? 'bg-[#d4a34b] text-slate-950 cursor-default'
                          : canAfford
                            ? 'bg-[#164030] text-white hover:bg-[#1e5440] cursor-pointer'
                            : 'bg-white/8 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {booked ? 'Booked' : formatMoney(e.cost)}
                    </button>
                  </div>
                );
              })}
            </section>
          </div>
        )}

        {tab === 'deals' && (
          <div className="space-y-4">
            {coachTipsOn && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-2 text-[11px] text-emerald-100">
                <div className="flex items-start gap-1.5 min-w-0">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-300 shrink-0 mt-0.5" />
                  <span>
                    Coach Tip: Sponsors give cash with 0% dilution; save investor equity for high-growth upgrades.
                  </span>
                </div>
                {onOpenWalkthrough && (
                  <button
                    type="button"
                    onClick={onOpenWalkthrough}
                    className="rounded bg-emerald-500/25 px-2 py-1 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Guide
                  </button>
                )}
              </div>
            )}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#d4a34b]">Sponsors</h3>
                <span className="font-mono text-[11px] text-emerald-300">
                  {formatMoney(proj.sponsorTotal)}/game
                </span>
              </div>
              {state.sponsors.map((sp) => {
                const flagshipLocked =
                  sp.tier === 'Flagship' &&
                  unlockedIds !== undefined &&
                  !unlockedIds.includes('deal_flagship');
                const eligible = state.fillPct >= sp.minFillPct && state.reputation >= sp.minRep && !flagshipLocked;
                return (
                  <div key={sp.id} className="flex items-start justify-between gap-3 border-b border-white/10 pb-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-white">{sp.name}</span>
                        <span className="text-[10px] text-slate-400">· {sp.tier}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">{sp.perk}</div>
                      <div className="text-[10px] font-mono text-emerald-300 mt-0.5">
                        {formatMoney(sp.signingBonus)} bonus + {formatMoney(sp.payoutPerGame)}/game
                      </div>
                      {!sp.active && flagshipLocked ? (
                        <div className="text-[10px] text-amber-300/85 mt-0.5 inline-flex items-center gap-1">
                          <Lock className="h-3 w-3" />
                          Sell out 1 game or earn 420 XP to unlock Flagship deals
                        </div>
                      ) : !sp.active && !eligible && (
                        <div className="text-[10px] text-amber-300/80 mt-0.5">
                          Needs {sp.minFillPct}% fill & {sp.minRep} rep
                        </div>
                      )}
                    </div>
                    <button
                      disabled={sp.active || !eligible}
                      onClick={() => onSignSponsor(sp.id)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        sp.active
                          ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                          : eligible
                            ? 'bg-[#d4a34b] text-slate-950 hover:bg-[#e3b55f] cursor-pointer'
                            : 'bg-white/8 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {sp.active ? 'Signed' : flagshipLocked ? 'Locked' : 'Sign'}
                    </button>
                  </div>
                );
              })}
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#d4a34b] flex items-center gap-1">
                  <Briefcase className="h-3.5 w-3.5" />
                  <span>Investors</span>
                </h3>
                <span className="font-mono text-[11px] text-slate-400">
                  {state.equitySoldPct}% sold
                </span>
              </div>
              {state.investors.map((inv) => {
                const eligible = state.reputation >= inv.minRep && state.fillPct >= inv.minFillPct;
                return (
                  <div key={inv.id} className="flex items-start justify-between gap-3 border-b border-white/10 pb-2.5">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">{inv.firm}</div>
                      <div className="text-[11px] text-slate-400">
                        {inv.name} · {inv.perk}
                      </div>
                      <div className="text-[10px] font-mono text-[#fbbf24] mt-0.5">
                        +{formatMoney(inv.investment)} for {inv.equityPct}% equity
                      </div>
                      {!inv.accepted && !eligible && (
                        <div className="text-[10px] text-amber-300/80 mt-0.5">
                          Needs {inv.minFillPct}% fill & {inv.minRep} rep
                        </div>
                      )}
                    </div>
                    <button
                      disabled={inv.accepted || !eligible}
                      onClick={() => onAcceptInvestor(inv.id)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        inv.accepted
                          ? 'bg-amber-500/20 text-[#fbbf24] cursor-default'
                          : eligible
                            ? 'bg-[#b51e2e] text-white hover:bg-[#cf2538] cursor-pointer'
                            : 'bg-white/8 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {inv.accepted ? 'Partner' : 'Pitch'}
                    </button>
                  </div>
                );
              })}
            </section>

            <section className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#d4a34b] flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5" />
                  <span>Ballpark Upgrades</span>
                </h3>
                <span className="text-[10.5px] text-slate-400">Permanent perks</span>
              </div>
              {state.upgrades.map((u) => {
                const canAfford = state.cash >= u.cost && !u.purchased;
                return (
                  <div key={u.id} className="flex items-start justify-between gap-3 border-b border-white/10 pb-2.5">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">{u.name}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{u.perk}</div>
                    </div>
                    <button
                      disabled={!canAfford}
                      onClick={() => onBuyUpgrade(u.id)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                        u.purchased
                          ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                          : canAfford
                            ? 'bg-[#164030] text-white hover:bg-[#1e5440] cursor-pointer'
                            : 'bg-white/8 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {u.purchased ? 'Built' : formatMoney(u.cost)}
                    </button>
                  </div>
                );
              })}
            </section>
          </div>
        )}
      </div>

      {/* Pinned Game-Day Action Bar */}
      <div className="flex items-center gap-2 border-t border-white/10 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5">
        <button
          onClick={onRunGameDay}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#d4a34b] py-2.5 text-sm font-bold text-slate-950 hover:bg-[#e3b55f] transition-colors cursor-pointer"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          <Play className="h-4 w-4 fill-current" />
          <span>RUN GAME DAY {state.day}</span>
        </button>
        <button
          onClick={onToggleAutoSim}
          title={autoSim ? 'Pause auto simulation' : 'Auto-advance game days'}
          className={`flex items-center justify-center gap-1 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            autoSim
              ? 'bg-[#b51e2e] text-white'
              : 'bg-white/10 text-slate-200 hover:bg-white/18'
          }`}
        >
          {autoSim ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          <span>{autoSim ? 'Stop' : 'Auto'}</span>
        </button>
      </div>
    </aside>
  );
}
