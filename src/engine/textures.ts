import * as THREE from 'three';
import { repaint } from './scans';
import { VICTORY_FIELD_WALL } from '../data/parkData';
import type { GameSnapshot } from '../types/stadium';

export interface FieldTextureBundle {
  colorMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export interface BrickTextureBundle {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a real tangent-space normal map from a grayscale height canvas.
 */
function heightCanvasToNormalMap(heightCanvas: HTMLCanvasElement, strength = 2.6, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const oCtx = out.getContext('2d')!;
  const img = oCtx.createImageData(w, h);
  const dst = img.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;
      const i = (y * w + x) * 4;
      dst[i] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  oCtx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(out);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/**
 * Computes an inward-offset polyline parallel to each outfield wall segment
 * so the warning track has a true uniform width around Victory Field's corners.
 */
function insetWallPolygon(pts: [number, number][], insetFt: number): [number, number][] {
  const n = pts.length;
  const normals: [number, number][] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0];
    const dz = pts[i + 1][1] - pts[i][1];
    const len = Math.hypot(dx, dz) || 1;
    // Inward normal pointing toward home plate (0,0)
    let nx = dz / len;
    let nz = -dx / len;
    const mx = (pts[i][0] + pts[i + 1][0]) * 0.5;
    const mz = (pts[i][1] + pts[i + 1][1]) * 0.5;
    if (nx * -mx + nz * -mz < 0) {
      nx = -nx;
      nz = -nz;
    }
    normals.push([nx, nz]);
  }
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    if (i === 0) {
      const [nx, nz] = normals[0];
      out.push([pts[0][0] + nx * insetFt, pts[0][1] + nz * insetFt]);
    } else if (i === n - 1) {
      const [nx, nz] = normals[n - 2];
      out.push([pts[n - 1][0] + nx * insetFt, pts[n - 1][1] + nz * insetFt]);
    } else {
      const [n1x, n1z] = normals[i - 1];
      const [n2x, n2z] = normals[i];
      let bx = n1x + n2x;
      let bz = n1z + n2z;
      const bLen = Math.hypot(bx, bz) || 1;
      bx /= bLen;
      bz /= bLen;
      const dot = Math.max(0.55, bx * n1x + bz * n1z);
      const dist = insetFt / dot;
      out.push([pts[i][0] + bx * dist, pts[i][1] + bz * dist]);
    }
  }
  return out;
}

/**
 * Generates an exact-scale procedural Victory Field turf, checkerboard mowing bands,
 * uniform 15-ft crushed terracotta warning track, regulation 95-ft Indiana red-clay
 * infield skin, keyhole dirt, basepaths, chalk markings, roughness & bump maps.
 */
