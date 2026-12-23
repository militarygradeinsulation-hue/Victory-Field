import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type VehicleStyle = 'sedan' | 'coupe' | 'suv' | 'pickup' | 'van' | 'shuttle';

export const REALISTIC_CAR_PALETTE = [
  0xe8ebee, // Pearl White
  0x1c2128, // Obsidian Black
  0x5f6b77, // Gunmetal Metallic
  0xbac2cb, // Silver Metallic
  0x8f1d24, // Crimson Red
  0x1b365d, // Deep Navy Blue
  0x1d4032, // Forest Green
  0x9a441f, // Burnt Copper
  0x3c5875, // Slate Steel Blue
  0xb2a18a, // Champagne Sand
];

interface VehicleAssets {
  bodyGeos: Record<VehicleStyle, THREE.BufferGeometry>;
  glassGeos: Record<VehicleStyle, THREE.BufferGeometry>;
  trimGeos: Record<VehicleStyle, THREE.BufferGeometry>;
  wheelGeo: THREE.BufferGeometry;
  rimGeo: THREE.BufferGeometry;
  tiresGeos: Record<VehicleStyle, THREE.BufferGeometry>;
  rimsGeos: Record<VehicleStyle, THREE.BufferGeometry>;
  headlightGeos: Record<VehicleStyle, THREE.BufferGeometry>;
  taillightGeos: Record<VehicleStyle, THREE.BufferGeometry>;
  chromeGeos: Record<VehicleStyle, THREE.BufferGeometry>;
  beamGeos: Record<VehicleStyle, THREE.BufferGeometry>;
  wheelPositions: Record<VehicleStyle, [number, number, number][]>;
  shadowGeos: Record<VehicleStyle, THREE.BufferGeometry>;
  glassMat: THREE.MeshPhysicalMaterial;
  tireMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  shuttlePaintMat: THREE.MeshPhysicalMaterial;
  paintMats: THREE.MeshPhysicalMaterial[];
}

export const VEHICLE_HALF_LEN: Record<VehicleStyle, number> = {
  sedan: 6.8,
  coupe: 6.6,
  suv: 7.0,
  pickup: 7.6,
  van: 7.3,
  shuttle: 10.6,
};

