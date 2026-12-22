import * as THREE from 'three';

/**
 * High-detail procedural human builder for concession patrons, team store
 * shoppers, and ballpark staff—matching the sculpted proportions, natural
 * skin/hair diversity, apparel trims, caps, and props of the ballplayers.
 */

const SKIN_TONES = [0xf2d1b3, 0xe8bc98, 0xd9a077, 0xc68b60, 0xa86b43, 0x8a5226, 0x6b3e1e, 0x4b2a15];
const HAIR_TONES = [0x1a130e, 0x2f2015, 0x4c3422, 0x7b5332, 0xb28b4f, 0xd8be87, 0x8e8e92, 0x8d2e17];
const TOP_PALETTE = [
  0xb51e2e, // Indians crimson
  0x142238, // Indians navy
  0xf2f0ea, // Cream jersey
  0x164030, // Victory green
  0xd4a34b, // Heritage gold
  0x475569, // Slate tee
  0x1e40af, // Royal blue
  0x7c2d12, // Rust hoodie
  0xe5e7eb, // Light gray
  0x3f6212, // Olive jacket
  0x0f172a, // Charcoal
  0xbe123c, // Berry tee
];
const BOTTOM_PALETTE = [0x1e293b, 0x1e3a5f, 0x334155, 0x4b5563, 0x8a7d68, 0x111827, 0x3f4a5c];
const CAP_PALETTE = [0x142238, 0xb51e2e, 0x164030, 0x111827, 0xd4a34b, 0xf2f0ea];
const SHOE_PALETTE = [0xf4f4f2, 0x1b1e24, 0xb51e2e, 0x1e3a5f, 0x4b5563];

interface HumanGeos {
  torso: THREE.BufferGeometry;
  pelvis: THREE.BufferGeometry;
  neck: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  nose: THREE.BufferGeometry;
  ear: THREE.BufferGeometry;
  eye: THREE.BufferGeometry;
  hairShort: THREE.BufferGeometry;
  hairBack: THREE.BufferGeometry;
  capCrown: THREE.BufferGeometry;
  capBrim: THREE.BufferGeometry;
  capButton: THREE.BufferGeometry;
  upperArm: THREE.BufferGeometry;
  forearm: THREE.BufferGeometry;
  hand: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  calf: THREE.BufferGeometry;
  shoeUpper: THREE.BufferGeometry;
  shoeSole: THREE.BufferGeometry;
  collar: THREE.BufferGeometry;
  belt: THREE.BufferGeometry;
  apron: THREE.BufferGeometry;
  cup: THREE.BufferGeometry;
  straw: THREE.BufferGeometry;
  phone: THREE.BufferGeometry;
  tray: THREE.BufferGeometry;
  hotdog: THREE.BufferGeometry;
  shadow: THREE.BufferGeometry;
  sunglasses: THREE.BufferGeometry;
}

function shapeHeadGeo(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.42, 16, 14);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    // Taper jawline and chin for an authentic human silhouette instead of a round ball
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

function shapeTorsoGeo(): THREE.BufferGeometry {
  // Lathe profile from waist (y = 0) up to shoulders (y = 1.65)
  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.48, 0.02),
    new THREE.Vector2(0.46, 0.38),
    new THREE.Vector2(0.51, 0.85),
    new THREE.Vector2(0.60, 1.32),
    new THREE.Vector2(0.56, 1.56),
    new THREE.Vector2(0.26, 1.66),
    new THREE.Vector2(0.01, 1.68),
  ];
  const g = new THREE.LatheGeometry(pts, 14);
  g.scale(1.08, 1.0, 0.68);
  g.computeVertexNormals();
  return g;
}

function createCurvedBrim(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(0.66, 0.05, 0.46, 6, 1, 3);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const curveDrop = -(x * x) * 0.24;
    const tipDrop = z > 0 ? -z * 0.14 : 0;
    pos.setY(i, y + curveDrop + tipDrop);
  }
  g.computeVertexNormals();
  return g;
}

function createPersonShadowTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.48)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let cachedGeos: HumanGeos | null = null;
let cachedMats: {
  skin: THREE.MeshStandardMaterial[];
  hair: THREE.MeshStandardMaterial[];
  top: THREE.MeshStandardMaterial[];
  bottom: THREE.MeshStandardMaterial[];
  cap: THREE.MeshStandardMaterial[];
  shoe: THREE.MeshStandardMaterial[];
  sole: THREE.MeshStandardMaterial;
  eye: THREE.MeshStandardMaterial;
  belt: THREE.MeshStandardMaterial;
  sunglass: THREE.MeshPhysicalMaterial;
  workerShirt: THREE.MeshStandardMaterial;
  workerApron: THREE.MeshStandardMaterial;
  workerCap: THREE.MeshStandardMaterial;
  cup: THREE.MeshStandardMaterial;
  straw: THREE.MeshStandardMaterial;
  phone: THREE.MeshStandardMaterial;
  tray: THREE.MeshStandardMaterial;
  hotdog: THREE.MeshStandardMaterial;
  shadow: THREE.MeshBasicMaterial;
  badge: THREE.MeshStandardMaterial;
} | null = null;

