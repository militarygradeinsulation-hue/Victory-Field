import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { SeatSlot } from './stadium';

/**
 * Detailed instanced crowd. Every fan has their own build, skin tone, hair or
 * cap, shirt and pants, and a personality that drives how they move:
 * clappers, superfans, snackers, phone filmers, kids and calm watchers.
 * Heads track the ball when it is in play. Four draw calls in total.
 *
 * Colors are per-instance attributes mixed in the shader by a per-vertex
 * "part" id, so one mesh can carry skin, hair, cap and clothing colors.
 */

type Persona = 'calm' | 'clapper' | 'superfan' | 'snacker' | 'phone' | 'kid';
const PERSONAS: Persona[] = ['calm', 'calm', 'clapper', 'clapper', 'superfan', 'snacker', 'phone', 'kid'];

const SKIN = [0xf1d0b5, 0xe8be9e, 0xd8a07a, 0xc68e65, 0xa86b45, 0x8d5524, 0x6b3f1f, 0x4a2a14];
const HAIR = [0x1b1410, 0x2e1f14, 0x4b3221, 0x7a5232, 0xb08a4f, 0xd8c08a, 0x8a8a8a, 0xdedede, 0x8b2e16];
const SHIRT = [
  0xb51e2e, 0xb51e2e, 0x142238, 0x142238, 0xf4f4ef, 0xf4f4ef, 0xd4a34b, 0x8db9dc, 0x2f6b3a, 0x6b7280,
  0x111827, 0xe86a2c, 0x7c3aed, 0x0ea5e9, 0xfacc15, 0xf472b6, 0x9ca3af, 0x14532d,
];
const PANTS = [0x1f2937, 0x334155, 0x1e3a8a, 0x3f3f46, 0x78716c, 0x0f172a, 0xa8a29e, 0x44403c];
const CAPS = [0x142238, 0xb51e2e, 0x142238, 0xd4a34b, 0x111827, 0xf4f4ef, 0x1d4ed8];

function tag(g: THREE.BufferGeometry, part: number) {
  const n = g.getAttribute('position').count;
  g.setAttribute('part', new THREE.Float32BufferAttribute(new Array(n).fill(part), 1));
  g.deleteAttribute('uv');
  return g;
}

function bodyGeometry() {
  // seated torso; legs hang straight down so they hide behind the row in front when seated
  const torso = new THREE.CapsuleGeometry(0.5, 1.05, 4, 10);
  torso.scale(1.18, 1, 0.72);
  torso.translate(0, 1.7, 0);
  const hips = new THREE.CapsuleGeometry(0.46, 0.25, 4, 10);
  hips.scale(1.15, 1, 0.8);
  hips.translate(0, 0.95, 0);
  const legL = new THREE.CapsuleGeometry(0.22, 1.7, 3, 8);
  legL.translate(-0.26, -0.15, 0.05);
  const legR = legL.clone();
  legR.translate(0.52, 0, 0);
  const shoeL = new THREE.BoxGeometry(0.32, 0.22, 0.62);
  shoeL.translate(-0.26, -1.15, 0.18);
  const shoeR = shoeL.clone();
  shoeR.translate(0.52, 0, 0);
  const neck = new THREE.CylinderGeometry(0.16, 0.18, 0.35, 8);
  neck.translate(0, 2.42, 0);
  return mergeGeometries([tag(torso, 0), tag(hips, 1), tag(legL, 1), tag(legR, 1), tag(shoeL, 2), tag(shoeR, 2), tag(neck, 3)]);
}

