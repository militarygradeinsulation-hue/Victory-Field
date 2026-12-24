import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { PlayerRig } from './geometry/actors';
import type { BaseballPhysics } from './physics';
import type { BallparkAudio } from './audio';
import { PITCHES, gauss, inZone, type PitchType } from './batting/pitches';

export type MiniGameKind = 'fielding' | 'pitchtarget' | 'baserun';

export interface MiniGameState {
  kind: MiniGameKind | null;
  phase: 'ready' | 'live' | 'result' | 'finished';
  round: number;
  rounds: number;
  score: number;
  banner: string;
  hint: string;
  // fielding
  targetX?: number;
  targetZ?: number;
  fielderX?: number;
  fielderZ?: number;
  landX?: number;
  landZ?: number;
  ballX?: number;
  ballZ?: number;
  catches?: number;
  dives?: number;
  // pitch targets
  arsenal?: string[];
  aim?: { x: number; y: number };
  last?: { x: number; y: number; dist: number; pts: number; type: string };
  marks?: { x: number; y: number; pts: number }[];
  // base running
  progressFt?: number;
  speed?: number;
  stamina?: number;
  nextBase?: number;
  elapsed?: number;
  splits?: number[];
  turnNote?: string;
}

export interface MiniCtx {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  players: Record<string, PlayerRig>;
  ball: THREE.Object3D;
  ballShadow: THREE.Object3D;
  physics: BaseballPhysics;
  audio: BallparkAudio;
  play: (role: string, clip: 'idle' | 'run' | 'swing' | 'pitch' | 'throw' | 'celebrate' | 'ready' | 'crouch') => void;
  flyTo: (pos: THREE.Vector3, target: THREE.Vector3, fov: number, dur?: number) => void;
  emit: (s: MiniGameState) => void;
  event: (kind: 'catch' | 'throw' | 'run' | 'finished') => void;
  skill: () => { fielding: number; pitching: number; batting: number };
}

const BASES = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(63.64, 0, -63.64), new THREE.Vector3(0, 0, -127.28), new THREE.Vector3(-63.64, 0, -63.64), new THREE.Vector3(0, 0, 0)];

/**
 * The three skill mini-games that sit beside batting: run down fly balls, hit the catcher's
 * target, and race around the bases. Each runs on the real field, players and physics.
 */
export class MiniGames {
  public state: MiniGameState = { kind: null, phase: 'ready', round: 0, rounds: 0, score: 0, banner: '', hint: '' };
  private t = 0;
  private wait = 0;
  private chaser: PlayerRig | null = null;
  private landing = new THREE.Vector3();
  private hang = 0;
  private flight = 0;
  private diveAt = -9;
  private resolved = false;
  private keys = new Set<string>();
  private pitchFrom = new THREE.Vector3(0.8, 5.9, -56.5);
  private pitchTo = new THREE.Vector3();
  private pitchBreak = new THREE.Vector2();
  private pitchDur = 0.5;
  private lastType = '';
  private lastEmit = 0;
  private runTurned = false;
  private runPenalty = 0;
  private fv = new THREE.Vector2();

  constructor(private ctx: MiniCtx) {}

  get active() {
    return this.state.kind !== null;
  }

  public start(kind: MiniGameKind) {
    this.t = 0;
    this.wait = 1.4;
    this.resolved = false;
    Object.values(this.ctx.players).forEach((p) => p.group.position.set(p.homePos.x, p.homePos.y, p.homePos.z));
    this.ctx.physics.active = false;
    if (kind === 'fielding') {
      this.state = { kind, phase: 'ready', round: 0, rounds: 8, score: 0, banner: 'Outfield Catch Challenge', hint: 'Tap the map or use the arrow keys to run. Tap DIVE when you are a step short.', catches: 0, dives: 0 };
      this.ctx.flyTo(new THREE.Vector3(0, 78, -560), new THREE.Vector3(0, 0, -250), 50, 1.8);
    } else if (kind === 'pitchtarget') {
      this.state = {
        kind,
        phase: 'ready',
        round: 0,
        rounds: 10,
        score: 0,
        banner: 'Pitching Targets',
        hint: 'Pick a pitch, then stop the meter in the middle to hit the mitt.',
        arsenal: ['Four-Seam', 'Slider', 'Changeup', 'Curveball', 'Sinker'],
        marks: [],
      };
      this.newTarget();
      this.ctx.flyTo(new THREE.Vector3(2.5, 10.5, -84), new THREE.Vector3(0, 3.2, 0), 30, 1.6);
    } else {
      const b = this.ctx.players.batter;
      if (b) b.group.position.set(0, 0, 0);
      this.state = { kind, phase: 'ready', round: 1, rounds: 1, score: 0, banner: 'Base-Running Race', hint: 'Tap RUN fast (or hold Space). Tap TURN right at each bag.', progressFt: 0, speed: 0, stamina: 1, nextBase: 1, elapsed: 0, splits: [] };
      this.ctx.flyTo(new THREE.Vector3(150, 75, 90), new THREE.Vector3(0, 0, -64), 46, 1.6);
    }
    this.ctx.emit({ ...this.state });
  }

