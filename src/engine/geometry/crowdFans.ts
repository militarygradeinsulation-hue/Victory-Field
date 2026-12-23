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
  const nonIdx = g.index ? g.toNonIndexed() : g;
  nonIdx.deleteAttribute('uv');
  if (!nonIdx.getAttribute('normal')) nonIdx.computeVertexNormals();
  const n = nonIdx.getAttribute('position').count;
  nonIdx.setAttribute('part', new THREE.Float32BufferAttribute(new Array(n).fill(part), 1));
  return nonIdx;
}

function shapeFanHeadGeo(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.42, 8, 6);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (y < 0) {
      const t = Math.min(1, -y / 0.42);
      x *= 1 - t * 0.24;
      if (z > 0) z *= 1 - t * 0.08;
      else z *= 1 - t * 0.22;
    } else {
      x *= 0.94;
    }
    pos.setXYZ(i, x, y * 1.12, z * 1.02);
  }
  g.computeVertexNormals();
  return g;
}

function createCurvedFanBrim(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(0.64, 0.045, 0.46, 2, 1, 1);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const curveDrop = -(x * x) * 0.26;
    const tipDrop = z > 0 ? -z * 0.14 : 0;
    pos.setY(i, y + curveDrop + tipDrop);
  }
  g.computeVertexNormals();
  return g;
}

function bodyGeometry() {
  // Sculpted LatheGeometry torso (waist -> chest -> shoulders)
  const torsoPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.46, 0.06),
    new THREE.Vector2(0.52, 0.78),
    new THREE.Vector2(0.60, 1.28),
    new THREE.Vector2(0.26, 1.54),
    new THREE.Vector2(0.01, 1.56),
  ];
  const torso = new THREE.LatheGeometry(torsoPts, 7);
  torso.scale(1.08, 1.0, 0.68);
  torso.translate(0, 0.9, 0);

  // Subtle belt ridge separating shirt and pants
  const belt = new THREE.CylinderGeometry(0.49, 0.49, 0.14, 7);
  belt.scale(1.06, 1.0, 0.7);
  belt.translate(0, 0.88, 0);

  // Pelvis / hips
  const hips = new THREE.CylinderGeometry(0.46, 0.42, 0.46, 7);
  hips.scale(1.08, 1.0, 0.74);
  hips.translate(0, 0.62, 0);

  // Sculpted thighs & tapered calves with natural slight knee bend
  const thighL = new THREE.CylinderGeometry(0.22, 0.18, 0.92, 6);
  thighL.rotateX(-0.22);
  thighL.translate(-0.26, 0.16, 0.1);
  const thighR = thighL.clone();
  thighR.translate(0.52, 0, 0);

  const calfL = new THREE.CylinderGeometry(0.175, 0.14, 0.88, 5);
  calfL.rotateX(0.1);
  calfL.translate(-0.26, -0.58, 0.18);
  const calfR = calfL.clone();
  calfR.translate(0.52, 0, 0);

  // Athletic sneakers with white soles
  const shoeUpperL = new THREE.BoxGeometry(0.32, 0.2, 0.62);
  shoeUpperL.translate(-0.26, -1.08, 0.32);
  const shoeUpperR = shoeUpperL.clone();
  shoeUpperR.translate(0.52, 0, 0);

  const soleL = new THREE.BoxGeometry(0.33, 0.085, 0.64);
  soleL.translate(-0.26, -1.21, 0.32);
  const soleR = soleL.clone();
  soleR.translate(0.52, 0, 0);

  const neck = new THREE.CylinderGeometry(0.15, 0.19, 0.36, 5);
  neck.translate(0, 2.5, 0.02);

  return mergeGeometries([
    tag(torso, 0),
    tag(belt, 2),
    tag(hips, 1),
    tag(thighL, 1),
    tag(thighR, 1),
    tag(calfL, 1),
    tag(calfR, 1),
    tag(shoeUpperL, 2),
    tag(shoeUpperR, 2),
    tag(soleL, 4),
    tag(soleR, 4),
    tag(neck, 3),
  ])!;
}