export function createFieldTextures(maxAnisotropy: number): FieldTextureBundle {
  const bounds = { minX: -275, maxX: 275, minZ: -455, maxZ: 95 };
  const w = 2048;
  const h = 2048;
  const spanX = bounds.maxX - bounds.minX;
  const spanZ = bounds.maxZ - bounds.minZ;

  const toPx = (x: number, z: number): [number, number] => [
    ((x - bounds.minX) / spanX) * w,
    ((z - bounds.minZ) / spanZ) * h,
  ];
  const scalePx = (ft: number) => (ft / spanX) * w;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const mapSize = 1024;
  const rCanvas = document.createElement('canvas');
  rCanvas.width = mapSize;
  rCanvas.height = mapSize;
  const rCtx = rCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = mapSize;
  bCanvas.height = mapSize;
  const bCtx = bCanvas.getContext('2d')!;

  const rng = mulberry32(421996);

  // Full crushed terracotta warning track & foul apron base (matches real Victory Field red-brown cinder)
  ctx.fillStyle = '#974f30';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 16000; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(202,130,90,0.22)' : 'rgba(66,28,14,0.24)';
    ctx.fillRect(rng() * w, rng() * h, 2.6, 2.6);
  }

  // Matte eye-friendly base roughness (0.82–0.92 range; natural turf sheen without harsh glare)
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, mapSize, mapSize);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, mapSize, mapSize);

  // Exact playing-field grass boundary: uniform 15 ft inset from VICTORY_FIELD_WALL,
  // smoothly continuing inside the foul-line side walls down toward the home plate backstop!
  const insetWall = insetWallPolygon(VICTORY_FIELD_WALL, 15);
  const fullGrassPoly: [number, number][] = [
    ...insetWall,
    [232, -196], // RF corner meets flared wall
    [146, -104], // RF line outside bullpen
    [94, -42], // 1B dugout front apron
    [54, 18], // curved behind plate
    [0, 34], // backstop grass edge
    [-54, 18],
    [-94, -42], // 3B dugout front apron
    [-146, -104], // LF line outside bullpen
    [-232, -196], // LF corner meets flared wall
  ];

  const tracePoly = (poly: [number, number][]) => {
    ctx.beginPath();
    poly.forEach(([px, pz], idx) => {
      const [sx, sy] = toPx(px, pz);
      if (idx === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.closePath();
  };

  const [hx, hz] = toPx(0, 0);

  // 1) Continuous Kentucky bluegrass outfield & foul turf with authentic Victory Field checkerboard mow!
  ctx.save();
  tracePoly(fullGrassPoly);
  ctx.clip();

  ctx.fillStyle = '#419843';
  ctx.fillRect(0, 0, w, h);

  // Classic diagonal + cross-cut checkerboard stripes centered on home plate (zero flat patch!)
  ctx.save();
  ctx.translate(hx, hz);
  ctx.rotate(Math.PI / 4);
  const sw = scalePx(18);
  for (let i = -w * 1.6; i < w * 1.6; i += sw) {
    const idx = Math.floor((i + w * 2) / sw);
    ctx.fillStyle = idx % 2 === 0 ? 'rgba(138, 214, 96, 0.34)' : 'rgba(38, 114, 44, 0.22)';
    ctx.fillRect(i, -h * 1.8, sw, h * 3.6);
  }
  ctx.rotate(-Math.PI / 2);
  for (let i = -w * 1.6; i < w * 1.6; i += sw) {
    const idx = Math.floor((i + w * 2) / sw);
    ctx.fillStyle = idx % 2 === 0 ? 'rgba(146, 222, 104, 0.24)' : 'rgba(34, 104, 40, 0.18)';
    ctx.fillRect(i, -h * 1.8, sw, h * 3.6);
  }
  ctx.restore();

  // Micro Kentucky bluegrass blade texture variation
  for (let i = 0; i < 24000; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(155,224,108,0.14)' : 'rgba(30,92,34,0.12)';
    ctx.fillRect(rng() * w, rng() * h, 2.0, 3.2);
  }
  ctx.restore();

  // Subtle matte roughness variation matching mowing bands (no mirror shine!)
  rCtx.save();
  rCtx.translate(mapSize / 2, mapSize / 2);
  rCtx.rotate(Math.PI / 4);
  const rs = (18 / spanX) * mapSize;
  for (let i = -mapSize * 1.5; i < mapSize * 1.5; i += rs) {
    const idx = Math.floor((i + mapSize * 2) / rs);
    rCtx.fillStyle = idx % 2 === 0 ? 'rgba(206,206,206,0.65)' : 'rgba(238,238,238,0.65)';
    rCtx.fillRect(i, -mapSize * 1.5, rs, mapSize * 3);
  }
  rCtx.restore();

  // Gentle turf micro-grain bump map (kept subtle so PBR normals don't darken grass)
  for (let i = 0; i < 24000; i++) {
    const v = Math.round(112 + rng() * 32);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(rng() * mapSize, rng() * mapSize, 2, 2);
  }

  // Crisp mowed edge lip between grass and crushed brick warning track
  ctx.save();
  tracePoly(fullGrassPoly);
  ctx.strokeStyle = 'rgba(28, 76, 30, 0.65)';
  ctx.lineWidth = 5.0;
  ctx.stroke();
  ctx.restore();

  // Optional subtle subtle worn path along dugout front steps
  const drawClayNoise = (cx: number, cy: number, r: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * r;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(220,148,98,0.22)' : 'rgba(98,44,20,0.24)';
      ctx.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2.3, 2.3);
    }
  };

  // 2) Regulation MLB/AAA Infield Dirt Cutout:
  //    Exact 95 ft radius centered at pitcher's rubber (0, -60.5), meeting foul lines
  //    smoothly down to the 13 ft home-plate dirt circle!
  const [mx, mz] = toPx(0, -60.5);
  const [b1x, b1z] = toPx(63.64, -63.64);
  const [b2x, b2z] = toPx(0, -127.28);
  const [b3x, b3z] = toPx(-63.64, -63.64);

  // Tangent intersections where the 95 ft arc meets the extended lines parallel to foul lines (+12 ft outside)
  ctx.save();
  ctx.beginPath();
  ctx.arc(mx, mz, scalePx(95), Math.PI * 0.995, Math.PI * 2.005);
  ctx.lineTo(b1x + scalePx(20), b1z + scalePx(14));
  ctx.lineTo(hx + scalePx(18), hz - scalePx(2));
  ctx.lineTo(hx + scalePx(13), hz + scalePx(13));
  ctx.lineTo(hx - scalePx(13), hz + scalePx(13));
  ctx.lineTo(hx - scalePx(18), hz - scalePx(2));
  ctx.lineTo(b3x - scalePx(20), b3z + scalePx(14));
  ctx.closePath();

  const clayGrad = ctx.createRadialGradient(mx, mz, 24, mx, mz, scalePx(105));
  clayGrad.addColorStop(0, '#ba6d42');
  clayGrad.addColorStop(0.68, '#ac5e36');
  clayGrad.addColorStop(1, '#984e2a');
  ctx.fillStyle = clayGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,48,18,0.68)';
  ctx.lineWidth = 4.2;
  ctx.stroke();
  drawClayNoise(mx, mz, scalePx(95), 5400);
  ctx.restore();

  // Basepaths (90 ft regulation chalk-to-dirt beaten tracks)
  ctx.strokeStyle = 'rgba(136, 68, 34, 0.42)';
  ctx.lineWidth = scalePx(4.8);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(hx, hz);
  ctx.lineTo(b1x, b1z);
  ctx.lineTo(b2x, b2z);
  ctx.lineTo(b3x, b3z);
  ctx.closePath();
  ctx.stroke();

  // 3) Inner Diamond Kentucky Bluegrass Square (with Victory Field crisp horizontal mow stripes!)
  ctx.save();
  ctx.beginPath();
  const shrink = 0.855;
  const dcx = (hx + b1x + b2x + b3x) / 4;
  const dcz = (hz + b1z + b2z + b3z) / 4;
  const diamondCorners: [number, number][] = [
    [hx, hz],
    [b1x, b1z],
    [b2x, b2z],
    [b3x, b3z],
  ];
  diamondCorners.forEach(([px, pz], idx) => {
    const sx = dcx + (px - dcx) * shrink;
    const sy = dcz + (pz - dcz) * shrink;
    if (idx === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  ctx.fillStyle = '#449d46';
  ctx.fill();
  ctx.strokeStyle = 'rgba(28, 76, 30, 0.58)';
  ctx.lineWidth = 3.8;
  ctx.stroke();

  ctx.save();
  ctx.clip();
  const inStripe = scalePx(9.5);
  for (let y = b2z - 4; y < hz + 4; y += inStripe) {
    const idx = Math.floor((y + 400) / inStripe);
    ctx.fillStyle = idx % 2 === 0 ? 'rgba(146,220,104,0.34)' : 'rgba(36,110,40,0.20)';
    ctx.fillRect(b3x - 8, y, b1x - b3x + 16, inStripe);
  }
  ctx.restore();
  ctx.restore();

  // 4) Home plate keyhole dirt circle (exact 13 ft radius), base sliding circles, & pitcher's mound circle (9 ft radius)
  ctx.beginPath();
  ctx.arc(hx, hz, scalePx(13.2), 0, Math.PI * 2);
  ctx.fillStyle = '#b4653c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(18,46,16,0.52)';
  ctx.lineWidth = 2.8;
  ctx.stroke();
  drawClayNoise(hx, hz, scalePx(13), 480);

  // Subtle worn batter's box & catcher's dirt shading
  ctx.fillStyle = 'rgba(92, 42, 20, 0.22)';
  ctx.fillRect(hx - scalePx(5.2), hz - scalePx(3.4), scalePx(3.8), scalePx(6.4));
  ctx.fillRect(hx + scalePx(1.4), hz - scalePx(3.4), scalePx(3.8), scalePx(6.4));

  // Cutout circles at 1B, 2B, 3B (rounded sliding dirt pockets matching Victory Field grounds crew)
  [
    [b1x, b1z],
    [b2x, b2z],
    [b3x, b3z],
  ].forEach(([bx, bz]) => {
    ctx.beginPath();
    ctx.arc(bx, bz, scalePx(7.4), 0, Math.PI * 2);
    ctx.fillStyle = '#b1633a';
    ctx.fill();
    drawClayNoise(bx, bz, scalePx(7), 220);
  });

  // Pitcher's mound 18 ft diameter (r = 9 ft) clay circle + landing wear mark
  ctx.beginPath();
  ctx.arc(mx, mz, scalePx(9.4), 0, Math.PI * 2);
  ctx.fillStyle = '#a45732';
  ctx.fill();
  ctx.strokeStyle = 'rgba(18,46,16,0.48)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Pitcher landing trench wear
  ctx.fillStyle = 'rgba(78, 34, 16, 0.34)';
  ctx.beginPath();
  ctx.ellipse(mx, mz + scalePx(4.8), scalePx(1.4), scalePx(2.8), 0, 0, Math.PI * 2);
  ctx.fill();
  drawClayNoise(mx, mz, scalePx(9), 340);

  // 5) Crisp Chalk Markings (4" foul lines, batter's boxes, catcher's box, 3-ft running lane, coach's boxes)
  const [lfPoleX, lfPoleZ] = toPx(-226.27, -226.27);
  const [rfPoleX, rfPoleZ] = toPx(226.27, -226.27);
  ctx.strokeStyle = '#f8f8f5';
  ctx.lineWidth = Math.max(2.6, scalePx(0.85));
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(hx, hz);
  ctx.lineTo(lfPoleX, lfPoleZ);
  ctx.moveTo(hx, hz);
  ctx.lineTo(rfPoleX, rfPoleZ);
  ctx.stroke();

  // Official 3-foot running lane along 1st base foul line (halfway 45 ft -> 90 ft 1B)
  const [rlStartX, rlStartZ] = toPx(31.82 + 2.12, -31.82 + 2.12);
  const [rlEndX, rlEndZ] = toPx(63.64 + 2.12, -63.64 + 2.12);
  ctx.lineWidth = Math.max(1.8, scalePx(0.45));
  ctx.beginPath();
  ctx.moveTo(rlStartX, rlStartZ);
  ctx.lineTo(rlEndX, rlEndZ);
  ctx.moveTo(rlEndX, rlEndZ);
  ctx.lineTo(b1x, b1z);
  ctx.stroke();

  // Batter's Boxes (4 ft x 6 ft, 6 in from plate edge) & Catcher's Box
  ctx.lineWidth = 2.0;
  ctx.strokeRect(hx - scalePx(5.2), hz - scalePx(3.0), scalePx(4.0), scalePx(6.0));
  ctx.strokeRect(hx + scalePx(1.2), hz - scalePx(3.0), scalePx(4.0), scalePx(6.0));
  ctx.strokeRect(hx - scalePx(1.85), hz + scalePx(1.0), scalePx(3.7), scalePx(7.6));

  // Official 1st & 3rd base Coach's Boxes (10 ft x 20 ft)
  ctx.save();
  ctx.translate(b1x + scalePx(11.5), b1z + scalePx(1.5));
  ctx.rotate(-Math.PI / 4);
  ctx.strokeRect(-scalePx(5), -scalePx(10), scalePx(10), scalePx(20));
  ctx.restore();
  ctx.save();
  ctx.translate(b3x - scalePx(11.5), b3z + scalePx(1.5));
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-scalePx(5), -scalePx(10), scalePx(10), scalePx(20));
  ctx.restore();

  // Official 5-ft On-Deck Circles with Indianapolis Indians Victory Red & Navy logo ring
  [toPx(-36, 10), toPx(36, 10)].forEach(([ox, oz]) => {
    ctx.beginPath();
    ctx.arc(ox, oz, scalePx(2.8), 0, Math.PI * 2);
    ctx.fillStyle = '#142238';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ox, oz, scalePx(2.25), 0, Math.PI * 2);
    ctx.fillStyle = '#b51e2e';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(scalePx(3.2))}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('I', ox, oz + 0.5);
  });

  // Painted grass script behind home plate
  ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
  ctx.font = `700 ${Math.round(scalePx(6.8))}px "Barlow Condensed", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VICTORY FIELD', hx, hz + scalePx(20));

  // Dirt apron spots inside the LF & RF foul territory bullpens
  [
    { x: -166, z: -140, rot: Math.PI / 4 }, // Home LF bullpen
    { x: 166, z: -140, rot: -Math.PI / 4 }, // Visitor RF bullpen
  ].forEach(({ x, z, rot }) => {
    const [bx, bz] = toPx(x, z);
    ctx.save();
    ctx.translate(bx, bz);
    ctx.rotate(rot);
    ctx.fillStyle = '#a45732';
    ctx.fillRect(-scalePx(7.5), -scalePx(37), scalePx(15), scalePx(74));
    ctx.strokeStyle = 'rgba(20,48,18,0.6)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-scalePx(7.5), -scalePx(37), scalePx(15), scalePx(74));
    ctx.restore();
  });

  const colorMap = new THREE.CanvasTexture(canvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = maxAnisotropy;
  colorMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.anisotropy = maxAnisotropy;
  roughnessMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.needsUpdate = true;

  return { colorMap, roughnessMap, bumpMap, bounds };
}

/**
 * Procedural dark forest-green padded vinyl outfield wall panels with crisp vertical seams
 * matching the real Victory Field wall finish (matte, zero plastic glare).
 */
export function createOutfieldWallTexture(maxAnisotropy: number, repeatX = 8): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(9601);

  ctx.fillStyle = '#15422f';
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal foam padding sheen bands
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255,255,255,0.06)');
  grad.addColorStop(0.18, 'rgba(0,0,0,0)');
  grad.addColorStop(0.85, 'rgba(0,0,0,0.08)');
  grad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Vertical foam pad seams (8 panels per tile)
  const panels = 8;
  const pw = w / panels;
  for (let i = 0; i < panels; i++) {
    const shade = (rng() - 0.5) * 10;
    ctx.fillStyle = `rgba(${shade > 0 ? 255 : 0},${shade > 0 ? 255 : 0},${shade > 0 ? 255 : 0},${Math.abs(shade) / 255})`;
    ctx.fillRect(i * pw + 2, 0, pw - 4, h);
    ctx.fillStyle = 'rgba(8,22,16,0.58)';
    ctx.fillRect(i * pw, 0, 3, h);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(i * pw + 3, 0, 2, h);
  }

  // Minor vinyl grain
  for (let i = 0; i < 3600; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(rng() * w, rng() * h, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Full PBR Brick Bundle (albedo + real tangent-space normal map + mortar roughness!).
 */
export function createBrickBundle(maxAnisotropy: number, repeatX = 6, repeatY = 2): BrickTextureBundle {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const hc = document.createElement('canvas');
  hc.width = w;
  hc.height = h;
  const hCtx = hc.getContext('2d')!;

  const rc = document.createElement('canvas');
  rc.width = w;
  rc.height = h;
  const rCtx = rc.getContext('2d')!;

  // Mortar bed (recessed warm-gray mortar, matte rough)
  ctx.fillStyle = '#8b8379';
  ctx.fillRect(0, 0, w, h);
  hCtx.fillStyle = '#363636';
  hCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#ececec';
  rCtx.fillRect(0, 0, w, h);

  const rng = mulberry32(1996);
  const rows = 20;
  const cols = 10;
  const rh = h / rows;
  const cw = w / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cw / 2;
    for (let col = -1; col <= cols; col++) {
      const shade = rng();
      const tone = rng();
      const red = Math.round(108 + shade * 42 + (tone > 0.8 ? 14 : 0));
      const green = Math.round(38 + shade * 20);
      const blue = Math.round(30 + shade * 15);
      const bx = col * cw + offset + 1.5;
      const by = r * rh + 1.5;
      const bw = cw - 3;
      const bh = rh - 3;

      ctx.fillStyle = `rgb(${red},${green},${blue})`;
      ctx.fillRect(bx, by, bw, bh);
      // subtle top edge bevel & bottom weathering
      ctx.fillStyle = 'rgba(255,205,170,0.08)';
      ctx.fillRect(bx, by, bw, 2.5);
      ctx.fillStyle = 'rgba(22,8,6,0.18)';
      ctx.fillRect(bx, by + bh - 2.5, bw, 2.5);
      if (rng() > 0.72) {
        ctx.fillStyle = 'rgba(30,18,14,0.16)';
        ctx.fillRect(bx + rng() * (bw - 6), by + 2, 4 + rng() * 6, bh - 4);
      }

      const hv = Math.round(192 + shade * 48);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(bx, by, bw, bh);

      const rv = Math.round(188 + shade * 42);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(bx, by, bw, bh);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = maxAnisotropy;

  const normalMap = heightCanvasToNormalMap(hc, 2.8, repeatX, repeatY);

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.anisotropy = maxAnisotropy;

  repaint({ brick: map, brick_n: normalMap, brick_a: roughnessMap });
  return { map, normalMap, roughnessMap };
}

export function createBrickTexture(maxAnisotropy: number, repeatX = 6, repeatY = 2): THREE.CanvasTexture {
  return createBrickBundle(maxAnisotropy, repeatX, repeatY).map;
}

/**
 * Concrete texture with expansion joints and subtle aggregate speckle.
 */
export function createConcreteTexture(maxAnisotropy: number, repeatX = 8, repeatY = 8): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.scale(2, 2);
  ctx.fillStyle = '#c8c3b8';
  ctx.fillRect(0, 0, 256, 256);

  const rng = mulberry32(77);
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,252,245,0.16)' : 'rgba(58,54,48,0.15)';
    ctx.fillRect(rng() * 256, rng() * 256, 2, 2);
  }
  ctx.strokeStyle = 'rgba(72,68,62,0.28)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(0, 0, 128, 128);
  ctx.strokeRect(128, 128, 128, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  repaint({ concrete: tex });
  return tex;
}

/**
 * Animated seamless normal map for the White River surface ripples.
 */
export function createWaterNormalMap(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const hc = document.createElement('canvas');
  hc.width = w;
  hc.height = h;
  const ctx = hc.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = (x / w) * Math.PI * 2;
      const v = (y / h) * Math.PI * 2;
      const wave =
        Math.sin(u * 4 + Math.cos(v * 3) * 0.9) * 0.35 +
        Math.cos(v * 6 - u * 2) * 0.35 +
        Math.sin((u + v) * 8) * 0.3;
      const val = Math.round((wave * 0.5 + 0.5) * 255);
      const i = (y * w + x) * 4;
      img.data[i] = val;
      img.data[i + 1] = val;
      img.data[i + 2] = val;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const n = heightCanvasToNormalMap(hc, 2.2, 6, 14);
  n.wrapS = THREE.RepeatWrapping;
  n.wrapT = THREE.RepeatWrapping;
  return n;
}

export function createSignTexture(
  title: string,
  subtitle: string | undefined,
  bgColor: string,
  textColor: string,
  accentColor: string,
  width = 512,
  height = 128,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, width - 12, height - 12);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (subtitle) {
    ctx.font = `700 ${Math.round(height * 0.42)}px "Barlow Condensed", sans-serif`;
    ctx.fillText(title, width / 2, height * 0.4);
    ctx.fillStyle = accentColor;
    ctx.font = `600 ${Math.round(height * 0.22)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(subtitle, width / 2, height * 0.74);
  } else {
    ctx.font = `700 ${Math.round(height * 0.56)}px "Barlow Condensed", sans-serif`;
    ctx.fillText(title, width / 2, height / 2 + 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Realistic architectural skyscraper curtain-wall facade with fine mullions,
 * spandrel bands, vertical sky reflections, daylight glass shading (no polka-dots),
 * mechanical louver penthouse band, ground lobby colonnade, and separate night emissive map.
 */
export function createSkyscraperFacade(
  baseColor: string,
  windowLitColor: string,
  windowDarkColor: string,
  cols: number,
  rows: number,
  seed: number,
  maxAnisotropy = 4,
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const w = 512;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const ec = document.createElement('canvas');
  ec.width = w;
  ec.height = h;
  const eCtx = ec.getContext('2d')!;

  const rc = document.createElement('canvas');
  rc.width = w;
  rc.height = h;
  const rCtx = rc.getContext('2d')!;

  // Base masonry / aluminum mullion frame
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical atmospheric darkening toward street level
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, 'rgba(255,255,255,0.08)');
  baseGrad.addColorStop(0.5, 'rgba(0,0,0,0.0)');
  baseGrad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#c8c8c8'; // satin-matte mullions/stone
  rCtx.fillRect(0, 0, w, h);

  const rng = mulberry32(seed);
  const fineCols = Math.max(cols, 16);
  const fineRows = Math.max(rows, 34);
  const cw = w / fineCols;
  const rh = h / fineRows;

  // Parse windowDarkColor for subtle daylight variation
  const baseTint = new THREE.Color(windowDarkColor);
  const skyReflect = new THREE.Color('#6a92b8').lerp(baseTint, 0.55);

  for (let r = 0; r < fineRows; r++) {
    const isTopMech = r < 2;
    const isMidMech = r === Math.floor(fineRows * 0.52);
    const isLobby = r >= fineRows - 2;
    const heightRatio = 1 - r / fineRows;
    const floorLitBias = rng() > 0.35 ? 0.42 : 0.14;

    if (isTopMech || isMidMech) {
      // Architectural mechanical louver floor
      ctx.fillStyle = 'rgba(14,18,24,0.45)';
      ctx.fillRect(0, r * rh + 2, w, rh - 4);
      for (let ly = 3; ly < rh - 3; ly += 4) {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(0, r * rh + ly, w, 1.5);
      }
      rCtx.fillStyle = '#b8b8b8';
      rCtx.fillRect(0, r * rh, w, rh);
      continue;
    }

    // Crisp horizontal spandrel shadow line between floors
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, r * rh + rh - 2.5, w, 2.5);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, r * rh, w, 1.5);

    for (let col = 0; col < fineCols; col++) {
      const padX = isLobby ? 2.5 : Math.max(1.8, cw * 0.13);
      const padY = isLobby ? 2.0 : Math.max(2.0, rh * 0.24);
      const wx = col * cw + padX;
      const wy = r * rh + padY;
      const ww = cw - padX * 2;
      const wh = rh - padY * 2;

      // Subtle cohesive daylight sky-tinted glass (never bright cartoon squares!)
      const jitter = (rng() - 0.5) * 0.12;
      const paneColor = baseTint.clone().lerp(skyReflect, Math.max(0, Math.min(1, 0.28 + heightRatio * 0.42 + jitter)));
      ctx.fillStyle = `#${paneColor.getHexString()}`;
      ctx.fillRect(wx, wy, ww, wh);

      // Subtle horizontal reflection band inside pane
      const glassGrad = ctx.createLinearGradient(0, wy, 0, wy + wh);
      glassGrad.addColorStop(0, 'rgba(210,232,250,0.18)');
      glassGrad.addColorStop(0.55, 'rgba(255,255,255,0.0)');
      glassGrad.addColorStop(1, 'rgba(8,14,22,0.22)');
      ctx.fillStyle = glassGrad;
      ctx.fillRect(wx, wy, ww, wh);

      // Occasional subtle interior venetian blind lowering
      if (!isLobby && rng() > 0.62) {
        const blindH = wh * (0.25 + rng() * 0.45);
        ctx.fillStyle = 'rgba(220,224,230,0.14)';
        ctx.fillRect(wx, wy, ww, blindH);
      }

      // Smooth satin glass roughness (not glaring mirror white)
      rCtx.fillStyle = '#4f4f4f';
      rCtx.fillRect(wx, wy, ww, wh);

      // Separate night-only emissive map so windows glow warmly ONLY at dusk/night!
      const lit = isLobby ? rng() < 0.78 : rng() < floorLitBias;
      if (lit) {
        eCtx.fillStyle = windowLitColor;
        eCtx.globalAlpha = isLobby ? 0.68 : 0.42 + rng() * 0.52;
        eCtx.fillRect(wx, wy, ww, wh);
        eCtx.globalAlpha = 1;
      }
    }
  }

  // Fine vertical structural mullion ribs every 4 bays
  for (let col = 0; col <= fineCols; col += 4) {
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(col * cw - 1, 0, 2, h);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(ec);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, emissiveMap, roughnessMap };
}