  public stop() {
    this.state = { kind: null, phase: 'ready', round: 0, rounds: 0, score: 0, banner: '', hint: '' };
    Object.values(this.ctx.players).forEach((p) => p.group.position.set(p.homePos.x, p.homePos.y, p.homePos.z));
    this.ctx.physics.active = false;
    this.ctx.emit({ ...this.state });
  }

  public key(code: string, down: boolean) {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
    if (down && this.state.kind === 'baserun') {
      if (code === 'Space') this.runTap();
      if (code === 'KeyT' || code === 'Enter') this.runTurn();
    }
    if (down && this.state.kind === 'fielding' && code === 'Space') this.dive();
  }

  // ---------------- fielding
  /** nx: -1 (left field line) .. 1 (right field line); nz: 0 (infield edge) .. 1 (the wall) */
  public setFieldTarget(nx: number, nz: number) {
    if (this.state.kind !== 'fielding') return;
    this.state.targetX = THREE.MathUtils.clamp(nx, -1, 1) * 230;
    this.state.targetZ = -(150 + THREE.MathUtils.clamp(nz, 0, 1) * 250);
  }

  public dive() {
    if (this.state.kind !== 'fielding' || this.state.phase !== 'live') return;
    this.diveAt = this.t;
    if (this.chaser) this.ctx.play(this.chaser.role, 'celebrate');
  }

  private launchFly() {
    const s = this.state;
    s.round += 1;
    let ev = 0;
    let la = 0;
    let spray = 0;
    let sim = { homer: true, hang: 0, landX: 0, landZ: 0, carry: 0 } as ReturnType<BaseballPhysics['simulateBattedBall']>;
    const outfield = ['leftField', 'centerField', 'rightField'].map((r) => this.ctx.players[r]).filter(Boolean);
    const speed = 27 + this.ctx.skill().fielding * 0.6;
    // every fly is catchable with a good read: it lands within ~85% of what the fielder can run in its hang time
    const reachable = () => {
      const L = new THREE.Vector3(sim.landX, 0, sim.landZ);
      const near = Math.min(...outfield.map((f) => f.homePos.distanceTo(L)));
      return near <= speed * Math.max(0, sim.hang - 0.6) * (0.85 - s.round * 0.02);
    };
    for (let i = 0; i < 30 && (i === 0 || sim.homer || sim.carry < 210 || sim.carry > 375 || !reachable()); i++) {
      ev = 86 + Math.random() * 14 + s.round;
      la = 22 + Math.random() * 16;
      spray = (Math.random() - 0.5) * 60;
      sim = this.ctx.physics.simulateBattedBall(ev, la, spray, 24, (Math.random() - 0.5) * 12);
    }
    this.landing.set(sim.landX, 0, sim.landZ);
    this.hang = sim.hang;
    this.flight = 0;
    this.resolved = false;
    this.ctx.physics.launchCustom(ev, la, spray, 24, 0);
    this.ctx.audio.playBatCrack(0.8);
    this.ctx.play('batter', 'swing');
    this.chaser = outfield.reduce((a, b) => (a.homePos.distanceTo(this.landing) < b.homePos.distanceTo(this.landing) ? a : b));
    s.targetX = this.chaser.group.position.x;
    s.targetZ = this.chaser.group.position.z;
    s.landX = undefined;
    s.landZ = undefined;
    s.phase = 'live';
    s.banner = `Fly ball ${s.round} of ${s.rounds}`;
  }