function headGeometry() {
  const head = shapeFanHeadGeo();
  const hair = new THREE.SphereGeometry(0.43, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.56);
  hair.scale(0.95, 0.92, 1.04);
  hair.rotateX(-0.24);
  hair.translate(0, 0.08, -0.04);

  const backHair = new THREE.BoxGeometry(0.34, 0.38, 0.22);
  backHair.rotateX(0.22);
  backHair.translate(0, -0.14, -0.34);

  const cap = new THREE.SphereGeometry(0.455, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.45);
  cap.scale(0.96, 0.85, 1.04);
  cap.translate(0, 0.11, -0.01);

  const brim = createCurvedFanBrim();
  brim.translate(0, 0.2, 0.41);

  const eyeL = new THREE.BoxGeometry(0.08, 0.07, 0.05);
  eyeL.translate(-0.145, 0.06, 0.39);
  const eyeR = eyeL.clone();
  eyeR.translate(0.29, 0, 0);

  const shades = new THREE.BoxGeometry(0.52, 0.13, 0.18);
  shades.translate(0, 0.07, 0.37);

  const nose = new THREE.ConeGeometry(0.055, 0.15, 4);
  nose.rotateX(Math.PI / 2);
  nose.translate(0, -0.05, 0.44);

  const earL = new THREE.BoxGeometry(0.08, 0.15, 0.11);
  earL.translate(-0.39, -0.02, -0.01);
  const earR = earL.clone();
  earR.translate(0.78, 0, 0);

  return mergeGeometries([
    tag(head, 0),
    tag(nose, 0),
    tag(earL, 0),
    tag(earR, 0),
    tag(hair, 1),
    tag(backHair, 1),
    tag(cap, 2),
    tag(brim, 3),
    tag(eyeL, 4),
    tag(eyeR, 4),
    tag(shades, 5),
  ])!;
}

function armGeometry(withProps = false) {
  // Pivot at shoulder, hanging naturally along -Y with slight elbow curve
  const upper = new THREE.CylinderGeometry(0.165, 0.145, 0.72, 5);
  upper.rotateX(-0.08);
  upper.translate(0, -0.34, 0.03);

  const fore = new THREE.CylinderGeometry(0.13, 0.105, 0.72, 5);
  fore.rotateX(-0.24);
  fore.translate(0, -1.0, 0.14);

  const hand = new THREE.BoxGeometry(0.2, 0.24, 0.16);
  hand.translate(0, -1.42, 0.24);

  const parts: THREE.BufferGeometry[] = [tag(upper, 0), tag(fore, 1), tag(hand, 1)];
  if (withProps) {
    // part 2: Souvenir soda cup + straw (shown when armR iFlag == 1)
    const cup = new THREE.CylinderGeometry(0.14, 0.10, 0.44, 6);
    cup.rotateX(0.32);
    cup.translate(0, -1.46, 0.36);
    const straw = new THREE.CylinderGeometry(0.02, 0.02, 0.22, 4);
    straw.rotateX(0.32);
    straw.translate(0.02, -1.25, 0.44);
    parts.push(tag(cup, 2), tag(straw, 2));

    // part 3: Smartphone screen (shown when armR iFlag == 2)
    const phone = new THREE.BoxGeometry(0.18, 0.32, 0.04);
    phone.rotateX(-0.45);
    phone.translate(0, -1.44, 0.34);
    parts.push(tag(phone, 3));

    // part 4: #1 Foam finger / rally pennant (shown when armR iFlag == 3)
    const foam = new THREE.BoxGeometry(0.28, 0.62, 0.09);
    foam.rotateX(0.12);
    foam.translate(0, -1.68, 0.28);
    parts.push(tag(foam, 4));

    // part 5: Popcorn / snack tub (shown when armR iFlag == 4)
    const tub = new THREE.BoxGeometry(0.28, 0.34, 0.24);
    tub.rotateX(0.2);
    tub.translate(0, -1.45, 0.36);
    parts.push(tag(tub, 5));
  }

  return mergeGeometries(parts)!;
}

