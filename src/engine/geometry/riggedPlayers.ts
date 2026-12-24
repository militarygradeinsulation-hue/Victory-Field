import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { PlayerRig } from './actors';

/**
 * Swaps the primitive block players for the skinned, animated ballplayer
 * built in Blender (tools/blender/build_player.py). The engine keeps moving
 * and rotating the original PlayerRig groups; this controller rides along
 * inside each group, hides the old meshes and plays motion clips that match
 * what the engine is doing (running, pitching, swinging, crouching).
 */
type Clip = 'idle' | 'run' | 'stance' | 'swing' | 'pitch' | 'crouch' | 'ready' | 'celebrate' | 'throw';

interface Rigged {
  role: string;
  team: string;
  skinIdx: number;
  name: string;
  number: string;
  backTex?: THREE.CanvasTexture;
  chestTex?: THREE.CanvasTexture;
  src: PlayerRig;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  current: THREE.AnimationAction | null;
  base: Clip;
  oneShot: boolean;
  /** per-player variation so no two players move in lockstep */
  tempo: number;
  phase: number;
  /** small eased body offset (pre-pitch load, prep step) on top of the clip */
  nudge: { z: number; goal: number; back: number };
  lastPos: THREE.Vector3;
  speed: number;
  heading: number;
  cooldown: number;
}

const TEAM_COLORS: Record<string, Record<string, number>> = {
  home: { Jersey: 0xf4f4ef, Pants: 0xf0efe9, Socks: 0x142238, Belt: 0x142238, Cap: 0x142238, Shoes: 0x0b0b0e, Trim: 0xb51e2e, Helmet: 0x142238, Gear: 0x142238 },
  away: { Jersey: 0xa9b1bc, Pants: 0xa3abb6, Socks: 0x1d3a8a, Belt: 0x1d3a8a, Cap: 0x1d3a8a, Shoes: 0x0b0b0e, Trim: 0xd4a34b, Helmet: 0x1d3a8a, Gear: 0x1d3a8a },
  ump: { Jersey: 0x1b2230, Pants: 0x4b5563, Socks: 0x111827, Belt: 0x111827, Cap: 0x111827, Shoes: 0x0b0b0e, Trim: 0x1b2230, Helmet: 0x111827, Gear: 0x111827 },
};
const LETTERING: Record<string, { word: string; fill: string; outline: string }> = {
  home: { word: 'INDY', fill: '#142238', outline: '#b51e2e' },
  away: { word: 'COMETS', fill: '#1d3a8a', outline: '#f4f4ef' },
  ump: { word: '', fill: '#e5e7eb', outline: '#111827' },
};
const SKINS = [0x8d5524, 0xc68e65, 0xe8be9e, 0x6b3f1f, 0xf1c27d, 0xa86b45, 0x5a3418, 0xdcae8a];
const HAIRS = [0x0d0a08, 0x2a1b12, 0x4b3221, 0x6e4a2c, 0x1a1a1a, 0xa07a48, 0x3a2416];
/** Fictional roster for name bars and numbers. */
const ROSTER: Record<string, [string, string]> = {
  pitcher: ['CALLOWAY', '34'], catcher: ['NAKAMURA', '8'], firstBase: ['OKONKWO', '22'], secondBase: ['DELGADO', '4'],
  shortstop: ['BRANNIGAN', '12'], thirdBase: ['FONTAINE', '17'], leftField: ['WASHBURN', '28'], centerField: ['REYES-VALE', '5'],
  rightField: ['LINDQVIST', '19'], batter: ['MERCER', '27'], runner1: ['HOLLOWAY', '3'], umpire: ['', '54'],
};
const ROLE_GEAR: Record<string, string[]> = {
  helmet: ['Helmet', 'HelmetFlap', 'HelmetBrim'],
  cap: ['Cap', 'Brim'],
  catcher: ['Mask', 'ChestPro', 'ShinL', 'ShinR'],
  ump: ['Mask', 'ChestPro'],
};