  private updateFielding(dt: number) {
    const s = this.state;
    if (s.phase === 'ready' || s.phase === 'result') {
      this.wait -= dt;
      if (this.chaser && s.phase === 'result') {
        const g = this.chaser.group.position;
        g.x = THREE.MathUtils.damp(g.x, this.chaser.homePos.x, 1.2, dt);
        g.z = THREE.MathUtils.damp(g.z, this.chaser.homePos.z, 1.2, dt);
      }
      if (this.wait <= 0) {
        if (s.round >= s.rounds) return this.finish(`${s.catches} catches of ${s.rounds} · ${s.score} pts`);
        this.launchFly();
      }
      return;
    }
    if (s.phase !== 'live' || !this.chaser) return;
    this.flight += dt;
    // arrow keys nudge the target
    const kx = (this.keys.has('ArrowRight') || this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('ArrowLeft') || this.keys.has('KeyA') ? 1 : 0);
    const kz = (this.keys.has('ArrowUp') || this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('ArrowDown') || this.keys.has('KeyS') ? 1 : 0);
    if (kx || kz) {
      s.targetX = THREE.MathUtils.clamp((s.targetX ?? 0) + kx * 70 * dt, -235, 235);
      s.targetZ = THREE.MathUtils.clamp((s.targetZ ?? -260) - kz * 70 * dt, -400, -140);
    }
    const g = this.chaser.group.position;
    const speed = 27 + this.ctx.skill().fielding * 0.6; // ft/s, about 18 mph
    const dx = (s.targetX ?? g.x) - g.x;
    const dz = (s.targetZ ?? g.z) - g.z;
    const d = Math.hypot(dx, dz);
    // accelerate into the route and ease to a stop, so the run cycle matches ground speed
    const want = Math.min(speed, Math.sqrt(2 * 30 * Math.max(0, d - 0.1)));
    const gx = d > 0.01 ? (dx / d) * want : 0;
    const gz = d > 0.01 ? (dz / d) * want : 0;
    const ax = gx - this.fv.x;
    const az = gz - this.fv.y;
    const a = Math.hypot(ax, az);
    const maxDv = 30 * dt;
    if (a > maxDv) this.fv.set(this.fv.x + (ax / a) * maxDv, this.fv.y + (az / a) * maxDv);
    else this.fv.set(gx, gz);
    g.x += this.fv.x * dt;
    g.z += this.fv.y * dt;
    this.ctx.physics.step(dt);
    const bp = this.ctx.physics.pos;
    this.ctx.ball.position.copy(bp);
    this.ctx.ballShadow.position.set(bp.x, 0.16, bp.z);
    s.fielderX = g.x;
    s.fielderZ = g.z;
    s.ballX = bp.x;
    s.ballZ = bp.z;
    // the landing spot shows up once the ball is past its peak, like reading it in the air
    if (this.flight > this.hang * 0.45) {
      s.landX = this.landing.x;
      s.landZ = this.landing.z;
    }
    const descending = this.ctx.physics.vel.y < 0;
    if (!this.resolved && descending && bp.y < 7.5) {
      const dist = Math.hypot(bp.x - g.x, bp.z - g.z);
      const dove = this.t - this.diveAt < 0.45;
      if (dist <= 6.5 || (dove && dist <= 14)) {
        const diving = dist > 6.5;
        const pts = diving ? 175 : 100 + Math.round(Math.max(0, 6.5 - dist) * 6);
        s.score += pts;
        s.catches = (s.catches ?? 0) + 1;
        if (diving) s.dives = (s.dives ?? 0) + 1;
        s.banner = diving ? `DIVING CATCH! +${pts}` : `Caught it! +${pts}`;
        this.ctx.audio.playMittPop();
        this.ctx.audio.playCheer(diving ? 0.8 : 0.5);
        this.ctx.physics.active = false;
        this.ctx.ball.position.set(g.x, 5, g.z);
        this.ctx.event('catch');
        this.ctx.play(this.chaser.role, 'throw');
      } else {
        s.banner = `Dropped in ${Math.round(dist)} ft away`;
        this.ctx.audio.playCrowdGasp();
      }
      this.resolved = true;
      s.phase = 'result';
      this.wait = 2.2;
    } else if (!this.resolved && this.ctx.physics.bounceCount > 0) {
      s.banner = 'It fell in.';
      this.resolved = true;
      s.phase = 'result';
      this.wait = 2.2;
    }
  }

