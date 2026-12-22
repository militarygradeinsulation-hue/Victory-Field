import {
  PITCHES,
  cellCenter,
  cellOf,
  gauss,
  inZone,
  type PitchType,
  type PitcherProfile,
  type ThrownPitch,
} from './pitches';

/**
 * What the pitcher has learned about the hitter so far. It persists across
 * at-bats in a game so a smart pitcher adapts: if you keep jumping early on
 * changeups, you will see more of them; if you crush fastballs up, they
 * disappear.
 */
export interface HitterBook {
  /** signed mean timing error per pitch type (negative = early) */
  timing: Partial<Record<PitchType, { n: number; mean: number }>>;
  /** swings and misses per pitch type */
  whiffs: Partial<Record<PitchType, number>>;
  seen: Partial<Record<PitchType, number>>;
  /** hard contact per 5x5 cell, key "col,row" */
  damage: Record<string, number>;
  /** chase tendencies */
  chaseSwings: number;
  chaseTakes: number;
}

export function newHitterBook(): HitterBook {
  return { timing: {}, whiffs: {}, seen: {}, damage: {}, chaseSwings: 0, chaseTakes: 0 };
}

export interface PitchContext {
  balls: number;
  strikes: number;
  outs: number;
  runnersOn: number;
  pitchCount: number;
  last?: ThrownPitch;
  /** 0 easy .. 1 pro: scales AI sharpness on top of the pitcher's own smarts */
  sharpness: number;
}

const SCORE_TEMPERATURE = 0.35;

/**
 * Chooses the next pitch with a weighted scoring model over every
 * pitch type x target cell, then applies command error.
 */
