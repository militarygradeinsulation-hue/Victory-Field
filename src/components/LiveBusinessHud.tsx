import { useState } from 'react';
import {
  AlertTriangle,
  Car,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  ShoppingBag,
  SkipForward,
  Sparkles,
  Target,
  TrendingDown,
  UtensilsCrossed,
  Video,
} from 'lucide-react';
import type { DailyBusinessPulse, LossIssueItem } from '../data/liveEvents';
import type { CameraFollowPrefs, CameraFollowStyle } from '../types/stadium';
import { formatMoney } from '../data/franchiseData';

interface LiveBusinessHudProps {
  day: number;
  monthLabel: string;
  pulse: DailyBusinessPulse;
  weatherLabel: string;
  sessionLostCash: number;
  followStyle: CameraFollowStyle;
  followPrefs: CameraFollowPrefs;
  boardScore?: number;
  onChangeFollowStyle: (style: CameraFollowStyle) => void;
  onChangeFollowPrefs: (patch: Partial<CameraFollowPrefs>) => void;
  onCycleNextIssue: () => void;
  onInspectIssue: (issue: LossIssueItem) => void;
  onOpenOffice: () => void;
  onOpenStudio?: (tab: 'schedule' | 'entertainers' | 'trail' | 'board' | 'academy' | 'voice') => void;
}

function categoryIcon(cat: LossIssueItem['category']) {
  switch (cat) {
    case 'Traffic':
      return <Car className="h-3.5 w-3.5 shrink-0 text-amber-300" />;
    case 'Parking':
      return <Car className="h-3.5 w-3.5 shrink-0 text-rose-300" />;
    case 'Concessions':
      return <UtensilsCrossed className="h-3.5 w-3.5 shrink-0 text-orange-300" />;
    case 'Merch':
      return <ShoppingBag className="h-3.5 w-3.5 shrink-0 text-sky-300" />;
    case 'Weather':
      return <CloudRain className="h-3.5 w-3.5 shrink-0 text-cyan-300" />;
    case 'Entertainment':
      return <Sparkles className="h-3.5 w-3.5 shrink-0 text-violet-300" />;
  }
}

