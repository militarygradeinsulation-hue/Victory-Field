import * as THREE from 'three';

/**
 * Real photo scans (CC0; list in public/assets/scans/CREDITS.md). The drawn textures
 * show first, so the park opens at once. A scan that does not load changes nothing.
 */
export const SCANS = `${import.meta.env.BASE_URL}assets/scans/`;

async function load(file: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = `${SCANS}${file}.webp`;
  await img.decode();
  return img;
}

/** Repaints drawn textures in place, at their own size, so tiled copies change with them. */
export function repaint(textures: Record<string, THREE.CanvasTexture>): void {
  const names = Object.keys(textures);
  Promise.all(names.map(load))
    .then((images) =>
      names.forEach((name, i) => {
        const canvas = textures[name].image as HTMLCanvasElement;
        canvas.getContext('2d')!.drawImage(images[i], 0, 0, canvas.width, canvas.height);
        textures[name].needsUpdate = true;
      }),
    )
    .catch(() => undefined);
}

/** A data scan at its own size, or null. */
export async function loadScan(name: string): Promise<THREE.Texture | null> {
  try {
    const t = new THREE.Texture(await load(name));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
    return t;
  } catch {
    return null;
  }
}

/** Adds real grass blades and infield clay grain, which the full-field texture is too coarse to hold. */
export function addGroundDetail(mat: THREE.MeshStandardMaterial, anisotropy: number): void {
  const flat = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  flat.needsUpdate = true;
  const slot: { value: THREE.Texture } = { value: flat };
  void loadScan('ground').then((t) => {
    if (!t) return;
    t.anisotropy = anisotropy;
    slot.value = t;
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGround = slot;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFeet;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFeet = (modelMatrix * vec4(position, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uGround;\nvarying vec2 vFeet;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec2 nearG = texture2D(uGround, vFeet / 11.0).rg;
        vec2 wideG = texture2D(uGround, mat2(0.82, 0.57, -0.57, 0.82) * vFeet / 47.0).rg;
        float turf = smoothstep(0.0, 0.05, diffuseColor.g - diffuseColor.r);
        diffuseColor.rgb *= mix(nearG.g, nearG.r, turf) * 1.1 + 0.45;
        diffuseColor.rgb *= mix(wideG.g, wideG.r, turf) * 0.6 + 0.7;`,
      );
  };
}