/**
 * Material that colors & shades each vertex by its part id using per-instance attributes:
 * body: 0 shirt(c0) 1 pants(c1) 2 belt/shoe upper 3 skin(c2) 4 white sneaker sole
 * head: 0 skin(c0) 1 hair(c1) 2 cap(c2) 3 brim(c2) 4 eyes 5 sunglasses
 * arm:  0 sleeve(c0) 1 forearm/hand(c1) 2 cup 3 phone 4 foam finger 5 snack box
 *
 * iFlag bitmask for heads: bit 0 = capOn, bit 1 = sunglassesOn.
 * iFlag value for armR: 0 = bare hand, 1 = cup, 2 = phone, 3 = foam finger, 4 = snack tub.
 */
function fanMaterial(kind: 'body' | 'head' | 'arm') {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.0 });
  const pick =
    kind === 'body'
      ? 'part < 0.5 ? iC0 : part < 1.5 ? iC1 : part < 2.5 ? vec3(0.08, 0.08, 0.09) : part < 3.5 ? iC2 : vec3(0.88, 0.89, 0.88)'
      : kind === 'head'
        ? 'part < 0.5 ? iC0 : part < 1.5 ? iC1 : part < 3.5 ? iC2 : part < 4.5 ? vec3(0.035) : vec3(0.025, 0.03, 0.045)'
        : 'part < 0.5 ? iC0 : part < 1.5 ? iC1 : part < 2.5 ? vec3(0.88, 0.22, 0.24) : part < 3.5 ? vec3(0.65, 0.88, 1.0) : part < 4.5 ? iC2 : vec3(0.95, 0.80, 0.30)';
  const roughPick =
    kind === 'body'
      ? 'part < 1.5 ? 0.88 : part < 2.5 ? 0.58 : part < 3.5 ? 0.56 : 0.78'
      : kind === 'head'
        ? 'part < 0.5 ? 0.56 : part < 1.5 ? 0.86 : part < 2.5 ? 0.74 : part < 3.5 ? 0.62 : part < 4.5 ? 0.22 : 0.14'
        : 'part < 0.5 ? 0.88 : part < 1.5 ? 0.58 : 0.45';

  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float part;
