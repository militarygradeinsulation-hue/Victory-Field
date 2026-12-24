import { useState } from 'react';
import { ChevronDown, ChevronUp, Clapperboard, Flame, Lock, Music, Newspaper, Radio, SkipForward, Sparkles, Sun, Video } from 'lucide-react';
import { CAMERA_PRESETS, TIME_PRESETS, WEATHER_OPTIONS } from '../data/parkData';
import type { MusicChannelMode } from '../engine/musicDirector';
import type {
  CameraFollowPrefs,
  CameraFollowStyle,
  CameraPresetId,
  CutsceneId,
  GameSnapshot,
  WeatherMode,
} from '../types/stadium';

type DockTab = 'views' | 'sky' | 'park';

interface BottomDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  activePreset: CameraPresetId;
  onSelectPreset: (id: CameraPresetId) => void;
  hourOfDay: number;
  onChangeHour: (h: number) => void;
  weather: WeatherMode;
  onChangeWeather: (w: WeatherMode) => void;
  game: GameSnapshot;
  playSpeed: number;
  onChangePlaySpeed: (s: number) => void;
  onTriggerHomeRun: () => void;
  onTriggerSingle: () => void;
  onTriggerWave: () => void;
  onCelebrateRowdie: () => void;
  onPlayOrgan: () => void;
  showDimensions: boolean;
  onToggleDimensions: () => void;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  quality: 'sharp' | 'fast';
  onToggleQuality: () => void;
  followStyle: CameraFollowStyle;
  followPrefs: CameraFollowPrefs;
  onChangeFollowStyle: (style: CameraFollowStyle) => void;
  onChangeFollowPrefs: (patch: Partial<CameraFollowPrefs>) => void;
  onTriggerReplay: () => void;
  musicOn: boolean;
  onToggleMusic: () => void;
  voiceOn: boolean;
  onToggleVoice: () => void;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  quickDay?: number;
  onQuickDay?: () => void;
  unlockedIds?: string[];
  onPlayCutscene?: (id: CutsceneId) => void;
  onLaunchFireworks?: () => void;
  currentTrackLabel?: string;
  onNextTrack?: () => void;
  musicChannel?: MusicChannelMode;
  onToggleMusicChannel?: () => void;
  onTriggerRadioBreak?: () => void;
}

