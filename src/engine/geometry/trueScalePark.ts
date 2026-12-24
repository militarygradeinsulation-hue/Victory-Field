import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createBrickBundle, createConcreteTexture, createLimestoneTexture } from '../textures';
import type { SeatSlot } from './stadium';
import {
  TRUE_SCALE_BOARD,
  TRUE_SCALE_LAMPS,
  TRUE_SCALE_PLATES,
  TRUE_SCALE_PLAZA_Y,
  TRUE_SCALE_SEATS,
} from '../../data/trueScalePark';

/**
 * The true-scale Victory Field: stands, concourse, upper deck, club level, canopy, limestone
 * facade and gate, the Landing, patios, light towers, streets and the buildings around the park,
 * from the 1:1000 CAD model (public/models/victory_field.glb, made by tools/cad/export_true_scale.py).
 * The game's own field, wall, poles, players and crowd stay; this replaces the old generated bowl and city.
 */
export interface TrueScaleParkResult {
  group: THREE.Group;
  /** Lamp and glass materials, for the engine's night lighting. */
  lampMats: THREE.MeshStandardMaterial[];
  windowMats: THREE.MeshStandardMaterial[];
  lampCones: THREE.Mesh[];
  /** Resolves once the model is in the scene. */
  ready: Promise<void>;
}

/** Arc center the crowd's wave sweeps around (same as the old bowl). */
const WAVE_CENTER_Z = -32;

/** Fan spots on the model's seat treads and outfield lawn. */
export function trueScaleSeatSlots(): SeatSlot[] {
  const slots: SeatSlot[] = [];
  const s = TRUE_SCALE_SEATS;
  for (let i = 0; i + 3 < s.length; i += 4) {
    const x = s[i];
    const y = s[i + 1];
    const z = s[i + 2];
    slots.push({
      x,
      y,
      z,
      rotY: Math.atan2(-x, -z),
      isLawn: s[i + 3] === 1,
      angle: Math.atan2(x, z - WAVE_CENTER_Z),
    });
  }
  return slots;
}

function insidePlate(x: number, z: number): boolean {
  return TRUE_SCALE_PLATES.some((poly) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, zi] = poly[i];
      const [xj, zj] = poly[j];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  });
}

/**
 * Hides the old generated city wherever the model's plates now stand, and drops the rest of
 * the city to the model's plaza level so streets and ground meet.
 */
export function fitCityAroundPark(city: THREE.Group) {
  city.position.y = TRUE_SCALE_PLAZA_Y - 1.45;
  city.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  city.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    box.setFromObject(mesh);
    if (box.isEmpty()) return;
    box.getSize(size);
    if (Math.max(size.x, size.z) > 1500) return; // the ground that runs to the horizon
    box.getCenter(center);
    if (insidePlate(center.x, center.z)) mesh.visible = false;
  });
}

/** Moves the game's live video board onto the model's board spot, facing home plate. */
export function placeScoreboard(board: THREE.Object3D) {
  const [x0, x1, z0, z1] = TRUE_SCALE_BOARD;
  const x = (x0 + x1) / 2;
  const z = (z0 + z1) / 2;
  board.position.set(x, TRUE_SCALE_PLAZA_Y, z);
  board.rotation.set(0, Math.atan2(-x, -z), 0);
  // the model's board is 50 x 35 ft; the game's screen is 98 x 49 ft
  board.scale.setScalar(0.52);
}

/** Box-projected UVs in feet, so tiled textures keep one scale on every face. */
function boxUv(geo: THREE.BufferGeometry, tile: number) {
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i));
    const ny = Math.abs(nor.getY(i));
    const nz = Math.abs(nor.getZ(i));
    let u: number;
    let v: number;
    if (ny >= nx && ny >= nz) {
      u = pos.getX(i);
      v = pos.getZ(i);
    } else if (nx >= nz) {
      u = pos.getZ(i);
      v = pos.getY(i);
    } else {
      u = pos.getX(i);
      v = pos.getY(i);
    }
    uv[i * 2] = u / tile;
    uv[i * 2 + 1] = v / tile;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