function getAssets() {
  if (!cachedGeos) {
    const shadow = new THREE.PlaneGeometry(2.1, 1.85);
    shadow.rotateX(-Math.PI / 2);

    const upperArm = new THREE.CapsuleGeometry(0.16, 0.56, 4, 10);
    upperArm.translate(0, -0.34, 0);
    const forearm = new THREE.CapsuleGeometry(0.13, 0.56, 4, 10);
    forearm.translate(0, -0.32, 0);
    const thigh = new THREE.CapsuleGeometry(0.22, 0.72, 4, 10);
    thigh.translate(0, -0.44, 0);
    const calf = new THREE.CapsuleGeometry(0.17, 0.74, 4, 10);
    calf.translate(0, -0.45, 0);

    cachedGeos = {
      torso: shapeTorsoGeo(),
      pelvis: new THREE.CapsuleGeometry(0.46, 0.24, 4, 10).scale(1.06, 0.85, 0.74),
      neck: new THREE.CylinderGeometry(0.15, 0.19, 0.34, 10),
      head: shapeHeadGeo(),
      nose: new THREE.ConeGeometry(0.055, 0.15, 6).rotateX(Math.PI / 2),
      ear: new THREE.SphereGeometry(0.085, 8, 6).scale(0.55, 1.0, 0.9),
      eye: new THREE.SphereGeometry(0.045, 6, 5),
      hairShort: new THREE.SphereGeometry(0.43, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.54).scale(0.95, 0.92, 1.04),
      hairBack: new THREE.CapsuleGeometry(0.16, 0.32, 4, 8),
      capCrown: new THREE.SphereGeometry(0.45, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45).scale(0.96, 0.86, 1.04),
      capBrim: createCurvedBrim(),
      capButton: new THREE.SphereGeometry(0.05, 6, 5),
      upperArm,
      forearm,
      hand: new THREE.SphereGeometry(0.135, 8, 6).scale(0.92, 1.12, 0.78),
      thigh,
      calf,
      shoeUpper: new THREE.CapsuleGeometry(0.16, 0.34, 4, 8).rotateX(Math.PI / 2).scale(1.02, 0.78, 1.12),
      shoeSole: new THREE.BoxGeometry(0.32, 0.09, 0.64),
      collar: new THREE.TorusGeometry(0.24, 0.045, 6, 14).rotateX(Math.PI / 2),
      belt: new THREE.CylinderGeometry(0.5, 0.5, 0.14, 14).scale(1.05, 1.0, 0.7),
      apron: new THREE.BoxGeometry(0.94, 1.38, 0.12),
      cup: new THREE.CylinderGeometry(0.15, 0.11, 0.42, 10),
      straw: new THREE.CylinderGeometry(0.015, 0.015, 0.25, 6),
      phone: new THREE.BoxGeometry(0.16, 0.28, 0.03),
      tray: new THREE.BoxGeometry(0.56, 0.12, 0.34),
      hotdog: new THREE.CapsuleGeometry(0.07, 0.32, 3, 6).rotateZ(Math.PI / 2),
      shadow,
      sunglasses: new THREE.BoxGeometry(0.52, 0.13, 0.18),
    };
  }

  if (!cachedMats) {
    cachedMats = {
      skin: SKIN_TONES.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.56, metalness: 0.02 })),
      hair: HAIR_TONES.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.86, metalness: 0.04 })),
      top: TOP_PALETTE.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.84, metalness: 0.02 })),
      bottom: BOTTOM_PALETTE.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.88, metalness: 0.02 })),
      cap: CAP_PALETTE.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.72, metalness: 0.04 })),
      shoe: SHOE_PALETTE.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65, metalness: 0.06 })),
      sole: new THREE.MeshStandardMaterial({ color: 0xf1f1ee, roughness: 0.78 }),
      eye: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.18 }),
      belt: new THREE.MeshStandardMaterial({ color: 0x1f1916, roughness: 0.5, metalness: 0.18 }),
      sunglass: new THREE.MeshPhysicalMaterial({ color: 0x0b0f17, roughness: 0.08, metalness: 0.6, clearcoat: 1.0 }),
      workerShirt: new THREE.MeshStandardMaterial({ color: 0xb51e2e, roughness: 0.78 }),
      workerApron: new THREE.MeshStandardMaterial({ color: 0x142238, roughness: 0.86 }),
      workerCap: new THREE.MeshStandardMaterial({ color: 0x164030, roughness: 0.7 }),
      cup: new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.35 }),
      straw: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }),
      phone: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.8 }),
      tray: new THREE.MeshStandardMaterial({ color: 0xd9a86c, roughness: 0.76 }),
      hotdog: new THREE.MeshStandardMaterial({ color: 0xb44c2e, roughness: 0.45 }),
      shadow: new THREE.MeshBasicMaterial({
        map: createPersonShadowTex(),
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      }),
      badge: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
    };
  }

  return { G: cachedGeos, M: cachedMats };
}

