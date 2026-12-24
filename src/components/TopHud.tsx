import {
  Trophy,
  Briefcase,
  Calendar,
  CircleDot,
  Clock,
  Gamepad2,
  HelpCircle,
  History,
  MapPin,
  Mic,
  MicOff,
  Music,
  ShoppingBag,
  UtensilsCrossed,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatMoney } from '../data/franchiseData';
import type { GameSnapshot, VenueDrawerTab } from '../types/stadium';
import { IndyOriginalCrest } from './SvgAssets';

interface TopHudProps {
  onOpenPlayers?: () => void;
  playerName?: string;
  playerColor?: string;
  onOpenMenu?: () => void;
  game: GameSnapshot;
  audioOn: boolean;
  musicOn: boolean;
  voiceOn: boolean;
  cartCount: number;
  activeDrawer: VenueDrawerTab;
  isPlayingGame: boolean;
  ownerOpen: boolean;
  franchiseCash: number;
  franchiseFillPct: number;
  clockText: string;
  dayPeriodLabel: string;
  trafficLabel?: string;
  trafficHeavy?: boolean;
  rankLevel?: number;
  onToggleOwner: () => void;
  onTogglePlayGame: () => void;
  onOpenPlayHub?: () => void;
  onOpenCareer?: () => void;
  onToggleAudio: () => void;
  onToggleMusic: () => void;
  onToggleVoice: () => void;
  onOpenMap: () => void;
  onOpenGuide: () => void;
  onOpenStudio: () => void;
  onOpenHistory: () => void;
  onOpenDrawer: (tab: VenueDrawerTab) => void;
}

function BaseDot({ on }: { on: boolean }) {
  return (
    <span
      className={`inline-block h-2.5 w-2.5 rotate-45 rounded-[2px] border ${on ? 'border-amber-200 bg-[#fbbf24] shadow-[0_0_8px_rgba(251,191,36,0.7)]' : 'border-white/25 bg-white/5'}`}
    />
  );
}