function formatHour(hour: number) {
  const h24 = Math.floor(hour) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

export function BottomDock({
  collapsed,
  onToggleCollapse,
  activePreset,
  onSelectPreset,
  hourOfDay,
  onChangeHour,
  weather,
  onChangeWeather,
  game,
  playSpeed,
  onChangePlaySpeed,
  onTriggerHomeRun,
  onTriggerSingle,
  onTriggerWave,
  onCelebrateRowdie,
  onPlayOrgan,
  showDimensions,
  onToggleDimensions,
  autoRotate,
  onToggleAutoRotate,
  quality,
  onToggleQuality,
  followStyle,
  followPrefs,
  onChangeFollowStyle,
  onChangeFollowPrefs,
  onTriggerReplay,
  musicOn,
  onToggleMusic,
  voiceOn,
  onToggleVoice,
  reducedMotion,
  onToggleReducedMotion,
  quickDay,
  onQuickDay,
  unlockedIds,
  onPlayCutscene,
  onLaunchFireworks,
  currentTrackLabel,
  onNextTrack,
  musicChannel = 'soundtrack',
  onToggleMusicChannel,
  onTriggerRadioBreak,
}: BottomDockProps) {
  const [tab, setTab] = useState<DockTab>('views');
  const currentPresetLabel = CAMERA_PRESETS.find((p) => p.id === activePreset)?.label ?? 'View';

  if (collapsed) {
    return (
      <div className="pointer-events-none fixed inset-x-0 bottom-[max(0.625rem,env(safe-area-inset-bottom))] z-20 flex items-center justify-center gap-2 px-3">
        {quickDay !== undefined && onQuickDay && (
          <button
            onClick={onQuickDay}
            className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-[#d4a34b]/40 px-3 py-2 text-xs font-semibold text-[#fef3c7] hover:bg-[#1e5440] transition-colors cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(22, 64, 48, 0.90)' }}
          >
            <span>▶ Day {quickDay}</span>
          </button>
        )}
        <button
          onClick={onToggleCollapse}
          aria-expanded={false}
          className="pointer-events-auto flex items-center gap-2 rounded-lg border border-white/14 px-3.5 py-2 text-xs font-medium text-slate-100 hover:border-[#d4a34b]/50 transition-colors cursor-pointer whitespace-nowrap"
          style={{ backgroundColor: 'rgba(11, 17, 26, 0.84)' }}
        >
          <ChevronUp className="h-3.5 w-3.5 text-[#d4a34b]" />
          <span>Controls</span>
          <span aria-hidden="true" className="hidden sm:inline text-white/25">·</span>
          <span className="hidden sm:inline text-slate-300 font-normal">{currentPresetLabel}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(0.625rem,env(safe-area-inset-bottom))] z-20 flex flex-col items-center px-2 sm:px-4">
      <div
        className="pointer-events-auto w-full max-w-[780px] overflow-hidden rounded-xl border border-white/14 px-2.5 py-2 shadow-2xl"
        style={{ backgroundColor: 'rgba(11, 17, 26, 0.90)' }}
      >
        {/* Minimal Single Header Row */}
        <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
            <button
              onClick={() => setTab('views')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'views' ? 'bg-[#b51e2e] text-white' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <Video className="h-3.5 w-3.5" />
              <span>Views</span>
            </button>
            <button
              onClick={() => setTab('sky')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'sky' ? 'bg-[#b51e2e] text-white' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>Sky</span>
            </button>
            <button
              onClick={() => setTab('park')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'park' ? 'bg-[#b51e2e] text-white' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Park</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline font-mono text-[11px] text-slate-300 tabular-nums">
              {formatHour(hourOfDay)}
            </span>
            <button
              onClick={onToggleCollapse}
              aria-label="Hide controls"
              aria-expanded={true}
              className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <ChevronDown className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Hide</span>
            </button>
          </div>
        </div>

        {/* Single-Row Scrollable Controls per Tab */}
        {tab === 'views' && (
          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto pb-0.5">
            {CAMERA_PRESETS.map((p) => {
              const lockedCam = p.id === 'helicopter' && unlockedIds !== undefined && !unlockedIds.includes('cam_helicopter');
              return (
                <button
                  key={p.id}
                  disabled={lockedCam}
                  onClick={() => onSelectPreset(p.id)}
                  title={lockedCam ? 'Play 1 on-field round or reach 140 XP to unlock Helicopter Cam' : p.description}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    lockedCam
                      ? 'bg-white/5 text-slate-500 cursor-not-allowed'
                      : activePreset === p.id
                        ? 'bg-[#164030] text-[#fef3c7] ring-1 ring-[#d4a34b] cursor-pointer'
                        : 'bg-white/6 text-slate-200 hover:bg-white/14 cursor-pointer'
                  }`}
                >
                  {lockedCam && <Lock className="h-3 w-3" />}
                  {p.label}
                </button>
              );
            })}
            <span aria-hidden="true" className="text-white/15 px-0.5">|</span>
            <button
              onClick={onToggleDimensions}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showDimensions
                  ? 'bg-[#b51e2e] text-white'
                  : 'bg-white/6 text-slate-200 hover:bg-white/14'
              }`}
            >
              Lines
            </button>
            <button
              onClick={onToggleAutoRotate}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                autoRotate
                  ? 'bg-[#d4a34b] text-slate-950 font-semibold'
                  : 'bg-white/6 text-slate-200 hover:bg-white/14'
              }`}
            >
              Orbit
            </button>
            <span aria-hidden="true" className="text-white/15 px-0.5">|</span>
            {([
              ['off', 'Cam: Free'],
              ['glance', 'Cam: Glance'],
              ['homeruns', 'Cam: HRs'],
              ['broadcast', 'Cam: TV'],
              ['chase', 'Cam: Chase'],
              ['skyline', 'Cam: Wide'],
              ['bottlenecks', 'Cam: Issues'],
              ['tour', 'Cam: Director'],
            ] as [CameraFollowStyle, string][]).map(([style, label]) => (
              <button
                key={style}
                onClick={() => onChangeFollowStyle(style)}
                title={
                  style === 'off'
                    ? 'Manual free camera (never chases the ball)'
                    : style === 'glance'
                      ? 'Keep camera position fixed, gently turn view toward the ball'
                      : style === 'homeruns'
                        ? 'Only track Home Runs'
                        : style === 'bottlenecks'
                          ? 'Auto-follow live traffic, parking, construction & stand queues'
                          : style === 'tour'
                            ? 'Director mode: follow live hits AND sweep to active bottlenecks'
                            : style === 'broadcast'
                              ? 'Track batted balls with TV framing'
                              : style === 'chase'
                                ? 'Chase behind hit balls'
                                : 'Wide stadium tracking shot'
                }
                className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  followStyle === style
                    ? 'bg-[#164030] text-[#fef3c7] ring-1 ring-[#d4a34b]'
                    : 'bg-white/6 text-slate-300 hover:bg-white/14'
                }`}
              >
                {label}
              </button>
            ))}
            <button
              onClick={() => onChangeFollowPrefs({ followInBatting: !followPrefs.followInBatting })}
              title="Whether to follow hits while playing Batting / Derby mode"
              className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                followPrefs.followInBatting
                  ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40'
                  : 'bg-white/6 text-slate-300 hover:bg-white/14'
              }`}
            >
              {followPrefs.followInBatting ? 'Bat Follow: On' : 'Bat Follow: Off'}
            </button>
            <button
              onClick={() => onChangeFollowPrefs({ returnAfterPlay: !followPrefs.returnAfterPlay })}
              title="Auto-return camera to preset after play ends"
              className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                followPrefs.returnAfterPlay
                  ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40'
                  : 'bg-white/6 text-slate-300 hover:bg-white/14'
              }`}
            >
              {followPrefs.returnAfterPlay ? 'Auto-Return: On' : 'Auto-Return: Off'}
            </button>
            <button
              onClick={() => {
                const order: ('snappy' | 'smooth' | 'cinematic')[] = ['snappy', 'smooth', 'cinematic'];
                const next = order[(order.indexOf(followPrefs.smoothness) + 1) % order.length];
                onChangeFollowPrefs({ smoothness: next });
              }}
              title="Cycle camera follow glide smoothness"
              className="rounded-md bg-white/6 px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/14 transition-colors whitespace-nowrap shrink-0 cursor-pointer capitalize"
            >
              Glide: {followPrefs.smoothness}
            </button>
            <button
              onClick={onTriggerReplay}
              title="Instant slow-mo replay of last hit (R)"
              className="rounded-md bg-[#d4a34b]/20 px-2.5 py-1.5 text-xs font-semibold text-[#fef3c7] hover:bg-[#d4a34b]/35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Replay
            </button>
            <button
              onClick={onToggleQuality}
              className="rounded-md bg-white/6 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/14 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {quality === 'sharp' ? 'Sharp' : 'Fast'}
            </button>
          </div>
        )}

        {tab === 'sky' && (
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
            <div className="flex items-center gap-2 min-w-[145px] shrink-0">
              <Sun className="h-3.5 w-3.5 text-[#fbbf24] shrink-0" />
              <input
                type="range"
                min={5}
                max={23.9}
                step={0.1}
                value={hourOfDay}
                onChange={(e) => onChangeHour(parseFloat(e.target.value))}
                className="vf-slider w-24 sm:w-28"
                aria-label="Time of day"
              />
            </div>
            {TIME_PRESETS.map((tp) => (
              <button
                key={tp.label}
                onClick={() => onChangeHour(tp.hour)}
                className="rounded-md bg-white/6 px-2 py-1 text-xs text-slate-200 hover:bg-white/14 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {tp.label}
              </button>
            ))}
            <span aria-hidden="true" className="text-white/15 px-0.5">|</span>
            {WEATHER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => onChangeWeather(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  weather === opt.id
                    ? 'bg-[#164030] text-white ring-1 ring-[#d4a34b]'
                    : 'bg-white/6 text-slate-300 hover:bg-white/14'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {tab === 'park' && (
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              onClick={onTriggerHomeRun}
              className="rounded-md bg-[#b51e2e] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#cf2538] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Demo HR
            </button>
            <button
              onClick={onTriggerSingle}
              className="rounded-md bg-white/8 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/16 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Single
            </button>
            <button
              onClick={onTriggerReplay}
              className="rounded-md bg-[#d4a34b]/20 px-2.5 py-1.5 text-xs font-semibold text-[#fef3c7] hover:bg-[#d4a34b]/35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Replay
            </button>
            <button
              onClick={onCelebrateRowdie}
              className="rounded-md bg-[#d4a34b] px-2.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-[#e5b55c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Hoot
            </button>
            <button
              onClick={onTriggerWave}
              className="rounded-md bg-[#164030] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#1e5440] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Wave
            </button>
            {onPlayCutscene && (
              <button
                onClick={() => onPlayCutscene('homerun_showcase')}
                title="Launch cinematic Home Run Showcase cutscene"
                className="flex items-center gap-1 rounded-md bg-sky-500/20 px-2.5 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Clapperboard className="h-3.5 w-3.5" />
                <span>Showcase</span>
              </button>
            )}
            {onLaunchFireworks && (
              <button
                disabled={unlockedIds !== undefined && !unlockedIds.includes('fx_fireworks')}
                onClick={onLaunchFireworks}
                title={
                  unlockedIds !== undefined && !unlockedIds.includes('fx_fireworks')
                    ? 'Simulate 2 game days or earn 180 XP to unlock 3D Sky Fireworks'
                    : 'Launch 3D Skyline Fireworks Show'
                }
                className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  unlockedIds !== undefined && !unlockedIds.includes('fx_fireworks')
                    ? 'bg-white/5 text-slate-500 cursor-not-allowed'
                    : 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/35 cursor-pointer'
                }`}
              >
                {unlockedIds !== undefined && !unlockedIds.includes('fx_fireworks') ? (
                  <Lock className="h-3 w-3" />
                ) : (
                  <Flame className="h-3.5 w-3.5" />
                )}
                <span>Fireworks</span>
              </button>
            )}
            <button
              onClick={onPlayOrgan}
              className="flex items-center gap-1 rounded-md bg-white/8 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/16 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Music className="h-3.5 w-3.5" />
              <span>Organ</span>
            </button>
            <button
              onClick={onToggleMusic}
              className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                musicOn ? 'bg-[#d4a34b] text-slate-950 font-semibold' : 'bg-white/8 text-slate-300 hover:bg-white/16'
              }`}
            >
              {musicOn ? 'Music On' : 'Music'}
            </button>
            {onToggleMusicChannel && (
              <button
                onClick={onToggleMusicChannel}
                title={
                  musicChannel === 'radio'
                    ? 'Tuned to WVF 1070 Indy Radio (click for Ballpark Soundtrack)'
                    : 'Tune to WVF 1070 Local Indy Radio (music, news & traffic)'
                }
                className={`flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  musicChannel === 'radio'
                    ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/50 font-semibold'
                    : 'bg-white/8 text-slate-300 hover:bg-white/16'
                }`}
              >
                <Radio className="h-3 w-3" />
                <span>{musicChannel === 'radio' ? 'Indy 1070' : 'Radio'}</span>
              </button>
            )}
            {musicChannel === 'radio' && onTriggerRadioBreak && (
              <button
                onClick={onTriggerRadioBreak}
                title="Play local Indianapolis news, traffic & sports bulletin"
                className="flex items-center gap-1 rounded-md bg-amber-500/20 px-2 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Newspaper className="h-3 w-3" />
                <span>News</span>
              </button>
            )}
            {onNextTrack && (
              <button
                onClick={onNextTrack}
                title={currentTrackLabel ? `Playing: ${currentTrackLabel} (skip)` : 'Next ballpark track'}
                className="flex items-center gap-1 rounded-md bg-white/8 px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/16 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SkipForward className="h-3 w-3" />
                <span className="max-w-[96px] truncate">{currentTrackLabel ?? 'Next'}</span>
              </button>
            )}
            <button
              onClick={onToggleVoice}
              className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                voiceOn ? 'bg-emerald-500 text-slate-950 font-semibold' : 'bg-white/8 text-slate-300 hover:bg-white/16'
              }`}
            >
              {voiceOn ? 'Booth On' : 'Booth'}
            </button>
            <button
              onClick={onToggleReducedMotion}
              className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                reducedMotion ? 'bg-sky-400 text-slate-950 font-semibold' : 'bg-white/8 text-slate-300 hover:bg-white/16'
              }`}
            >
              {reducedMotion ? 'Calm UI' : 'Motion'}
            </button>
            <span aria-hidden="true" className="text-white/15 px-0.5">|</span>
            {[0, 1, 2].map((s) => (
              <button
                key={s}
                onClick={() => onChangePlaySpeed(s)}
                className={`rounded-md px-2 py-1 text-xs font-mono transition-colors shrink-0 cursor-pointer ${
                  playSpeed === s
                    ? 'bg-white text-slate-950 font-semibold'
                    : 'bg-white/6 text-slate-300 hover:bg-white/14'
                }`}
              >
                {s === 0 ? 'Pause' : `${s}×`}
              </button>
            ))}
            <span className="hidden sm:inline pl-1 font-mono text-[11px] text-slate-400 whitespace-nowrap shrink-0">
              {game.balls}-{game.strikes} · {game.outs}O
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