export interface RealisticPersonOptions {
  seed: number;
  role?: 'patron' | 'worker';
  scale?: number;
}

/**
 * Builds an anatomically proportioned, sculpted human figure grounded flush at y = 0.
 * Scale matches Victory Field's ballpark proportions (~5.3 units tall for an adult).
 */
export function buildRealisticPerson({ seed, role = 'patron', scale = 1.0 }: RealisticPersonOptions): THREE.Group {
  const { G, M } = getAssets();
  const root = new THREE.Group();
  let s = (Math.abs(seed) * 9301 + 49297) % 233280;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];

  const isWorker = role === 'worker';
  const heightScale = isWorker ? 1.02 : 0.86 + rnd() * 0.24;
  const widthScale = isWorker ? 1.0 : 0.88 + rnd() * 0.22;

  const skinMat = pick(M.skin);
  const hairMat = pick(M.hair);
  const topMat = isWorker ? M.workerShirt : pick(M.top);
  const bottomMat = isWorker ? M.bottom[0] : pick(M.bottom);
  const capMat = isWorker ? M.workerCap : pick(M.cap);
  const shoeMat = pick(M.shoe);
  const wearsCap = isWorker || rnd() < 0.48;
  const longHair = !isWorker && !wearsCap && rnd() < 0.42;
  const longSleeves = !isWorker && rnd() < 0.26;
  const hasSunglasses = !isWorker && rnd() < 0.24;
  const propRoll = isWorker ? 0 : rnd();

  // Soft ground contact shadow
  const sh = new THREE.Mesh(G.shadow, M.shadow);
  sh.position.y = 0.04;
  root.add(sh);

  const rig = new THREE.Group();
  rig.scale.set(widthScale * scale, heightScale * scale, widthScale * scale);
  root.add(rig);

  // Legs + sculpted sneakers (feet planted flush at y = 0)
  const stride = isWorker ? 0 : (rnd() - 0.5) * 0.14;
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.25, 2.02, 0);
    leg.rotation.x = side * stride;

    const thigh = new THREE.Mesh(G.thigh, bottomMat);
    leg.add(thigh);

    const calf = new THREE.Mesh(G.calf, bottomMat);
    calf.position.set(0, -0.88, 0);
    calf.rotation.x = Math.max(0, -side * stride * 0.5);
    leg.add(calf);

    const shoe = new THREE.Mesh(G.shoeUpper, shoeMat);
    shoe.position.set(0, -1.83, 0.13);
    leg.add(shoe);

    const sole = new THREE.Mesh(G.shoeSole, M.sole);
    sole.position.set(0, -1.96, 0.13);
    leg.add(sole);

    rig.add(leg);
  }

  // Pelvis & belt
  const pelvis = new THREE.Mesh(G.pelvis, bottomMat);
  pelvis.position.y = 2.08;
  rig.add(pelvis);

  const belt = new THREE.Mesh(G.belt, M.belt);
  belt.position.y = 2.34;
  rig.add(belt);

  // Sculpted tapered torso & crewneck collar
  const torso = new THREE.Mesh(G.torso, topMat);
  torso.position.y = 2.36;
  rig.add(torso);

  const collar = new THREE.Mesh(G.collar, skinMat);
  collar.position.set(0, 3.96, 0.02);
  rig.add(collar);

  if (isWorker) {
    const apron = new THREE.Mesh(G.apron, M.workerApron);
    apron.position.set(0, 2.62, 0.38);
    rig.add(apron);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.04), M.badge);
    badge.position.set(0.24, 3.45, 0.42);
    rig.add(badge);
  }

  // Neck & sculpted head
  const neck = new THREE.Mesh(G.neck, skinMat);
  neck.position.set(0, 4.08, 0.02);
  rig.add(neck);

  const headG = new THREE.Group();
  headG.name = 'head';
  headG.position.set(0, 4.56, 0.03);
  headG.rotation.y = isWorker ? (rnd() - 0.5) * 0.25 : (rnd() - 0.5) * 0.45;
  rig.add(headG);

  const head = new THREE.Mesh(G.head, skinMat);
  headG.add(head);

  const nose = new THREE.Mesh(G.nose, skinMat);
  nose.position.set(0, -0.05, 0.44);
  headG.add(nose);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(G.ear, skinMat);
    ear.position.set(side * 0.39, -0.02, -0.01);
    headG.add(ear);

    if (!hasSunglasses) {
      const eye = new THREE.Mesh(G.eye, M.eye);
      eye.position.set(side * 0.145, 0.06, 0.37);
      headG.add(eye);
    }
  }

  if (hasSunglasses) {
    const shades = new THREE.Mesh(G.sunglasses, M.sunglass);
    shades.position.set(0, 0.07, 0.37);
    headG.add(shades);
  }

  if (wearsCap) {
    const crown = new THREE.Mesh(G.capCrown, capMat);
    crown.position.set(0, 0.11, -0.01);
    headG.add(crown);
    const brim = new THREE.Mesh(G.capBrim, capMat);
    brim.position.set(0, 0.2, 0.42);
    headG.add(brim);
    const btn = new THREE.Mesh(G.capButton, capMat);
    btn.position.set(0, 0.5, -0.01);
    headG.add(btn);
  } else {
    const hair = new THREE.Mesh(G.hairShort, hairMat);
    hair.rotation.x = -0.22;
    hair.position.set(0, 0.08, -0.04);
    headG.add(hair);
    if (longHair) {
      const backHair = new THREE.Mesh(G.hairBack, hairMat);
      backHair.position.set(0, -0.18, -0.34);
      backHair.rotation.x = 0.25;
      headG.add(backHair);
    }
  }

  // Articulated arms with natural bends and ballpark props
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.68, 3.74, 0.02);

    const upper = new THREE.Mesh(G.upperArm, topMat);
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.7, 0);

    const fore = new THREE.Mesh(G.forearm, longSleeves ? topMat : skinMat);
    elbow.add(fore);

    const hand = new THREE.Mesh(G.hand, skinMat);
    hand.position.set(0, -0.68, 0.02);
    elbow.add(hand);

    if (isWorker) {
      shoulder.rotation.set(-0.42, 0, side * 0.14);
      elbow.rotation.set(-0.78, 0, -side * 0.16);
    } else if (side === 1 && propRoll > 0.62) {
      // Holding a souvenir stadium soda cup with straw
      shoulder.rotation.set(-0.32, 0, 0.16);
      elbow.rotation.set(-1.12, 0, -0.22);
      const cup = new THREE.Mesh(G.cup, M.cup);
      cup.position.set(0, -0.7, 0.16);
      cup.rotation.x = Math.PI / 2 - 0.1;
      elbow.add(cup);
      const straw = new THREE.Mesh(G.straw, M.straw);
      straw.position.set(0, -0.45, 0.2);
      straw.rotation.x = 0.15;
      elbow.add(straw);
    } else if (side === 1 && propRoll > 0.42) {
      // Checking phone in queue
      shoulder.rotation.set(-0.28, 0, 0.12);
      elbow.rotation.set(-1.18, 0, -0.26);
      const phone = new THREE.Mesh(G.phone, M.phone);
      phone.position.set(-0.04, -0.76, 0.12);
      phone.rotation.x = 0.4;
      elbow.add(phone);
    } else if (side === -1 && propRoll > 0.24 && propRoll <= 0.42) {
      // Carrying a hot dog tray
      shoulder.rotation.set(-0.34, 0, -0.14);
      elbow.rotation.set(-1.1, 0, 0.24);
      const tray = new THREE.Mesh(G.tray, M.tray);
      tray.position.set(0.08, -0.74, 0.24);
      tray.rotation.x = Math.PI / 2 - 0.12;
      elbow.add(tray);
      const dog = new THREE.Mesh(G.hotdog, M.hotdog);
      dog.position.set(0.08, -0.7, 0.28);
      dog.rotation.y = Math.PI / 2;
      elbow.add(dog);
    } else {
      shoulder.rotation.set((rnd() - 0.5) * 0.12, 0, side * 0.14);
      elbow.rotation.set(-0.24 - rnd() * 0.22, 0, 0);
    }

    shoulder.add(elbow);
    rig.add(shoulder);
  }

  return root;
}