export function TopHud({
  onOpenPlayers,
  playerName,
  playerColor,
  game,
  audioOn,
  musicOn,
  voiceOn,
  cartCount,
  activeDrawer,
  isPlayingGame,
  onOpenMenu,
  ownerOpen,
  franchiseCash,
  franchiseFillPct,
  clockText,
  dayPeriodLabel,
  trafficLabel,
  trafficHeavy,
  rankLevel,
  onToggleOwner,
  onTogglePlayGame,
  onOpenPlayHub,
  onOpenCareer,
  onToggleAudio,
  onToggleMusic,
  onToggleVoice,
  onOpenMap,
  onOpenGuide,
  onOpenStudio,
  onOpenHistory,
  onOpenDrawer,
}: TopHudProps) {
  return (
    <header className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex items-start justify-between gap-2 px-2.5 sm:px-4 pt-[max(0.5rem,env(safe-area-inset-top))]">
      <div className="flex items-start gap-1.5 min-w-0 shrink">
        {onOpenMenu && (
          <button
            onClick={onOpenMenu}
            aria-label="Main menu"
            className="pointer-events-auto flex h-9 min-w-[44px] items-center justify-center rounded-lg border border-white/15 px-2.5 text-xs font-bold uppercase tracking-wide text-white hover:border-white/40 cursor-pointer"
            style={{ backgroundColor: 'rgba(12, 21, 36, 0.84)' }}
          >
            Menu
          </button>
        )}
        {onOpenPlayers && (
          <button
            onClick={onOpenPlayers}
            aria-label={`Player ${playerName ?? ''}. Switch or add players`}
            title="Players on this device"
            className="pointer-events-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-black text-white ring-2 ring-white/25 cursor-pointer"
            style={{ background: playerColor ?? '#b51e2e' }}
          >
            {(playerName ?? 'P').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')}
          </button>
        )}
        <button
          onClick={onToggleOwner}
          title="Open Owner's Office"
          className="pointer-events-auto flex items-center gap-2 rounded-lg border border-[#d4a34b]/25 px-2.5 py-1.5 sm:px-3 min-w-0 shrink hover:border-[#d4a34b]/55 transition-colors cursor-pointer"
          style={{ backgroundColor: 'rgba(12, 21, 36, 0.86)' }}
        >
          <IndyOriginalCrest className="hidden sm:block h-6 w-6 shrink-0" />
          <div className="flex items-center gap-2 min-w-0 tabular-nums">
            <h1
              className="text-base sm:text-lg font-bold leading-none tracking-wide text-[#f3efe6] whitespace-nowrap truncate"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Victory Field
            </h1>
            <span aria-hidden="true" className="text-white/25 text-xs">·</span>
            <span className="font-mono text-[11px] sm:text-xs font-semibold text-[#fbbf24] whitespace-nowrap">
              {formatMoney(franchiseCash)}
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-white/25 text-xs">·</span>
            <span
              className={`hidden sm:inline font-mono text-xs font-semibold whitespace-nowrap ${
                franchiseFillPct >= 95 ? 'text-[#d4a34b]' : 'text-emerald-400'
              }`}
            >
              {franchiseFillPct}% full
            </span>
          </div>
        </button>

        <div
          className="pointer-events-auto hidden md:flex items-stretch overflow-hidden rounded-lg border border-white/12 shadow-lg"
          style={{ backgroundColor: 'rgba(10, 18, 30, 0.9)' }}
        >
          <div className="flex flex-col justify-center px-2.5 py-1 bg-[#164030]/90 min-w-[62px]">
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] font-bold text-white tabular-nums">
              <span className="text-emerald-200">IND</span><span>{game.homeScore}</span>
            </div>
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] font-bold text-white/90 tabular-nums">
              <span className="text-slate-300">VIS</span><span>{game.awayScore}</span>
            </div>
          </div>
          <div className="flex flex-col justify-center px-2.5 py-1 border-l border-white/10 min-w-[64px]">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#fbbf24] tabular-nums">
              {game.isTop ? 'Top' : 'Bot'} {game.inning}
            </div>
            <div className="font-mono text-[10px] text-slate-200 tabular-nums">
              {game.balls}-{game.strikes} <span className="text-slate-400">{game.outs}O</span>
            </div>
          </div>
          <div className="flex items-center justify-center px-2.5 border-l border-white/10" title="Bases">
            <div className="relative h-6 w-6">
              <span className="absolute left-1/2 top-0 -translate-x-1/2"><BaseDot on={Boolean(game.bases?.[1])} /></span>
              <span className="absolute right-0 top-1/2 -translate-y-1/2"><BaseDot on={Boolean(game.bases?.[2])} /></span>
              <span className="absolute left-0 top-1/2 -translate-y-1/2"><BaseDot on={Boolean(game.bases?.[0])} /></span>
            </div>
          </div>
        </div>

        <button
          onClick={onOpenMap}
          title={`${dayPeriodLabel}${trafficLabel ? ` · ${trafficLabel}` : ''} - tap for neighborhood map`}
          className={`pointer-events-auto flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-mono tabular-nums transition-colors cursor-pointer shrink-0 ${
            trafficHeavy
              ? 'border-amber-400/60 text-amber-200 hover:border-amber-300'
              : 'border-white/12 text-slate-100 hover:border-[#d4a34b]/45'
          }`}
          style={{ backgroundColor: 'rgba(12, 21, 36, 0.84)' }}
        >
          <Clock className={`h-3 w-3 shrink-0 ${trafficHeavy ? 'text-amber-400' : 'text-[#d4a34b]'}`} />
          <span className="font-semibold whitespace-nowrap">{clockText}</span>
          <span className="hidden xl:inline text-[10px] font-sans text-slate-300 whitespace-nowrap">
            · {dayPeriodLabel}
          </span>
        </button>
      </div>

      <div
        className="pointer-events-auto flex items-center gap-0.5 rounded-lg border border-white/12 p-1 shrink-0"
        style={{ backgroundColor: 'rgba(12, 21, 36, 0.84)' }}
      >
        <button
          onClick={onToggleOwner}
          title="Owner's Office (O)"
          className={`flex items-center gap-1 rounded-md px-2 sm:px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            ownerOpen
              ? 'bg-[#d4a34b] text-slate-950'
              : 'bg-[#164030] text-white hover:bg-[#1e5440]'
          }`}
        >
          <Briefcase className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline">Office</span>
        </button>
        {onOpenPlayHub && (
          <button
            onClick={onOpenPlayHub}
            title="Play Modes, Company Tiers, Unlocks & Cutscenes"
            aria-label="Open Modes & Progression Hub"
            className="flex items-center gap-1 rounded-md bg-emerald-500 px-2 sm:px-2.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
            <span>Modes</span>
            {rankLevel && rankLevel > 1 ? (
              <span className="hidden md:inline font-mono text-[10px] opacity-80">Lv{rankLevel}</span>
            ) : null}
          </button>
        )}
        <button
          onClick={onTogglePlayGame}
          title={isPlayingGame ? 'Leave batting box (B)' : 'Step up to bat (B)'}
          className={`flex items-center gap-1 rounded-md px-2 sm:px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isPlayingGame
              ? 'bg-[#d4a34b] text-slate-950'
              : 'bg-[#b51e2e] text-white hover:bg-[#cf2538]'
          }`}
        >
          <CircleDot className="h-3.5 w-3.5 shrink-0" />
          <span>{isPlayingGame ? 'Exit' : 'Bat'}</span>
        </button>
        {onOpenCareer && (
          <button
            onClick={onOpenCareer}
            title="Career: Road to Victory Field"
            aria-label="Career mode"
            className="flex items-center gap-1 rounded-md px-2 sm:px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer bg-[#d4a34b] text-slate-950 hover:bg-[#e3b55f]"
          >
            <Trophy className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Career</span>
          </button>
        )}
        <button
          onClick={onOpenHistory}
          aria-label="Classic games"
          title="Replay classic Victory Field games in 3D"
          className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold text-amber-200 hover:bg-white/12 transition-colors cursor-pointer shrink-0"
        >
          <History className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#d4a34b]" />
          <span className="hidden xl:inline">History</span>
        </button>
        <button
          onClick={onOpenStudio}
          aria-label="Franchise Studio: Schedule, Replay Games, Indy AI Hub, Trail & Voice"
          title="Schedule, Replay Games, Indy AI Hub, Trail, Board & AI Voice"
          className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold text-[#fef3c7] hover:bg-white/12 transition-colors cursor-pointer shrink-0"
        >
          <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#d4a34b]" />
          <span className="hidden lg:inline">Studio</span>
        </button>
        <button
          onClick={onOpenMap}
          aria-label="Live neighborhood map"
          title="Google Maps neighborhood view"
          className="flex items-center justify-center rounded-md p-1.5 sm:p-2 text-slate-200 hover:bg-white/12 transition-colors cursor-pointer shrink-0"
        >
          <MapPin className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-sky-300" />
        </button>
        <button
          onClick={onOpenGuide}
          aria-label="Challenges, Guide, and Export"
          title="Challenges, Guide & Scenario Export"
          className="flex items-center justify-center rounded-md p-1.5 sm:p-2 text-slate-200 hover:bg-white/12 transition-colors cursor-pointer shrink-0"
        >
          <HelpCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#d4a34b]" />
        </button>
        <button
          onClick={() => onOpenDrawer(activeDrawer === 'concessions' ? null : 'concessions')}
          aria-label="Concessions"
          title="Concessions"
          className={`hidden md:flex items-center justify-center rounded-md p-1.5 sm:p-2 transition-colors cursor-pointer shrink-0 ${
            activeDrawer === 'concessions'
              ? 'bg-[#164030] text-white'
              : 'text-slate-200 hover:bg-white/12'
          }`}
        >
          <UtensilsCrossed className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </button>
        <button
          onClick={() => onOpenDrawer(activeDrawer === 'store' ? null : 'store')}
          aria-label="Team Store"
          title="Team Store"
          className={`hidden md:flex items-center justify-center rounded-md p-1.5 sm:p-2 transition-colors cursor-pointer shrink-0 ${
            activeDrawer === 'store'
              ? 'bg-[#164030] text-white'
              : 'text-slate-200 hover:bg-white/12'
          }`}
        >
          <ShoppingBag className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </button>
        {cartCount > 0 && (
          <button
            onClick={() => onOpenDrawer(activeDrawer === 'cart' ? null : 'cart')}
            aria-label={`Cart (${cartCount} items)`}
            className={`rounded-md px-2 py-1 text-[11px] font-mono font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeDrawer === 'cart'
                ? 'bg-[#d4a34b] text-slate-950'
                : 'bg-white/12 text-[#fbbf24] hover:bg-white/20'
            }`}
          >
            {cartCount}
          </button>
        )}
        <button
          onClick={onToggleMusic}
          aria-label={musicOn ? 'Stop organ music' : 'Play organ music'}
          title={musicOn ? 'Stop ballpark organ music' : 'Play ballpark organ music'}
          className={`hidden sm:flex items-center justify-center rounded-md p-1.5 sm:p-2 transition-colors cursor-pointer shrink-0 ${
            musicOn ? 'bg-white/12 text-[#fbbf24]' : 'text-slate-400 hover:bg-white/12'
          }`}
        >
          <Music className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </button>
        <button
          onClick={onToggleVoice}
          aria-label={voiceOn ? 'Mute commentator voice' : 'Enable commentator voice'}
          title={voiceOn ? 'Mute live commentator voice' : 'Enable live commentator & hint voice'}
          className={`hidden sm:flex items-center justify-center rounded-md p-1.5 sm:p-2 transition-colors cursor-pointer shrink-0 ${
            voiceOn ? 'bg-white/12 text-emerald-400' : 'text-slate-400 hover:bg-white/12'
          }`}
        >
          {voiceOn ? (
            <Mic className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          ) : (
            <MicOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          )}
        </button>
        <button
          onClick={onToggleAudio}
          aria-label={audioOn ? 'Mute audio' : 'Unmute audio'}
          title={audioOn ? 'Mute ballpark audio' : 'Enable ballpark audio'}
          className="flex items-center justify-center rounded-md p-1.5 sm:p-2 text-slate-200 hover:bg-white/12 transition-colors cursor-pointer shrink-0"
        >
          {audioOn ? (
            <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#fbbf24]" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-slate-400" />
          )}
        </button>
      </div>
    </header>
  );
}
