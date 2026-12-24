import * as THREE from 'three';

interface Burst {
  points: THREE.Points;
  vel: Float32Array;
  age: number;
  life: number;
}

const PALETTE = [0xff4d4d, 0xffd34d, 0x4dd2ff, 0xffffff, 0x9d6bff, 0x5cff8a, 0xff8a3d];

/**
 * Light fireworks: each burst is one Points cloud with additive blending, gravity and drag.
 * Cheap enough for phones (fewer particles in low power), bright enough to bloom on desktop.
 */
export class Fireworks {
  public group = new THREE.Group();
  private bursts: Burst[] = [];
  private queue: { at: number; pos: THREE.Vector3 }[] = [];
  private clock = 0;
  private texture: THREE.Texture;

  constructor(private lowPower: () => boolean) {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.35, 'rgba(255,255,255,0.7)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 32, 32);
    this.texture = new THREE.CanvasTexture(c);
    this.group.renderOrder = 5;
  }

  /** A show of several bursts spread over a couple of seconds above a point. */
  public show(center: THREE.Vector3, count = 6, onBoom?: (delay: number) => void) {
    for (let i = 0; i < count; i++) {
      const at = this.clock + i * (0.28 + Math.random() * 0.25);
      const pos = center.clone().add(new THREE.Vector3((Math.random() - 0.5) * 160, 140 + Math.random() * 90, (Math.random() - 0.5) * 90));
      this.queue.push({ at, pos });
      onBoom?.((at - this.clock) * 1000);
    }
  }

  private spawn(pos: THREE.Vector3) {
    const n = this.lowPower() ? 90 : 220;
    const positions = new Float32Array(n * 3);
    const colors = new Float32Array(n * 3);
    const vel = new Float32Array(n * 3);
    const base = new THREE.Color(PALETTE[Math.floor(Math.random() * PALETTE.length)]);
    const alt = new THREE.Color(PALETTE[Math.floor(Math.random() * PALETTE.length)]);
    const speed = 55 + Math.random() * 30;
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1;
      const th = Math.random() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      const s = speed * (0.75 + Math.random() * 0.25);
      vel[i * 3] = r * Math.cos(th) * s;
      vel[i * 3 + 1] = u * s;
      vel[i * 3 + 2] = r * Math.sin(th) * s;
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;
      const c = i % 3 === 0 ? alt : base;
      colors[i * 3] = c.r * 3;
      colors[i * 3 + 1] = c.g * 3;
      colors[i * 3 + 2] = c.b * 3;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 7,
      map: this.texture,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    this.group.add(points);
    this.bursts.push({ points, vel, age: 0, life: 2.4 });
  }

  public update(dt: number) {
    this.clock += dt;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      if (this.queue[i].at <= this.clock) {
        this.spawn(this.queue[i].pos);
        this.queue.splice(i, 1);
      }
    }
    for (let b = this.bursts.length - 1; b >= 0; b--) {
      const br = this.bursts[b];
      br.age += dt;
      const attr = br.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const drag = Math.pow(0.18, dt);
      for (let i = 0; i < br.vel.length; i += 3) {
        br.vel[i] *= drag;
        br.vel[i + 1] = br.vel[i + 1] * drag - 22 * dt;
        br.vel[i + 2] *= drag;
        arr[i] += br.vel[i] * dt;
        arr[i + 1] += br.vel[i + 1] * dt;
        arr[i + 2] += br.vel[i + 2] * dt;
      }
      attr.needsUpdate = true;
      const m = br.points.material as THREE.PointsMaterial;
      m.opacity = Math.max(0, 1 - br.age / br.life);
      m.size = 7 * (1 - br.age / br.life * 0.5);
      if (br.age >= br.life) {
        this.group.remove(br.points);
        br.points.geometry.dispose();
        m.dispose();
        this.bursts.splice(b, 1);
      }
    }
  }

  public dispose() {
    for (const b of this.bursts) {
      b.points.geometry.dispose();
      (b.points.material as THREE.Material).dispose();
    }
    this.texture.dispose();
  }
}
