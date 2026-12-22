import * as THREE from 'three';
import { VICTORY_FIELD_WALL_HEIGHTS } from '../data/parkData';
import type { WeatherMode } from '../types/stadium';

export interface BallTelemetry {
  speedMph: number;
  launchAngleDeg: number;
  distanceFt: number;
  maxHeightFt: number;
  bounces: number;
  inFlight: boolean;
  lastExitVeloMph: number;
  lastLaunchDeg: number;
  lastProjectedDistFt: number;
}

const GRAVITY = 32.174; // ft/s^2 (exact match to 1 Three.js unit = 1 ft!)
const AIR_DRAG_COEFF = 0.00195; // realistic MLB/AAA baseball drag
const MAGNUS_COEFF = 0.00042; // spin-induced lift/curve
const FT_PER_SEC_TO_MPH = 0.681818;

const _tmp = new THREE.Vector3();
const _vRel = new THREE.Vector3();
const _magnus = new THREE.Vector3();
const _wallNormal = new THREE.Vector3();
const _wallSeg = new THREE.Vector3();

/**
 * Full 3D aerodynamic baseball physics simulator with gravity, quadratic drag,
 * Magnus spin lift/break, live weather wind vector, turf/clay restitution,
 * rolling friction, and exact outfield wall collision ricochets.
 */
export class BaseballPhysics {
  public pos = new THREE.Vector3(0, 5.4, -59);
  public vel = new THREE.Vector3(0, 0, 0);
  public spin = new THREE.Vector3(0, 0, 0); // rad/s (x: backspin/topspin, y: sidespin)
  public wind = new THREE.Vector3(4, 0, -6); // ft/s
  public wetSurface = false;
  public active = false;
  public isPitch = false;
  public bounceCount = 0;
  public maxHeightFt = 0;
  public launchOrigin = new THREE.Vector3();

  public lastExitVeloMph = 0;
  public lastLaunchDeg = 0;
  public lastDistanceFt = 0;
  public hitWall = false;

  private wallSegments: { a: THREE.Vector3; b: THREE.Vector3; height: number; normal: THREE.Vector3 }[] = [];

  constructor(wallPoints: THREE.Vector3[]) {
    const heights = VICTORY_FIELD_WALL_HEIGHTS;
    for (let i = 0; i < wallPoints.length - 1; i++) {
      const a = wallPoints[i].clone();
      const b = wallPoints[i + 1].clone();
      _wallSeg.subVectors(b, a);
      // Outward wall normal facing home plate (+Z/origin)
      const n = new THREE.Vector3(_wallSeg.z, 0, -_wallSeg.x).normalize();
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      if (n.dot(mid) > 0) n.negate();
      this.wallSegments.push({ a, b, height: heights[i] ?? 10, normal: n });
    }
  }

  public setWeather(mode: WeatherMode, elapsed: number) {
    this.wetSurface = mode === 'rain' || mode === 'storm';
    const gust = Math.sin(elapsed * 0.43) * 4.5 + Math.cos(elapsed * 1.1) * 2.2;
    switch (mode) {
      case 'clear':
        this.wind.set(3.5 + gust * 0.35, 0, -4.5);
        break;
      case 'partly':
        this.wind.set(9.0 + gust * 0.8, 0, -11.0);
        break;
      case 'overcast':
        this.wind.set(5.5 + gust * 0.5, 0, -2.5);
        break;
      case 'fog':
        this.wind.set(2.0 + gust * 0.2, 0, -1.2);
        this.wetSurface = true;
        break;
      case 'rain':
        this.wind.set(-10.0 + gust, 0, -8.0);
        break;
      case 'storm':
        this.wind.set(-22.0 + gust * 1.6, 0, -16.0);
        break;
      case 'snow':
        this.wind.set(6.0 + gust * 0.6, 0, 5.0);
        break;
    }
  }