function createExtrudedCentered(
  shape: THREE.Shape,
  width: number,
  bevelThickness = 0.22,
  bevelSize = 0.16,
  bevelSegments = 2,
): THREE.BufferGeometry {
  const innerDepth = Math.max(0.2, width - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments: 7,
  });
  geo.translate(0, 0, -innerDepth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function createBodyProfile(style: VehicleStyle): THREE.Shape {
  const s = new THREE.Shape();
  if (style === 'sedan') {
    s.moveTo(-6.3, 0.85);
    s.lineTo(-6.5, 1.55);
    s.quadraticCurveTo(-6.55, 2.35, -5.8, 2.55);
    s.lineTo(-4.15, 2.72);
    s.quadraticCurveTo(-3.4, 2.78, -2.8, 3.2);
    s.quadraticCurveTo(-2.1, 4.18, -1.25, 4.22);
    s.lineTo(1.15, 4.22);
    s.quadraticCurveTo(2.05, 4.15, 2.95, 3.05);
    s.lineTo(3.45, 2.68);
    s.quadraticCurveTo(5.2, 2.5, 6.1, 2.08);
    s.quadraticCurveTo(6.55, 1.85, 6.52, 1.18);
    s.lineTo(6.15, 0.82);
    s.lineTo(-6.3, 0.85);
  } else if (style === 'coupe') {
    s.moveTo(-6.0, 0.82);
    s.lineTo(-6.35, 1.58);
    s.quadraticCurveTo(-6.4, 2.38, -5.4, 2.58);
    s.lineTo(-4.4, 2.65);
    s.quadraticCurveTo(-2.85, 3.88, -1.2, 3.92);
    s.lineTo(0.85, 3.92);
    s.quadraticCurveTo(1.9, 3.85, 3.05, 2.62);
    s.quadraticCurveTo(5.15, 2.35, 6.15, 1.82);
    s.quadraticCurveTo(6.48, 1.55, 6.38, 1.02);
    s.lineTo(5.95, 0.78);
    s.lineTo(-6.0, 0.82);
  } else if (style === 'suv') {
    s.moveTo(-6.5, 1.05);
    s.lineTo(-6.75, 1.75);
    s.quadraticCurveTo(-6.8, 2.95, -6.45, 4.35);
    s.quadraticCurveTo(-6.25, 5.05, -5.45, 5.12);
    s.lineTo(1.1, 5.15);
    s.quadraticCurveTo(2.05, 5.1, 2.95, 3.55);
    s.lineTo(3.35, 3.18);
    s.quadraticCurveTo(5.15, 3.05, 6.15, 2.65);
    s.quadraticCurveTo(6.65, 2.4, 6.62, 1.35);
    s.lineTo(6.2, 0.98);
    s.lineTo(-6.5, 1.05);
  } else if (style === 'pickup') {
    s.moveTo(-7.1, 1.08);
    s.lineTo(-7.35, 1.65);
    s.lineTo(-7.28, 3.15);
    s.lineTo(-1.35, 3.15);
    s.lineTo(-1.2, 4.95);
    s.quadraticCurveTo(-1.1, 5.25, -0.65, 5.25);
    s.lineTo(1.55, 5.25);
    s.quadraticCurveTo(2.35, 5.18, 3.15, 3.45);
    s.lineTo(3.6, 3.22);
    s.quadraticCurveTo(5.55, 3.12, 6.55, 2.75);
    s.quadraticCurveTo(7.05, 2.5, 7.02, 1.4);
    s.lineTo(6.55, 1.02);
    s.lineTo(-7.1, 1.08);
  } else if (style === 'shuttle') {
    s.moveTo(-9.8, 1.05);
    s.lineTo(-10.1, 1.6);
    s.lineTo(-10.05, 6.5);
    s.quadraticCurveTo(-9.95, 7.25, -9.15, 7.3);
    s.lineTo(8.5, 7.3);
    s.quadraticCurveTo(9.6, 7.2, 9.9, 5.6);
    s.lineTo(10.15, 2.5);
    s.quadraticCurveTo(10.2, 1.35, 9.6, 1.05);
    s.lineTo(-9.8, 1.05);
  } else {
    s.moveTo(-6.9, 0.95);
    s.lineTo(-7.15, 1.6);
    s.quadraticCurveTo(-7.18, 3.4, -6.78, 4.88);
    s.quadraticCurveTo(-6.55, 5.45, -5.8, 5.5);
    s.lineTo(1.9, 5.5);
    s.quadraticCurveTo(3.1, 5.42, 4.25, 3.5);
    s.quadraticCurveTo(5.65, 3.1, 6.65, 2.45);
    s.quadraticCurveTo(7.05, 2.15, 6.95, 1.15);
    s.lineTo(6.5, 0.92);
    s.lineTo(-6.9, 0.95);
  }
  return s;
}

function createGlassProfile(style: VehicleStyle): THREE.Shape {
  const s = new THREE.Shape();
  if (style === 'sedan') {
    s.moveTo(-3.45, 2.72);
    s.quadraticCurveTo(-2.7, 3.78, -1.6, 3.98);
    s.lineTo(1.0, 3.98);
    s.quadraticCurveTo(1.9, 3.92, 2.85, 2.85);
    s.lineTo(2.45, 2.66);
    s.lineTo(-3.45, 2.72);
  } else if (style === 'coupe') {
    s.moveTo(-4.1, 2.62);
    s.quadraticCurveTo(-2.55, 3.62, -1.15, 3.68);
    s.lineTo(0.75, 3.68);
    s.quadraticCurveTo(1.75, 3.62, 2.95, 2.58);
    s.lineTo(2.3, 2.42);
    s.lineTo(-4.1, 2.62);
  } else if (style === 'suv') {
    s.moveTo(-6.2, 3.16);
    s.lineTo(-5.85, 4.78);
    s.lineTo(1.0, 4.85);
    s.quadraticCurveTo(1.85, 4.82, 2.85, 3.3);
    s.lineTo(2.4, 3.06);
    s.lineTo(-6.2, 3.16);
  } else if (style === 'pickup') {
    s.moveTo(-0.98, 3.38);
    s.lineTo(-0.92, 4.88);
    s.lineTo(1.42, 4.92);
    s.quadraticCurveTo(2.15, 4.85, 3.05, 3.32);
    s.lineTo(2.5, 3.16);
    s.lineTo(-0.98, 3.38);
  } else if (style === 'shuttle') {
    s.moveTo(-9.35, 3.7);
    s.lineTo(-9.25, 6.4);
    s.lineTo(8.5, 6.45);
    s.quadraticCurveTo(9.45, 6.3, 9.85, 4.35);
    s.lineTo(9.85, 3.45);
    s.lineTo(-9.35, 3.7);
  } else {
    s.moveTo(-6.45, 3.15);
    s.lineTo(-6.15, 5.05);
    s.lineTo(1.75, 5.1);
    s.quadraticCurveTo(2.85, 5.0, 4.15, 3.25);
    s.lineTo(3.35, 3.05);
    s.lineTo(-6.45, 3.15);
  }
  return s;
}

function makePairLights(x: number, y: number, zSpan: number, w: number, h: number, d: number): THREE.BufferGeometry {
  const l = new THREE.BoxGeometry(w, h, d);
  l.translate(x, y, zSpan);
  const r = new THREE.BoxGeometry(w, h, d);
  r.translate(x, y, -zSpan);
  return mergeGeometries([l, r])!;
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.14, size / 2, size / 2, size * 0.49);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHeadlightBeamTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 32, 64, 32);
  grad.addColorStop(0, 'rgba(255, 248, 214, 0.55)');
  grad.addColorStop(0.45, 'rgba(255, 246, 200, 0.22)');
  grad.addColorStop(1, 'rgba(255, 246, 200, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 22);
  ctx.lineTo(64, 2);
  ctx.lineTo(64, 62);
  ctx.lineTo(0, 42);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildTrimGeo(style: VehicleStyle, wheelPositions: [number, number, number][]): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const wHalf =
    style === 'shuttle'
      ? 2.85
      : style === 'pickup'
        ? 2.52
        : style === 'van'
          ? 2.48
          : style === 'suv'
            ? 2.42
            : 2.32;
  const len =
    style === 'shuttle'
      ? 19.6
      : style === 'pickup'
        ? 14.0
        : style === 'van'
          ? 13.7
          : style === 'suv'
            ? 12.9
            : style === 'coupe'
              ? 12.0
              : 12.4;

  const skirt = new THREE.BoxGeometry(len - 0.9, style === 'shuttle' ? 0.72 : 0.56, wHalf * 1.98);
  skirt.translate(0, style === 'shuttle' ? 0.98 : 0.88, 0);
  parts.push(skirt);

  const mirrorX = style === 'shuttle' ? 8.6 : style === 'van' ? 2.85 : style === 'pickup' ? 2.2 : 1.95;
  const mirrorY = style === 'shuttle' ? 4.3 : style === 'coupe' ? 2.68 : style === 'sedan' ? 2.85 : 3.35;
  for (const s of [-1, 1]) {
    const mirror = new THREE.BoxGeometry(0.62, 0.42, 0.76);
    mirror.translate(mirrorX, mirrorY, s * (wHalf + 0.38));
    parts.push(mirror);
  }

  const grilleX =
    style === 'shuttle'
      ? 10.05
      : style === 'pickup'
        ? 7.0
        : style === 'van'
          ? 6.86
          : style === 'suv'
            ? 6.62
            : style === 'coupe'
              ? 6.32
              : 6.46;
  const grilleY = style === 'shuttle' ? 2.1 : style === 'sedan' || style === 'coupe' ? 1.48 : 1.98;
  const grille = new THREE.BoxGeometry(
    0.28,
    style === 'shuttle' ? 1.15 : style === 'sedan' || style === 'coupe' ? 0.62 : 0.95,
    style === 'shuttle' ? 3.8 : style === 'sedan' || style === 'coupe' ? 2.5 : 3.1,
  );
  grille.translate(grilleX, grilleY, 0);
  parts.push(grille);

  if (style === 'suv') {
    for (const s of [-1, 1]) {
      const rail = new THREE.BoxGeometry(6.8, 0.16, 0.16);
      rail.translate(-2.2, 5.26, s * 1.85);
      parts.push(rail);
    }
  } else if (style === 'coupe') {
    // Low sports ducktail lip spoiler
    const wing = new THREE.BoxGeometry(0.7, 0.35, 4.1);
    wing.translate(-5.7, 2.75, 0);
    parts.push(wing);
  } else if (style === 'shuttle') {
    // Roof HVAC pods + window mullions along side glass
    for (const ax of [-4.2, 2.5]) {
      const hvac = new THREE.BoxGeometry(3.8, 0.65, 3.6);
      hvac.translate(ax, 7.6, 0);
      parts.push(hvac);
    }
    for (let px = -7.0; px <= 6.5; px += 3.35) {
      const post = new THREE.BoxGeometry(0.45, 2.8, wHalf * 2.02);
      post.translate(px, 5.0, 0);
      parts.push(post);
    }
  }

  if (style === 'pickup') {
    const liner = new THREE.BoxGeometry(5.65, 0.25, wHalf * 1.78);
    liner.translate(-4.35, 3.14, 0);
    parts.push(liner);
  }

  const wellGeoBase = new THREE.CylinderGeometry(style === 'shuttle' ? 1.45 : 1.16, style === 'shuttle' ? 1.45 : 1.16, 0.78, 14);
  wellGeoBase.rotateX(Math.PI / 2);
  for (const [wx, wy, wz] of wheelPositions) {
    const well = wellGeoBase.clone();
    well.translate(wx, wy + 0.08, wz * 0.86);
    parts.push(well);
  }
  wellGeoBase.dispose();

  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
}