function tiled<T extends THREE.Texture>(t: T): T {
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 1);
  t.needsUpdate = true;
  return t;
}

export function buildTrueScalePark(
  maxAnisotropy: number,
  url: string,
  fieldSurface: THREE.Mesh,
  fieldBounds: { minX: number; maxX: number; minZ: number; maxZ: number },
): TrueScaleParkResult {
  const group = new THREE.Group();
  group.name = 'VictoryField_TrueScale';

  const limeTex = tiled(createLimestoneTexture(maxAnisotropy, 1, 1));
  const concreteTex = tiled(createConcreteTexture(maxAnisotropy, 1, 1));
  const brick = createBrickBundle(maxAnisotropy, 1, 1);
  tiled(brick.map);
  tiled(brick.normalMap);
  tiled(brick.roughnessMap);

  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
  const windowMats: THREE.MeshStandardMaterial[] = [];
  const glass = (color: number, emissive: number) => {
    const m = std({ color, roughness: 0.14, metalness: 0.5, emissive, emissiveIntensity: 0.06 });
    windowMats.push(m);
    return m;
  };
  const lamp = std({ color: 0xfffbeb, emissive: 0xfff4cc, emissiveIntensity: 0.2, roughness: 0.15 });

  // [material, box-UV tile size in ft or 0 for none]
  const looks: Record<string, [THREE.MeshStandardMaterial, number]> = {
    plaza: [std({ color: 0xd2cec5, map: concreteTex, roughness: 0.92 }), 60],
    concrete: [std({ color: 0xbcbab3, map: concreteTex, roughness: 0.9 }), 40],
    asphalt: [std({ color: 0x45484d, roughness: 0.95 }), 0],
    turf: [std({ color: 0x56a342, roughness: 0.92, side: THREE.DoubleSide }), 0],
    plinth: [std({ color: 0x9fa39a, map: concreteTex, roughness: 0.9 }), 30],
    foliage: [std({ color: 0x367437, roughness: 0.92, flatShading: true, side: THREE.DoubleSide }), 0],
    seats: [std({ color: 0x2f6b3a, roughness: 0.62, metalness: 0.08 }), 0],
    riser: [std({ color: 0xa9aaa5, map: concreteTex, roughness: 0.9 }), 20],
    aisle: [std({ color: 0xa9aaa5, roughness: 0.9 }), 0],
    suiteglass: [glass(0x24313a, 0xffe1a8), 0],
    limestone: [std({ color: 0xe6d6b2, map: limeTex, roughness: 0.74, metalness: 0.02 }), 36],
    limestone_dark: [std({ color: 0xcdb489, map: limeTex, roughness: 0.76 }), 36],
    canopy: [std({ color: 0x2f7d78, roughness: 0.45, metalness: 0.4, side: THREE.DoubleSide }), 0],
    roofdeck: [std({ color: 0xf2f0ea, roughness: 0.6, metalness: 0.1 }), 0],
    boardframe: [std({ color: 0x1b1c1f, roughness: 0.6 }), 0],
    umbrella_red: [std({ color: 0xb8402f, roughness: 0.7 }), 0],
    umbrella_teal: [std({ color: 0x3f8f9a, roughness: 0.7 }), 0],
    landing: [std({ color: 0xe07a1f, roughness: 0.66 }), 0],
    pavilion: [std({ color: 0x2f5d3a, roughness: 0.7 }), 0],
    glass: [glass(0x2b5f8e, 0xffe9b8), 0],
    crown: [std({ color: 0xd9dde2, roughness: 0.3, metalness: 0.6 }), 0],
    stone_tan: [std({ color: 0xcdb68a, map: limeTex, roughness: 0.78 }), 40],
    stone_tan_dark: [std({ color: 0xbfa97f, map: limeTex, roughness: 0.8 }), 40],
    brick: [
      std({
        color: 0xc9b8a8,
        map: brick.map,
        normalMap: brick.normalMap,
        roughnessMap: brick.roughnessMap,
        roughness: 0.88,
      }),
      22,
    ],
    hall: [std({ color: 0xc8c6c0, roughness: 0.7, metalness: 0.15 }), 0],
    hall_side: [std({ color: 0xa5543c, roughness: 0.8 }), 0],
    lightsteel: [std({ color: 0xd9d9d9, roughness: 0.4, metalness: 0.6 }), 0],
    lamp: [lamp, 0],
  };

  // Subtle high-altitude beam flares near each lamp bank (stops well above field sightlines)
  const coneCanvas = document.createElement('canvas');
  coneCanvas.width = 16;
  coneCanvas.height = 128;
  const coneCtx = coneCanvas.getContext('2d')!;
  const coneGrad = coneCtx.createLinearGradient(0, 0, 0, 128);
  coneGrad.addColorStop(0.0, 'rgba(255,255,255,0.65)');
  coneGrad.addColorStop(0.35, 'rgba(255,255,255,0.22)');
  coneGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  coneCtx.fillStyle = coneGrad;
  coneCtx.fillRect(0, 0, 16, 128);
  const coneTex = new THREE.CanvasTexture(coneCanvas);
  const lampCones: THREE.Mesh[] = [];
  const aim = new THREE.Vector3(0, 0, -120);
  TRUE_SCALE_LAMPS.forEach(([x, y, z]) => {
    const len = 46;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(16, len, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfff4d6,
        alphaMap: coneTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const from = new THREE.Vector3(x, y, z);
    const dir = aim.clone().sub(from).normalize();
    cone.position.copy(from).addScaledVector(dir, len / 2);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    cone.visible = false;
    lampCones.push(cone);
    group.add(cone);
  });

  const ready = new GLTFLoader()
    .loadAsync(url)
    .then((gltf) => {
      gltf.scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const name = mesh.name || mesh.parent?.name || '';
        if (name === 'surface') {
          // The model's playing surface takes the game's field texture and replaces its flat sheet
          const geo = mesh.geometry.clone();
          const pos = geo.getAttribute('position');
          const uv = new Float32Array(pos.count * 2);
          const spanX = fieldBounds.maxX - fieldBounds.minX;
          const spanZ = fieldBounds.maxZ - fieldBounds.minZ;
          for (let i = 0; i < pos.count; i++) {
            uv[i * 2] = (pos.getX(i) - fieldBounds.minX) / spanX;
            uv[i * 2 + 1] = (fieldBounds.maxZ - pos.getZ(i)) / spanZ;
          }
          const uvAttr = new THREE.BufferAttribute(uv, 2);
          uvAttr.needsUpdate = true;
          geo.setAttribute('uv', uvAttr);
          geo.computeBoundingBox();
          geo.computeBoundingSphere();
          fieldSurface.geometry.dispose();
          fieldSurface.geometry = geo;
          fieldSurface.position.set(0, 0.04, 0);
          (fieldSurface.material as THREE.Material).needsUpdate = true;
          mesh.visible = false;
          return;
        }
        if (name === 'boardframe') {
          mesh.visible = false; // the game's live video board stands here instead
          return;
        }
        const look = looks[name];
        if (!look) return;
        const [mat, tile] = look;
        if (tile > 0) boxUv(mesh.geometry, tile);
        mesh.material = mat;
        mesh.castShadow = name !== 'asphalt' && name !== 'plaza' && name !== 'turf';
        mesh.receiveShadow = true;
      });
      group.add(gltf.scene);
    })
    .catch((err) => {
      console.warn('True-scale park model failed to load', err);
    });

  return { group, lampMats: [lamp], windowMats, lampCones, ready };
}