  public launchPitch(isStrike: boolean) {
    this.active = true;
    this.isPitch = true;
    this.bounceCount = 0;
    this.hitWall = false;
    this.pos.set(0.8, 5.9, -56.5);
    this.launchOrigin.copy(this.pos);

    const mph = isStrike ? 91 + Math.random() * 6 : 82 + Math.random() * 10;
    const speed = mph / FT_PER_SEC_TO_MPH; // ~135-142 ft/s
    const targetX = isStrike ? (Math.random() - 0.5) * 1.2 : (Math.random() > 0.5 ? 2.6 : -2.6);
    const targetY = isStrike ? 2.5 + Math.random() * 1.1 : 1.3 + Math.random() * 2.4;
    const tEst = 57.5 / speed;
    const vx = (targetX - this.pos.x) / tEst;
    const vz = (1.5 - this.pos.z) / tEst;
    const vy = (targetY - this.pos.y + 0.5 * GRAVITY * tEst * tEst) / tEst;
    this.vel.set(vx, vy, vz);
    // Realistic backspin / slight slider break
    this.spin.set(isStrike ? 22 : 12, isStrike ? -8 : 18, 0);
    this.maxHeightFt = this.pos.y;
  }

  public launchBattedBall(outcome: 'foul' | 'single' | 'double' | 'homerun', sprayBiasDeg?: number) {
    this.active = true;
    this.isPitch = false;
    this.bounceCount = 0;
    this.hitWall = false;
    this.pos.set(0, 3.1, -0.5);
    this.launchOrigin.copy(this.pos);

    let exitMph = 96;
    let launchDeg = 22;
    let sprayDeg = 0; // 0 = CF, negative = LF, positive = RF
    let backspin = 28;
    let sidespin = 0;

    if (outcome === 'homerun') {
      exitMph = 109 + Math.random() * 8;
      launchDeg = 26 + Math.random() * 7;
      sprayDeg = sprayBiasDeg !== undefined
        ? THREE.MathUtils.clamp(sprayBiasDeg + (Math.random() - 0.5) * 14, -38, 38)
        : -34 + Math.random() * 68;
      backspin = 36;
      sidespin = (Math.random() - 0.5) * 14;
    } else if (outcome === 'double') {
      exitMph = 102 + Math.random() * 7;
      launchDeg = 17 + Math.random() * 6;
      sprayDeg = sprayBiasDeg !== undefined
        ? THREE.MathUtils.clamp(sprayBiasDeg + (Math.random() - 0.5) * 18, -36, 36)
        : (Math.random() > 0.5 ? 1 : -1) * (16 + Math.random() * 20);
      backspin = 24;
      sidespin = (Math.random() - 0.5) * 18;
    } else if (outcome === 'single') {
      exitMph = 86 + Math.random() * 14;
      launchDeg = 7 + Math.random() * 9;
      sprayDeg = sprayBiasDeg !== undefined
        ? THREE.MathUtils.clamp(sprayBiasDeg + (Math.random() - 0.5) * 22, -38, 38)
        : -36 + Math.random() * 72;
      backspin = 14;
      sidespin = (Math.random() - 0.5) * 12;
    } else {
      exitMph = 78 + Math.random() * 18;
      launchDeg = 32 + Math.random() * 24;
      const sideSign = sprayBiasDeg !== undefined && sprayBiasDeg !== 0
        ? Math.sign(sprayBiasDeg)
        : Math.random() > 0.5 ? 1 : -1;
      sprayDeg = sideSign * (54 + Math.random() * 25);
      backspin = 22;
      sidespin = sprayDeg > 0 ? -24 : 24;
    }

    const speed = exitMph / FT_PER_SEC_TO_MPH;
    const elev = THREE.MathUtils.degToRad(launchDeg);
    const azim = THREE.MathUtils.degToRad(sprayDeg);
    this.vel.set(
      Math.sin(azim) * Math.cos(elev) * speed,
      Math.sin(elev) * speed,
      -Math.cos(azim) * Math.cos(elev) * speed,
    );
    // Spin axis perpendicular to flight path creates genuine Magnus lift
    this.spin.set(Math.cos(azim) * backspin, sidespin, Math.sin(azim) * backspin);
    this.maxHeightFt = this.pos.y;

    this.lastExitVeloMph = exitMph;
    this.lastLaunchDeg = launchDeg;
    this.lastDistanceFt = 0;
  }

