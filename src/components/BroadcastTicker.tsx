import { Music2, Newspaper, Radio, RotateCcw, SkipForward, Sparkles } from 'lucide-react';
import type { CommentaryLine } from '../engine/commentator';
import type { MusicChannelMode, MusicTrackMeta } from '../engine/musicDirector';

interface BroadcastTickerProps {
  caption: CommentaryLine | null;
  replayActive: boolean;
  replayLabel?: string;
  reducedMotion: boolean;
  musicOn: boolean;
  musicChannel: MusicChannelMode;
  currentTrack: MusicTrackMeta;
  onToggleMusic: () => void;
  onToggleChannel: () => void;
  onTriggerRadioBreak: () => void;
  onNextTrack: () => void;
  onStopReplay: () => void;
  onReplayLast: () => void;
}

export function BroadcastTicker({
  caption,
  replayActive,
  replayLabel,
  reducedMotion,
  musicOn,
  musicChannel,
  currentTrack,
  onToggleMusic,
  onToggleChannel,
  onTriggerRadioBreak,
  onNextTrack,
  onStopReplay,
  onReplayLast,
}: BroadcastTickerProps) {
  const isRadio = musicChannel === 'radio';

  return (
    <>
      {/* Broadcast Instant Replay Frame */}
      {replayActive && (
        <div className="pointer-events-none fixed inset-0 z-25 flex flex-col justify-between border-[5px] border-[#d4a34b]/75">
          <div
            className="flex items-center justify-between px-4 py-2 text-xs font-extrabold tracking-widest uppercase text-slate-950"
            style={{
              background: 'linear-gradient(90deg, rgba(212,163,75,0.96) 0%, rgba(251,191,36,0.94) 60%, rgba(181,30,46,0.92) 100%)',
            }}
          >
            <div className="flex items-center gap-2 text-slate-950">
              <span className={`inline-block h-2.5 w-2.5 rounded-full bg-rose-700 ${reducedMotion ? '' : 'animate-pulse'}`} />
              <span>Instant Replay · {replayLabel || 'Slow Motion'}</span>
            </div>
            <button
              onClick={onStopReplay}
              className="pointer-events-auto rounded-md bg-slate-950 px-3 py-1 text-[11px] font-bold text-[#fef3c7] hover:bg-slate-800 cursor-pointer"
            >
              Exit Replay
            </button>
          </div>
          <div
            className="flex items-center justify-between px-4 py-1 text-[10px] font-bold tracking-[0.22em] text-white/80 uppercase"
            style={{ backgroundColor: 'rgba(11, 17, 26, 0.78)' }}
          >
            <span>Victory Field Broadcast Network</span>
            <span>Angle: Dynamic Follow</span>
          </div>
        </div>
      )}

      {/* Sleek Sports-Broadcast Lower Third Ticker */}
      {caption && !replayActive && (
        <div
          className="pointer-events-none fixed bottom-[max(4.1rem,calc(env(safe-area-inset-bottom)+3.7rem))] left-1/2 z-15 flex w-[calc(100vw-1.25rem)] max-w-[840px] -translate-x-1/2 items-center justify-between gap-2 overflow-hidden rounded-xl border border-white/14 shadow-2xl"
          style={{ backgroundColor: 'rgba(9, 15, 26, 0.88)' }}
        >
          {/* Left ON AIR Accent Strip */}
          <div
            className={`flex items-center gap-2 self-stretch px-2.5 py-1.5 shrink-0 ${
              caption.persona === 'radio'
                ? 'bg-gradient-to-r from-[#0f4c5c] to-[#164030]'
                : 'bg-gradient-to-r from-[#b51e2e] to-[#8f1824]'
            }`}
          >
            {caption.persona === 'hint' ? (
              <Sparkles className="h-3.5 w-3.5 text-[#fde68a]" />
            ) : (
              <Radio className={`h-3.5 w-3.5 text-white ${reducedMotion ? '' : 'animate-pulse'}`} />
            )}
            <span className="hidden sm:inline text-[10px] font-extrabold uppercase tracking-wider text-white">
              {caption.speaker}
            </span>
          </div>

          {/* Animated Caption Text */}
          <div className="min-w-0 flex-1 py-1.5 pr-1">
            <p
              key={caption.id}
              className={`truncate text-[11px] sm:text-xs font-medium text-slate-100 ${
                reducedMotion ? '' : 'vf-ticker-in'
              }`}
            >
              {caption.text}
            </p>
          </div>

          {/* Right Action Controls: Channel Switcher, Music/Radio Player & Replay */}
          <div className="flex items-center gap-1 pr-2 shrink-0">
            <button
              type="button"
              onClick={onToggleChannel}
              title={
                isRadio
                  ? 'Tuned to WVF 1070 Indy Radio (music + local news). Click to switch to Ballpark Soundtrack.'
                  : 'Switch to WVF 1070 Local Indianapolis Radio (music, news, traffic & sports)'
              }
              className={`pointer-events-auto flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold transition cursor-pointer ${
                isRadio
                  ? 'border-sky-400/50 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                  : 'border-white/12 bg-white/6 text-slate-300 hover:bg-white/14'
              }`}
            >
              <Radio className="h-3 w-3" />
              <span className="hidden sm:inline">{isRadio ? 'Indy 1070' : 'Radio'}</span>
            </button>

            {isRadio && (
              <button
                type="button"
                onClick={onTriggerRadioBreak}
                title="Play local Indianapolis news, traffic, weather & sports break"
                className="pointer-events-auto flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25 transition cursor-pointer"
              >
                <Newspaper className="h-3 w-3" />
                <span className="hidden lg:inline">News</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleMusic}
              title={
                musicOn
                  ? `Now Playing: ${currentTrack.title} — ${currentTrack.artist} (click to mute)`
                  : `Play ${isRadio ? 'WVF 1070 Indy Radio' : 'ballpark soundtrack'} (${currentTrack.title})`
              }
              className={`pointer-events-auto flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] font-bold transition cursor-pointer ${
                musicOn
                  ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                  : 'border-white/12 bg-white/6 text-slate-300 hover:bg-white/14'
              }`}
            >
              {musicOn && !reducedMotion ? (
                <span className="flex items-end gap-[2px] h-2.5">
                  <span className="w-[2px] bg-emerald-300 vf-eq-1 rounded-full" />
                  <span className="w-[2px] bg-emerald-300 vf-eq-2 rounded-full" />
                  <span className="w-[2px] bg-emerald-300 vf-eq-3 rounded-full" />
                </span>
              ) : (
                <Music2 className="h-3 w-3" />
              )}
              <span className="hidden md:inline max-w-[110px] truncate">
                {musicOn ? currentTrack.shortLabel : 'Music Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={onNextTrack}
              title="Skip to next song"
              aria-label="Skip to next song"
              className="pointer-events-auto flex items-center justify-center rounded-lg border border-white/12 bg-white/6 p-1 text-slate-200 hover:bg-white/16 transition cursor-pointer"
            >
              <SkipForward className="h-3 w-3" />
            </button>

            <button
              type="button"
              onClick={onReplayLast}
              title="Replay last big hit (R)"
              className="pointer-events-auto flex items-center gap-1 rounded-lg border border-[#d4a34b]/40 bg-[#d4a34b]/15 px-2 py-1 text-[10px] font-bold text-[#fde68a] hover:bg-[#d4a34b]/28 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              <span>Replay</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
