/**
 * Pitch catalog and plate geometry.
 *
 * Plate coordinates are in feet and match world x: x = 0 is the middle of the
 * plate, positive x is the first-base side (a right-handed batter stands at
 * negative x, so "inside" is negative x). y is height above the ground. The rule-book zone is 17 in wide (±0.71 ft) and runs
 * roughly from the hollow of the knee to the letters (1.6 ft to 3.5 ft).
 */
export type PitchType = 'Four-Seam' | 'Sinker' | 'Cutter' | 'Slider' | 'Curveball' | 'Changeup' | 'Splitter' | 'Knuckleball';

export interface PitchSpec {
  type: PitchType;
  short: string;
  /** typical velocity, mph */
  mph: number;
  /** late movement in feet at the plate (x toward the pitcher's arm side, y vertical) */
  breakX: number;
  breakY: number;
  /** 0..1 how hard the pitch is to square up when well located */
  stuff: number;
  color: string;
}

export const PITCHES: Record<PitchType, PitchSpec> = {
  'Four-Seam': { type: 'Four-Seam', short: 'FB', mph: 94, breakX: 0.25, breakY: 0.15, stuff: 0.45, color: '#ef4444' },
  Sinker: { type: 'Sinker', short: 'SI', mph: 92, breakX: 0.55, breakY: -0.45, stuff: 0.5, color: '#f97316' },
  Cutter: { type: 'Cutter', short: 'FC', mph: 89, breakX: -0.3, breakY: -0.1, stuff: 0.52, color: '#eab308' },
  Slider: { type: 'Slider', short: 'SL', mph: 85, breakX: -0.85, breakY: -0.35, stuff: 0.62, color: '#22c55e' },
  Curveball: { type: 'Curveball', short: 'CU', mph: 78, breakX: -0.55, breakY: -1.15, stuff: 0.6, color: '#3b82f6' },
  Changeup: { type: 'Changeup', short: 'CH', mph: 84, breakX: 0.6, breakY: -0.6, stuff: 0.58, color: '#a855f7' },
  Splitter: { type: 'Splitter', short: 'FS', mph: 86, breakX: 0.2, breakY: -1.0, stuff: 0.64, color: '#ec4899' },
  Knuckleball: { type: 'Knuckleball', short: 'KN', mph: 72, breakX: 0, breakY: -0.5, stuff: 0.66, color: '#94a3b8' },
};

export const ZONE = { left: -0.71, right: 0.71, bottom: 1.6, top: 3.5 } as const;
/** half a baseball in feet: a pitch that clips the edge counts as a strike */
export const BALL_R = 0.12;

export function inZone(x: number, y: number): boolean {
  return x >= ZONE.left - BALL_R && x <= ZONE.right + BALL_R && y >= ZONE.bottom - BALL_R && y <= ZONE.top + BALL_R;
}

/**
 * 5x5 target grid. Columns 1..3 and rows 1..3 are inside the zone; the outer
 * ring is "chase" territory just off the plate.
 */
export function cellCenter(col: number, row: number): { x: number; y: number } {
  const w = (ZONE.right - ZONE.left) / 3;
  const h = (ZONE.top - ZONE.bottom) / 3;
  return { x: ZONE.left + w * (col - 0.5), y: ZONE.bottom + h * (row - 0.5) };
}

export function cellOf(x: number, y: number): { col: number; row: number } {
  const w = (ZONE.right - ZONE.left) / 3;
  const h = (ZONE.top - ZONE.bottom) / 3;
  const col = Math.max(0, Math.min(4, Math.floor((x - ZONE.left) / w) + 1));
  const row = Math.max(0, Math.min(4, Math.floor((y - ZONE.bottom) / h) + 1));
  return { col, row };
}

/** Standard normal sample (Box-Muller). */
export function gauss(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export interface PitchRepertoireEntry {
  type: PitchType;
  /** relative usage weight */
  usage: number;
  /** pitcher-specific velocity offset in mph */
  veloAdj?: number;
  /** 0..1 command of this pitch */
  control: number;
}

export interface PitcherProfile {
  id: string;
  name: string;
  team: string;
  hand: 'R' | 'L';
  bio: string;
  repertoire: PitchRepertoireEntry[];
  /** 0..1 how quickly the pitcher learns and exploits the hitter */
  smarts: number;
  /** 0..1 likes to challenge in the zone vs nibble on the edges */
  aggression: number;
  /** stamina in pitches before stuff and command fade */
  stamina: number;
}

export interface ThrownPitch {
  type: PitchType;
  mph: number;
  /** intended target */
  targetX: number;
  targetY: number;
  /** actual plate crossing after command error */
  x: number;
  y: number;
  breakX: number;
  breakY: number;
  strike: boolean;
  /** pitcher's reasoning, shown to the player after the at-bat as a scouting note */
  intent: string;
}
