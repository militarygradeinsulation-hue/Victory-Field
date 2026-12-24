import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import type { CutsceneId } from '../types/stadium';

export type { CutsceneId };

export interface Shot {
  /** camera path; 2+ points through a centripetal Catmull-Rom spline */
  pos: THREE.Vector3[];
  /** look-at path, or one fixed point, or a live getter (follows a moving ball) */
  target: THREE.Vector3[] | (() => THREE.Vector3);
  duration: number;
  fov?: [number, number];
  /** game speed while this shot plays (1 = normal, 0.3 = slow motion) */
  timeScale?: number;
  ease?: 'smooth' | 'linear' | 'in' | 'out';
  caption?: string;
}

export interface CutsceneOpts {
  id: CutsceneId | 'move';
  skippable?: boolean;
  onDone?: (skipped: boolean) => void;
  onCaption?: (text: string | null) => void;
}

const easeFn = {
  smooth: (t: number) => t * t * (3 - 2 * t),
  linear: (t: number) => t,
  in: (t: number) => t * t,
  out: (t: number) => 1 - (1 - t) * (1 - t),
};

/**
 * Drives the camera along spline shots for cutscenes and broadcast camera moves.
 * While a shot is playing the engine skips its own camera damping.
 */
export class CinematicDirector {
  private shots: Shot[] = [];
  private idx = 0;
  private t = 0;
  private posCurve: THREE.CatmullRomCurve3 | null = null;
  private tgtCurve: THREE.CatmullRomCurve3 | null = null;
  private opts: CutsceneOpts | null = null;
  private tmp = new THREE.Vector3();
  public timeScale = 1;

  constructor(
    private camera: THREE.PerspectiveCamera,
    private controls: OrbitControls,
  ) {}

  get active() {
    return this.opts !== null;
  }

  get currentId() {
    return this.opts?.id ?? null;
  }

  get isCutscene() {
    return this.opts !== null && this.opts.id !== 'move';
  }

  /** Distance to the look-at point, used for depth of field focus. */
  public focusDistance() {
    return this.camera.position.distanceTo(this.controls.target);
  }

  public play(shots: Shot[], opts: CutsceneOpts) {
    if (!shots.length) return;
    if (this.opts) this.finish(true);
    this.shots = shots;
    this.opts = opts;
    this.idx = 0;
    this.loadShot();
  }

  /** Smooth broadcast-style move: up and over in an arc, not a straight slide. */
  public flyTo(pos: THREE.Vector3, target: THREE.Vector3, fov: number, duration = 1.6, onDone?: () => void) {
    const from = this.camera.position.clone();
    const mid = from.clone().lerp(pos, 0.5);
    const lift = Math.min(160, from.distanceTo(pos) * 0.18);
    mid.y = Math.max(from.y, pos.y) + lift;
    this.play(
      [
        {
          pos: [from, mid, pos.clone()],
          target: [this.controls.target.clone(), target.clone()],
          duration,
          fov: [this.camera.fov, fov],
          ease: 'smooth',
        },
      ],
      { id: 'move', skippable: true, onDone: () => onDone?.() },
    );
  }

  public skip() {
    if (this.opts && this.opts.skippable !== false) this.finish(true);
  }

  public cancel() {
    if (this.opts) this.finish(true);
  }

  private loadShot() {
    const s = this.shots[this.idx];
    this.t = 0;
    this.posCurve = new THREE.CatmullRomCurve3(s.pos.length >= 2 ? s.pos : [s.pos[0], s.pos[0]], false, 'centripetal');
    this.tgtCurve = Array.isArray(s.target)
      ? new THREE.CatmullRomCurve3(s.target.length >= 2 ? s.target : [s.target[0], s.target[0]], false, 'centripetal')
      : null;
    this.timeScale = s.timeScale ?? 1;
    this.opts?.onCaption?.(s.caption ?? null);
  }

  private finish(skipped: boolean) {
    const o = this.opts;
    this.opts = null;
    this.shots = [];
    this.timeScale = 1;
    o?.onCaption?.(null);
    o?.onDone?.(skipped);
  }