export function choosePitch(p: PitcherProfile, book: HitterBook, ctx: PitchContext): ThrownPitch {
  const smart = Math.min(1, p.smarts * (0.5 + ctx.sharpness * 0.7));
  const fatigue = Math.max(0, (ctx.pitchCount - p.stamina) / 40);
  const ahead = ctx.strikes > ctx.balls;
  const behind = ctx.balls > ctx.strikes && ctx.balls >= 2;
  const twoStrikes = ctx.strikes === 2;
  const threeBalls = ctx.balls === 3;
  const chaseRate = (book.chaseSwings + 1) / (book.chaseSwings + book.chaseTakes + 3);

  type Cand = { type: PitchType; col: number; row: number; score: number; why: string };
  const cands: Cand[] = [];
  const totalUsage = p.repertoire.reduce((s, r) => s + r.usage, 0);

  for (const rep of p.repertoire) {
    const spec = PITCHES[rep.type];
    const isBreaking = spec.breakY < -0.3 || Math.abs(spec.breakX) > 0.5;
    const isFast = spec.mph >= 90;
    const t = book.timing[rep.type];
    const seen = book.seen[rep.type] ?? 0;
    const whiffRate = (book.whiffs[rep.type] ?? 0) / Math.max(1, seen);

    for (let col = 0; col < 5; col++) {
      for (let row = 0; row < 5; row++) {
        const inside = col >= 1 && col <= 3 && row >= 1 && row <= 3;
        const heart = col === 2 && row === 2;
        const edge = inside && !heart;
        const low = row <= 1;
        let s = Math.log(rep.usage / totalUsage + 0.02);
        let why = '';

        // count leverage
        if (threeBalls || behind) {
          s += inside ? 1.4 : -2.2;
          s += rep.control * 0.8;
          if (inside) why = 'needed a strike';
        } else if (twoStrikes || ahead) {
          s += inside ? (heart ? -1.6 : 0.1) : 0.6 + chaseRate * 1.6;
          if (isBreaking && low) {
            s += 0.9;
            why = 'expanded with a breaking ball low';
          }
        } else {
          s += heart ? -0.4 + p.aggression * 0.8 : edge ? 0.6 : -0.6 + chaseRate;
        }
        // breaking stuff belongs down, fastballs can live up
        if (isBreaking && row >= 3) s -= 1.1;
        if (isFast && row >= 3 && (ahead || twoStrikes)) {
          s += 0.4;
          if (!why) why = 'climbed the ladder with heat';
        }

        // exploitation, scaled by smarts
        if (t && t.n >= 2) {
          if (t.mean < -0.04 && !isFast) {
            s += smart * 1.2;
            why = `you were early on the ${rep.type.toLowerCase()}`;
          }
          if (t.mean > 0.04 && isFast) {
            s += smart * 1.2;
            why = `you were late on the ${rep.type.toLowerCase()}`;
          }
        }
        if (seen >= 2 && whiffRate > 0.35) {
          s += smart * 1.0;
          if (!why) why = `you were missing the ${rep.type.toLowerCase()}`;
        }
        const dmg = book.damage[`${col},${row}`] ?? 0;
        if (dmg > 0) s -= smart * 1.3 * dmg;

        // sequencing: change speeds and eye level off the last pitch
        if (ctx.last) {
          const dv = Math.abs(PITCHES[ctx.last.type].mph - spec.mph);
          s += smart * Math.min(1, dv / 12) * 0.7;
          if (ctx.last.type === rep.type) s -= 0.5;
          const lc = cellOf(ctx.last.x, ctx.last.y);
          if (Math.abs(lc.col - col) + Math.abs(lc.row - row) >= 3) s += smart * 0.35;
        }

        cands.push({ type: rep.type, col, row, score: s, why });
      }
    }
  }

  // softmax pick; smarter pitchers are greedier
  const temp = SCORE_TEMPERATURE + (1 - smart) * 0.9;
  const max = Math.max(...cands.map((c) => c.score));
  const ws = cands.map((c) => Math.exp((c.score - max) / temp));
  const sum = ws.reduce((a, b) => a + b, 0);
  let r = Math.random() * sum;
  let pick = cands[0];
  for (let i = 0; i < cands.length; i++) {
    r -= ws[i];
    if (r <= 0) {
      pick = cands[i];
      break;
    }
  }

  const rep = p.repertoire.find((e) => e.type === pick.type)!;
  const spec = PITCHES[pick.type];
  const target = cellCenter(pick.col, pick.row);
  const handSign = p.hand === 'R' ? 1 : -1;
  const sd = (1 - rep.control) * 0.42 + fatigue * 0.25 + 0.05;
  const x = target.x + gauss() * sd;
  const y = target.y + gauss() * sd;
  const mph = spec.mph + (rep.veloAdj ?? 0) - fatigue * 2.5 + gauss() * 0.8;
  return {
    type: pick.type,
    mph,
    targetX: target.x,
    targetY: target.y,
    x,
    y,
    breakX: spec.breakX * handSign * (1 - fatigue * 0.3),
    breakY: spec.breakY * (1 - fatigue * 0.3),
    strike: inZone(x, y),
    intent: pick.why || (inZone(target.x, target.y) ? 'attacked the zone' : 'tried to get you to chase'),
  };
}

/** Updates the book after a pitch so the pitcher can adapt next time. */
export function learn(
  book: HitterBook,
  pitch: ThrownPitch,
  result: { swung: boolean; timingErr?: number; whiff?: boolean; hard?: boolean },
) {
  book.seen[pitch.type] = (book.seen[pitch.type] ?? 0) + 1;
  if (!pitch.strike) {
    if (result.swung) book.chaseSwings += 1;
    else book.chaseTakes += 1;
  }
  if (result.swung && result.timingErr !== undefined) {
    const t = book.timing[pitch.type] ?? { n: 0, mean: 0 };
    t.n += 1;
    t.mean += (result.timingErr - t.mean) / t.n;
    book.timing[pitch.type] = t;
  }
  if (result.whiff) book.whiffs[pitch.type] = (book.whiffs[pitch.type] ?? 0) + 1;
  if (result.hard) {
    const c = cellOf(pitch.x, pitch.y);
    const key = `${c.col},${c.row}`;
    book.damage[key] = (book.damage[key] ?? 0) + 1;
  }
}
