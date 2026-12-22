import { PITCHES, gauss, inZone, type ThrownPitch } from './pitches';

export type HitKind = 'single' | 'double' | 'triple' | 'homerun' | 'out' | 'foul' | 'whiff';

export interface SwingInput {
  /** signed timing error in pitch-progress units (negative = early) */
  timingErr: number;
  /** half-width of a perfect-timing window in the same units */
  timingWindow: number;
  aimX: number;
  aimY: number;
  /** radius of the bat's sweet area around the aim point, feet */
  reach: number;
  /** 0..1 hitter power */
  power: number;
  /** batter side: 'R' pulls to negative spray (left field) */
  bats: 'R' | 'L';
  /** aim spray bias in degrees (-27 LF, 0 CF, 27 RF) */
  sprayBias: number;
}

export interface Contact {
  kind: 'whiff' | 'foul' | 'inplay';
  ev: number;
  la: number;
  spray: number;
  quality: number;
  backspin: number;
  sidespin: number;
  timingNote: string;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Turns swing timing and bat location versus the actual pitch into exit velocity, launch angle and spray. */
export function evaluateSwing(pitch: ThrownPitch, s: SwingInput): Contact {
  const qt = 1 - Math.abs(s.timingErr) / s.timingWindow;
  const dx = pitch.x - s.aimX;
  const dy = pitch.y - s.aimY;
  const dist = Math.hypot(dx, dy);
  const ql = 1 - dist / s.reach;
  const timingNote = s.timingErr < -s.timingWindow * 0.35 ? 'early' : s.timingErr > s.timingWindow * 0.35 ? 'late' : 'on time';
  const base = { ev: 0, la: 0, spray: 0, quality: 0, backspin: 0, sidespin: 0, timingNote };
  if (qt < -0.35 || ql < -0.25) return { kind: 'whiff', ...base };
  if (qt < 0 || ql < 0) return { kind: 'foul', ...base, spray: (s.timingErr < 0 ? -1 : 1) * (s.bats === 'R' ? 1 : -1) * 60 };

  const stuff = PITCHES[pitch.type].stuff;
  const q = clamp(0.55 * qt + 0.45 * ql, 0, 1);
  let ev = 56 + q * (46 + s.power * 14) + gauss() * 2.5;
  ev *= 1 - stuff * 0.18 * (1 - q);
  if (!inZone(pitch.x, pitch.y)) ev *= 0.9;
  ev = clamp(ev, 40, 119);

  // Ball above the aim point means the bat went under it: fly ball or pop-up.
  let la = 12 + (dy / s.reach) * 42 + gauss() * 6;
  if (q < 0.35) la += (dy >= 0 ? 1 : -1) * 18;
  la = clamp(la, -35, 78);

  const pullSign = s.bats === 'R' ? 1 : -1;
  let spray = s.sprayBias + (s.timingErr / s.timingWindow) * 26 * pullSign + pitch.x * 11 * pullSign + gauss() * 7;
  spray = clamp(spray, -80, 80);
  const backspin = la > 8 ? 26 + q * 14 : 6;
  const sidespin = -spray * 0.35;
  return { kind: Math.abs(spray) > 45 ? 'foul' : 'inplay', ev, la, spray, quality: q, backspin, sidespin, timingNote };
}

export interface FlightResult {
  homer: boolean;
  wallHit: boolean;
  hang: number;
  landX: number;
  landZ: number;
  carry: number;
}

export interface FielderSpot {
  role: string;
  x: number;
  z: number;
}

export interface PlayCall {
  kind: HitKind;
  /** who made the play or where the ball went */
  label: string;
  fielder?: string;
}

const NAME: Record<string, string> = {
  firstBase: 'first', secondBase: 'second', shortstop: 'short', thirdBase: 'third', pitcher: 'the mound',
  leftField: 'left', centerField: 'center', rightField: 'right', catcher: 'the catcher',
};

/** Decides the play from the simulated flight and where the defenders stand. */
export function callPlay(c: Contact, f: FlightResult, fielders: FielderSpot[]): PlayCall {
  if (c.kind !== 'inplay') return { kind: c.kind === 'whiff' ? 'whiff' : 'foul', label: c.kind };
  if (f.homer) return { kind: 'homerun', label: 'home run' };
  const field = c.spray < -15 ? 'left' : c.spray > 15 ? 'right' : 'center';

  if (c.la < 10) {
    // ground ball: can an infielder get there?
    const infield = fielders.filter((p) => ['firstBase', 'secondBase', 'shortstop', 'thirdBase', 'pitcher'].includes(p.role));
    const reachDeg = 5 + Math.max(0, 104 - c.ev) * 0.14 + (c.ev < 70 ? 6 : 0);
    let best: FielderSpot | undefined;
    let bestGap = 999;
    for (const p of infield) {
      const ang = (Math.atan2(p.x, -p.z) * 180) / Math.PI;
      const gap = Math.abs(ang - c.spray) * (p.role === 'pitcher' ? 2.4 : 1);
      if (gap < bestGap) {
        bestGap = gap;
        best = p;
      }
    }
    if (best && bestGap <= reachDeg) {
      const infieldHit = c.ev < 62 && Math.random() < 0.22;
      return infieldHit
        ? { kind: 'single', label: 'infield single', fielder: best.role }
        : { kind: 'out', label: `grounded out to ${NAME[best.role] ?? 'the infield'}`, fielder: best.role };
    }
    if (Math.abs(c.spray) > 38 && c.ev > 95) return { kind: 'double', label: `double down the ${c.spray < 0 ? 'third' : 'first'}-base line` };
    return { kind: 'single', label: `ground-ball single to ${field}` };
  }

  if (c.la > 52 && f.carry < 150) {
    return { kind: 'out', label: 'popped up on the infield', fielder: 'shortstop' };
  }

  // line drives and fly balls: closest fielder races the hang time
  let best: FielderSpot | undefined;
  let bestMargin = -999;
  for (const p of fielders) {
    if (p.role === 'catcher') continue;
    const d = Math.hypot(p.x - f.landX, p.z - f.landZ);
    const isOF = ['leftField', 'centerField', 'rightField'].includes(p.role);
    const speed = isOF ? 27 : 24;
    const reach = speed * Math.max(0, f.hang - (c.la < 18 ? 0.35 : 0.55)) + (isOF ? 9 : 6);
    const margin = reach - d;
    if (margin > bestMargin) {
      bestMargin = margin;
      best = p;
    }
  }
  if (best && bestMargin > 0 && !f.wallHit) {
    const kind = c.la < 20 ? 'lined out' : 'flied out';
    return { kind: 'out', label: `${kind} to ${NAME[best.role] ?? field}`, fielder: best.role };
  }
  const gap = Math.abs(c.spray) > 8 && Math.abs(c.spray) < 30;
  if (f.wallHit || f.carry > 300) {
    if (gap && f.carry > 330 && Math.random() < 0.3) return { kind: 'triple', label: `triple into the ${c.spray < 0 ? 'left' : 'right'}-center gap` };
    return { kind: 'double', label: f.wallHit ? `double off the wall in ${field}` : `double to deep ${field}` };
  }
  if (gap && f.carry > 235) return { kind: 'double', label: `double into the gap in ${c.spray < 0 ? 'left' : 'right'}-center` };
  return { kind: 'single', label: c.la < 20 ? `line-drive single to ${field}` : `bloop single to ${field}` };
}

/** AI hitter attributes for Pitcher's Duel. */
export interface AiHitter {
  name: string;
  pos: string;
  bats: 'R' | 'L';
  contact: number;
  power: number;
  eye: number;
}

/**
 * Decides whether the AI hitter swings and, if so, builds a swing for the
 * contact model. Deception comes from location, break and speed change
 * against the previous pitch.
 */
export function aiHitterSwing(
  h: AiHitter,
  pitch: ThrownPitch,
  count: { balls: number; strikes: number },
  prev?: ThrownPitch,
): { swing: boolean; input?: SwingInput } {
  const zone = inZone(pitch.x, pitch.y);
  const heart = Math.abs(pitch.x) < 0.35 && pitch.y > 2.1 && pitch.y < 3.0;
  const spec = PITCHES[pitch.type];
  const breakMag = Math.hypot(pitch.breakX, pitch.breakY);
  const speedChange = prev ? Math.abs(PITCHES[prev.type].mph - spec.mph) / 18 : 0;
  const edgeDist = Math.min(Math.abs(Math.abs(pitch.x) - 0.71), Math.abs(pitch.y - 1.6), Math.abs(pitch.y - 3.5));
  let pSwing: number;
  if (zone) {
    pSwing = 0.58 + (heart ? 0.2 : 0) + (count.strikes === 2 ? 0.2 : 0) - (count.balls === 3 && count.strikes < 2 ? 0.25 : 0);
  } else {
    const chase = (1 - h.eye) * (0.35 + breakMag * 0.3) * (count.strikes === 2 ? 1.6 : 1);
    pSwing = chase * Math.max(0.15, 1 - edgeDist * 1.4);
  }
  if (Math.random() > clamp(pSwing, 0.02, 0.97)) return { swing: false };

  // How well does he pick it up? Better pitches widen his errors.
  const deception = spec.stuff * 0.5 + speedChange * 0.35 + (zone ? 0 : 0.25) + (heart ? -0.2 : edgeDist < 0.2 ? 0.1 : 0);
  const skill = clamp(h.contact - deception * 0.6, 0.05, 0.95);
  const window = 0.1;
  const timingErr = gauss() * window * (1.25 - skill) * 0.9 + (speedChange > 0.4 ? (spec.mph < 88 ? -0.05 : 0.05) : 0);
  const aimErr = 0.5 * (1.15 - skill);
  return {
    swing: true,
    input: {
      timingErr,
      timingWindow: window,
      aimX: pitch.x + gauss() * aimErr * 0.6,
      aimY: pitch.y + gauss() * aimErr * 0.6 - 0.05,
      reach: 0.5,
      power: h.power,
      bats: h.bats,
      sprayBias: 0,
    },
  };
}