  // ---------------- pitch targets
  private newTarget() {
    const cells = [-0.55, 0, 0.55];
    const rows = [1.9, 2.55, 3.2];
    this.state.aim = { x: cells[Math.floor(Math.random() * 3)] + gauss() * 0.06, y: rows[Math.floor(Math.random() * 3)] + gauss() * 0.06 };
  }

  public throwTarget(type: string, meter: number) {
    const s = this.state;
    if (s.kind !== 'pitchtarget' || s.phase !== 'ready' || !s.aim) return;
    const spec = PITCHES[type as PitchType] ?? PITCHES['Four-Seam'];
    const m = THREE.MathUtils.clamp(meter, -1, 1);
    const skill = this.ctx.skill().pitching;
    const sd = Math.max(0.03, 0.06 + Math.abs(m) * 0.45 - skill * 0.004);
    const x = s.aim.x + gauss() * sd + m * 0.2;
    const y = s.aim.y + gauss() * sd;
    this.pitchTo.set(x, y, 0.2);
    this.pitchBreak.set(spec.breakX, spec.breakY);
    this.pitchDur = 60.5 / ((spec.mph + gauss() * 0.6) * 1.4667);
    this.flight = 0;
    s.phase = 'live';
    s.round += 1;
    s.banner = `${spec.type} · ${Math.round(spec.mph)} mph`;
    this.ctx.play('pitcher', 'pitch');
    this.ctx.audio.playPitchWhoosh();
    this.ctx.event('throw');
    this.lastTypeThisPitch = spec.type;
  }
  private lastTypeThisPitch = '';

  private updatePitchTarget(dt: number) {
    const s = this.state;
    if (s.phase === 'result') {
      this.wait -= dt;
      if (this.wait <= 0) {
        if (s.round >= s.rounds) return this.finish(`${s.score} pts on ${s.rounds} pitches`);
        this.newTarget();
        s.phase = 'ready';
        s.banner = `Pitch ${s.round + 1} of ${s.rounds}: hit the mitt`;
      }
      return;
    }
    if (s.phase !== 'live') return;
    this.flight += dt;
    const k = Math.min(1, this.flight / this.pitchDur);
    const b = this.ctx.ball.position;
    b.lerpVectors(this.pitchFrom, this.pitchTo, k);
    // break grows late, like a real pitch
    const late = k * k;
    b.x += -this.pitchBreak.x * (1 - late) * 0.9 * k;
    b.y += -this.pitchBreak.y * (1 - late) * 0.9 * k;
    this.ctx.ballShadow.position.set(b.x, 0.16, b.z);
    if (k >= 1) {
      const aim = s.aim!;
      const dist = Math.hypot(this.pitchTo.x - aim.x, this.pitchTo.y - aim.y);
      const variety = this.lastTypeThisPitch !== this.lastType && this.lastType !== '' ? 20 : 0;
      this.lastType = this.lastTypeThisPitch;
      const strike = inZone(this.pitchTo.x, this.pitchTo.y);
      const pts = Math.max(0, Math.round(100 - dist * 170)) + (strike ? 10 : 0) + variety;
      s.score += pts;
      s.last = { x: this.pitchTo.x, y: this.pitchTo.y, dist: Math.round(dist * 12), pts, type: this.lastTypeThisPitch };
      s.marks = [...(s.marks ?? []), { x: this.pitchTo.x, y: this.pitchTo.y, pts }].slice(-10);
      s.banner = dist < 0.12 ? `RIGHT ON THE MITT! +${pts}` : `${Math.round(dist * 12)} in off the target · +${pts}${variety ? ' (mix bonus)' : ''}`;
      this.ctx.audio.playMittPop();
      if (dist < 0.12) this.ctx.audio.playCheer(0.4);
      s.phase = 'result';
      this.wait = 1.3;
    }
  }