function buildChromeGeo(style: VehicleStyle): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const grilleX =
    style === 'shuttle'
      ? 10.14
      : style === 'pickup'
        ? 7.08
        : style === 'van'
          ? 6.94
          : style === 'suv'
            ? 6.7
            : style === 'coupe'
              ? 6.4
              : 6.55;
  const grilleY = style === 'shuttle' ? 2.25 : style === 'sedan' || style === 'coupe' ? 1.54 : 2.02;
  const bar = new THREE.BoxGeometry(0.18, 0.16, style === 'shuttle' ? 4.2 : style === 'sedan' || style === 'coupe' ? 2.55 : 3.2);
  bar.translate(grilleX, grilleY, 0);
  parts.push(bar);
  const rx =
    style === 'shuttle'
      ? -10.05
      : style === 'pickup'
        ? -7.28
        : style === 'van'
          ? -7.08
          : style === 'suv'
            ? -6.72
            : style === 'coupe'
              ? -6.32
              : -6.48;
  const rStrip = new THREE.BoxGeometry(0.16, 0.16, style === 'shuttle' ? 4.4 : 3.2);
  rStrip.translate(rx, 1.18, 0);
  parts.push(rStrip);
  const hy = style === 'shuttle' ? 3.2 : style === 'sedan' || style === 'coupe' ? 2.25 : 2.7;
  const wHalf =
    style === 'shuttle' ? 2.85 : style === 'pickup' ? 2.52 : style === 'van' ? 2.48 : style === 'suv' ? 2.42 : 2.32;
  for (const s of [-1, 1]) {
    const h1 = new THREE.BoxGeometry(0.55, 0.1, 0.14);
    h1.translate(0.5, hy, s * (wHalf + 0.08));
    parts.push(h1);
    if (style !== 'pickup' && style !== 'coupe') {
      const h2 = new THREE.BoxGeometry(0.55, 0.1, 0.14);
      h2.translate(-2.0, hy, s * (wHalf + 0.08));
      parts.push(h2);
    }
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
}