attribute vec3 iC0;
attribute vec3 iC1;
attribute vec3 iC2;
attribute float iFlag;
varying vec3 vFanCol;
varying float vFanRough;
varying float vFanAO;
varying float vFanGlow;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vFanCol = ${pick};
vFanRough = ${roughPick};
vFanAO = clamp(0.86 + 0.14 * (position.y + 0.6), 0.78, 1.0);
vFanGlow = 0.0;
${
  kind === 'head'
    ? `float hasShades = step(1.5, iFlag);
float hasCap = step(0.5, iFlag - 2.0 * hasShades);
if (hasCap < 0.5 && part > 1.5 && part < 3.5) transformed *= 0.0;
if (hasCap > 0.5 && part > 0.5 && part < 1.5) transformed *= 0.84;
if (hasShades > 0.5 && part > 3.5 && part < 4.5) transformed *= 0.0;
if (hasShades < 0.5 && part > 4.5) transformed *= 0.0;`
    : `if (part > 1.5) {
  float wantPart = iFlag + 1.0;
  if (iFlag < 0.5 || abs(part - wantPart) > 0.35) transformed *= 0.0;
  else if (part > 2.5 && part < 3.5) vFanGlow = 0.55;
}`
}`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vFanCol;\nvarying float vFanRough;\nvarying float vFanAO;\nvarying float vFanGlow;',
      )
      .replace(
        'vec4 diffuseColor = vec4( diffuse, opacity );',
        'vec4 diffuseColor = vec4( diffuse * vFanCol * vFanAO, opacity );',
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vFanCol * vFanGlow;',
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = vFanRough;',
      );
  };
  mat.customProgramCacheKey = () => `fan-realistic-v3-${kind}`;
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
  idle: 'none' | 'stretch' | 'snack' | 'phone' | 'look' | 'clap' | 'stand' | 'chat';
  idleUntil: number;
  lookYaw: number;
  partnerYaw: number;
  hasPartner: boolean;
  stand: number;
  armsUp: number;
  clap: number;
  snack: number;
  phoneUp: number;
  chat: number;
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
  private hiddenMask: Uint8Array;
  private frameParity = 0;

  constructor(slots: SeatSlot[]) {
    this.group.name = 'VictoryField_Fans';
    const n = slots.length;
    this.hiddenMask = new Uint8Array(n);
    this.body = new THREE.InstancedMesh(bodyGeometry(), fanMaterial('body'), n);
    this.head = new THREE.InstancedMesh(headGeometry(), fanMaterial('head'), n);
    this.armL = new THREE.InstancedMesh(armGeometry(false), fanMaterial('arm'), n);
    this.armR = new THREE.InstancedMesh(armGeometry(true), fanMaterial('arm'), n);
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
      // Check immediate adjacent seat in slot array for natural neighbor conversations
      let hasPartner = false;
      let partnerYaw = 0;
      const neighbor = i > 0 ? slots[i - 1] : i + 1 < slots.length ? slots[i + 1] : null;
      if (neighbor && Math.abs(neighbor.y - slot.y) < 1.2 && Math.hypot(neighbor.x - slot.x, neighbor.z - slot.z) < 6.5) {
        hasPartner = true;
        const rel = Math.atan2(neighbor.x - slot.x, neighbor.z - slot.z) - slot.rotY;
        partnerYaw = THREE.MathUtils.clamp(Math.atan2(Math.sin(rel), Math.cos(rel)), -1.15, 1.15);
      }
      const fan: Fan = {
        slot,
        persona,
        width: kid ? 0.72 : 0.86 + rnd() * 0.36,
        height: kid ? 0.72 : 0.92 + rnd() * 0.16,
        phase: rnd() * Math.PI * 2,
        delay: rnd() * 0.45,
        nextIdle: rnd() * 14,
        idle: 'none',
        idleUntil: 0,
        lookYaw: 0,
        partnerYaw,
        hasPartner,
        stand: 0,
        armsUp: 0,
        clap: 0,
        snack: 0,
        phoneUp: 0,
        chat: 0,
      };
      this.fans.push(fan);
      const skin = pick(SKIN);
      const shirt = pick(SHIRT);
      const capOn = rnd() < (kid ? 0.6 : 0.45);
      const shadesOn = !kid && rnd() < 0.24;
      const hair = rnd() < 0.08 ? skin : pick(HAIR);
      const capColor = pick(CAPS);
      // body
      set(attrs[0].c0, i, shirt);
      set(attrs[0].c1, i, pick(PANTS));
      set(attrs[0].c2, i, skin);
      // head
      set(attrs[1].c0, i, skin);
      set(attrs[1].c1, i, hair);
      set(attrs[1].c2, i, capColor);
      attrs[1].f[i] = (capOn ? 1 : 0) + (shadesOn ? 2 : 0);
      // arms: short sleeves show skin on the forearm, long sleeves on cool nights
      const longSleeve = rnd() < 0.25;
      for (const a of [attrs[2], attrs[3]]) {
        set(a.c0, i, shirt);
        set(a.c1, i, longSleeve ? shirt : skin);
        set(a.c2, i, capColor);
      }
      // Assign varied handheld ballpark props to right arm (0=none, 1=cup, 2=phone, 3=foam finger, 4=popcorn)
      attrs[3].f[i] =
        persona === 'phone'
          ? 2
          : persona === 'snacker'
            ? rnd() < 0.52
              ? 1
              : 4
            : persona === 'superfan' || persona === 'kid'
              ? rnd() < 0.58
                ? 3
                : 1
              : rnd() < 0.35
                ? 1
                : 0;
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
    this.frameParity = (this.frameParity + 1) & 1;
    const waveAngle = -Math.PI * 0.65 + env.wave * Math.PI * 1.3;
    const E = FanCrowd.ease;
    const ballNearEnabled = env.ballInPlay;
    for (let i = 0; i < this.fans.length; i++) {
      const f = this.fans[i];
      const s = f.slot;
      if (env.fillRank[i] > env.fill) {
        if (this.hiddenMask[i] === 0) {
          this.hiddenMask[i] = 1;
          this.body.setMatrixAt(i, HIDE);
          this.head.setMatrixAt(i, HIDE);
          this.armL.setMatrixAt(i, HIDE);
          this.armR.setMatrixAt(i, HIDE);
        }
        continue;
      }

      const wasHidden = this.hiddenMask[i] === 1;
      if (wasHidden) this.hiddenMask[i] = 0;

      // ---- decide what this fan wants to do right now
      const reacting = env.cheer > f.delay;
      const inWave = env.wave >= 0 && !s.isLawn && Math.abs(s.angle - waveAngle) < 0.22;
      const nearBall =
        ballNearEnabled &&
        Math.hypot(env.ball.x - s.x, env.ball.z - s.z) < 92 &&
        Math.abs(env.ball.y - s.y) < 55;

      // Calm stationary seated fans update on alternate frames (with 2x dt) for silky frame pacing
      const highPriority =
        wasHidden ||
        reacting ||
        inWave ||
        nearBall ||
        ballNearEnabled ||
        f.stand > 0.04 ||
        f.armsUp > 0.04 ||
        f.clap > 0.04;
      if (!highPriority && (i & 1) !== this.frameParity) {
        continue;
      }
      const stepDt = highPriority ? dt : Math.min(0.12, dt * 2);

      if (t > f.nextIdle && f.idle === 'none') {
        const r = Math.random();
        f.idle =
          f.persona === 'snacker'
            ? r < 0.68
              ? 'snack'
              : f.hasPartner && r < 0.88
                ? 'chat'
                : 'look'
            : f.persona === 'phone'
              ? r < 0.56
                ? 'phone'
                : f.hasPartner && r < 0.8
                  ? 'chat'
                  : 'look'
              : f.persona === 'clapper'
                ? r < 0.55
                  ? 'clap'
                  : f.hasPartner
                    ? 'chat'
                    : 'look'
                : f.persona === 'superfan'
                  ? r < 0.45
                    ? 'stand'
                    : 'clap'
                  : f.persona === 'kid'
                    ? r < 0.48
                      ? 'stand'
                      : 'look'
                    : r < 0.16
                      ? 'stretch'
                      : r < 0.36
                        ? 'snack'
                        : f.hasPartner && r < 0.72
                          ? 'chat'
                          : 'look';
        f.idleUntil = t + 1.8 + Math.random() * 3.6;
        f.lookYaw = (Math.random() - 0.5) * 1.5;
      }
      if (f.idle !== 'none' && t > f.idleUntil) {
        f.idle = 'none';
        f.nextIdle = t + 4 + Math.random() * 16;
      }

      const big = reacting && env.cheer > 1.5;
      const wantStand =
        inWave ||
        nearBall ||
        (reacting && (big || f.persona === 'superfan' || f.persona === 'kid')) ||
        f.idle === 'stand' ||
        f.idle === 'stretch';
      const wantUp =
        inWave ||
        nearBall ||
        (reacting && f.persona !== 'calm' && f.persona !== 'snacker') ||
        f.idle === 'stretch';
      const wantClap = (reacting && !wantUp) || f.idle === 'clap';
      f.stand = E(f.stand, wantStand ? 1 : 0, 6, stepDt);
      f.armsUp = E(f.armsUp, wantUp ? 1 : 0, 8, stepDt);
      f.clap = E(f.clap, wantClap ? 1 : 0, 6, stepDt);
      f.snack = E(f.snack, f.idle === 'snack' ? 1 : 0, 4, stepDt);
      f.phoneUp = E(
        f.phoneUp,
        f.idle === 'phone' || ((reacting || nearBall) && f.persona === 'phone') ? 1 : 0,
        4,
        stepDt,
      );
      f.chat = E(f.chat, !ballNearEnabled && !reacting && f.idle === 'chat' ? 1 : 0, 4, stepDt);

      // ---- body
      const bounce =
        (f.persona === 'kid' ? 0.35 : 0.18) *
        f.stand *
        Math.max(0, Math.sin(t * 9 + f.phase)) *
        (reacting ? 1 : 0.3);
      const sway = Math.sin(t * 0.9 + f.phase) * 0.04;
      const lift = f.stand * 1.55 * f.height + bounce;
      const leanPitch = -0.08 * (1 - f.stand) + f.chat * 0.06;
      const turnBody = f.chat * f.partnerYaw * 0.28;
      _s.set(f.width, f.height, f.width);
      _e.set(leanPitch, s.rotY + turnBody, sway, 'YXZ');
      _q.setFromEuler(_e);
      _p.set(s.x, s.y - 0.1 + lift - (1 - f.stand) * 0.05, s.z);
      _m.compose(_p, _q, _s);
      this.body.setMatrixAt(i, _m);

      // ---- head: track ball in play, converse with seatmate, or glance around
      let yaw = f.idle === 'look' ? f.lookYaw : f.chat * f.partnerYaw;
      let pitch = f.chat * Math.sin(t * 4.5 + f.phase) * 0.07;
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
      _off.set(0, 2.95 * f.height, 0.02).applyQuaternion(_q);
      _p.set(s.x + _off.x, s.y - 0.1 + lift + _off.y, s.z + _off.z);
      const hs = 0.85 + f.height * 0.15;
      _s.set(hs, hs, hs);
      _m.compose(_p, _qa, _s);
      this.head.setMatrixAt(i, _m);

      // ---- arms (pivot at shoulders)
      const clapSwing = f.clap * Math.max(0, Math.sin(t * 13 + f.phase));
      const wave = Math.sin(t * 7 + f.phase) * 0.25 * f.armsUp;
      const chatGesture = f.chat * (0.45 + Math.sin(t * 5.2 + f.phase) * 0.35);
      for (const side of [-1, 1]) {
        let ax = -0.55 * (1 - f.stand) - 0.1; // resting on lap when seated
        let az = side * 0.12;
        ax += f.clap * -0.85;
        az += f.clap * -side * (0.35 + clapSwing * 0.25);
        ax = ax * (1 - f.armsUp) + (-2.85 + wave) * f.armsUp;
        az = az * (1 - f.armsUp) + side * 0.35 * f.armsUp;
        if (side === -1 && f.chat > 0.02) {
          ax -= chatGesture * 0.75;
          az += f.chat * 0.22;
        }
        if (side === 1) {
          ax = ax * (1 - f.snack) + (-2.1 + Math.sin(t * 2.5 + f.phase) * 0.35) * f.snack;
          az = az * (1 - f.snack) + -0.45 * f.snack;
          ax = ax * (1 - f.phoneUp) + -1.75 * f.phoneUp;
          az = az * (1 - f.phoneUp) + -0.15 * f.phoneUp;
        }
        _e.set(ax, 0, az, 'XYZ');
        _qa.setFromEuler(_e).premultiply(_q);
        _off.set(side * 0.68 * f.width, 2.24 * f.height, 0.02).applyQuaternion(_q);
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
