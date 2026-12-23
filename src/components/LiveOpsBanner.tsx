import {
  AlertTriangle,
  Car,
  CloudRain,
  Construction,
  DollarSign,
  MapPin,
  Music,
  PackagePlus,
  Sparkles,
  Users,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import type { LiveOpsCrisis } from '../types/franchise';

interface LiveOpsBannerProps {
  crisis: LiveOpsCrisis | null;
  cash: number;
  spareShifts: number;
  reducedMotion?: boolean;
  onResolveQuick: () => void;
  onResolveFull: () => void;
  onAssignShift: () => void;
  onJumpToStand: () => void;
  onHearHint: () => void;
  onDismiss: () => void;
}

export function LiveOpsBanner({
  crisis,
  cash,
  spareShifts,
  reducedMotion,
  onResolveQuick,
  onResolveFull,
  onAssignShift,
  onJumpToStand,
  onHearHint,
  onDismiss,
}: LiveOpsBannerProps) {
  if (!crisis) return null;

  const canQuick = crisis.quickCost <= 0 || cash >= crisis.quickCost;
  const canFull = crisis.fullCost <= 0 || cash >= crisis.fullCost;

  const Icon =
    crisis.kind === 'traffic'
      ? Car
      : crisis.kind === 'construction'
        ? Construction
        : crisis.kind === 'no_show'
          ? Users
          : crisis.kind === 'weather'
            ? CloudRain
            : crisis.kind === 'sponsor_bid'
              ? DollarSign
              : crisis.kind === 'vip_suite'
                ? Sparkles
                : crisis.kind === 'entertainment'
                  ? Music
                  : crisis.kind === 'facilities'
                    ? Wrench
                    : AlertTriangle;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="pointer-events-auto fixed top-[max(3.6rem,calc(env(safe-area-inset-top)+3.1rem))] left-1/2 z-30 w-[calc(100vw-1.5rem)] max-w-[490px] -translate-x-1/2 rounded-xl border border-amber-400/50 px-3.5 py-2.5 shadow-2xl"
      style={{ backgroundColor: 'rgba(15, 22, 36, 0.95)' }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <Icon
            className={`mt-0.5 h-4 w-4 shrink-0 text-amber-400 ${reducedMotion ? '' : 'animate-pulse'}`}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#fef3c7] truncate">{crisis.title}</span>
              <span className="font-mono text-[11px] font-semibold text-rose-300 tabular-nums shrink-0">
                {crisis.secondsLeft}s
              </span>
            </div>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-300">{crisis.prompt}</p>
            {crisis.hint && (
              <p className="mt-1 text-[10px] leading-snug text-sky-300/90">
                <strong>Hint:</strong> {crisis.hint}
              </p>
            )}
          </div>
        </div>
        <button
          onClick={onDismiss}
          aria-label="Dismiss alert"
          className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer shrink-0"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <button
          disabled={!canQuick}
          onClick={onResolveQuick}
          className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-semibold tabular-nums transition-colors ${
            canQuick
              ? 'bg-[#d4a34b] text-slate-950 hover:bg-[#e5b55c] cursor-pointer'
              : 'bg-white/8 text-slate-500 cursor-not-allowed'
          }`}
        >
          <PackagePlus className="h-3.5 w-3.5" />
          <span>{crisis.quickLabel}</span>
        </button>

        <button
          disabled={!canFull}
          onClick={onResolveFull}
          className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-semibold tabular-nums transition-colors ${
            canFull
              ? 'bg-[#164030] text-white hover:bg-[#1e5440] cursor-pointer'
              : 'bg-white/8 text-slate-500 cursor-not-allowed'
          }`}
        >
          <span>{crisis.fullLabel}</span>
        </button>

        {crisis.standId && spareShifts > 0 && (
          <button
            onClick={onAssignShift}
            className="flex items-center gap-1 rounded-md bg-sky-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/30 transition-colors cursor-pointer"
          >
            <Users className="h-3.5 w-3.5" />
            <span>+1 Free Shift</span>
          </button>
        )}

        <button
          onClick={onHearHint}
          title="Read hint aloud"
          className="flex items-center gap-1 rounded-md bg-white/8 px-2 py-1.5 text-[11px] text-amber-200 hover:bg-white/15 transition-colors cursor-pointer"
        >
          <Volume2 className="h-3 w-3" />
          <span>Hear Hint</span>
        </button>

        <button
          onClick={onJumpToStand}
          className="ml-auto flex items-center gap-1 rounded-md bg-white/8 px-2 py-1.5 text-[11px] text-slate-200 hover:bg-white/15 transition-colors cursor-pointer"
        >
          <MapPin className="h-3 w-3 text-[#d4a34b]" />
          <span>Inspect 3D</span>
        </button>
      </div>
    </div>
  );
}