  /** Launches a batted ball with explicit exit velocity, launch angle and spray. */
  public launchCustom(exitMph: number, launchDeg: number, sprayDeg: number, backspin = 26, sidespin = 0) {
    this.active = true;
    this.isPitch = false;
    this.bounceCount = 0;
    this.hitWall = false;
    this.pos.set(0, 3.1, -0.5);
    this.launchOrigin.copy(this.pos);
    const speed = exitMph / FT_PER_SEC_TO_MPH;
    const elev = THREE.MathUtils.degToRad(launchDeg);
    const azim = THREE.MathUtils.degToRad(sprayDeg);
    this.vel.set(Math.sin(azim) * Math.cos(elev) * speed, Math.sin(elev) * speed, -Math.cos(azim) * Math.cos(elev) * speed);
    this.spin.set(Math.cos(azim) * backspin, sidespin, Math.sin(azim) * backspin);
    this.maxHeightFt = this.pos.y;
    this.lastExitVeloMph = exitMph;
    this.lastLaunchDeg = launchDeg;
    this.lastDistanceFt = 0;
  }

  /**
   * Dry-runs a batted ball through the same simulation the player watches,
   * then restores the live state. Used to decide hits, outs and home runs
   * before the ball is shown, so the call always matches what happens on screen.
   */
  public simulateBattedBall(exitMph: number, launchDeg: number, sprayDeg: number, backspin = 26, sidespin = 0) {
    const save = {
      pos: this.pos.clone(), vel: this.vel.clone(), spin: this.spin.clone(), active: this.active, isPitch: this.isPitch,
      bounce: this.bounceCount, maxH: this.maxHeightFt, origin: this.launchOrigin.clone(), ev: this.lastExitVeloMph,
      la: this.lastLaunchDeg, dist: this.lastDistanceFt, wall: this.hitWall,
    };
    this.launchCustom(exitMph, launchDeg, sprayDeg, backspin, sidespin);
    let t = 0;
    let hang = 0;
    let landX = 0;
    let landZ = 0;
    let homer = false;
    let wallHit = false;
    let landed = false;
    while (this.active && t < 14) {
      this.step(1 / 60);
      t += 1 / 60;
      if (this.hitWall) wallHit = true;
      if (!landed && this.bounceCount > 0) {
        landed = true;
        hang = t;
        landX = this.pos.x;
        landZ = this.pos.z;
      }
      if (!wallHit && !landed && this.pos.z < -210) {
        for (const seg of this.wallSegments) {
          const d = (this.pos.x - seg.a.x) * seg.normal.x + (this.pos.z - seg.a.z) * seg.normal.z;
          if (d >= 0) continue;
          const abX = seg.b.x - seg.a.x;
          const abZ = seg.b.z - seg.a.z;
          const proj = ((this.pos.x - seg.a.x) * abX + (this.pos.z - seg.a.z) * abZ) / (abX * abX + abZ * abZ);
          if (proj >= 0 && proj <= 1) {
            homer = true;
            break;
          }
        }
        if (homer) break;
      }
    }
    if (!landed) {
      hang = t;
      landX = this.pos.x;
      landZ = this.pos.z;
    }
    const maxH = this.maxHeightFt;
    const carry = Math.hypot(landX, landZ + 0.5);
    this.pos.copy(save.pos);
    this.vel.copy(save.vel);
    this.spin.copy(save.spin);
    this.active = save.active;
    this.isPitch = save.isPitch;
    this.bounceCount = save.bounce;
    this.maxHeightFt = save.maxH;
    this.launchOrigin.copy(save.origin);
    this.lastExitVeloMph = save.ev;
    this.lastLaunchDeg = save.la;
    this.lastDistanceFt = save.dist;
    this.hitWall = save.wall;
    return { homer, wallHit, hang, landX, landZ, carry, maxH };
  }