export function LiveBusinessHud({
  day,
  monthLabel,
  pulse,
  weatherLabel,
  sessionLostCash,
  followStyle,
  followPrefs,
  boardScore,
  onChangeFollowStyle,
  onChangeFollowPrefs,
  onCycleNextIssue,
  onInspectIssue,
  onOpenOffice,
  onOpenStudio,
}: LiveBusinessHudProps) {
  const [expanded, setExpanded] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : false,
  );

  const hasLoss = pulse.activeLossPerMin > 0;
  const hitGoal = pulse.goalPct >= 100;

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="fixed left-2.5 top-[max(3.85rem,calc(env(safe-area-inset-top)+3.35rem))] z-15 flex items-center gap-2 rounded-xl border border-white/14 px-2.5 py-2 text-left text-white shadow-xl transition hover:border-amber-300/50 sm:left-4"
        style={{ backgroundColor: 'rgba(11, 17, 26, 0.88)' }}
        aria-label="Open Live Business Analytics"
      >
        <Target className={`h-4 w-4 shrink-0 ${hitGoal ? 'text-emerald-400' : 'text-amber-300'}`} />
        <div className="flex flex-col leading-tight">
          <span className="text-[11px] font-semibold">Live · {pulse.goalPct}% Goal</span>
          {hasLoss ? (
            <span className="font-mono text-[10px] font-semibold text-rose-400 tabular-nums">
              -{formatMoney(pulse.activeLossPerMin)}/m
            </span>
          ) : (
            <span className="text-[10px] text-emerald-300">No leaks</span>
          )}
        </div>
        <ChevronRight className="h-3.5 w-3.5 text-white/60" />
      </button>
    );
  }

  return (
    <aside
      className="fixed left-2.5 top-[max(3.85rem,calc(env(safe-area-inset-top)+3.35rem))] z-15 flex max-h-[calc(100dvh-7.5rem)] w-[248px] flex-col overflow-hidden rounded-2xl border border-white/14 text-white shadow-2xl sm:left-4 sm:w-[266px]"
      style={{ backgroundColor: 'rgba(11, 17, 26, 0.88)' }}
      aria-label="Live Business Analytics"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span className="truncate text-[11px] font-bold uppercase tracking-wider text-white/90">
              Live Business
            </span>
          </div>
          <div className="truncate text-[10px] text-white/60">
            Day {day} · {monthLabel} · {weatherLabel}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="rounded-lg p-1 text-white/60 transition hover:bg-white/10 hover:text-white"
          title="Collapse panel"
          aria-label="Collapse Live Business panel"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto px-3 py-2.5">
        {/* Daily Goal & Money Needed */}
        <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-white/60">
            <span className="flex items-center gap-1">
              <Target className="h-3 w-3 text-amber-300" />
              Today&apos;s Goal
            </span>
            <span className="font-mono font-semibold text-white/90 tabular-nums">
              {formatMoney(pulse.goalRevenue)}
            </span>
          </div>

          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-mono text-base font-bold text-white tabular-nums">
              {formatMoney(pulse.currentRevenue)}
            </span>
            <span
              className={`font-mono text-[11px] font-semibold tabular-nums ${
                hitGoal ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {pulse.goalPct}%
            </span>
          </div>

          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full transition-all duration-500 ${
                hitGoal ? 'bg-emerald-400' : pulse.goalPct >= 70 ? 'bg-amber-400' : 'bg-rose-400'
              }`}
              style={{ width: `${Math.min(100, Math.max(4, pulse.goalPct))}%` }}
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between text-[11px]">
            <span className="text-white/70">{hitGoal ? 'Status' : 'Need to hit goal'}</span>
            <span
              className={`font-mono font-bold tabular-nums ${
                hitGoal ? 'text-emerald-300' : 'text-amber-200'
              }`}
            >
              {hitGoal ? 'Goal Hit!' : formatMoney(pulse.gapToGoal)}
            </span>
          </div>
        </div>

        {/* Money Lost from Issues */}
        <div
          className={`rounded-xl border px-2.5 py-2 ${
            hasLoss
              ? 'border-rose-500/45 bg-rose-950/45'
              : 'border-emerald-500/30 bg-emerald-950/30'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/85">
              <TrendingDown className={`h-3.5 w-3.5 ${hasLoss ? 'text-rose-400' : 'text-emerald-400'}`} />
              Issue Losses
            </span>
            <span
              className={`font-mono text-xs font-bold tabular-nums ${
                hasLoss ? 'text-rose-300' : 'text-emerald-300'
              }`}
            >
              {hasLoss ? `-${formatMoney(pulse.activeLossPerMin)}/m` : '$0/m'}
            </span>
          </div>
          {sessionLostCash > 0 && (
            <div className="mt-0.5 flex items-center justify-between text-[10px] text-rose-200/85">
              <span>Lost today</span>
              <span className="font-mono font-semibold tabular-nums">
                -{formatMoney(Math.round(sessionLostCash))}
              </span>
            </div>
          )}
        </div>

        {/* Revenue Streams Grid */}
        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
          <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-1.5">
            <div className="text-white/55">Tickets</div>
            <div className="font-mono font-semibold text-white tabular-nums">
              {formatMoney(pulse.ticketsRev)}
            </div>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-1.5">
            <div className="text-white/55">Food / Merch</div>
            <div className="font-mono font-semibold text-white tabular-nums">
              {formatMoney(pulse.concessionsRev)}
            </div>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-1.5">
            <div className="text-white/55">Parking</div>
            <div className="font-mono font-semibold text-white tabular-nums">
              {formatMoney(pulse.parkingRev)}
            </div>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-1.5">
            <div className="text-white/55">Ent. / Buzz</div>
            <div className="font-mono font-semibold text-white tabular-nums">
              {formatMoney(pulse.entertainmentRev)}
            </div>
          </div>
        </div>

        {/* Parking Capacity Bar */}
        <div className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-white/65">Parking Lots</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                pulse.parkingFillPct >= 92
                  ? 'text-rose-400'
                  : pulse.parkingFillPct >= 78
                    ? 'text-amber-300'
                    : 'text-emerald-300'
              }`}
            >
              {pulse.parkingFillPct}% full
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full transition-all duration-500 ${
                pulse.parkingFillPct >= 92
                  ? 'bg-rose-500'
                  : pulse.parkingFillPct >= 78
                    ? 'bg-amber-400'
                    : 'bg-sky-400'
              }`}
              style={{ width: `${pulse.parkingFillPct}%` }}
            />
          </div>
        </div>

        {/* Camera Follow Mode Quick Bar */}
        <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-1.5">
          <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-white/65">
            <span className="flex items-center gap-1">
              <Video className="h-3 w-3 text-[#d4a34b]" />
              Camera Follow
            </span>
            <button
              type="button"
              onClick={onCycleNextIssue}
              className="flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold normal-case text-amber-200 transition hover:bg-white/10"
              title="Jump to next bottleneck"
            >
              <SkipForward className="h-2.5 w-2.5" />
              Next
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {([
              ['off', 'Free'],
              ['glance', 'Glance'],
              ['homeruns', 'HRs Only'],
              ['broadcast', 'TV'],
              ['bottlenecks', 'Issues'],
              ['tour', 'Director'],
            ] as [CameraFollowStyle, string][]).map(([style, label]) => (
              <button
                key={style}
                type="button"
                onClick={() => onChangeFollowStyle(style)}
                title={
                  style === 'off'
                    ? 'Free camera: never moves or chases the ball'
                    : style === 'glance'
                      ? 'Keep camera position fixed, gently turn toward play'
                      : style === 'homeruns'
                        ? 'Only track Home Runs'
                        : style === 'broadcast'
                          ? 'Follow balls in play with TV framing'
                          : style === 'bottlenecks'
                            ? 'Focus on live concourse & road bottlenecks'
                            : 'Director: follow live hits AND active bottlenecks'
                }
                className={`rounded-md py-1 text-[10px] font-semibold transition ${
                  followStyle === style
                    ? 'bg-[#164030] text-[#fef3c7] ring-1 ring-[#d4a34b]'
                    : 'bg-white/6 text-white/75 hover:bg-white/12 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-1 border-t border-white/8 pt-1.5 text-[9.5px]">
            <button
              type="button"
              onClick={() => onChangeFollowPrefs({ returnAfterPlay: !followPrefs.returnAfterPlay })}
              title="Snap back to your previous preset after each ball lands, or keep your current view"
              className={`rounded px-1.5 py-0.5 font-medium transition ${
                followPrefs.returnAfterPlay
                  ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40'
                  : 'bg-white/6 text-white/65 hover:text-white'
              }`}
            >
              {followPrefs.returnAfterPlay ? 'Auto-Return: On' : 'Auto-Return: Off'}
            </button>
            <button
              type="button"
              onClick={() => {
                const order: ('snappy' | 'smooth' | 'cinematic')[] = ['snappy', 'smooth', 'cinematic'];
                const next = order[(order.indexOf(followPrefs.smoothness) + 1) % order.length];
                onChangeFollowPrefs({ smoothness: next });
              }}
              title="Cycle camera motion glide speed"
              className="rounded bg-white/6 px-1.5 py-0.5 font-medium text-white/75 transition hover:bg-white/12 hover:text-white capitalize"
            >
              Glide: {followPrefs.smoothness}
            </button>
          </div>
        </div>

        {/* Prioritized Active Bottlenecks */}
        <div>
          <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-white/65">
            <span className="flex items-center gap-1">
              <AlertTriangle className="h-3 w-3 text-amber-300" />
              Active Bottlenecks
            </span>
            <span className="font-mono tabular-nums">{pulse.issues.length}</span>
          </div>

          {pulse.issues.length === 0 ? (
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/25 px-2.5 py-2 text-[11px] text-emerald-200">
              All stands, lots, and gates are flowing smoothly!
            </div>
          ) : (
            <div className="space-y-1.5">
              {pulse.issues.map((issue) => (
                <button
                  key={issue.id}
                  type="button"
                  onClick={() => onInspectIssue(issue)}
                  className={`flex w-full items-start gap-2 rounded-lg border px-2 py-1.5 text-left transition hover:brightness-110 ${
                    issue.severity === 'crit'
                      ? 'border-rose-500/45 bg-rose-950/45'
                      : 'border-amber-400/35 bg-amber-950/35'
                  }`}
                >
                  <span className="mt-0.5">{categoryIcon(issue.category)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-[11px] font-semibold text-white">
                        {issue.label}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] font-bold text-rose-300 tabular-nums">
                        -{formatMoney(issue.lossPerMin)}
                      </span>
                    </div>
                    <div className="truncate text-[10px] text-white/70">{issue.detail}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer Quick Actions */}
      <div className="border-t border-white/10">
        {onOpenStudio && (
          <div className="grid grid-cols-3 divide-x divide-white/10 border-b border-white/10 text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => onOpenStudio('trail')}
              className="py-1.5 text-sky-200 transition hover:bg-white/10"
            >
              Trail
            </button>
            <button
              type="button"
              onClick={() => onOpenStudio('schedule')}
              className="py-1.5 text-amber-200 transition hover:bg-white/10"
            >
              Schedule
            </button>
            <button
              type="button"
              onClick={() => onOpenStudio('board')}
              className={`py-1.5 transition hover:bg-white/10 ${
                (boardScore ?? 60) >= 65 ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              Board {boardScore ?? '--'}
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={onOpenOffice}
          className="w-full bg-amber-500/15 px-3 py-2 text-center text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/25"
        >
          Open Office Ops &amp; Fix Issues
        </button>
      </div>
    </aside>
  );
}