/**
 * Dynamic HD Video Scoreboard with live inning table, pitch count, and Statcast-style exit velocity!
 */
export function createDynamicScoreboard() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const update = (state: GameSnapshot, clockText: string, exitVelo = 0, distFt = 0) => {
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#0a182b');
    bg.addColorStop(0.55, '#07111e');
    bg.addColorStop(1, '#0e1d34');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 512);

    ctx.fillStyle = '#14284b';
    ctx.fillRect(16, 16, 992, 68);
    // Eastern Woodlands geometric diamond ribbon-work trim inspired by Indy's Original Home Team brand refresh
    ctx.fillStyle = '#d4a34b';
    ctx.fillRect(16, 80, 992, 5);
    ctx.fillStyle = '#6ba4d9';
    for (let dx = 28; dx < 996; dx += 32) {
      ctx.beginPath();
      ctx.moveTo(dx, 76);
      ctx.lineTo(dx + 8, 82);
      ctx.lineTo(dx, 88);
      ctx.lineTo(dx - 8, 82);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#f3efe6';
    ctx.font = '700 40px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText("INDY'S ORIGINAL HOME TEAM  •  EST. 1902", 38, 49);

    ctx.textAlign = 'right';
    ctx.font = '600 32px "JetBrains Mono", monospace';
    ctx.fillStyle = '#d4a34b';
    ctx.fillText(clockText, 982, 49);

    // Line score table
    ctx.fillStyle = '#0f2038';
    ctx.fillRect(16, 98, 992, 198);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 98, 992, 198);

    ctx.font = '600 24px "Barlow Condensed", sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left';
    ctx.fillText('TEAM', 40, 128);
    ctx.textAlign = 'center';
    for (let i = 1; i <= 9; i++) {
      ctx.fillText(String(i), 270 + i * 54, 128);
    }
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('R', 835, 128);
    ctx.fillText('H', 895, 128);
    ctx.fillText('E', 955, 128);

    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.moveTo(30, 148);
    ctx.lineTo(988, 148);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '700 40px "Barlow Condensed", sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('MUD HENS', 40, 194);
    ctx.textAlign = 'center';
    ctx.font = '600 32px "JetBrains Mono", monospace';
    for (let i = 1; i <= 9; i++) {
      const val =
        i < state.inning || (i === state.inning && !state.isTop)
          ? i === 2
            ? '1'
            : i === 5
              ? String(Math.max(0, state.awayScore - 1))
              : '0'
          : i === state.inning && state.isTop
            ? '•'
            : '';
      ctx.fillStyle = i === state.inning && state.isTop ? '#fbbf24' : '#e2e8f0';
      ctx.fillText(val, 270 + i * 54, 194);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(state.awayScore), 835, 194);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(String(state.awayScore + 3), 895, 194);
    ctx.fillText('0', 955, 194);

    ctx.textAlign = 'left';
    ctx.font = '700 40px "Barlow Condensed", sans-serif';
    ctx.fillStyle = '#ef4444';
    ctx.fillText('INDIANS', 40, 256);
    ctx.textAlign = 'center';
    ctx.font = '600 32px "JetBrains Mono", monospace';
    for (let i = 1; i <= 9; i++) {
      const val =
        i < state.inning
          ? i === 1
            ? '1'
            : i === 4
              ? String(Math.max(0, state.homeScore - 1))
              : '0'
          : i === state.inning && !state.isTop
            ? '•'
            : '';
      ctx.fillStyle = i === state.inning && !state.isTop ? '#fbbf24' : '#ffffff';
      ctx.fillText(val, 270 + i * 54, 256);
    }
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(String(state.homeScore), 835, 256);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(String(state.homeScore + 5), 895, 256);
    ctx.fillText('0', 955, 256);

    // Count panel
    ctx.fillStyle = '#0e2920';
    ctx.fillRect(16, 314, 490, 108);
    const drawDots = (label: string, count: number, max: number, y: number, activeColor: string) => {
      ctx.textAlign = 'left';
      ctx.font = '700 28px "Barlow Condensed", sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(label, 38, y);
      for (let i = 0; i < max; i++) {
        ctx.beginPath();
        ctx.arc(118 + i * 32, y - 2, 10, 0, Math.PI * 2);
        ctx.fillStyle = i < count ? activeColor : 'rgba(255,255,255,0.12)';
        ctx.fill();
      }
    };
    drawDots('B', state.balls, 3, 344, '#22c55e');
    drawDots('S', state.strikes, 2, 392, '#eab308');

    ctx.textAlign = 'left';
    ctx.font = '700 28px "Barlow Condensed", sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('OUTS', 268, 344);
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.arc(360 + i * 34, 342, 11, 0, Math.PI * 2);
      ctx.fillStyle = i < state.outs ? '#ef4444' : 'rgba(255,255,255,0.12)';
      ctx.fill();
    }
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`${state.isTop ? 'TOP' : 'BOT'} ${state.inning}`, 268, 392);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`PITCH ${state.pitchCount}`, 368, 392);

    // Live Physics Exit Velocity / Distance panel
    ctx.fillStyle = '#182b46';
    ctx.fillRect(522, 314, 486, 108);
    ctx.textAlign = 'center';
    if (exitVelo > 0) {
      ctx.font = '700 36px "Barlow Condensed", sans-serif';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(`${exitVelo.toFixed(1)} MPH   •   ${distFt} FT`, 765, 354);
      ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('LIVE STATCAST TRACKING', 765, 392);
    } else {
      ctx.font = '700 36px "Barlow Condensed", sans-serif';
      ctx.fillStyle = '#f3efe6';
      ctx.fillText("12× CHAMPIONS  •  SINCE 1902", 765, 354);
      ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#d4a34b';
      ctx.fillText('BUSH STADIUM TO VICTORY FIELD', 765, 392);
    }

    ctx.fillStyle = '#b51e2e';
    ctx.fillRect(16, 438, 992, 56);
    ctx.textAlign = 'center';
    ctx.font = '700 29px "Barlow Condensed", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.lastCall.toUpperCase(), 512, 467);

    texture.needsUpdate = true;
  };

  return { texture, update };
}