function headGeometry() {
  const head = new THREE.SphereGeometry(0.42, 14, 12);
  head.scale(0.92, 1.08, 0.98);
  const hair = new THREE.SphereGeometry(0.45, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
  hair.scale(0.95, 0.85, 1.02);
  hair.rotateX(-0.25);
  hair.translate(0, 0.06, -0.04);
  const cap = new THREE.SphereGeometry(0.47, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.42);
  cap.scale(0.96, 0.8, 1.0);
  cap.translate(0, 0.12, 0);
  const brim = new THREE.CylinderGeometry(0.3, 0.3, 0.04, 12);
  brim.scale(1, 1, 0.9);
  brim.translate(0, 0.2, 0.42);
  const eyeL = new THREE.SphereGeometry(0.055, 6, 4);
  eyeL.translate(-0.14, 0.04, 0.38);
  const eyeR = eyeL.clone();
  eyeR.translate(0.28, 0, 0);
  const nose = new THREE.ConeGeometry(0.06, 0.16, 6);
  nose.rotateX(Math.PI / 2);
  nose.translate(0, -0.06, 0.44);
  const earL = new THREE.SphereGeometry(0.09, 6, 4);
  earL.scale(0.6, 1, 1);
  earL.translate(-0.39, 0, 0);
  const earR = earL.clone();
  earR.translate(0.78, 0, 0);
  return mergeGeometries([tag(head, 0), tag(nose, 0), tag(earL, 0), tag(earR, 0), tag(hair, 1), tag(cap, 2), tag(brim, 3), tag(eyeL, 4), tag(eyeR, 4)]);
}

function armGeometry() {
  // pivot at the shoulder, hanging down along -Y
  const upper = new THREE.CapsuleGeometry(0.17, 0.55, 3, 8);
  upper.translate(0, -0.42, 0);
  const fore = new THREE.CapsuleGeometry(0.14, 0.6, 3, 8);
  fore.translate(0, -1.1, 0);
  const hand = new THREE.SphereGeometry(0.15, 8, 6);
  hand.translate(0, -1.5, 0);
  return mergeGeometries([tag(upper, 0), tag(fore, 1), tag(hand, 1)]);
}

/**
 * Material that colors each vertex by its part id using per-instance colors:
 * body: 0 shirt(c0) 1 pants(c1) 2 shoes 3 skin(c2)
 * head: 0 skin(c0) 1 hair(c1, hidden under cap) 2 cap(c2) 3 brim(c2) 4 eyes
 * arm:  0 sleeve(c0) 1 skin(c1)
 */
function fanMaterial(kind: 'body' | 'head' | 'arm') {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0 });
  const pick =
    kind === 'body'
      ? 'part < 0.5 ? iC0 : part < 1.5 ? iC1 : part < 2.5 ? vec3(0.06) : iC2'
      : kind === 'head'
        ? 'part < 0.5 ? iC0 : part < 1.5 ? iC1 : part < 3.5 ? iC2 : vec3(0.03)'
        : 'part < 0.5 ? iC0 : iC1';
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float part;\nattribute vec3 iC0;\nattribute vec3 iC1;\nattribute vec3 iC2;\nattribute float iFlag;\nvarying vec3 vFanCol;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vFanCol = ${pick};
${kind === 'head' ? 'if (iFlag < 0.5 && part > 1.5 && part < 3.5) transformed *= 0.0; if (iFlag > 0.5 && part > 0.5 && part < 1.5) transformed *= 0.92;' : ''}`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFanCol;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse * vFanCol, opacity );');
  };
  mat.customProgramCacheKey = () => `fan-${kind}`;
  return mat;
}

interface Fan {
  slot: SeatSlot;
  persona: Persona;
  width: number;
  height: number;
  phase: number;
  /** seconds before reacting to a big moment */
  delay: number;
  /** next idle action time and which action */
  nextIdle: number;
  idle: 'none' | 'stretch' | 'snack' | 'phone' | 'look' | 'clap' | 'stand';
  idleUntil: number;
  lookYaw: number;
  stand: number;
  armsUp: number;
  clap: number;
  snack: number;
  phoneUp: number;
}

export interface CrowdEnv {
  elapsed: number;
  dt: number;
  cheer: number;
  /** 0..1.35 wave sweep progress, or -1 */
  wave: number;
  ballInPlay: boolean;
  ball: THREE.Vector3;
  /** fraction of seats filled (by rank) */
  fill: number;
  fillRank: number[];
  umbrellas: boolean;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _off = new THREE.Vector3();
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

export class FanCrowd {
  public group = new THREE.Group();
  private body: THREE.InstancedMesh;
  private head: THREE.InstancedMesh;
  private armL: THREE.InstancedMesh;
  private armR: THREE.InstancedMesh;
  private fans: Fan[] = [];

  constructor(slots: SeatSlot[]) {
    this.group.name = 'VictoryField_Fans';
    const n = slots.length;
    this.body = new THREE.InstancedMesh(bodyGeometry(), fanMaterial('body'), n);
    this.head = new THREE.InstancedMesh(headGeometry(), fanMaterial('head'), n);
    this.armL = new THREE.InstancedMesh(armGeometry(), fanMaterial('arm'), n);
    this.armR = new THREE.InstancedMesh(armGeometry(), fanMaterial('arm'), n);
    const meshes = [this.body, this.head, this.armL, this.armR];
    const attrs = meshes.map(() => ({ c0: new Float32Array(n * 3), c1: new Float32Array(n * 3), c2: new Float32Array(n * 3), f: new Float32Array(n) }));
    const c = new THREE.Color();
    const set = (arr: Float32Array, i: number, hex: number) => {
      c.setHex(hex);
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    };
    let seed = 12345;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

    slots.forEach((slot, i) => {
      const persona = pick(PERSONAS);
      const kid = persona === 'kid';
      const fan: Fan = {
        slot,
        persona,
        width: kid ? 0.72 : 0.86 + rnd() * 0.36,
        height: kid ? 0.72 : 0.92 + rnd() * 0.16,
        phase: rnd() * Math.PI * 2,
        delay: rnd() * 0.45,
        nextIdle: rnd() * 20,
        idle: 'none',
        idleUntil: 0,
        lookYaw: 0,
        stand: 0,
        armsUp: 0,
        clap: 0,
        snack: 0,
        phoneUp: 0,
      };
      this.fans.push(fan);
      const skin = pick(SKIN);
      const shirt = pick(SHIRT);
      const capOn = rnd() < (kid ? 0.6 : 0.42);
      const hair = rnd() < 0.08 ? skin : pick(HAIR);
      // body
      set(attrs[0].c0, i, shirt);
      set(attrs[0].c1, i, pick(PANTS));
      set(attrs[0].c2, i, skin);
      // head
      set(attrs[1].c0, i, skin);
      set(attrs[1].c1, i, hair);
      set(attrs[1].c2, i, pick(CAPS));
      attrs[1].f[i] = capOn ? 1 : 0;
      // arms: short sleeves show skin on the forearm, long sleeves on cool nights
      const longSleeve = rnd() < 0.25;
      for (const a of [attrs[2], attrs[3]]) {
        set(a.c0, i, shirt);
        set(a.c1, i, longSleeve ? shirt : skin);
      }
    });
    meshes.forEach((m, k) => {
      m.geometry.setAttribute('iC0', new THREE.InstancedBufferAttribute(attrs[k].c0, 3));
      m.geometry.setAttribute('iC1', new THREE.InstancedBufferAttribute(attrs[k].c1, 3));
      m.geometry.setAttribute('iC2', new THREE.InstancedBufferAttribute(attrs[k].c2, 3));
      m.geometry.setAttribute('iFlag', new THREE.InstancedBufferAttribute(attrs[k].f, 1));
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.castShadow = false;
      m.receiveShadow = true;
      this.group.add(m);
    });
  }

  /** Smoothly approach a target value. */
  private static ease(v: number, target: number, rate: number, dt: number) {
    return v + (target - v) * Math.min(1, rate * dt);
  }

  public update(env: CrowdEnv) {
    const { elapsed: t, dt } = env;
    const waveAngle = -Math.PI * 0.65 + env.wave * Math.PI * 1.3;
    const E = FanCrowd.ease;
    for (let i = 0; i < this.fans.length; i++) {
      const f = this.fans[i];
      const s = f.slot;
      if (env.fillRank[i] > env.fill) {
        this.body.setMatrixAt(i, HIDE);
        this.head.setMatrixAt(i, HIDE);
        this.armL.setMatrixAt(i, HIDE);
        this.armR.setMatrixAt(i, HIDE);
        continue;
      }

      // ---- decide what this fan wants to do right now
      const reacting = env.cheer > f.delay;
      const inWave = env.wave >= 0 && !s.isLawn && Math.abs(s.angle - waveAngle) < 0.22;
      if (t > f.nextIdle && f.idle === 'none') {
        const r = Math.random();
        f.idle =
          f.persona === 'snacker' ? (r < 0.75 ? 'snack' : 'look')
            : f.persona === 'phone' ? (r < 0.6 ? 'phone' : 'look')
              : f.persona === 'clapper' ? (r < 0.6 ? 'clap' : 'look')
                : f.persona === 'superfan' ? (r < 0.5 ? 'stand' : 'clap')
                  : f.persona === 'kid' ? (r < 0.5 ? 'stand' : 'look')
                    : r < 0.2 ? 'stretch' : r < 0.35 ? 'snack' : 'look';
        f.idleUntil = t + 1.5 + Math.random() * 3.5;
        f.lookYaw = (Math.random() - 0.5) * 1.6;
      }
      if (f.idle !== 'none' && t > f.idleUntil) {
        f.idle = 'none';
        f.nextIdle = t + 4 + Math.random() * 18;
      }

      const big = reacting && env.cheer > 1.5;
      const wantStand = inWave || (reacting && (big || f.persona === 'superfan' || f.persona === 'kid')) || f.idle === 'stand' || f.idle === 'stretch';
      const wantUp = inWave || (reacting && f.persona !== 'calm' && f.persona !== 'snacker') || f.idle === 'stretch';
      const wantClap = (reacting && !wantUp) || f.idle === 'clap';
      f.stand = E(f.stand, wantStand ? 1 : 0, 6, dt);
      f.armsUp = E(f.armsUp, wantUp ? 1 : 0, 8, dt);
      f.clap = E(f.clap, wantClap ? 1 : 0, 6, dt);
      f.snack = E(f.snack, f.idle === 'snack' ? 1 : 0, 4, dt);
      f.phoneUp = E(f.phoneUp, f.idle === 'phone' || (reacting && f.persona === 'phone') ? 1 : 0, 4, dt);

      // ---- body
      const bounce = (f.persona === 'kid' ? 0.35 : 0.18) * f.stand * Math.max(0, Math.sin(t * 9 + f.phase)) * (reacting ? 1 : 0.3);
      const sway = Math.sin(t * 0.9 + f.phase) * 0.04;
      const lift = f.stand * 1.55 * f.height + bounce;
      _s.set(f.width, f.height, f.width);
      _e.set(-0.08 * (1 - f.stand), s.rotY, sway, 'YXZ');
      _q.setFromEuler(_e);
      _p.set(s.x, s.y - 0.1 + lift - (1 - f.stand) * 0.05, s.z);
      _m.compose(_p, _q, _s);
      this.body.setMatrixAt(i, _m);

      // ---- head: watch the ball in play, otherwise glance around
      let yaw = f.idle === 'look' ? f.lookYaw : 0;
      let pitch = 0;
      if (env.ballInPlay) {
        const dx = env.ball.x - s.x;
        const dz = env.ball.z - s.z;
        const world = Math.atan2(dx, dz);
        let rel = world - s.rotY;
        rel = Math.atan2(Math.sin(rel), Math.cos(rel));
        yaw = THREE.MathUtils.clamp(rel, -1.3, 1.3);
        pitch = -THREE.MathUtils.clamp(Math.atan2(env.ball.y - s.y - 3, Math.hypot(dx, dz)), -0.6, 0.8);
      }
      _e.set(pitch, s.rotY + yaw, 0, 'YXZ');
      _qa.setFromEuler(_e);
      _off.set(0, 2.92 * f.height, 0).applyQuaternion(_q);
      _p.set(s.x + _off.x, s.y - 0.1 + lift + _off.y, s.z + _off.z);
      const hs = 0.85 + f.height * 0.15;
      _s.set(hs, hs, hs);
      _m.compose(_p, _qa, _s);
      this.head.setMatrixAt(i, _m);

      // ---- arms (pivot at shoulders)
      const clapSwing = f.clap * Math.max(0, Math.sin(t * 13 + f.phase));
      const wave = Math.sin(t * 7 + f.phase) * 0.25 * f.armsUp;
      for (const side of [-1, 1]) {
        let ax = -0.55 * (1 - f.stand) - 0.1; // resting on lap when seated
        let az = side * 0.12;
        ax += f.clap * -0.85;
        az += f.clap * -side * (0.35 + clapSwing * 0.25);
        ax = ax * (1 - f.armsUp) + (-2.85 + wave) * f.armsUp;
        az = az * (1 - f.armsUp) + side * 0.35 * f.armsUp;
        if (side === 1) {
          ax = ax * (1 - f.snack) + (-2.1 + Math.sin(t * 2.5 + f.phase) * 0.35) * f.snack;
          az = az * (1 - f.snack) + -0.45 * f.snack;
          ax = ax * (1 - f.phoneUp) + -1.75 * f.phoneUp;
          az = az * (1 - f.phoneUp) + -0.15 * f.phoneUp;
        }
        _e.set(ax, 0, az, 'XYZ');
        _qa.setFromEuler(_e).premultiply(_q);
        _off.set(side * 0.68 * f.width, 2.3 * f.height, 0).applyQuaternion(_q);
        _p.set(s.x + _off.x, s.y - 0.1 + lift + _off.y, s.z + _off.z);
        _s.set(f.width * 0.95, f.height, f.width * 0.95);
        _m.compose(_p, _qa, _s);
        (side === -1 ? this.armL : this.armR).setMatrixAt(i, _m);
      }
    }
    this.body.instanceMatrix.needsUpdate = true;
    this.head.instanceMatrix.needsUpdate = true;
    this.armL.instanceMatrix.needsUpdate = true;
    this.armR.instanceMatrix.needsUpdate = true;
  }

  public dispose() {
    for (const m of [this.body, this.head, this.armL, this.armR]) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  }
}