  // ---------------- base running
  public runTap() {
    const s = this.state;
    if (s.kind !== 'baserun' || s.phase === 'finished' || s.phase === 'result') return;
    if (s.phase === 'ready') {
      s.phase = 'live';
      s.banner = 'GO!';
      this.ctx.event('run');
    }
    const stam = s.stamina ?? 1;
    s.speed = Math.min(31 + this.ctx.skill().batting * 0.1, (s.speed ?? 0) + 2.6 * (0.45 + stam * 0.55));
    s.stamina = Math.max(0, stam - 0.012);
  }

  public runTurn() {
    const s = this.state;
    if (s.kind !== 'baserun' || s.phase !== 'live') return;
    const baseFt = (s.nextBase ?? 1) * 90;
    const toGo = baseFt - (s.progressFt ?? 0);
    if (toGo > 12 || this.runTurned) return;
    this.runTurned = true;
    if (toGo <= 4) {
      s.turnNote = 'Perfect turn';
      s.speed = (s.speed ?? 0) * 0.97;
    } else {
      s.turnNote = 'Early turn';
      s.speed = (s.speed ?? 0) * 0.82;
    }
  }

  private updateBaseRun(dt: number) {
    const s = this.state;
    const runner = this.ctx.players.batter;
    if (!runner) return;
    if (s.phase === 'ready') {
      // let a held Space key keep tapping
      return;
    }
    if (s.phase === 'finished') return;
    s.elapsed = (s.elapsed ?? 0) + dt;
    if (this.keys.has('Space') && Math.floor(s.elapsed * 9) !== Math.floor((s.elapsed - dt) * 9)) this.runTap();
    s.speed = Math.max(0, (s.speed ?? 0) - 4.2 * dt);
    s.stamina = Math.min(1, (s.stamina ?? 1) + 0.05 * dt);
    if (this.runPenalty > 0) {
      this.runPenalty -= dt;
      s.speed = Math.min(s.speed, 9);
    }
    s.progressFt = Math.min(360, (s.progressFt ?? 0) + (s.speed ?? 0) * dt);
    const baseFt = (s.nextBase ?? 1) * 90;
    if ((s.progressFt ?? 0) >= baseFt) {
      if (!this.runTurned && (s.nextBase ?? 1) < 4) {
        s.turnNote = 'Missed the turn: drifted wide';
        this.runPenalty = 0.7;
      }
      s.splits = [...(s.splits ?? []), Number((s.elapsed ?? 0).toFixed(2))];
      this.runTurned = false;
      s.nextBase = (s.nextBase ?? 1) + 1;
      this.ctx.audio.playChime();
      if ((s.nextBase ?? 1) > 4) {
        const time = Number((s.elapsed ?? 0).toFixed(2));
        s.score = time;
        this.ctx.audio.playCheer(0.7);
        return this.finish(`Home in ${time.toFixed(2)} s`);
      }
    }
    const seg = Math.min(3, Math.floor((s.progressFt ?? 0) / 90));
    const f = ((s.progressFt ?? 0) - seg * 90) / 90;
    const a = BASES[seg];
    const b = BASES[seg + 1];
    // drift wide when the turn was missed
    const wide = this.runPenalty > 0 ? Math.sin(Math.min(1, this.runPenalty / 0.7) * Math.PI) * 6 : 0;
    const out = a.clone().add(b).multiplyScalar(0.5).normalize();
    runner.group.position.set(a.x + (b.x - a.x) * f + out.x * wide, 0, a.z + (b.z - a.z) * f + out.z * wide);
    // camera rides alongside
    const rp = runner.group.position;
    this.ctx.controls.target.x = THREE.MathUtils.damp(this.ctx.controls.target.x, rp.x, 3, dt);
    this.ctx.controls.target.z = THREE.MathUtils.damp(this.ctx.controls.target.z, rp.z, 3, dt);
    this.ctx.controls.target.y = 4;
  }

  private finish(msg: string) {
    this.state.phase = 'finished';
    this.state.banner = msg;
    this.ctx.event('finished');
    this.ctx.emit({ ...this.state });
  }

  public update(dt: number) {
    if (!this.state.kind) return;
    this.t += dt;
    if (this.state.kind === 'fielding') this.updateFielding(dt);
    else if (this.state.kind === 'pitchtarget') this.updatePitchTarget(dt);
    else this.updateBaseRun(dt);
    if (this.t - this.lastEmit > 0.05) {
      this.lastEmit = this.t;
      this.ctx.emit({ ...this.state });
    }
  }
}