export function createMenuBoardTexture(standName: string, lines: [string, string][]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#13261f';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#d4a34b';
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = '#b51e2e';
  ctx.fillRect(16, 16, 480, 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 32px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(standName.toUpperCase(), 256, 42);

  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  lines.forEach(([item, price], i) => {
    const y = 96 + i * 38;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText(item, 32, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(price, 480, y);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRadialGlowTexture(innerRgba: string, outerRgba = 'rgba(0,0,0,0)'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(1, outerRgba);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural weathered asphalt road texture with double yellow median,
 * dashed white lane markings, and subtle tire-track shading.
 */
export function createRoadTexture(lanes = 4, repeatAlong = 10): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(46225);

  // Matte weathered Indianapolis asphalt
  ctx.fillStyle = '#333840';
  ctx.fillRect(0, 0, w, h);

  // Subtle aggregate grain
  for (let i = 0; i < 6500; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(rng() * w, rng() * h, 2, 2);
  }

  // Subtle darkened tire wear paths per lane
  const laneH = h / lanes;
  for (let l = 0; l < lanes; l++) {
    const cy = (l + 0.5) * laneH;
    ctx.fillStyle = 'rgba(18,22,28,0.28)';
    ctx.fillRect(0, cy - laneH * 0.22, w, laneH * 0.12);
    ctx.fillRect(0, cy + laneH * 0.1, w, laneH * 0.12);
  }

  // Edge shoulder white lines
  ctx.fillStyle = 'rgba(232,232,226,0.75)';
  ctx.fillRect(0, 8, w, 4);
  ctx.fillRect(0, h - 12, w, 4);

  // Center double yellow median lines
  ctx.fillStyle = '#d4a635';
  ctx.fillRect(0, h / 2 - 6, w, 4);
  ctx.fillRect(0, h / 2 + 2, w, 4);

  // Dashed white lane dividers on each half
  if (lanes >= 4) {
    ctx.fillStyle = 'rgba(238,238,232,0.78)';
    for (let x = 16; x < w; x += 64) {
      ctx.fillRect(x, h * 0.25 - 2, 30, 4);
      ctx.fillRect(x, h * 0.75 - 2, 30, 4);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatAlong, 1);
  return tex;
}

/**
 * Procedural striped game-day asphalt surface parking lot texture.
 */
export function createParkingLotTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(501);

  ctx.fillStyle = '#383d44';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(rng() * w, rng() * h, 2, 2);
  }

  // Painted yellow/white double-bay parking stalls
  ctx.strokeStyle = 'rgba(228,200,112,0.68)';
  ctx.lineWidth = 3;
  [22, 128, 234].forEach((rowY) => {
    ctx.beginPath();
    ctx.moveTo(14, rowY);
    ctx.lineTo(w - 14, rowY);
    ctx.stroke();
  });
  for (let x = 18; x <= w - 18; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 22);
    ctx.lineTo(x, 62);
    ctx.moveTo(x, 90);
    ctx.lineTo(x, 166);
    ctx.moveTo(x, 194);
    ctx.lineTo(x, 234);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Indiana Bedford limestone ashlar masonry texture for State Capitol, Museums,
 * Convention Center, OneAmerica Tower, and Victory Field trim/cornices.
 */
export function createLimestoneTexture(maxAnisotropy: number, repeatX = 4, repeatY = 2): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(317);

  ctx.fillStyle = '#d8d0c0';
  ctx.fillRect(0, 0, w, h);

  const rows = 8;
  const cols = 4;
  const rh = h / rows;
  const cw = w / cols;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : cw / 2;
    for (let col = -1; col <= cols; col++) {
      const v = Math.round(205 + (rng() - 0.5) * 20);
      ctx.fillStyle = `rgb(${v},${v - 7},${v - 20})`;
      ctx.fillRect(col * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);
    }
  }
  for (let i = 0; i < 4500; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,250,240,0.12)' : 'rgba(90,82,68,0.1)';
    ctx.fillRect(rng() * w, rng() * h, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Procedural urban aerial turf/block texture so surrounding ground looks like
 * real Indianapolis parkland & neighborhoods instead of a flat featureless disc.
 */
export function createGroundUrbanTexture(maxAnisotropy: number, repeat = 18): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(46204);

  ctx.fillStyle = '#3b4c39';
  ctx.fillRect(0, 0, w, h);

  // Subtle city block patches & lawns
  for (let y = 0; y < h; y += 64) {
    for (let x = 0; x < w; x += 64) {
      const tone = rng();
      ctx.fillStyle =
        tone > 0.65 ? '#4c5749' : tone > 0.3 ? '#344935' : '#434a45';
      ctx.fillRect(x + 3, y + 3, 58, 58);
      // subtle courtyard / rooftop / alley patches
      if (rng() > 0.55) {
        ctx.fillStyle = 'rgba(130,132,126,0.22)';
        ctx.fillRect(x + 12, y + 12, 40, 40);
      }
      // fine secondary street line
      ctx.fillStyle = 'rgba(42,46,52,0.45)';
      ctx.fillRect(x, y, 64, 4);
      ctx.fillRect(x, y, 4, 64);
    }
  }
  for (let i = 0; i < 6000; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(95,128,82,0.12)' : 'rgba(20,28,22,0.14)';
    ctx.fillRect(rng() * w, rng() * h, 2.5, 2.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