  /** Real (unscaled) dt. Returns true while it owns the camera. */
  public update(dt: number) {
    if (!this.opts || !this.posCurve) return false;
    const s = this.shots[this.idx];
    this.t += dt / Math.max(0.05, s.duration);
    const k = easeFn[s.ease ?? 'smooth'](Math.min(1, this.t));
    this.posCurve.getPointAt(k, this.camera.position);
    if (this.tgtCurve) this.tgtCurve.getPointAt(k, this.tmp);
    else this.tmp.copy((s.target as () => THREE.Vector3)());
    this.controls.target.copy(this.tmp);
    this.camera.lookAt(this.tmp);
    if (s.fov) {
      this.camera.fov = s.fov[0] + (s.fov[1] - s.fov[0]) * k;
      this.camera.updateProjectionMatrix();
    }
    if (this.t >= 1) {
      this.idx += 1;
      if (this.idx >= this.shots.length) this.finish(false);
      else this.loadShot();
    }
    return true;
  }
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Shot lists. Units are feet; home plate is the origin, center field is toward -Z, left field toward -X. */
export const CUTSCENES = {
  /** Broadcast sweep through keyframes (camera, look-at, fov), as one smooth spline shot. */
  keyframes(keys: { pos: [number, number, number]; tgt: [number, number, number]; fov: number }[], duration: number, caption: string): Shot[] {
    return [
      {
        pos: keys.map((k) => v(...k.pos)),
        target: keys.map((k) => v(...k.tgt)),
        duration,
        fov: [keys[0].fov, keys[keys.length - 1].fov],
        caption,
      },
    ];
  },
  intro(): Shot[] {
    return [
      {
        pos: [v(-620, 520, -1150), v(-80, 380, -720), v(420, 240, -360)],
        target: [v(0, 60, -200), v(0, 20, -180), v(0, 10, -140)],
        duration: 6,
        fov: [52, 46],
        caption: 'Downtown Indianapolis',
      },
      {
        pos: [v(420, 240, -360), v(380, 140, 120), v(120, 70, 210)],
        target: [v(0, 10, -140), v(0, 6, -90), v(0, 4, -60)],
        duration: 5,
        fov: [46, 42],
        caption: 'Victory Field',
      },
      {
        pos: [v(120, 70, 210), v(30, 22, 85), v(6, 9, 46)],
        target: [v(0, 4, -60), v(0, 4, -50), v(0, 5, -45)],
        duration: 3.6,
        fov: [42, 36],
        ease: 'out',
        caption: 'Play ball',
      },
    ];
  },
  walkup(batter: THREE.Vector3, name: string): Shot[] {
    const b = batter.clone().setY(5.2);
    return [
      {
        pos: [v(b.x + 26, 5.5, b.z + 28), v(b.x + 10, 5.2, b.z + 12), v(b.x - 6, 5.6, b.z + 10)],
        target: [b.clone(), b.clone().setY(5.4)],
        duration: 3.2,
        fov: [30, 24],
        caption: `Now batting: ${name}`,
      },
    ];
  },
  homerun(ball: () => THREE.Vector3, landing: THREE.Vector3): Shot[] {
    const L = landing.clone().setY(Math.max(6, landing.y));
    const shots: Shot[] = [
      {
        pos: [v(10, 7, 30), v(18, 30, -10), L.clone().multiplyScalar(0.45).add(v(60, 70, 40))],
        target: ball,
        duration: 2.4,
        fov: [40, 52],
        timeScale: 0.35,
        caption: 'Gone!',
      },
    ];
    const pts: THREE.Vector3[] = [];
    const a0 = Math.atan2(L.z, L.x) + Math.PI * 0.55;
    for (let i = 0; i <= 6; i++) {
      const a = a0 + (i / 6) * Math.PI * 0.85;
      pts.push(v(L.x + Math.cos(a) * 95, 40 + Math.sin(i / 2) * 6, L.z + Math.sin(a) * 95));
    }
    shots.push({ pos: pts, target: [L.clone().add(v(0, 12, 0)), L.clone().add(v(0, 8, 0))], duration: 4.2, fov: [50, 44], timeScale: 1 });
    return shots;
  },
  inning(board: THREE.Vector3, label: string): Shot[] {
    const S = board.clone();
    const out = S.clone().setY(0).normalize();
    const side = v(-out.z, 0, out.x);
    const front = S.clone().sub(out.clone().multiplyScalar(140));
    return [
      {
        pos: [front.clone().add(side.clone().multiplyScalar(130)).setY(S.y + 40), front.clone().setY(S.y + 12), front.clone().add(side.clone().multiplyScalar(-110)).setY(S.y + 30)],
        target: [S.clone(), S.clone().add(v(0, 4, 0))],
        duration: 4,
        fov: [40, 34],
        caption: label,
      },
    ];
  },
  /** Slow loop behind the title screen: a wide orbit that dips low over the field once per lap. */
  menu(): Shot[] {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI * 0.5 + (i / 12) * Math.PI * 2;
      const r = 430 + Math.sin(i * 0.9) * 120;
      pts.push(v(Math.cos(a) * r, 150 + Math.cos(i * 0.7) * 70, -170 + Math.sin(a) * r));
    }
    return [{ pos: pts, target: [v(0, 10, -170), v(0, 30, -200), v(0, 10, -170)], duration: 60, fov: [44, 44], ease: 'linear' }];
  },
  recap(label: string): Shot[] {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.35 + (i / 8) * Math.PI * 1.25;
      pts.push(v(Math.cos(a) * 560, 300 - i * 12, -160 + Math.sin(a) * 560));
    }
    return [{ pos: pts, target: [v(0, 0, -160), v(0, 10, -150)], duration: 9, fov: [46, 46], ease: 'linear', caption: label }];
  },
};

/** Broadcast cameras: fixed positions the director flies between. */
export const BROADCAST_CAMS: Record<string, { label: string; pos: THREE.Vector3; target: THREE.Vector3; fov: number; unlock?: string }> = {
  centerfield: { label: 'Center field', pos: v(-8, 50, -470), target: v(0, 4, -18), fov: 8, unlock: 'cam-centerfield' },
  highhome: { label: 'High home', pos: v(0, 95, 190), target: v(0, 0, -170), fov: 44 },
  dugout: { label: 'Dugout rail', pos: v(-78, 6, 18), target: v(0, 4, -40), fov: 40, unlock: 'cam-dugout' },
  blimp: { label: 'Blimp', pos: v(320, 620, 420), target: v(0, 0, -160), fov: 42, unlock: 'cam_helicopter' },
};