function drawBack(c: CanvasRenderingContext2D, name: string, num: string, team: string) {
  const L = LETTERING[team] ?? LETTERING.home;
  c.clearRect(0, 0, 512, 512);
  c.textAlign = 'center';
  c.lineJoin = 'round';
  if (name) {
    let size = 78;
    c.font = `800 ${size}px "Barlow Condensed", "Arial Narrow", Impact, sans-serif`;
    while (c.measureText(name).width > 440 && size > 40) {
      size -= 4;
      c.font = `800 ${size}px "Barlow Condensed", "Arial Narrow", Impact, sans-serif`;
    }
    c.lineWidth = 10;
    c.strokeStyle = L.outline;
    c.strokeText(name, 256, 110);
    c.fillStyle = L.fill;
    c.fillText(name, 256, 110);
  }
  c.font = '900 300px "Barlow Condensed", Impact, sans-serif';
  c.lineWidth = 18;
  c.strokeStyle = L.outline;
  c.strokeText(num, 256, 430);
  c.fillStyle = L.fill;
  c.fillText(num, 256, 430);
}

function drawChest(c: CanvasRenderingContext2D, team: string, num: string) {
  const L = LETTERING[team] ?? LETTERING.home;
  c.clearRect(0, 0, 512, 256);
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.font = 'italic 800 120px "Barlow Condensed", Impact, sans-serif';
  c.lineWidth = 12;
  c.strokeStyle = L.outline;
  const word = L.word || num;
  c.strokeText(word, 256, 165);
  c.fillStyle = L.fill;
  c.fillText(word, 256, 165);
}

function baseClipFor(role: string): Clip {
  if (role === 'catcher') return 'crouch';
  if (role === 'batter') return 'stance';
  if (role === 'pitcher') return 'idle';
  return 'ready';
}

export class RiggedPlayers {
  private rigs: Rigged[] = [];
  public ready = false;
  private matCache = new Map<string, THREE.MeshStandardMaterial>();
  // requests that arrive before the model has loaded are replayed on attach
  private battingTeam: 'home' | 'away' = 'away';
  private plates = new Map<string, [string, string]>();
  private batterHand: 'R' | 'L' = 'R';

  constructor(private players: Record<string, PlayerRig>, url: string) {
    new GLTFLoader()
      .loadAsync(url)
      .then((gltf) => this.attach(gltf))
      .catch((err) => console.warn('Rigged players unavailable, keeping block players:', err));
  }

  private material(src: THREE.MeshStandardMaterial, team: string, skinIdx: number) {
    const perPerson = src.name === 'Skin' || src.name === 'Hair';
    const key = `${src.name}|${team}|${perPerson ? skinIdx : 0}`;
    let m = this.matCache.get(key);
    if (!m) {
      m = src.clone();
      const c =
        src.name === 'Skin' ? SKINS[skinIdx % SKINS.length] : src.name === 'Hair' ? HAIRS[(skinIdx * 3) % HAIRS.length] : TEAM_COLORS[team]?.[src.name];
      if (c !== undefined) m.color.setHex(c);
      m.envMapIntensity = 0.28;
      if (src.name !== 'Helmet' && src.name !== 'Shoes') {
        m.roughness = Math.max(m.roughness ?? 0.72, 0.82);
        m.metalness = 0;
      }
      this.matCache.set(key, m);
    }
    return m;
  }