  public step(dt: number) {
    if (!this.active) return;

    // Sub-step integration (4 sub-steps for crisp wall collisions & curves)
    const subSteps = 4;
    const h = Math.min(dt, 0.05) / subSteps;

    for (let s = 0; s < subSteps; s++) {
      // Relative velocity through air (including live weather wind)
      _vRel.subVectors(this.vel, this.wind);
      const vMag = _vRel.length();

      // Aerodynamic drag opposing relative velocity
      const dragScale = -AIR_DRAG_COEFF * vMag;
      _tmp.copy(_vRel).multiplyScalar(dragScale);

      // Magnus force = cross(spin, vRel) * coeff
      _magnus.crossVectors(this.spin, _vRel).multiplyScalar(MAGNUS_COEFF);

      // Integrate velocity
      this.vel.x += (_tmp.x + _magnus.x) * h;
      this.vel.y += (_tmp.y + _magnus.y - GRAVITY) * h;
      this.vel.z += (_tmp.z + _magnus.z) * h;

      // Integrate position
      const prevX = this.pos.x;
      const prevZ = this.pos.z;
      this.pos.addScaledVector(this.vel, h);

      if (this.pos.y > this.maxHeightFt) this.maxHeightFt = this.pos.y;

      // Ground bounce & turf/clay restitution
      const floorY = 0.42;
      if (this.pos.y <= floorY && this.vel.y < 0) {
        this.pos.y = floorY;
        const speedHoriz = Math.hypot(this.vel.x, this.vel.z);
        const onDirt = this.pos.distanceToSquared(new THREE.Vector3(0, 0, -60.5)) < 9025;
        // Wet rain turf skips lower; clay dirt bounces firmer than grass!
        const restitution = onDirt ? 0.56 : this.wetSurface ? 0.42 : 0.48;
        const friction = this.wetSurface ? 0.86 : onDirt ? 0.78 : 0.72;

        if (Math.abs(this.vel.y) > 4.2) {
          this.vel.y = -this.vel.y * restitution;
          this.vel.x *= friction;
          this.vel.z *= friction;
          this.spin.multiplyScalar(0.65);
          this.bounceCount += 1;
        } else {
          this.vel.y = 0;
          const rollDamp = Math.max(0, 1 - (this.wetSurface ? 0.85 : 1.55) * h);
          this.vel.x *= rollDamp;
          this.vel.z *= rollDamp;
          if (speedHoriz < 2.2) {
            this.vel.set(0, 0, 0);
            this.active = false;
          }
        }
      }

      // Check collision against official Victory Field outfield walls
      if (!this.isPitch && this.pos.z < -210) {
        for (let i = 0; i < this.wallSegments.length; i++) {
          const seg = this.wallSegments[i];
          if (this.pos.y > seg.height + 0.6) continue;
          // Project current & previous point onto segment plane
          const dNow = (this.pos.x - seg.a.x) * seg.normal.x + (this.pos.z - seg.a.z) * seg.normal.z;
          const dPrev = (prevX - seg.a.x) * seg.normal.x + (prevZ - seg.a.z) * seg.normal.z;
          if (dPrev >= 0 && dNow < 0.85) {
            // Check segment lateral bounds
            const abX = seg.b.x - seg.a.x;
            const abZ = seg.b.z - seg.a.z;
            const abLenSq = abX * abX + abZ * abZ;
            const proj = ((this.pos.x - seg.a.x) * abX + (this.pos.z - seg.a.z) * abZ) / abLenSq;
            if (proj >= -0.02 && proj <= 1.02) {
              _wallNormal.copy(seg.normal);
              const vn = this.vel.dot(_wallNormal);
              if (vn < 0) {
                // Padded green outfield wall restitution ~0.46
                this.vel.addScaledVector(_wallNormal, -1.46 * vn);
                this.vel.multiplyScalar(0.84);
                this.pos.addScaledVector(_wallNormal, 1.0 - dNow);
                this.hitWall = true;
                this.bounceCount += 1;
              }
            }
          }
        }
      }

      // Track live distance from home plate
      if (!this.isPitch) {
        const dist = Math.hypot(this.pos.x - this.launchOrigin.x, this.pos.z - this.launchOrigin.z);
        if (dist > this.lastDistanceFt) this.lastDistanceFt = dist;
      }

      // Stop pitch past catcher's mitt
      if (this.isPitch && this.pos.z >= 4.2) {
        this.active = false;
      }
      // Clamp runaway home run balls past stadium berm
      if (!this.isPitch && this.pos.length() > 760) {
        this.active = false;
      }
    }
  }

  public getTelemetry(): BallTelemetry {
    return {
      speedMph: this.vel.length() * FT_PER_SEC_TO_MPH,
      launchAngleDeg: this.lastLaunchDeg,
      distanceFt: Math.round(this.lastDistanceFt),
      maxHeightFt: Math.round(this.maxHeightFt),
      bounces: this.bounceCount,
      inFlight: this.active,
      lastExitVeloMph: Math.round(this.lastExitVeloMph * 10) / 10,
      lastLaunchDeg: Math.round(this.lastLaunchDeg * 10) / 10,
      lastProjectedDistFt: Math.round(this.lastDistanceFt),
    };
  }
}
