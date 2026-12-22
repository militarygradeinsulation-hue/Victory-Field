import { useRef } from 'react';
import type { KidGameState } from '../types/stadium';

/**
 * Strike-zone pad. Batting: drag the circle (your bat's sweet area) to where
 * the pitch will cross, tap or press Space to swing. Pitching: tap a target.
 * Plate coordinates are feet: x -1.6..1.6 across, y 0.6..4.4 up.
 */
const X0 = -1.6;
const X1 = 1.6;
const Y0 = 0.6;
const Y1 = 4.4;
const W = 160;
const H = 190;
const ZONE = { l: -0.71, r: 0.71, b: 1.6, t: 3.5 };

interface Props {
  state: KidGameState;
  mode: 'bat' | 'pitch';
  /** mirror horizontally when the camera looks from behind the pitcher */
  mirror?: boolean;
  onAim?: (x: number, y: number) => void;
  onSwing?: () => void;
  onTarget?: (x: number, y: number) => void;
  target?: { x: number; y: number } | null;
}

export function StrikeZonePad({ state, mode, mirror = false, onAim, onSwing, onTarget, target }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const down = useRef(false);
  const sx = (x: number) => ((mirror ? X1 - x : x - X0) / (X1 - X0)) * W;
  const sy = (y: number) => H - ((y - Y0) / (Y1 - Y0)) * H;
  const toPlate = (cx: number, cy: number) => {
    const r = ref.current!.getBoundingClientRect();
    const fx = (cx - r.left) / r.width;
    const fy = (cy - r.top) / r.height;
    const x = mirror ? X1 - fx * (X1 - X0) : X0 + fx * (X1 - X0);
    const y = Y0 + (1 - fy) * (Y1 - Y0);
    return { x, y };
  };

  const reach = state.reach ?? 0;
  const aimX = state.aimX ?? 0;
  const aimY = state.aimY ?? 2.45;
  const pxPerFt = W / (X1 - X0);
  const pi = state.pitchInfo;

  const handleDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.preventDefault();
    down.current = true;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const p = toPlate(e.clientX, e.clientY);
    if (mode === 'pitch') {
      onTarget?.(p.x, p.y);
      return;
    }
    if (reach > 0) onAim?.(p.x, p.y);
    if (state.phase === 'pitching') onSwing?.();
  };
  const handleMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (mode !== 'bat' || reach <= 0) return;
    if (!down.current && e.pointerType !== 'mouse') return;
    const p = toPlate(e.clientX, e.clientY);
    onAim?.(p.x, p.y);
  };

  const cells = [];
  for (let i = 1; i < 3; i++) {
    const x = ZONE.l + ((ZONE.r - ZONE.l) * i) / 3;
    const y = ZONE.b + ((ZONE.t - ZONE.b) * i) / 3;
    cells.push(<line key={`v${i}`} x1={sx(x)} x2={sx(x)} y1={sy(ZONE.b)} y2={sy(ZONE.t)} stroke="rgba(255,255,255,0.22)" />);
    cells.push(<line key={`h${i}`} x1={sx(ZONE.l)} x2={sx(ZONE.r)} y1={sy(y)} y2={sy(y)} stroke="rgba(255,255,255,0.22)" />);
  }

  return (
    <div className="pointer-events-auto select-none rounded-xl border border-white/15 p-1.5 shadow-2xl" style={{ backgroundColor: 'rgba(11,17,26,0.82)' }}>
      <svg
        ref={ref}
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        className="block touch-none cursor-crosshair"
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={() => (down.current = false)}
        onPointerCancel={() => (down.current = false)}
        role="application"
        aria-label={mode === 'bat' ? 'Strike zone: drag to aim, tap to swing' : 'Strike zone: tap to choose your target'}
      >
        <rect x={0} y={0} width={W} height={H} rx={8} fill="rgba(15,23,42,0.6)" />
        <rect
          x={sx(mirror ? ZONE.r : ZONE.l)}
          y={sy(ZONE.t)}
          width={Math.abs(sx(ZONE.r) - sx(ZONE.l))}
          height={sy(ZONE.b) - sy(ZONE.t)}
          fill="rgba(255,255,255,0.05)"
          stroke="rgba(255,255,255,0.75)"
          strokeWidth={1.5}
        />
        {cells}
        {/* home plate hint */}
        <path d={`M${sx(-0.71)},${H - 6} L${sx(0.71)},${H - 6} L${sx(0)},${H - 1}Z`} fill="rgba(255,255,255,0.35)" />

        {(state.abMarks ?? []).map((m, i) => (
          <g key={i} opacity={0.45 + (i / Math.max(1, (state.abMarks ?? []).length)) * 0.55}>
            <circle cx={sx(m.x)} cy={sy(m.y)} r={7} fill={m.color} stroke="#0b111a" strokeWidth={1.5} />
            <text x={sx(m.x)} y={sy(m.y) + 3} textAnchor="middle" fontSize={7} fontWeight={700} fill="#0b111a">
              {i + 1}
            </text>
          </g>
        ))}

        {mode === 'pitch' && target && (
          <g>
            <circle cx={sx(target.x)} cy={sy(target.y)} r={9} fill="none" stroke="#fbbf24" strokeWidth={2} strokeDasharray="3 2" />
            <circle cx={sx(target.x)} cy={sy(target.y)} r={2} fill="#fbbf24" />
          </g>
        )}

        {mode === 'bat' && reach > 0 && (
          <g pointerEvents="none">
            <ellipse cx={sx(aimX)} cy={sy(aimY)} rx={reach * pxPerFt} ry={reach * pxPerFt * 0.8} fill="rgba(251,191,36,0.16)" stroke="#fbbf24" strokeWidth={2} />
            <ellipse cx={sx(aimX)} cy={sy(aimY)} rx={reach * pxPerFt * 0.4} ry={reach * pxPerFt * 0.32} fill="none" stroke="rgba(251,191,36,0.7)" strokeWidth={1} />
            <line x1={sx(aimX) - 5} x2={sx(aimX) + 5} y1={sy(aimY)} y2={sy(aimY)} stroke="#fbbf24" strokeWidth={1.5} />
          </g>
        )}

        {pi && state.phase === 'result' && (
          <circle cx={sx(pi.x)} cy={sy(pi.y)} r={8} fill="none" stroke={pi.strike ? '#f87171' : '#4ade80'} strokeWidth={2} />
        )}
      </svg>
      <div className="mt-1 flex items-center justify-between px-0.5 text-[10px] leading-none text-slate-300">
        {pi && pi.revealed && state.phase !== 'ready' ? (
          <span className="font-mono font-semibold" style={{ color: pi.color }}>
            {pi.type} · {pi.mph}
          </span>
        ) : (
          <span className="text-slate-400">{mode === 'bat' ? (reach > 0 ? 'Drag to aim · tap to swing' : 'Auto-aim on') : 'Tap a target'}</span>
        )}
        <span className="font-mono text-slate-400">
          {state.balls}-{state.strikes}
        </span>
      </div>
    </div>
  );
}