  private attach(gltf: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }) {
    let i = 0;
    for (const [role, src] of Object.entries(this.players)) {
      const model = SkeletonUtils.clone(gltf.scene);
      model.name = `rigged_${role}`;
      const withBat = role === 'batter';
      const withGlove = !withBat && src.team !== 'ump' && !role.startsWith('runner');
      const helmet = role === 'batter' || role.startsWith('runner');
      const show = new Set<string>([...(helmet ? ROLE_GEAR.helmet : ROLE_GEAR.cap), ...(role === 'catcher' ? ROLE_GEAR.catcher : src.team === 'ump' ? ROLE_GEAR.ump : [])]);
      const hideAll = new Set<string>([...ROLE_GEAR.helmet, ...ROLE_GEAR.cap, ...ROLE_GEAR.catcher]);
      model.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (o.name === 'Bat') o.visible = withBat;
        if (o.name === 'Glove') o.visible = withGlove;
        if (hideAll.has(o.name)) o.visible = show.has(o.name);
        if (src.team === 'ump' && /Placket|SleeveTrim|SockStripe/.test(o.name)) o.visible = false;
        if (mesh.isMesh) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
        }
      });
      // hide the block figure, keep its transforms for the engine
      src.group.children.forEach((c) => (c.visible = false));
      src.group.add(model);

      const mixer = new THREE.AnimationMixer(model);
      const actions: Record<string, THREE.AnimationAction> = {};
      for (const clip of gltf.animations) {
        const a = mixer.clipAction(clip);
        if (['swing', 'pitch', 'celebrate', 'throw'].includes(clip.name)) {
          a.setLoop(THREE.LoopOnce, 1);
          a.clampWhenFinished = true;
        }
        actions[clip.name] = a;
      }
      const [nm, num] = this.plates.get(role) ?? ROSTER[role] ?? ['', String(10 + i)];
      const team = src.team === 'ump' ? 'ump' : role === 'batter' || role.startsWith('runner') ? this.battingTeam : this.battingTeam === 'home' ? 'away' : 'home';
      const rig: Rigged = {
        role, team, skinIdx: i * 5 + 2, name: nm, number: num,
        src, model, mixer, actions, current: null, base: baseClipFor(role), oneShot: false,
        tempo: 0.9 + ((i * 37) % 21) / 100, phase: (i * 1.7) % 6.28, nudge: { z: 0, goal: 0, back: 0 },
        lastPos: src.group.getWorldPosition(new THREE.Vector3()), speed: 0, heading: 0, cooldown: 0,
      };
      mixer.addEventListener('finished', () => {
        rig.oneShot = false;
        // follow-through settles back into the player's base pose (stance, set, crouch, ready)
        this.fadeTo(rig, rig.base, 0.3);
      });
      this.applyLook(rig);
      this.fadeTo(rig, rig.base, 0);
      if (rig.current) rig.current.time = Math.random() * rig.current.getClip().duration;
      this.rigs.push(rig);
      i += 1;
    }
    this.ready = true;
    this.setBatterHand(this.batterHand);
  }

  /** Uniform colors, skin and hair, and lettering for one player. */
  private applyLook(rig: Rigged) {
    if (!rig.backTex) {
      const back = document.createElement('canvas');
      back.width = back.height = 512;
      const chest = document.createElement('canvas');
      chest.width = 512;
      chest.height = 256;
      rig.backTex = new THREE.CanvasTexture(back);
      rig.chestTex = new THREE.CanvasTexture(chest);
      for (const t of [rig.backTex, rig.chestTex]) {
        t.flipY = false;
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
      }
    }
    drawBack(rig.backTex.image.getContext('2d')!, rig.name, rig.number, rig.team);
    drawChest(rig.chestTex!.image.getContext('2d')!, rig.team, rig.number);
    rig.backTex.needsUpdate = true;
    rig.chestTex!.needsUpdate = true;
    rig.model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (o.name === 'BackPlate' || o.name === 'ChestPlate') {
        mesh.material = new THREE.MeshStandardMaterial({
          map: o.name === 'BackPlate' ? rig.backTex : rig.chestTex,
          transparent: true,
          alphaTest: 0.35,
          roughness: 0.7,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        });
        mesh.castShadow = false;
        return;
      }
      if (!mesh.userData.srcMats) mesh.userData.srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const srcs = mesh.userData.srcMats as THREE.MeshStandardMaterial[];
      const next = srcs.map((m) => this.material(m, rig.team, rig.skinIdx));
      mesh.material = Array.isArray(mesh.material) ? next : next[0];
    });
  }

  /**
   * Which side is batting. In the batting modes you hit for Indianapolis, so the
   * defense wears road gray; in Pitcher's Duel and the ambient game the Indy field.
   */
  /** Unlockable home uniform sets: whites, throwback cream, navy alternate. */
  public setUniformSet(id: string) {
    const sets: Record<string, Record<string, number>> = {
      home: { Jersey: 0xf4f4ef, Pants: 0xf0efe9, Socks: 0x142238, Belt: 0x142238, Cap: 0x142238, Trim: 0xb51e2e, Helmet: 0x142238, Gear: 0x142238 },
      throwback: { Jersey: 0xe9dcc0, Pants: 0xe4d6b8, Socks: 0x1b2a4a, Belt: 0x3a2a1a, Cap: 0x1b2a4a, Trim: 0x1b2a4a, Helmet: 0x1b2a4a, Gear: 0x1b2a4a },
      alt: { Jersey: 0x142238, Pants: 0xf0efe9, Socks: 0x142238, Belt: 0x142238, Cap: 0x142238, Trim: 0xb51e2e, Helmet: 0x142238, Gear: 0x142238 },
    };
    const set = sets[id] ?? sets.home;
    Object.assign(TEAM_COLORS.home, set);
    LETTERING.home.fill = id === 'alt' ? '#f4f4ef' : '#142238';
    for (const r of this.rigs) if (r.team === 'home') this.applyLook(r);
  }

  public setBattingTeam(team: 'home' | 'away') {
    this.battingTeam = team;
    const field = team === 'home' ? 'away' : 'home';
    for (const r of this.rigs) {
      if (r.src.team === 'ump') continue;
      const want = r.role === 'batter' || r.role.startsWith('runner') ? team : field;
      if (r.team !== want) {
        r.team = want;
        this.applyLook(r);
      }
    }
  }

  public setAwayIdentity(word: string, trimHex = 0x1d3a8a, accentHex = 0xf4f4ef) {
    const cleanWord = word.toUpperCase().slice(0, 10) || 'VISITORS';
    const accentCss = `#${accentHex.toString(16).padStart(6, '0')}`;
    const trimCss = `#${trimHex.toString(16).padStart(6, '0')}`;
    LETTERING.away = { word: cleanWord, fill: trimCss, outline: accentCss };
    TEAM_COLORS.away = {
      ...TEAM_COLORS.away,
      Socks: trimHex,
      Belt: trimHex,
      Cap: trimHex,
      Trim: accentHex,
      Helmet: trimHex,
      Gear: trimHex,
    };
    for (const key of Array.from(this.matCache.keys())) {
      if (key.includes('|away|')) this.matCache.delete(key);
    }
    for (const r of this.rigs) {
      if (r.team === 'away') this.applyLook(r);
    }
  }

  /** Puts a name and number on a player's jersey. */
  public setNameplate(role: string, name: string, number: string) {
    const upper = name.toUpperCase();
    this.plates.set(role, [upper, number]);
    const r = this.rigs.find((x) => x.role === role);
    if (!r || (r.name === upper && r.number === number)) return;
    r.name = upper;
    r.number = number;
    this.applyLook(r);
  }

  /** Mirrors the batter for left-handed hitters. */
  public setBatterHand(hand: 'R' | 'L') {
    this.batterHand = hand;
    const r = this.rigs.find((x) => x.role === 'batter');
    if (!r) return;
    r.model.scale.x = hand === 'L' ? -1 : 1;
  }

  /** Debug log of clip changes: lets tests prove a take never swings and one input swings once. */
  public clipLog: { t: number; role: string; clip: string }[] = [];
  private clock = 0;

  private fadeTo(rig: Rigged, name: string, dur: number, startAt = 0) {
    const next = rig.actions[name];
    if (!next || next === rig.current) return;
    this.clipLog.push({ t: Number(this.clock.toFixed(2)), role: rig.role, clip: name });
    if (this.clipLog.length > 400) this.clipLog.splice(0, 100);
    next.reset();
    next.time = startAt;
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.play();
    if (rig.current && dur > 0) rig.current.crossFadeTo(next, dur, false);
    else if (rig.current) rig.current.stop();
    rig.current = next;
  }

  /**
   * Plays a one-shot clip (swing, pitch, celebrate, throw) for a role. Only game events call
   * this: a real swing input or AI swing decision, a pitch release, a catch, a celebration.
   */
  public play(role: string, clip: Clip, startAt = 0) {
    const rig = this.rigs.find((r) => r.role === role);
    if (!rig || !rig.actions[clip]) return;
    rig.oneShot = ['swing', 'pitch', 'celebrate', 'throw'].includes(clip);
    rig.cooldown = 0.6;
    const a = rig.actions[clip];
    if (a === rig.current) {
      this.clipLog.push({ t: Number(this.clock.toFixed(2)), role: rig.role, clip });
      a.reset();
      a.time = startAt;
      a.play();
      return;
    }
    this.fadeTo(rig, clip, 0.08, startAt);
  }

  private tmpPos = new THREE.Vector3();
  /** A check swing: the bat starts forward, stops, and the batter resets into his stance. */
  public checkSwing(role = 'batter') {
    const rig = this.rigs.find((r) => r.role === role);
    if (!rig || !rig.actions.swing) return;
    this.clipLog.push({ t: Number(this.clock.toFixed(2)), role, clip: 'check' });
    const a = rig.actions.swing;
    rig.oneShot = true;
    this.fadeTo(rig, 'swing', 0.06, 0.02);
    a.timeScale = 0.6;
    window.setTimeout(() => {
      a.timeScale = 1;
      rig.oneShot = false;
      this.fadeTo(rig, rig.base, 0.22);
    }, 230);
  }

  /** Small eased body shift on top of the clip: a batter's load (-) or a fielder's prep step (+). */
  public nudge(role: string, dz: number, holdSec = 0.35) {
    const rig = this.rigs.find((r) => r.role === role);
    if (!rig) return;
    rig.nudge.goal = dz;
    rig.nudge.back = holdSec;
  }

  public setBase(role: string, clip: Clip) {
    const rig = this.rigs.find((r) => r.role === role);
    if (!rig) return;
    rig.base = clip;
    if (!rig.oneShot && rig.speed <= 3) this.fadeTo(rig, clip, 0.25);
  }

  public update(dt: number) {
    this.clock += dt;
    if (!this.ready) return;
    const p = this.tmpPos;
    for (const rig of this.rigs) {
      const g = rig.src.group;
      g.getWorldPosition(p);
      const dx = p.x - rig.lastPos.x;
      const dz = p.z - rig.lastPos.z;
      const inst = Math.hypot(dx, dz) / Math.max(dt, 1e-3);
      rig.speed = THREE.MathUtils.damp(rig.speed, inst, 8, dt);
      rig.lastPos.copy(p);
      rig.cooldown = Math.max(0, rig.cooldown - dt);

      // Clips are driven by game events only (see play/checkSwing). The old version also read the
      // hidden block figure's limb angles here; a bat held past the threshold after a swing kept
      // re-triggering the swing clip every 0.6 s, which is the "keeps swinging" bug.
      if (!rig.oneShot) {
        const want: Clip = rig.speed > 3 ? 'run' : rig.base;
        if (rig.current !== rig.actions[want]) this.fadeTo(rig, want, want === 'run' ? 0.18 : 0.3);
        // one run cycle covers about 14.5 ft at timeScale 1, so matching speed keeps feet planted
        if (want === 'run') rig.actions.run.timeScale = THREE.MathUtils.clamp(rig.speed / 22, 0.3, 1.6);
        else if (rig.current) rig.current.timeScale = rig.tempo;
      }
      // eased load / prep step, then settle back
      if (rig.nudge.back > 0) {
        rig.nudge.back -= dt;
        if (rig.nudge.back <= 0) rig.nudge.goal = 0;
      }
      rig.nudge.z = THREE.MathUtils.damp(rig.nudge.z, rig.nudge.goal, 9, dt);
      // idle weight shift: a slow sway that differs per player
      const sway = !rig.oneShot && rig.speed <= 3 ? Math.sin(this.clock * 1.1 * rig.tempo + rig.phase) * 0.018 : 0;
      rig.model.rotation.z = THREE.MathUtils.damp(rig.model.rotation.z, sway, 4, dt);
      rig.model.position.z = rig.nudge.z;

      // Face the direction of travel while running, otherwise the engine's facing.
      if (rig.speed > 4) {
        const worldHeading = Math.atan2(dx, dz);
        const local = worldHeading - g.rotation.y;
        rig.heading = THREE.MathUtils.damp(rig.heading, Math.atan2(Math.sin(local), Math.cos(local)), 10, dt);
      } else {
        rig.heading = THREE.MathUtils.damp(rig.heading, 0, 6, dt);
      }
      rig.model.rotation.y = rig.heading;
      rig.mixer.update(dt);
    }
  }

  public dispose() {
    for (const r of this.rigs) r.mixer.stopAllAction();
    this.rigs = [];
  }
}