let cachedAssets: VehicleAssets | null = null;

function getVehicleAssets(): VehicleAssets {
  if (cachedAssets) return cachedAssets;

  const styles: VehicleStyle[] = ['sedan', 'coupe', 'suv', 'pickup', 'van', 'shuttle'];
  const widths: Record<VehicleStyle, number> = {
    sedan: 4.55,
    coupe: 4.48,
    suv: 4.78,
    pickup: 4.98,
    van: 4.88,
    shuttle: 5.65,
  };

  const bodyGeos = {} as Record<VehicleStyle, THREE.BufferGeometry>;
  const glassGeos = {} as Record<VehicleStyle, THREE.BufferGeometry>;
  const trimGeos = {} as Record<VehicleStyle, THREE.BufferGeometry>;
  const headlightGeos = {} as Record<VehicleStyle, THREE.BufferGeometry>;
  const taillightGeos = {} as Record<VehicleStyle, THREE.BufferGeometry>;
  const chromeGeos = {} as Record<VehicleStyle, THREE.BufferGeometry>;
  const beamGeos = {} as Record<VehicleStyle, THREE.BufferGeometry>;
  const shadowGeos = {} as Record<VehicleStyle, THREE.BufferGeometry>;

  const wheelPositions: Record<VehicleStyle, [number, number, number][]> = {
    sedan: [
      [3.95, 0.96, 2.25], [3.95, 0.96, -2.25],
      [-3.85, 0.96, 2.25], [-3.85, 0.96, -2.25],
    ],
    coupe: [
      [3.85, 0.94, 2.22], [3.85, 0.94, -2.22],
      [-3.65, 0.94, 2.22], [-3.65, 0.94, -2.22],
    ],
    suv: [
      [4.05, 1.08, 2.38], [4.05, 1.08, -2.38],
      [-4.1, 1.08, 2.38], [-4.1, 1.08, -2.38],
    ],
    pickup: [
      [4.55, 1.12, 2.48], [4.55, 1.12, -2.48],
      [-4.55, 1.12, 2.48], [-4.55, 1.12, -2.48],
    ],
    van: [
      [4.2, 1.0, 2.42], [4.2, 1.0, -2.42],
      [-4.2, 1.0, 2.42], [-4.2, 1.0, -2.42],
    ],
    shuttle: [
      [5.9, 1.24, 2.74], [5.9, 1.24, -2.74],
      [-5.6, 1.24, 2.74], [-5.6, 1.24, -2.74],
    ],
  };

  const wheelGeo = new THREE.CylinderGeometry(1.0, 1.0, 0.72, 12);
  wheelGeo.rotateX(Math.PI / 2);
  wheelGeo.computeVertexNormals();

  const rimGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.78, 10);
  rimGeo.rotateX(Math.PI / 2);
  rimGeo.computeVertexNormals();

  const tiresGeos = {} as Record<VehicleStyle, THREE.BufferGeometry>;
  const rimsGeos = {} as Record<VehicleStyle, THREE.BufferGeometry>;

  for (const st of styles) {
    const w = widths[st];
    bodyGeos[st] = createExtrudedCentered(createBodyProfile(st), w, 0.28, 0.16, 2);
    glassGeos[st] = createExtrudedCentered(createGlassProfile(st), w + 0.08, 0.08, 0.04, 1);
    trimGeos[st] = buildTrimGeo(st, wheelPositions[st]);
    chromeGeos[st] = buildChromeGeo(st);

    const wScale =
      st === 'shuttle' ? 1.26 : st === 'pickup' ? 1.12 : st === 'suv' ? 1.08 : st === 'van' ? 1.0 : 0.96;
    const tParts = wheelPositions[st].map(([wx, wy, wz]) => {
      const g = wheelGeo.clone();
      g.scale(wScale, wScale, 1);
      g.translate(wx, wy, wz);
      return g;
    });
    const rParts = wheelPositions[st].map(([wx, wy, wz]) => {
      const g = rimGeo.clone();
      g.scale(wScale, wScale, 1);
      g.translate(wx, wy, wz);
      return g;
    });
    tiresGeos[st] = mergeGeometries(tParts)!;
    rimsGeos[st] = mergeGeometries(rParts)!;
    tParts.forEach((g) => g.dispose());
    rParts.forEach((g) => g.dispose());

    const hx =
      st === 'shuttle'
        ? 10.02
        : st === 'pickup'
          ? 6.98
          : st === 'van'
            ? 6.84
            : st === 'suv'
              ? 6.58
              : st === 'coupe'
                ? 6.28
                : 6.42;
    const hy = st === 'shuttle' ? 2.15 : st === 'sedan' || st === 'coupe' ? 1.72 : 2.18;
    const hz = st === 'shuttle' ? 2.15 : st === 'sedan' || st === 'coupe' ? 1.72 : 1.92;
    headlightGeos[st] = makePairLights(hx, hy, hz, 0.36, 0.42, 0.92);

    const tx =
      st === 'shuttle'
        ? -10.02
        : st === 'pickup'
          ? -7.24
          : st === 'van'
            ? -7.06
            : st === 'suv'
              ? -6.7
              : st === 'coupe'
                ? -6.28
                : -6.46;
    const ty = st === 'shuttle' ? 2.45 : st === 'sedan' || styleY(st) ? 1.92 : 2.38;
    taillightGeos[st] = makePairLights(tx, ty, hz, 0.34, 0.48, 0.98);

    const beamGeo = new THREE.PlaneGeometry(24, 10.5);
    beamGeo.rotateX(-Math.PI / 2);
    beamGeo.translate(hx + 12.2, 0.14, 0);
    beamGeos[st] = beamGeo;

    const sLen =
      st === 'shuttle'
        ? 22.5
        : st === 'pickup'
          ? 16.5
          : st === 'van'
            ? 16.2
            : st === 'suv'
              ? 15.6
              : 15.0;
    const sg = new THREE.PlaneGeometry(sLen, w * 1.48);
    sg.rotateX(-Math.PI / 2);
    sg.translate(0, 0.05, 0);
    shadowGeos[st] = sg;
  }

  function styleY(s: VehicleStyle) {
    return s === 'coupe';
  }

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f1a28,
    roughness: 0.08,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.35,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.92,
    metalness: 0.02,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x22262c,
    roughness: 0.78,
    metalness: 0.14,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd2da,
    roughness: 0.24,
    metalness: 0.88,
    envMapIntensity: 1.2,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    roughness: 0.16,
    metalness: 0.94,
    envMapIntensity: 1.35,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    map: createSoftShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });

  const shuttlePaintMat = new THREE.MeshPhysicalMaterial({
    color: 0x142238, // Indians Navy / Downtown Transit crisp livery
    roughness: 0.24,
    metalness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.2,
  });

  const paintMats = REALISTIC_CAR_PALETTE.map(
    (col) =>
      new THREE.MeshPhysicalMaterial({
        color: col,
        roughness: 0.26,
        metalness: 0.56,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.15,
      }),
  );

  cachedAssets = {
    bodyGeos,
    glassGeos,
    trimGeos,
    wheelGeo,
    rimGeo,
    tiresGeos,
    rimsGeos,
    headlightGeos,
    taillightGeos,
    chromeGeos,
    beamGeos,
    wheelPositions,
    shadowGeos,
    glassMat,
    tireMat,
    trimMat,
    rimMat,
    chromeMat,
    shadowMat,
    shuttlePaintMat,
    paintMats,
  };
  return cachedAssets;
}

let cachedBeamMat: THREE.MeshBasicMaterial | null = null;
export function getSharedHeadlightBeamMaterial(): THREE.MeshBasicMaterial {
  if (!cachedBeamMat) {
    cachedBeamMat = new THREE.MeshBasicMaterial({
      map: createHeadlightBeamTexture(),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }
  return cachedBeamMat;
}

/**
 * Builds a single realistic multi-part vehicle facing +X, wheels resting flush at y = 0.
 * Shares cached geometries/materials across all vehicles for zero bloat.
 */
export function buildRealisticCar(
  style: VehicleStyle,
  colorIndex: number,
  headlightMat: THREE.Material,
  taillightMat: THREE.Material,
): THREE.Group {
  const A = getVehicleAssets();
  const g = new THREE.Group();

  const body = new THREE.Mesh(
    A.bodyGeos[style],
    style === 'shuttle' ? A.shuttlePaintMat : A.paintMats[colorIndex % A.paintMats.length],
  );
  g.add(body);

  const glass = new THREE.Mesh(A.glassGeos[style], A.glassMat);
  g.add(glass);

  const trim = new THREE.Mesh(A.trimGeos[style], A.trimMat);
  g.add(trim);

  const chrome = new THREE.Mesh(A.chromeGeos[style], A.chromeMat);
  g.add(chrome);

  const hl = new THREE.Mesh(A.headlightGeos[style], headlightMat);
  g.add(hl);

  const tl = new THREE.Mesh(A.taillightGeos[style], taillightMat);
  g.add(tl);
  g.userData.taillightMesh = tl;

  const beam = new THREE.Mesh(A.beamGeos[style], getSharedHeadlightBeamMaterial());
  beam.visible = false;
  g.add(beam);
  g.userData.headlightBeam = beam;

  const tires = new THREE.Mesh(A.tiresGeos[style], A.tireMat);
  g.add(tires);

  const rims = new THREE.Mesh(A.rimsGeos[style], A.rimMat);
  g.add(rims);

  const shadow = new THREE.Mesh(A.shadowGeos[style], A.shadowMat);
  g.add(shadow);

  return g;
}

/**
 * Builds instanced multi-layer parked cars for surface parking lots.
 */
export function buildInstancedParkedCars(
  coords: [number, number][],
  headlightMat: THREE.Material,
  taillightMat: THREE.Material,
): THREE.Group {
  const A = getVehicleAssets();
  const root = new THREE.Group();
  root.name = 'Realistic_Parked_Cars';

  const styles: VehicleStyle[] = ['sedan', 'coupe', 'suv', 'pickup', 'van'];
  const buckets: Record<VehicleStyle, { x: number; z: number; rotY: number; colorIdx: number }[]> = {
    sedan: [],
    coupe: [],
    suv: [],
    pickup: [],
    van: [],
    shuttle: [],
  };

  coords.forEach(([px, pz], i) => {
    const r = (i * 17 + 5) % 12;
    const style: VehicleStyle =
      r < 4 ? 'sedan' : r < 6 ? 'coupe' : r < 9 ? 'suv' : r < 11 ? 'pickup' : 'van';
    const rotY = ((i * 3) % 2 === 0 ? Math.PI / 2 : -Math.PI / 2) + ((i % 5) - 2) * 0.015;
    buckets[style].push({ x: px, z: pz, rotY, colorIdx: (i * 7 + 3) % REALISTIC_CAR_PALETTE.length });
  });

  const dummy = new THREE.Object3D();
  const wDummy = new THREE.Object3D();
  const colTmp = new THREE.Color();

  const instPaintMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.54,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.15,
  });

  const tireMat = A.tireMat;
  const rimMat = A.rimMat;

  for (const st of styles) {
    const list = buckets[st];
    if (list.length === 0) continue;
    const n = list.length;

    const bodyIM = new THREE.InstancedMesh(A.bodyGeos[st], instPaintMat, n);
    const glassIM = new THREE.InstancedMesh(A.glassGeos[st], A.glassMat, n);
    const trimIM = new THREE.InstancedMesh(A.trimGeos[st], A.trimMat, n);
    const chromeIM = new THREE.InstancedMesh(A.chromeGeos[st], A.chromeMat, n);
    const hlIM = new THREE.InstancedMesh(A.headlightGeos[st], headlightMat, n);
    const tlIM = new THREE.InstancedMesh(A.taillightGeos[st], taillightMat, n);
    const shIM = new THREE.InstancedMesh(A.shadowGeos[st], A.shadowMat, n);
    const tireIM = new THREE.InstancedMesh(A.wheelGeo, tireMat, n * 4);
    const rimIM = new THREE.InstancedMesh(A.rimGeo, rimMat, n * 4);

    const wScale = st === 'pickup' ? 1.12 : st === 'suv' ? 1.08 : st === 'van' ? 1.0 : 0.96;
    const wp = A.wheelPositions[st];

    list.forEach((entry, idx) => {
      dummy.position.set(entry.x, 0.14, entry.z);
      dummy.rotation.set(0, entry.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();

      bodyIM.setMatrixAt(idx, dummy.matrix);
      glassIM.setMatrixAt(idx, dummy.matrix);
      trimIM.setMatrixAt(idx, dummy.matrix);
      chromeIM.setMatrixAt(idx, dummy.matrix);
      hlIM.setMatrixAt(idx, dummy.matrix);
      tlIM.setMatrixAt(idx, dummy.matrix);
      shIM.setMatrixAt(idx, dummy.matrix);

      colTmp.setHex(REALISTIC_CAR_PALETTE[entry.colorIdx]);
      bodyIM.setColorAt(idx, colTmp);

      const cosR = Math.cos(entry.rotY);
      const sinR = Math.sin(entry.rotY);
      for (let w = 0; w < 4; w++) {
        const [wx, wy, wz] = wp[w];
        const rx = wx * cosR + wz * sinR;
        const rz = -wx * sinR + wz * cosR;
        wDummy.position.set(entry.x + rx, 0.14 + wy, entry.z + rz);
        wDummy.rotation.set(0, entry.rotY, 0);
        wDummy.scale.set(wScale, wScale, 1);
        wDummy.updateMatrix();
        tireIM.setMatrixAt(idx * 4 + w, wDummy.matrix);
        rimIM.setMatrixAt(idx * 4 + w, wDummy.matrix);
      }
    });

    for (const im of [bodyIM, glassIM, trimIM, chromeIM, hlIM, tlIM, shIM, tireIM, rimIM]) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    }
  }

  return root;
}
