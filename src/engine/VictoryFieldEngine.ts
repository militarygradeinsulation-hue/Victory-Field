import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { loadScan, SCANS } from './scans';
import { CAMERA_PRESETS } from '../data/parkData';
import type {
  AimZone,
  CameraFollowPrefs,
  CameraFollowStyle,
  CameraPresetId,
  CutsceneId,
  DifficultyMode,
  GameSnapshot,
  InteractiveHitEvent,
  KidGameState,
  PlayableGameMode,
  WeatherMode,
} from '../types/stadium';
import { DEFAULT_CAMERA_FOLLOW_PREFS } from '../types/stadium';
import { BallparkAudio } from './audio';
import { buildActors, type ActorsBuildResult } from './geometry/actors';
import type { ArticulatedLimbRefs } from './geometry/people';
import { buildField, type FieldBuildResult } from './geometry/field';
import { buildIndianapolisSkyline, type SkylineBuildResult } from './geometry/skyline';
import { buildStadiumBowl, type StadiumBuildResult } from './geometry/stadium';
import {
  buildTrueScalePark,
  fitCityAroundPark,
  placeScoreboard,
  trueScaleSeatSlots,
  type TrueScaleParkResult,
} from './geometry/trueScalePark';
import { buildConcourseVenues, type VenueBuildResult } from './geometry/venues';
import { BaseballPhysics } from './physics';
import { RiggedPlayers } from './geometry/riggedPlayers';
import { FanCrowd } from './geometry/crowdFans';
import { PITCHES, gauss, inZone, type PitchType, type PitcherProfile, type ThrownPitch } from './batting/pitches';
import { choosePitch, learn, newHitterBook, type HitterBook } from './batting/pitcherBrain';
import { aiHitterSwing, callPlay, evaluateSwing, type AiHitter, type Contact, type PlayCall, type SwingInput } from './batting/contact';
import { DUEL_ARSENAL, DUEL_LINEUP, QUICK_PITCHER, type CareerLevel } from '../data/careerData';
import { INDIANAPOLIS_LANDMARKS } from '../data/landmarks';
import { TRUE_SCALE_PLAZA_Y } from '../data/trueScalePark';
import type { HistoricalGame, HistoricalPlayEvent } from '../data/historicalGames';
import { PostFX, type FxLevel } from './postfx';
import { CinematicDirector, CUTSCENES, BROADCAST_CAMS } from './cinematics';
import { Fireworks } from './fireworks';
import { MiniGames, type MiniGameKind, type MiniGameState } from './miniGames';
import type { MusicTrackId } from './audio';

export type GraphicsSetting = 'auto' | 'low' | 'high' | 'ultra';
export type GameEventKind = 'pitch' | 'swing' | 'hit' | 'homerun' | 'throw' | 'catch' | 'run' | 'finished' | 'inning';

export interface EngineCallbacks {
  onGameUpdate: (state: GameSnapshot) => void;
  onInteractiveHit: (hit: InteractiveHitEvent) => void;
  onPresetChanged?: (id: CameraPresetId) => void;
  onKidGameUpdate?: (state: KidGameState) => void;
  onAutoRotateChanged?: (on: boolean) => void;
  onBattingBoost?: (buzzDelta: number, cashBonus: number, reason: string) => void;
  onCommentary?: (text: string, persona?: 'pbp' | 'analyst' | 'hint', priority?: boolean) => void;
  onReplayChanged?: (active: boolean, label?: string) => void;
  onHistoricalUpdate?: (state: {
    active: boolean;
    game: HistoricalGame | null;
    playIndex: number;
    autoPlay: boolean;
    phase: 'idle' | 'playing' | 'cooldown';
  }) => void;
  onRoundFinished?: (entry: {
    mode: PlayableGameMode;
    difficulty: DifficultyMode;
    score: number;
    homeRuns: number;
    hits: number;
  }) => void;
  onHomeRunHit?: () => void;
  onTargetHit?: (combo: number) => void;
  onCutsceneChanged?: (id: CutsceneId | null, label?: string) => void;
  onCareerFinished?: (result: { levelId: string; won: boolean; stars: number; objectives: { label: string; done: boolean }[] }) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
  onMiniGameUpdate?: (state: MiniGameState) => void;
  /** a cutscene started (id + caption) or ended (null) */
  onCutscene?: (id: CutsceneId | null, caption: string | null) => void;
  onGameEvent?: (kind: GameEventKind) => void;
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const _vec3 = new THREE.Vector3();
const _vec3b = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _zenithDay = new THREE.Color(0x2867a8);
const _horizonDay = new THREE.Color(0xbad6eb);
const _zenithSunset = new THREE.Color(0x1f2854);
const _horizonSunset = new THREE.Color(0xe87b48);
const _zenithNight = new THREE.Color(0x060b18);
const _horizonNight = new THREE.Color(0x141f36);
const _sunColorDay = new THREE.Color(0xfff4e0);
const _sunColorSunset = new THREE.Color(0xff9b54);
const _moonColor = new THREE.Color(0x8bb4e8);
const _overcastColor = new THREE.Color(0x6e7b87);
const _stormColor = new THREE.Color(0x262f3b);
const _tmpTop = new THREE.Color();
const _tmpHor = new THREE.Color();
const _fogTop = new THREE.Color(0x9caab6);
const _fogHor = new THREE.Color(0xd2dbe2);
const _snowTop = new THREE.Color(0x9aaec2);
const _snowHor = new THREE.Color(0xcad5e2);
const _cloudWhite = new THREE.Color(0xffffff);
const _cloudSunset = new THREE.Color(0xffbfa0);
const _lightningColor = new THREE.Color(0xcbd5e1);

type PlayPhase = 'idle' | 'windup' | 'pitch' | 'batted' | 'return';

interface ConfettiParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
}


const TARGET_BLITZ_SPOTS: { name: string; x: number; z: number; radius: number }[] = [
  { name: 'Left Field Alley', x: -130, z: -235, radius: 36 },
  { name: 'Deep Left-Center', x: -78, z: -315, radius: 38 },
  { name: 'Dead Center Wall', x: 0, z: -335, radius: 38 },
  { name: 'Right-Center Gap', x: 84, z: -292, radius: 38 },
  { name: 'Right Field Porch', x: 132, z: -232, radius: 36 },
];

export class VictoryFieldEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  /** Phones, tablets, low-memory devices, or a device that already lost its GPU context once. */
  private lowPower = false;
  private lostFallbackTimer: number | null = null;
  private qualitySharp = true;
  private postfx!: PostFX;
  private director!: CinematicDirector;
  private fireworks!: Fireworks;
  private mini!: MiniGames;
  private graphics: GraphicsSetting = 'auto';
  private cutscenesOn = true;
  private wetness = 0;
  private wetMats: { m: THREE.MeshStandardMaterial; r: number; e: number; c: THREE.Color }[] = [];
  private wetScanAt = 0;
  private pendingCutscene: { id: CutsceneId; label: string } | null = null;
  private lastWalkupPa = -1;
  private derbyClock = 0;
  private hrCutPending = false;
  private skill = { batting: 1, pitching: 1, fielding: 1 };
  private blimpOrbit = false;
  private renderer: THREE.WebGLRenderer;
  private qualityMode: 'sharp' | 'fast' = 'sharp';
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private audio = new BallparkAudio();
  private physics!: BaseballPhysics;

  private field!: FieldBuildResult;
  private stadium!: StadiumBuildResult;
  private venues!: VenueBuildResult;
  private skyline!: SkylineBuildResult;
  private airTraffic: { blimp: THREE.Group; heli: THREE.Group; heliRotor: THREE.Object3D; heliBlade2: THREE.Object3D } | null = null;
  private ambientWalkers: Array<{ group: THREE.Group; ax: number; az: number; bx: number; bz: number; t: number; speed: number; dir: 1 | -1 }> = [];
  private park!: TrueScaleParkResult;
  private actors!: ActorsBuildResult;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private skyMat!: THREE.ShaderMaterial;
  private photoClouds = false;
  private starMat!: THREE.PointsMaterial;
  private clouds: THREE.Group[] = [];
  private rainLines!: THREE.LineSegments;
  private snowPoints!: THREE.Points;

  private frameId = 0;
  private disposed = false;
  private contextLost = false;
  private clock = new THREE.Clock();
  private elapsed = 0;

  // Environment state — soft, eye-friendly afternoon start!
  private hourOfDay = 15.25;
  private weather: WeatherMode = 'clear';
  private playSpeed = 1.0;
  private lightningTimer = 6;
  private lightningFlash = 0;

  // Smooth camera transition state
  private activePreset: CameraPresetId = 'aerial';
  private camTransitioning = false;
  private camGoalPos = new THREE.Vector3();
  private camGoalTarget = new THREE.Vector3();
  private camGoalFov = 48;
  private keysPressed = new Set<string>();

  // Raycasting
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private clickables: { mesh: THREE.Object3D; type: InteractiveHitEvent['type']; name: string }[] = [];
  private playerPickables: { mesh: THREE.Object3D; role: string; label: string }[] = [];
  private pointerDownPos = { x: 0, y: 0 };

  // Live baseball state
  private gameState: GameSnapshot = {
    inning: 6,
    isTop: false,
    homeScore: 4,
    awayScore: 3,
    balls: 1,
    strikes: 2,
    outs: 1,
    bases: [true, false, false],
    lastCall: 'Play Ball — Bottom of the 6th at Victory Field',
    pitchCount: 74,
    crowdMood: 'Energized',
  };
  private playPhase: PlayPhase = 'idle';
  private phaseTime = 0;
  private forceNextHit: 'single' | 'homerun' | null = null;
  private ballStart = new THREE.Vector3(0, 5.4, -59);
  private ballEnd = new THREE.Vector3(0, 2.8, 3);
  private ballApex = 6.2;
  private ballFlightDur = 0.55;
  private currentOutcome: 'strike' | 'ball' | 'foul' | 'single' | 'double' | 'homerun' = 'single';
  private trailHistory: THREE.Vector3[] = [];
  private runnerT = 0;
  private lastScoreboardPush = -10;

  // Crowd & Hoot animations
  private waveProgress = -1; // -1 inactive, 0..1 active sweep
  private cheerTimer = 0;
  private rowdieCelebrateTimer = 0;
  private confettiParticles: ConfettiParticle[] = [];
  private confettiActive = false;
  private rainPositions!: Float32Array;
  private snowPositions!: Float32Array;

  // Playable Game State (Home Run Derby & 3-Inning Play Ball Match!)
  private kidGame: KidGameState = {
    active: false,
    mode: 'derby',
    difficulty: 'easy',
    aim: 'cf',
    phase: 'ready',
    score: 0,
    bestScore: 0,
    homeRuns: 0,
    hits: 0,
    streak: 0,
    stars: 0,
    pitchesLeft: 10,
    totalPitches: 10,
    inning: 1,
    totalInnings: 3,
    homeScore: 0,
    awayScore: 0,
    outs: 0,
    strikes: 0,
    balls: 0,
    bases: [false, false, false],
    pitchKind: 'Fastball',
    timingProgress: 0,
    sweetStart: 0.56,
    sweetEnd: 0.96,
    lastBanner: 'Tap PITCH or Space to step up to the plate!',
    lastDistanceFt: 0,
    lastExitVeloMph: 0,
    lastPoints: 0,
    hitTargetBonus: false,
  };
  private kidPitchElapsed = 0;
  private kidPitchDuration = 1.85;
  private kidResultTimer = 0;
  /** acceleration-limited movement for fielders and the batter-runner (no sliding, no snapping) */
  private movers = new Map<string, { vx: number; vz: number }>();
  private runPath: { pts: THREE.Vector3[]; seg: number; speed: number; maxSpeed: number; slid?: boolean; closePlay?: boolean } | null = null;
  private ballReturn: { t: number; from: THREE.Vector3 } | null = null;
  private pitchReleased = false;
  private aiCheckDone = false;
  private ambientSwung = false;
  private ambientSwingOnStrike = false;
  private stepOut = 0;
  private turbo = typeof window !== 'undefined' ? Math.max(1, Math.min(12, Number(new URLSearchParams(window.location.search).get('turbo')) || 1)) : 1;
  private chaserThrew = false;
  private lastCallKind = '';
  private motionSim: { landX: number; landZ: number; carry?: number } | null = null;
  private kidSwung = false;
  private kidSwingTimer = 0;
  private lastKidEmit = 0;
  private followBallCamera = false;
  private kidBonusAwarded = false;
  private strikeZoneGuide!: THREE.LineLoop;
  private targetAttendancePct = 0.29;
  private crowdFillRank: number[] = [];
  private followBallMode = true;
  private followPrefs: CameraFollowPrefs = { ...DEFAULT_CAMERA_FOLLOW_PREFS };
  private userManualHold = false;
  private specBallCamActive = false;
  private opsHeatmapVisible = false;
  private reducedMotion = false;
  private kidPaused = false;
  // At-bat engine: adaptive pitcher AI, location-based contact, Career and Pitcher's Duel
  private atBatPitch: ThrownPitch | null = null;
  private atBatPrev: ThrownPitch | undefined;
  private hitterBook: HitterBook = newHitterBook();
  private atBatPitcher: PitcherProfile = QUICK_PITCHER.easy;
  private careerLevel: CareerLevel | null = null;
  private perks = { contact: 0, power: 0, eye: 0, clutch: 0, command: 0 };
  private duelLineup: AiHitter[] = [];
  private duelIdx = 0;
  private duelAiSwing: { swing: boolean; input?: SwingInput } | null = null;
  private duelSwingDone = false;
  private rigs: RiggedPlayers | null = null;
  private fans!: FanCrowd;
  private lastFanUpdate = 0;
  private trafficLevel = 0.3;
  private historicalGame: HistoricalGame | null = null;
  private historicalIndex = 0;
  private historicalAuto = true;
  private historicalStage: 'idle' | 'playing' | 'cooldown' = 'idle';
  private historicalCooldown = 0;
  private pendingHistoricalPlay: HistoricalPlayEvent | null = null;
  private constructionActive = false;

  // Instant Replay recording buffer (stores last batted ball flight path)
  private activeRecord: THREE.Vector3[] = [];
  private lastReplayPath: THREE.Vector3[] = [];
  private lastReplayLabel = '';
  private replayActive = false;
  private replayElapsed = 0;
  private replayDuration = 3.2;
  private replaySavedPreset: CameraPresetId = 'aerial';
  private replayShot = -1;

  // Target Blitz 3D beacon ring
  private targetRingGroup!: THREE.Group;
  private targetRingSpotIdx = 2;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    try {
      const savedBest = localStorage.getItem('vf-kids-best-score');
      if (savedBest) this.kidGame.bestScore = parseInt(savedBest, 10) || 0;
    } catch {
      // ignore
    }

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    // Acquire a single WebGL context first so blocked/unavailable GPUs fail cleanly
    // without creating disposable probe contexts or emitting Three.js error spam.
    const canvas = document.createElement('canvas');
    let creationBlockedReason = '';
    const onCreationError = (e: Event) => {
      creationBlockedReason = (e as WebGLContextEvent).statusMessage || 'WebGL context blocked';
    };
    canvas.addEventListener('webglcontextcreationerror', onCreationError, { once: true });
    // Phones, tablets, low-memory devices, or a device that already lost its GPU context once
    this.lowPower = (() => {
      try {
        const touch = window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;
        const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
        const lostBefore = window.localStorage?.getItem('vf-gfx-low') === '1';
        return touch || mem <= 4 || lostBefore;
      } catch {
        return false;
      }
    })();
    const baseOpts: WebGLContextAttributes = {
      alpha: false,
      depth: true,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    };
    // MSAA is fixed when the context is made, so low-power devices never ask for it
    const attempts = (
      [
        ['webgl2', { ...baseOpts, antialias: true }],
        ['webgl2', { ...baseOpts, antialias: false }],
        ['webgl', { ...baseOpts, antialias: true }],
        ['webgl', { ...baseOpts, antialias: false }],
      ] as Array<[string, WebGLContextAttributes]>
    ).filter(([, o]) => !(this.lowPower && o.antialias));
    let initialGl: WebGLRenderingContext | null = null;
    let acquiredAntialias = false;
    for (const [kind, opts] of attempts) {
      const ctx = canvas.getContext(kind, opts) as WebGLRenderingContext | null;
      if (ctx) {
        initialGl = ctx;
        acquiredAntialias = Boolean(opts.antialias);
        break;
      }
    }
    canvas.removeEventListener('webglcontextcreationerror', onCreationError);
    if (!initialGl) {
      throw new Error(`WEBGL_UNAVAILABLE: ${creationBlockedReason || 'No WebGL context available'}`);
    }

    this.isSoftwareGl = (() => {
      try {
        const ext = initialGl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : initialGl.RENDERER;
        const gpu = String(initialGl.getParameter(param) ?? '');
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      context: initialGl,
      antialias: acquiredAntialias && !this.isSoftwareGl,
      powerPreference: 'default',
    });

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.88; // Balanced, soft, glare-free exposure
    this.renderer.setPixelRatio(this.pickPixelRatio(w, h, true));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xaecae0, 0.00024);
    this.scene.environmentIntensity = 0.36;

    // Studio procedural environment map for realistic PBR reflections on glass & metal
    this.rebuildEnvironmentMap();

    const startPreset = CAMERA_PRESETS[0];
    this.camGoalFov = this.getResponsiveFov(startPreset.fov, w / h);
    this.camera = new THREE.PerspectiveCamera(this.camGoalFov, w / h, 0.8, 7000);
    this.camera.position.set(...startPreset.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 10;
    this.controls.maxDistance = 1400;
    this.controls.minPolarAngle = Math.PI * 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.478;
    this.controls.maxTargetRadius = 900;
    this.controls.target.set(...startPreset.target);
    this.controls.update();
    this.controls.addEventListener('start', () => {
      this.camTransitioning = false;
      if (this.director?.isCutscene) this.director.skip();
      this.userManualHold = true;
      this.specBallCamActive = false;
      this.followBallCamera = false;
      if (this.controls.autoRotate) {
        this.controls.autoRotate = false;
        this.callbacks.onAutoRotateChanged?.(false);
      }
    });
    this.controls.autoRotateSpeed = 0.7;

    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    this.buildSkyAndLights();
    this.buildWeatherSystems();

    this.postfx = new PostFX(this.renderer, this.scene, this.camera);
    this.director = new CinematicDirector(this.camera, this.controls);
    this.fireworks = new Fireworks(() => this.lowPower);
    this.scene.add(this.fireworks.group);

    this.field = buildField(maxAniso);
    this.stadium = buildStadiumBowl(maxAniso);
    this.venues = buildConcourseVenues(maxAniso);
    this.skyline = buildIndianapolisSkyline(maxAniso);
    // The true-scale park from the CAD model replaces the old generated bowl and nearby city
    this.park = buildTrueScalePark(
      maxAniso,
      `${import.meta.env.BASE_URL}models/victory_field.glb`,
      this.field.fieldSurface,
      this.field.fieldBounds,
    );
    this.stadium.group.children.forEach((c) => {
      if (c !== this.stadium.scoreboardGroup) c.visible = false;
    });
    placeScoreboard(this.stadium.scoreboardGroup);
    this.stadium.scoreboardCrown.visible = false;
    this.stadium.floodlightHeads.length = 0;
    this.stadium.floodlightHeads.push(...this.park.lampMats);
    this.stadium.floodlightCones.length = 0;
    this.stadium.floodlightCones.push(...this.park.lampCones);
    this.stadium.windowMats.push(...this.park.windowMats);
    fitCityAroundPark(this.skyline.group);
    this.actors = buildActors(trueScaleSeatSlots());
    if (typeof window !== 'undefined' && /[?&]debug\b/.test(window.location.search)) (window as unknown as { __vf: unknown }).__vf = this;
    this.fans = new FanCrowd(this.actors.crowd.slots);
    this.actors.group.add(this.fans.group);
    // the old block crowd stays only as an invisible click target
    (this.actors.crowd.bodies.material as THREE.Material).visible = false;
    (this.actors.crowd.heads.material as THREE.Material).visible = false;
    this.rigs = new RiggedPlayers(this.actors.players, `${import.meta.env.BASE_URL}models/ballplayer.glb`);
    this.physics = new BaseballPhysics(this.field.wallPoints);
    this.mini = new MiniGames({
      camera: this.camera,
      controls: this.controls,
      players: this.actors.players as unknown as Record<string, import('./geometry/actors').PlayerRig>,
      ball: this.actors.baseball,
      ballShadow: this.field.ballShadow,
      physics: this.physics,
      audio: this.audio,
      play: (role, clip) => this.rigs?.play(role, clip),
      flyTo: (pos, target, fov, dur) => this.director.flyTo(pos, target, this.getResponsiveFov(fov, this.camera.aspect), dur),
      emit: (st) => this.callbacks.onMiniGameUpdate?.(st),
      event: (k) => this.callbacks.onGameEvent?.(k),
      skill: () => this.skill,
    });
    this.applyGraphics();

    this.scene.add(
      this.skyline.group,
      this.field.group,
      this.stadium.group,
      this.park.group,
      this.venues.group,
      this.actors.group,
    );

    // Ambient city air traffic (blimp + helicopter) for a living skyline.
    const air = new THREE.Group();
    air.name = 'AmbientAirTraffic';
    const blimp = new THREE.Group();
    const blimpMat = new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.45, metalness: 0.05 });
    const blimpAccent = new THREE.MeshStandardMaterial({ color: 0xb51e2e, roughness: 0.5, metalness: 0.1 });
    const blimpBody = new THREE.Mesh(new THREE.SphereGeometry(26, 18, 14), blimpMat);
    blimpBody.scale.set(2.6, 1, 1);
    blimp.add(blimpBody);
    const blimpTail = new THREE.Mesh(new THREE.ConeGeometry(8, 20, 12), blimpMat);
    blimpTail.rotation.z = Math.PI / 2;
    blimpTail.position.set(-58, 0, 0);
    blimp.add(blimpTail);
    const finGeo = new THREE.BoxGeometry(10, 10, 1.2);
    const finTop = new THREE.Mesh(finGeo, blimpAccent); finTop.position.set(-58, 8, 0); blimp.add(finTop);
    const finBot = new THREE.Mesh(finGeo, blimpAccent); finBot.position.set(-58, -8, 0); blimp.add(finBot);
    const finSide = new THREE.Mesh(new THREE.BoxGeometry(10, 1.2, 10), blimpAccent); finSide.position.set(-58, 0, 6); blimp.add(finSide);
    const gondola = new THREE.Mesh(new THREE.BoxGeometry(12, 4, 5), new THREE.MeshStandardMaterial({ color: 0x2a3442, roughness: 0.7 }));
    gondola.position.set(-6, -18, 0);
    blimp.add(gondola);
    const blimpSign = new THREE.Mesh(new THREE.PlaneGeometry(42, 8), new THREE.MeshBasicMaterial({ color: 0x163a5a, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    blimpSign.position.set(8, -2, 26.2);
    blimp.add(blimpSign);
    const blimpSign2 = blimpSign.clone(); blimpSign2.position.set(8, -2, -26.2); blimpSign2.rotation.y = Math.PI; blimp.add(blimpSign2);
    blimp.position.set(-650, 320, -250);
    air.add(blimp);

    const heli = new THREE.Group();
    heli.rotation.order = 'YXZ';
    const heliBodyMat = new THREE.MeshStandardMaterial({ color: 0xe7ebef, roughness: 0.34, metalness: 0.22 });
    const heliStripeMat = new THREE.MeshStandardMaterial({ color: 0xb51e2e, roughness: 0.45, metalness: 0.15 });
    const heliCanopyMat = new THREE.MeshStandardMaterial({ color: 0x16293d, roughness: 0.18, metalness: 0.55 });
    const heliDark = new THREE.MeshStandardMaterial({ color: 0x26303d, roughness: 0.58, metalness: 0.24 });
    // +Z is forward nose!
    const heliCabin = new THREE.Mesh(new THREE.BoxGeometry(8.5, 7.6, 17), heliBodyMat);
    heliCabin.position.set(0, 2.2, 0);
    heli.add(heliCabin);
    const heliAccent = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.5, 16), heliStripeMat);
    heliAccent.position.set(0, 1.4, -0.2);
    heli.add(heliAccent);
    const heliCanopy = new THREE.Mesh(new THREE.SphereGeometry(4.3, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), heliCanopyMat);
    heliCanopy.rotation.x = Math.PI * 0.45;
    heliCanopy.scale.set(0.95, 1.28, 0.9);
    heliCanopy.position.set(0, 1.9, 8.2);
    heli.add(heliCanopy);
    const heliTail = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.1, 22, 8), heliBodyMat);
    heliTail.rotation.x = Math.PI / 2;
    heliTail.position.set(0, 3.6, -18.5);
    heli.add(heliTail);
    const heliFin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.5, 4.2), heliStripeMat);
    heliFin.position.set(0, 6.2, -28);
    heliFin.rotation.x = -0.25;
    heli.add(heliFin);
    const heliSkidGeo = new THREE.BoxGeometry(0.9, 0.8, 21);
    const skidL = new THREE.Mesh(heliSkidGeo, heliDark); skidL.position.set(3.8, -3.5, 1.5); heli.add(skidL);
    const skidR = new THREE.Mesh(heliSkidGeo, heliDark); skidR.position.set(-3.8, -3.5, 1.5); heli.add(skidR);
    [-4, 5].forEach((sz) => {
      [-3.8, 3.8].forEach((sx) => {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 3.4, 6), heliDark);
        strut.position.set(sx, -1.8, sz);
        heli.add(strut);
      });
    });
    const rotorMast = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 4.2, 8), heliDark);
    rotorMast.position.set(0, 7.6, 0);
    heli.add(rotorMast);
    const heliRotor = new THREE.Group();
    heliRotor.position.set(0, 9.8, 0);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(52, 0.25, 2.1), new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5 }));
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.25, 52), new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5 }));
    heliRotor.add(blade1); heliRotor.add(blade2);
    heli.add(heliRotor);
    const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.5, 1.2), heliDark);
    tailRotor.position.set(1.2, 6.4, -29.2);
    heli.add(tailRotor);
    heli.position.set(500, 220, 300);
    air.add(heli);

    this.scene.add(air);
    this.airTraffic = { blimp, heli, heliRotor, heliBlade2: tailRotor };

    // Ambient pedestrians strolling along plazas and concourse walkways (grounded on TRUE_SCALE_PLAZA_Y)
    const walkerColors = [0xdbe4f0, 0xf2c57c, 0x8fb7ff, 0xf28b82, 0xc7f0d8, 0xffffff];
    const walkerPaths: Array<[number, number, number, number]> = [
      [-115, 142, 115, 142], [-85, 160, 145, 160], [185, 130, 315, 130], [-195, 128, -95, 128],
      [95, 110, 95, 195], [-65, 115, -65, 205], [-210, -415, 20, -415], [40, -418, 220, -418],
      [-285, -145, -285, -15], [295, -165, 295, -35], [-165, 200, 55, 200], [135, 195, 295, 195],
      [-20, 108, 120, 108], [260, 95, 365, 95],
    ];
    walkerPaths.forEach((p, i) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.7, 1.6, 4, 8), new THREE.MeshStandardMaterial({ color: walkerColors[i % walkerColors.length], roughness: 0.8 }));
      body.position.y = 1.55;
      g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshStandardMaterial({ color: 0xf1d6c3, roughness: 0.7 }));
      head.position.y = 2.75;
      g.add(head);
      g.position.set(p[0], TRUE_SCALE_PLAZA_Y, p[1]);
      this.scene.add(g);
      this.ambientWalkers.push({ group: g, ax: p[0], az: p[1], bx: p[2], bz: p[3], t: Math.random(), speed: 0.014 + Math.random() * 0.018, dir: Math.random() > 0.5 ? 1 : -1 });
    });

    // Subtle crisp 3D strike-zone frame visible only in batting mode
    const szPts = [
      new THREE.Vector3(-1.35, 1.85, 0.25),
      new THREE.Vector3(1.35, 1.85, 0.25),
      new THREE.Vector3(1.35, 4.35, 0.25),
      new THREE.Vector3(-1.35, 4.35, 0.25),
    ];
    this.strikeZoneGuide = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(szPts),
      new THREE.LineBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.52 }),
    );
    this.strikeZoneGuide.visible = false;
    this.scene.add(this.strikeZoneGuide);

    // 3D Target Blitz glowing outfield ring + vertical sky beacon
    this.targetRingGroup = new THREE.Group();
    const ringTorus = new THREE.Mesh(
      new THREE.TorusGeometry(32, 1.4, 12, 44),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    ringTorus.rotation.x = Math.PI / 2;
    this.targetRingGroup.add(ringTorus);
    const ringDisc = new THREE.Mesh(
      new THREE.CircleGeometry(31, 40),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
    );
    ringDisc.rotation.x = -Math.PI / 2;
    this.targetRingGroup.add(ringDisc);
    const ringBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 16, 48, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }),
    );
    ringBeam.position.y = 24;
    this.targetRingGroup.add(ringBeam);
    this.targetRingGroup.visible = false;
    this.scene.add(this.targetRingGroup);

    // Gather raycast interactive targets (priority: venues/dugouts/Hoot -> players -> seats -> field)
    this.venues.interactiveTargets.forEach((t) => this.clickables.push(t));
    this.field.interactiveTargets.forEach((t) => {
      if (t.type !== 'field') this.clickables.push(t);
    });
    this.clickables.push({
      mesh: this.actors.rowdie.hitbox,
      type: 'rowdie',
      name: 'Hoot the Mascot',
    });

    const roleLabels: Record<string, string> = {
      pitcher: 'Indy Pitcher',
      catcher: 'Indy Catcher',
      firstBase: 'First Baseman',
      secondBase: 'Second Baseman',
      shortstop: 'Shortstop',
      thirdBase: 'Third Baseman',
      leftField: 'Left Fielder',
      centerField: 'Center Fielder',
      rightField: 'Right Fielder',
      batter: 'Batter at the Plate',
      runner1: 'Runner on First',
      runner2: 'Runner on Second',
      runner3: 'Runner on Third',
      umpire: 'Home Plate Umpire',
    };
    const hitboxGeo = new THREE.CylinderGeometry(2.6, 2.6, 8.2, 8);
    const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
    Object.values(this.actors.players).forEach((p) => {
      const hb = new THREE.Mesh(hitboxGeo, hitboxMat);
      hb.position.set(0, 4.1, 0);
      p.group.add(hb);
      this.playerPickables.push({
        mesh: hb,
        role: p.role,
        label: roleLabels[p.role] ?? p.role,
      });
    });

    for (let i = 0; i < 14; i++) {
      this.trailHistory.push(new THREE.Vector3(0, 5.2, -59));
    }
    for (let i = 0; i < 120; i++) {
      this.confettiParticles.push({ x: 0, y: -100, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, life: 0 });
    }

    // Build deterministic organic seat-fill priority (lower bowl fills first, then upper deck & lawn!)
    const nSlots = this.actors.crowd.slots.length;
    const order = this.actors.crowd.slots.map((s, idx) => {
      const distHome = Math.hypot(s.x, s.z);
      const hash = ((Math.sin(idx * 12.9898 + 78.233) * 43758.5453) % 1 + 1) % 1;
      return { idx, score: distHome * 0.52 + s.y * 2.2 + hash * 185 };
    });
    order.sort((a, b) => a.score - b.score);
    this.crowdFillRank = new Array(nSlots);
    order.forEach((item, rank) => {
      this.crowdFillRank[item.idx] = rank / Math.max(1, nSlots);
    });
    this.syncLegacyCrowdSeats();

    this.applyEnvironmentState(true);
    this.updateScoreboardTexture();
    this.bindEvents();

    const gl = this.renderer.getContext();
    if (!this.isSoftwareGl && gl && !gl.isContextLost()) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // Skip pre-compile if context is transiently unavailable
      }
    }

    this.callbacks.onGameUpdate({ ...this.gameState });
    this.tick();
  }

  private rebuildEnvironmentMap() {
    const gl = this.renderer.getContext();
    if (!gl || gl.isContextLost()) return;
    try {
      const prevEnv = this.scene.environment;
      const envScene = new RoomEnvironment();
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(envScene, 0.04).texture;
      pmrem.dispose();
      envScene.dispose();
      prevEnv?.dispose();
    } catch {
      // Ignore if context is lost during env map bake
    }
    // Then reflections from a real stadium: open sky above, grass below
    new HDRLoader().load(`${SCANS}stadium.hdr`, (hdr) => {
      try {
        hdr.mapping = THREE.EquirectangularReflectionMapping;
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        const real = pmrem.fromEquirectangular(hdr).texture;
        pmrem.dispose();
        this.scene.environment?.dispose();
        this.scene.environment = real;
      } catch {
        // Keep the studio reflections
      }
      hdr.dispose();
    }, undefined, () => undefined);
  }

  private buildSkyAndLights() {
    // Procedural Rayleigh-style gradient sky dome
    const skyGeo = new THREE.SphereGeometry(3800, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: _zenithSunset.clone() },
        horizonColor: { value: _horizonSunset.clone() },
        sunDir: { value: new THREE.Vector3(-0.6, 0.2, -0.7).normalize() },
        sunGlowColor: { value: new THREE.Color(0xffb46e) },
        sunGlowStrength: { value: 0.8 },
        cloudMap: { value: null },
        cloudAmount: { value: 0 },
        time: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        uniform vec3 sunGlowColor;
        uniform float sunGlowStrength;
        uniform sampler2D cloudMap;
        uniform float cloudAmount;
        uniform float time;
        varying vec3 vWorldDir;
        void main() {
          float h = clamp(vWorldDir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, topColor, pow(h, 0.58));
          float sunDot = max(dot(normalize(vWorldDir), normalize(sunDir)), 0.0);
          float halo = pow(sunDot, 16.0) * 0.22 * sunGlowStrength;
          float disc = smoothstep(0.997, 0.9994, sunDot) * 0.55 * sunGlowStrength;
          col += sunGlowColor * (halo + disc);
          vec3 dir = normalize(vWorldDir);
          if (cloudAmount > 0.0 && dir.y > 0.0) {
            // Photographed clouds, lit by the sky and sun colors of this hour
            vec2 uv = vec2(atan(dir.z, dir.x) * 0.15915494 + 0.5 + time * 0.0004, asin(dir.y) * 0.63661977);
            vec2 cloud = textureLod(cloudMap, uv, 0.0).rg;
            float day = clamp(dot(horizonColor, vec3(0.6)), 0.0, 1.0);
            vec3 lit = mix(horizonColor * 1.25, mix(vec3(1.0), sunGlowColor, 0.35), day * 0.8);
            vec3 shade = mix(topColor, horizonColor, 0.6);
            col = mix(col, mix(shade, lit, cloud.g) + sunGlowColor * halo * 0.6, cloud.r * smoothstep(0.0, 0.05, dir.y) * cloudAmount);
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(skyGeo, this.skyMat));
    void loadScan('clouds').then((t) => {
      if (!t) return;
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      this.skyMat.uniforms.cloudMap.value = t;
      this.photoClouds = true;
      this.clouds.forEach((cg) => (cg.visible = false)); // the drawn puffs step aside
      this.applyEnvironmentState();
    });

    // Starfield visible after sunset
    const starCount = 650;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.45;
      const r = 3400;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPos[i * 3 + 1] = Math.cos(phi) * r + 100;
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 6, transparent: true, opacity: 0.0, depthWrite: false });
    this.scene.add(new THREE.Points(starGeo, this.starMat));

    // Drifting soft cloud clusters
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.96, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 16; i++) {
      const cg = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(36 + (p % 2) * 18, 1), cloudMat);
        puff.scale.set(1.5, 0.45, 1.1);
        puff.position.set((p - puffs / 2) * 42, (p % 2) * 12, (p % 3 - 1) * 20);
        cg.add(puff);
      }
      cg.position.set(-1400 + i * 195, 580 + (i % 4) * 65, -750 - (i % 5) * 260);
      this.clouds.push(cg);
      this.scene.add(cg);
    }

    // Balanced 3-point stadium lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xc2dcf7, 0x456b3b, 0.68);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4e0, 1.62);
    this.sunLight.position.set(-340, 260, 180);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(this.lowPower ? 1024 : 2048, this.lowPower ? 1024 : 2048);
    this.sunLight.shadow.camera.near = 40;
    this.sunLight.shadow.camera.far = 1400;
    const d = 440;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x9ac6ff, 0.36);
    this.rimLight.position.set(260, 180, -320);
    this.scene.add(this.rimLight);
  }

  private buildWeatherSystems() {
    // High-speed Rain Streaks
    const rainCount = 1600;
    this.rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 900;
      const ry = Math.random() * 280;
      const rz = (Math.random() - 0.5) * 900 - 150;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx - 0.8;
      this.rainPositions[idx + 4] = ry - 11;
      this.rainPositions[idx + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xc8e0ff, transparent: true, opacity: 0.42 }),
    );
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    // Gentle Snowflakes
    const snowCount = 1100;
    this.snowPositions = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 860;
      this.snowPositions[i * 3 + 1] = Math.random() * 260;
      this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 860 - 150;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    this.snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, transparent: true, opacity: 0.85, depthWrite: false }),
    );
    this.snowPoints.visible = false;
    this.scene.add(this.snowPoints);
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private getResponsiveFov(baseFov: number, aspect: number): number {
    if (aspect >= 1) return baseFov;
    return Math.min(72, baseFov + (1 - aspect) * 32);
  }

  private handleResize = () => {
    if (this.disposed || this.contextLost) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    this.camera.aspect = aspect;
    const preset = CAMERA_PRESETS.find((p) => p.id === this.activePreset);
    const baseFov = this.kidGame.active ? 54 : (preset?.fov ?? 48);
    this.camGoalFov = this.getResponsiveFov(baseFov, aspect);
    if (!this.camTransitioning) {
      this.camera.fov = this.camGoalFov;
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.pickPixelRatio(w, h, this.qualitySharp));
    this.renderer.setSize(w, h);
    this.postfx?.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (this.mini?.active) {
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (!e.repeat) this.mini.key(e.code, true);
      return;
    }
    if (this.director?.isCutscene && (e.code === 'Escape' || e.code === 'Enter')) {
      this.skipCutscene();
      return;
    }
    this.keysPressed.add(e.code);
    if (e.code === 'Space') {
      e.preventDefault();
      if (this.kidGame.active) {
        if (this.kidGame.phase === 'pitching') this.swingKidBat();
        else if (this.kidGame.phase === 'ready') this.pitchNextKidBall();
        else if (this.kidGame.phase === 'finished') this.startKidGame(this.kidGame.difficulty, this.kidGame.mode);
      } else {
        this.triggerAction('homerun');
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keysPressed.delete(e.code);
    this.mini?.key(e.code, false);
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent) => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 36) return; // drag, not click

    if (this.director.isCutscene) {
      this.skipCutscene();
      return;
    }
    if (this.mini.active) return;
    // In batting mode, tapping anywhere on the 3D field pitches or swings directly!
    if (this.kidGame.active) {
      if (this.kidGame.phase === 'pitching') this.swingKidBat();
      else if (this.kidGame.phase === 'ready') this.pitchNextKidBall();
      else if (this.kidGame.phase === 'finished') this.startKidGame(this.kidGame.difficulty, this.kidGame.mode);
      return;
    }

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const meshes = this.clickables.map((c) => c.mesh);
    const hits = this.raycaster.intersectObjects(meshes, false);
    if (hits.length > 0) {
      const hitObj = hits[0].object;
      const entry = this.clickables.find((c) => c.mesh === hitObj);
      if (entry) {
        if (entry.type === 'rowdie') {
          this.celebrateWithRowdie();
        }
        this.callbacks.onInteractiveHit({ type: entry.type, name: entry.name });
        return;
      }
    }

    // Check players -> close-up focus camera
    const playerMeshes = this.playerPickables.map((p) => p.mesh);
    const pHits = this.raycaster.intersectObjects(playerMeshes, false);
    if (pHits.length > 0) {
      const picked = this.playerPickables.find((p) => p.mesh === pHits[0].object);
      if (picked) {
        const pRig = this.actors.players[picked.role];
        const pos = pRig.group.position;
        const dirToHome = _vec3.set(-pos.x, 0, -pos.z);
        if (dirToHome.lengthSq() < 1) dirToHome.set(0, 0, 1);
        else dirToHome.normalize();
        this.camGoalPos.set(pos.x + dirToHome.x * 16 + 6, 8.5, pos.z + dirToHome.z * 16 + 6);
        this.camGoalTarget.set(pos.x, 4.2, pos.z);
        this.camGoalFov = this.getResponsiveFov(46, this.camera.aspect);
        this.camTransitioning = true;
        this.controls.autoRotate = false;
        this.callbacks.onInteractiveHit({ type: 'player', name: picked.label });
        return;
      }
    }

    // Check crowd seats -> sit right in that seat looking toward home plate!
    const seatHits = this.raycaster.intersectObjects([this.actors.crowd.bodies, this.actors.crowd.heads], false);
    if (seatHits.length > 0 && seatHits[0].instanceId !== undefined) {
      const slot = this.actors.crowd.slots[seatHits[0].instanceId];
      if (slot) {
        this.camGoalPos.set(slot.x, slot.y + 4.4, slot.z);
        this.camGoalTarget.set(0, 7.5, -55);
        this.camGoalFov = this.getResponsiveFov(56, this.camera.aspect);
        this.camTransitioning = true;
        this.controls.autoRotate = false;
        this.callbacks.onInteractiveHit({ type: 'seat', name: 'Ballpark Seat View' });
        return;
      }
    }

    // Check playing field -> stand on that exact spot!
    const fieldEntry = this.field.interactiveTargets.find((t) => t.type === 'field');
    if (fieldEntry) {
      const fHits = this.raycaster.intersectObject(fieldEntry.mesh, false);
      if (fHits.length > 0) {
        const pt = fHits[0].point;
        const lookZ = pt.z < -90 ? -10 : -140;
        this.camGoalPos.set(pt.x, 6.2, pt.z);
        this.camGoalTarget.set(0, 7.5, lookZ);
        this.camGoalFov = this.getResponsiveFov(54, this.camera.aspect);
        this.camTransitioning = true;
        this.controls.autoRotate = false;
        this.callbacks.onInteractiveHit({ type: 'field', name: 'Standing on the Field' });
      }
    }
  };

  /**
   * Keep the drawing buffer inside what the GPU can hold. A tablet at devicePixelRatio 2 renders
   * ~11M pixels plus shadows, which makes mobile GPUs drop the context (and the app fall back to 2D).
   */
  private pickPixelRatio(w: number, h: number, sharp: boolean) {
    if (this.isSoftwareGl) return 1;
    const dpr = window.devicePixelRatio || 1;
    const budget = this.lowPower ? (sharp ? 2.4e6 : 1.4e6) : sharp ? 8.3e6 : 3.7e6;
    const fit = Math.sqrt(budget / Math.max(1, w * h));
    return Math.max(0.6, Math.min(dpr, this.lowPower ? 1.5 : 2, fit));
  }

  /** After a GPU context loss, run lighter from then on so it does not happen again. */
  private enterLowPower() {
    this.lowPower = true;
    try {
      window.localStorage?.setItem('vf-gfx-low', '1');
    } catch {
      // storage blocked
    }
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    if (this.contextLost) return;
    this.contextLost = true;
    this.enterLowPower();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    // The browser usually gives the context back within a moment; only show the 2D view if it doesn't.
    if (this.lostFallbackTimer !== null) window.clearTimeout(this.lostFallbackTimer);
    this.lostFallbackTimer = window.setTimeout(() => {
      this.lostFallbackTimer = null;
      if (this.contextLost && !this.disposed) this.callbacks.onContextLost?.();
    }, 4000);
  };

  private handleContextRestored = () => {
    if (this.disposed) return;
    this.contextLost = false;
    if (this.lostFallbackTimer !== null) {
      window.clearTimeout(this.lostFallbackTimer);
      this.lostFallbackTimer = null;
    }
    const cw = Math.max(1, this.container.clientWidth);
    const ch = Math.max(1, this.container.clientHeight);
    this.renderer.setPixelRatio(this.pickPixelRatio(cw, ch, true));
    this.renderer.setSize(cw, ch);
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.map?.dispose();
    this.sunLight.shadow.map = null;
    this.rebuildEnvironmentMap();
    this.renderer.shadowMap.needsUpdate = true;
    this.applyGraphics(true);
    this.clock.getDelta();
    this.callbacks.onContextRestored?.();
    this.tick();
  };

  // --- GRAPHICS, CUTSCENES, BROADCAST CAMERAS, MINI-GAMES ---

  /** Auto picks Low on phones/tablets and software GL, High elsewhere. Low power always caps effects. */
  public setGraphicsLevel(level: GraphicsSetting) {
    this.graphics = level;
    this.applyGraphics();
  }

  public getGraphicsInfo(): { setting: GraphicsSetting; effective: FxLevel; lowPower: boolean } {
    return { setting: this.graphics, effective: this.postfx.getLevel(), lowPower: this.lowPower };
  }

  private applyGraphics(force = false) {
    // ?fxforce lets a test browser on software GL render the full chain
    const fxForce = typeof window !== "undefined" && /[?&]fxforce\b/.test(window.location.search);
    const cap: FxLevel = !fxForce && (this.isSoftwareGl || this.lowPower) ? 'low' : 'ultra';
    const want: FxLevel = this.graphics === 'auto' ? (cap === 'low' ? 'low' : 'high') : this.graphics;
    const order: FxLevel[] = ['low', 'high', 'ultra'];
    const eff = order[Math.min(order.indexOf(want), order.indexOf(cap))];
    if (force) this.postfx.dispose();
    if (force) (this.postfx as unknown as { level: string }).level = '';
    this.postfx.setLevel(eff);
    if (!this.isSoftwareGl) {
      const map = eff === 'ultra' ? 4096 : eff === 'high' ? 2048 : 1024;
      if (this.sunLight.shadow.mapSize.x !== map) {
        this.sunLight.shadow.mapSize.set(map, map);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
        this.renderer.shadowMap.needsUpdate = true;
      }
      this.renderer.shadowMap.type = eff === 'low' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    }
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.postfx.setSize(w, h);
  }

  public setCutscenesEnabled(on: boolean) {
    this.cutscenesOn = on;
    if (!on && this.director.isCutscene) this.skipCutscene();
  }

  public isCutscenePlaying() {
    return this.director.isCutscene;
  }

  /**
   * One cutscene system: broadcast sweeps (opening flyover, home run showcase, fireworks finale,
   * sellout sweep) and game-flow scenes (walk-up, home run replay, inning flyby, recap) all play
   * as spline shots through the cinematic director. All are skippable.
   */
  public playCutscene(id: CutsceneId, label = '') {
    if (this.replayActive) this.stopInstantReplay();
    this.camTransitioning = false;
    this.userManualHold = false;
    if (this.controls.autoRotate) {
      this.controls.autoRotate = false;
      this.callbacks.onAutoRotateChanged?.(false);
    }
    const restorePreset: CameraPresetId = this.kidGame.active ? 'homeplate' : this.activePreset;
    const broadcast = id === 'opening_flyover' || id === 'homerun_showcase' || id === 'fireworks_finale' || id === 'sellout_sweep';
    const done = () => {
      this.callbacks.onCutscene?.(null, null);
      this.callbacks.onCutsceneChanged?.(null);
      if (this.kidGame.active) this.returnCameraToPlate();
      else if (broadcast) this.setCameraPreset(restorePreset);
    };
    const caption = (c: string | null) => this.callbacks.onCutscene?.(c === null ? null : id, c);
    let shots: ReturnType<typeof CUTSCENES.intro>;
    if (id === 'opening_flyover') {
      shots = CUTSCENES.keyframes(
        [
          { pos: [-340, 270, 410], tgt: [0, 32, -160], fov: 44 },
          { pos: [120, 110, -290], tgt: [0, 14, -70], fov: 48 },
          { pos: [-22, 26, -135], tgt: [0, 8, 0], fov: 50 },
          { pos: [0, 10, 42], tgt: [0, 14, -220], fov: 52 },
        ],
        6.4,
        label || 'Broadcast opening overflight',
      );
      this.audio.playCutsceneSwoosh();
    } else if (id === 'homerun_showcase') {
      shots = CUTSCENES.keyframes(
        [
          { pos: [8, 12, 26], tgt: [0, 26, -240], fov: 52 },
          { pos: [-45, 78, -220], tgt: [0, 24, -360], fov: 50 },
          { pos: [65, 115, -420], tgt: [0, 16, -90], fov: 46 },
          { pos: [-195, 168, 285], tgt: [5, 58, -280], fov: 46 },
        ],
        5.6,
        label || 'Home run ballpark sweep',
      );
      this.audio.playCutsceneSwoosh();
      this.triggerAction('homerun');
    } else if (id === 'fireworks_finale') {
      shots = CUTSCENES.keyframes(
        [
          { pos: [0, 34, 150], tgt: [0, 115, -340], fov: 54 },
          { pos: [-140, 72, 110], tgt: [20, 130, -340], fov: 52 },
          { pos: [145, 84, 95], tgt: [-25, 125, -350], fov: 50 },
          { pos: [-195, 168, 285], tgt: [5, 58, -280], fov: 46 },
        ],
        7.4,
        label || 'Postgame fireworks finale',
      );
      this.audio.playCutsceneSwoosh();
      this.spawnFireworksShow(9);
      this.cheerTimer = 7.0;
    } else if (id === 'sellout_sweep') {
      shots = CUTSCENES.keyframes(
        [
          { pos: [-335, 74, -520], tgt: [25, 42, -140], fov: 48 },
          { pos: [185, 92, 165], tgt: [0, 18, -120], fov: 48 },
          { pos: [0, 82, 168], tgt: [0, 12, -165], fov: 45 },
          { pos: [-195, 168, 285], tgt: [5, 58, -280], fov: 46 },
        ],
        6.8,
        label || 'Sellout night showcase',
      );
      this.audio.playCutsceneSwoosh();
      this.spawnFireworksShow(6);
      this.waveProgress = 0;
    } else if (id === 'intro') {
      shots = CUTSCENES.intro();
    } else if (id === 'walkup') {
      const b = this.actors.players.batter;
      shots = CUTSCENES.walkup(b ? b.group.position : new THREE.Vector3(-3.6, 0, 0), label || this.playerName);
      this.audio.playWalkupRiff(Math.max(0, this.kidGame.stats?.pa ?? 0));
    } else if (id === 'homerun') {
      const land = this.motionSim ? new THREE.Vector3(this.motionSim.landX, 0, this.motionSim.landZ) : new THREE.Vector3(0, 0, -420);
      shots = CUTSCENES.homerun(() => this.actors.baseball.position, land);
    } else if (id === 'inning') {
      this.stadium.scoreboardGroup.updateWorldMatrix(true, false);
      const sb = new THREE.Vector3();
      this.stadium.scoreboardGroup.getWorldPosition(sb);
      shots = CUTSCENES.inning(sb.add(new THREE.Vector3(0, 30, 0)), label);
      this.audio.playPaChime();
    } else {
      shots = CUTSCENES.recap(label);
    }
    this.director.play(shots, { id, skippable: true, onDone: done, onCaption: caption });
    const first = shots[0]?.caption ?? label;
    this.callbacks.onCutscene?.(id, first);
    this.callbacks.onCutsceneChanged?.(id, first);
  }
  public skipCutscene() {
    this.director.skip();
  }

  private menuLoop = false;
  /** Live flyover behind the title screen; loops until stopped. */
  public startMenuFlyover() {
    this.menuLoop = true;
    const loop = () => {
      if (!this.menuLoop) return;
      this.director.play(CUTSCENES.menu(), { id: 'intro', skippable: false, onDone: (skipped) => !skipped && loop() });
    };
    loop();
  }

  public stopMenuFlyover() {
    if (!this.menuLoop) return;
    this.menuLoop = false;
    this.director.cancel();
    if (this.kidGame.active) this.returnCameraToPlate();
    else if (!this.mini.active) this.setCameraPreset('aerial');
  }

  public setBroadcastCam(id: string) {
    this.blimpOrbit = false;
    this.controls.autoRotate = false;
    if (id === 'follow') {
      this.setFollowBallMode(true);
      return;
    }
    const cam = BROADCAST_CAMS[id];
    if (!cam) {
      this.setCameraPreset(id as CameraPresetId);
      return;
    }
    this.camTransitioning = false;
    this.director.flyTo(cam.pos, cam.target, this.getResponsiveFov(cam.fov, this.camera.aspect), id === 'blimp' ? 3.2 : 1.8, () => {
      if (id === 'blimp' && !this.isSoftwareGl) {
        this.controls.autoRotateSpeed = 0.25;
        this.controls.autoRotate = true;
        this.blimpOrbit = true;
      }
    });
  }

  public setUniformSet(id: string) {
    this.rigs?.setUniformSet(id);
  }

  public setSkillLevels(levels: { batting: number; pitching: number; fielding: number }) {
    this.skill = { ...levels };
  }

  public startMiniGame(kind: MiniGameKind) {
    if (this.kidGame.active) this.exitKidGame();
    this.strikeZoneGuide.visible = kind === 'pitchtarget';
    this.mini.start(kind);
  }

  public stopMiniGame() {
    if (!this.mini.active) return;
    this.mini.stop();
    this.strikeZoneGuide.visible = false;
    this.setCameraPreset('aerial');
  }

  public miniFieldTarget(nx: number, nz: number) {
    this.mini.setFieldTarget(nx, nz);
  }
  public miniDive() {
    this.mini.dive();
  }
  public miniThrow(type: string, meter: number) {
    this.mini.throwTarget(type, meter);
  }
  public miniRunTap() {
    this.mini.runTap();
  }
  public miniRunTurn() {
    this.mini.runTurn();
  }

  public setMusicTrack(track: MusicTrackId) {
    this.audio.setMusicTrack(track);
  }
  public setMusicVolume(v: number) {
    this.audio.setMusicVolume(v);
  }
  public setMusicIntensity(v: number) {
    this.audio.setMusicIntensity(v);
  }

  public playUnlockChime() {
    this.audio.playChime();
  }

  public fireworksShow(count = 6) {
    this.spawnFireworksShow(count);
  }
  /** Derby is timed: two minutes, every homer scores its distance in feet. */
  private updateDerbyClock(dt: number) {
    const kg = this.kidGame;
    if (!kg.active || kg.mode !== 'derby' || kg.paused || kg.phase === 'finished' || kg.timeLeft === undefined) return;
    if (this.director.isCutscene) return;
    this.derbyClock += dt;
    if (this.derbyClock < 0.25) return;
    kg.timeLeft = Math.max(0, kg.timeLeft - this.derbyClock);
    this.derbyClock = 0;
    if (kg.timeLeft <= 0) {
      kg.pitchesLeft = 0;
      if (kg.phase === 'ready') {
        kg.phase = 'result';
        this.kidResultTimer = 0.01;
      }
    }
    if (this.elapsed - this.lastKidEmit > 0.25) {
      this.lastKidEmit = this.elapsed;
      this.callbacks.onKidGameUpdate?.({ ...kg });
    }
  }

  /** Rain darkens and polishes the field and concrete; it dries off slowly after. */
  private updateWetness(dt: number) {
    const goal = this.weather === 'storm' ? 1 : this.weather === 'rain' ? 0.75 : this.weather === 'snow' ? 0.3 : 0;
    const rate = goal > this.wetness ? 0.08 : 0.025;
    const prev = this.wetness;
    this.wetness += THREE.MathUtils.clamp(goal - this.wetness, -rate * dt, rate * dt);
    if (this.elapsed - this.wetScanAt > 6 && this.wetMats.length < 4) {
      this.wetScanAt = this.elapsed;
      const seen = new Set<THREE.Material>();
      const list: typeof this.wetMats = [];
      [this.field.group, this.park.group].forEach((g) =>
        g.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
          if (!m || Array.isArray(m) || seen.has(m) || !(m as THREE.MeshStandardMaterial).isMeshStandardMaterial || m.transparent || m.metalness > 0.5) return;
          seen.add(m);
          list.push({ m, r: m.roughness, e: m.envMapIntensity ?? 1, c: m.color.clone() });
        }),
      );
      if (list.length > this.wetMats.length) this.wetMats = list;
    }
    if (Math.abs(prev - this.wetness) < 1e-4 && this.wetness !== goal) return;
    if (Math.abs(prev - this.wetness) < 1e-4 && prev === goal && this.elapsed > 1) return;
    const w = this.wetness;
    for (const it of this.wetMats) {
      it.m.roughness = it.r * (1 - 0.5 * w);
      it.m.envMapIntensity = it.e * (1 + 0.9 * w);
      it.m.color.copy(it.c).multiplyScalar(1 - 0.2 * w);
    }
  }

  // --- PUBLIC API ---

  public setCameraPreset(id: CameraPresetId) {
    this.userManualHold = false;
    if (id === 'construction') {
      this.focusOnBottleneckTarget('construction');
      return;
    }
    const preset = CAMERA_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    this.activePreset = id;
    this.camGoalPos.set(...preset.position);
    this.camGoalTarget.set(...preset.target);
    this.camGoalFov = this.getResponsiveFov(preset.fov, this.camera.aspect);
    this.camTransitioning = true;
    this.callbacks.onPresetChanged?.(id);
  }

  public focusOnBottleneckTarget(
    kind: 'traffic' | 'parking' | 'construction' | 'concessions' | 'merch' | 'entertainment' | 'weather',
    standName?: string,
  ) {
    this.userManualHold = false;
    const aspect = Math.max(0.35, this.container.clientWidth / Math.max(1, this.container.clientHeight));
    this.controls.autoRotate = false;
    this.callbacks.onAutoRotateChanged?.(false);

    if (kind === 'construction') {
      this.skyline.constructionZone.updateWorldMatrix(true, false);
      this.skyline.constructionZone.getWorldPosition(_vec3);
      this.camGoalTarget.set(_vec3.x, 4, _vec3.z);
      this.camGoalPos.set(_vec3.x + 88, 62, _vec3.z + 112);
      this.camGoalFov = this.getResponsiveFov(48, aspect);
      this.activePreset = 'construction';
      this.camTransitioning = true;
      this.callbacks.onPresetChanged?.('construction');
      return;
    }

    if (kind === 'parking') {
      this.camGoalTarget.set(-260, 3, 232);
      this.camGoalPos.set(-365, 92, 345);
      this.camGoalFov = this.getResponsiveFov(50, aspect);
      this.activePreset = 'parking';
      this.camTransitioning = true;
      this.callbacks.onPresetChanged?.('parking');
      return;
    }

    if (kind === 'traffic') {
      this.camGoalTarget.set(55, 6, 200);
      this.camGoalPos.set(255, 92, 360);
      this.camGoalFov = this.getResponsiveFov(52, aspect);
      this.activePreset = 'traffic';
      this.camTransitioning = true;
      this.callbacks.onPresetChanged?.('traffic');
      return;
    }

    if (kind === 'entertainment') {
      this.setCameraPreset('rowdie');
      return;
    }

    if (kind === 'weather') {
      this.setCameraPreset('aerial');
      return;
    }

    // Frame the exact stand's front counter & standing crowd queue
    const ind = standName
      ? this.venues.standIndicators.find((s) => s.name === standName)
      : this.venues.standIndicators[0];
    if (ind?.group.parent) {
      ind.group.parent.updateWorldMatrix(true, false);
      ind.group.parent.getWorldPosition(_vec3);
      const outDir = _vec3.clone().setY(0).normalize();
      if (outDir.lengthSq() < 0.01) outDir.set(0, 0, 1);
      this.camGoalTarget.set(_vec3.x, 14, _vec3.z);
      this.camGoalPos.set(
        _vec3.x - outDir.x * 38 + outDir.z * 26,
        40,
        _vec3.z - outDir.z * 38 - outDir.x * 26,
      );
      this.camGoalFov = this.getResponsiveFov(52, aspect);
      this.activePreset = kind === 'merch' ? 'teamstore' : 'concessions';
      this.camTransitioning = true;
      this.callbacks.onPresetChanged?.(this.activePreset);
      return;
    }

    this.setCameraPreset(kind === 'merch' ? 'teamstore' : 'concessions');
  }

  public focusLandmark(landmarkId: string) {
    const lm = INDIANAPOLIS_LANDMARKS.find((l) => l.id === landmarkId);
    if (!lm) return;
    this.userManualHold = false;
    this.controls.autoRotate = false;
    this.callbacks.onAutoRotateChanged?.(false);
    const aspect = Math.max(0.35, this.container.clientWidth / Math.max(1, this.container.clientHeight));
    this.camGoalTarget.set(lm.worldTarget[0], lm.worldTarget[1], lm.worldTarget[2]);
    this.camGoalPos.set(lm.cameraPos[0], lm.cameraPos[1], lm.cameraPos[2]);
    this.camGoalFov = this.getResponsiveFov(lm.fov ?? 48, aspect);
    this.camTransitioning = true;
    this.callbacks.onCommentary?.(`Camera sweeping to ${lm.name} — ${lm.address}.`, 'hint');
  }

  // =========================================================================
  // HISTORICAL INDIANAPOLIS INDIANS PLAY-BY-PLAY REPLAY ENGINE
  // =========================================================================
  private emitHistoricalState() {
    this.callbacks.onHistoricalUpdate?.({
      active: Boolean(this.historicalGame),
      game: this.historicalGame,
      playIndex: this.historicalIndex,
      autoPlay: this.historicalAuto,
      phase: this.historicalStage,
    });
  }

  public startHistoricalGame(game: HistoricalGame, startIndex = 0, autoPlay = true) {
    this.kidGame.active = false;
    this.kidPaused = false;
    this.replayActive = false;
    this.historicalGame = game;
    this.historicalAuto = autoPlay;
    this.setHourOfDay(game.timeOfDayHour);
    this.rigs?.setAwayIdentity(game.awayJerseyWord, game.awayPrimaryHex, game.awayAccentHex);
    const estAttendance = game.attendance.includes('14,667') ? 0.96 : game.attendance.includes('10,') ? 0.84 : 0.74;
    this.setAttendanceFill(estAttendance);
    this.playHistoricalIndex(startIndex);
  }

  public stopHistoricalGame() {
    if (!this.historicalGame) return;
    this.historicalGame = null;
    this.pendingHistoricalPlay = null;
    this.historicalStage = 'idle';
    this.historicalCooldown = 0;
    this.rigs?.setAwayIdentity('COMETS', 0x1d3a8a, 0xf4f4ef);
    this.rigs?.setBattingTeam('home');
    this.rigs?.setBatterHand('R');
    this.playPhase = 'idle';
    this.phaseTime = 0;
    this.emitHistoricalState();
  }

  public setHistoricalAutoPlay(auto: boolean) {
    this.historicalAuto = auto;
    this.emitHistoricalState();
  }

  public nextHistoricalPlay() {
    if (!this.historicalGame) return;
    if (this.historicalIndex + 1 < this.historicalGame.plays.length) {
      this.playHistoricalIndex(this.historicalIndex + 1);
    }
  }

  public prevHistoricalPlay() {
    if (!this.historicalGame) return;
    if (this.historicalIndex > 0) {
      this.playHistoricalIndex(this.historicalIndex - 1);
    }
  }

  public playHistoricalIndex(index: number) {
    if (!this.historicalGame || this.historicalGame.plays.length === 0) return;
    const clamped = Math.max(0, Math.min(this.historicalGame.plays.length - 1, index));
    this.historicalIndex = clamped;
    const play = this.historicalGame.plays[clamped];
    this.pendingHistoricalPlay = play;
    this.historicalStage = 'playing';
    this.historicalCooldown = 0;

    // Populate authentic players & jersey uniforms on the 3D diamond
    const battingHome = !play.isTop;
    this.rigs?.setBattingTeam(battingHome ? 'home' : 'away');
    this.rigs?.setBatterHand(play.batterHand);
    this.rigs?.setNameplate('batter', play.batterName, play.batterNumber);
    this.rigs?.setNameplate('pitcher', play.pitcherName, play.pitcherNumber);

    const fieldingLineup = play.isTop ? this.historicalGame.indiansLineup : this.historicalGame.opponentLineup;
    const posMap: Record<string, string> = {
      C: 'catcher',
      '1B': 'firstBase',
      '2B': 'secondBase',
      SS: 'shortstop',
      '3B': 'thirdBase',
      LF: 'leftField',
      CF: 'centerField',
      RF: 'rightField',
    };
    fieldingLineup.forEach((slot) => {
      const role = posMap[slot.pos];
      if (role) this.rigs?.setNameplate(role, slot.name, slot.number);
    });

    const runnerSlot = play.isTop ? this.historicalGame.opponentLineup[0] : this.historicalGame.indiansLineup[0];
    this.rigs?.setNameplate('runner1', play.runnerName ?? runnerSlot.name, play.runnerNumber ?? runnerSlot.number);

    // Sync scoreboard & base runner starting positions
    this.gameState = {
      ...this.gameState,
      inning: play.inning,
      isTop: play.isTop,
      awayScore: play.scoreAwayBefore,
      homeScore: play.scoreHomeBefore,
      outs: play.outsBefore,
      balls: 0,
      strikes: 0,
      bases: [...play.basesBefore],
      lastCall: `${play.batterName} (#${play.batterNumber}) vs. ${play.pitcherName} (#${play.pitcherNumber})`,
      crowdMood: play.inning >= 8 ? 'Electric' : 'Energized',
    };

    const { runner1 } = this.actors.players;
    if (play.basesBefore[2]) {
      runner1.group.position.set(-63.64, 0, -63.64);
    } else if (play.basesBefore[1]) {
      runner1.group.position.set(0, 0, -127.28);
    } else {
      runner1.group.position.set(63.64, 0, -63.64);
    }

    this.playPhase = 'windup';

    this.rigs?.play('pitcher', 'pitch', 0.08);
    this.phaseTime = 0;
    this.runnerT = 0;
    this.updateScoreboardTexture();
    this.callbacks.onGameUpdate({ ...this.gameState });
    this.emitHistoricalState();
  }

  /** Career levels pin the time and weather so the story scene holds while you play. */
  private envLock: { hour: number; weather: WeatherMode } | null = null;

  public setHourOfDay(hour: number) {
    if (this.envLock) return;
    this.hourOfDay = ((hour % 24) + 24) % 24;
    this.applyEnvironmentState();
  }

  public setWeather(mode: WeatherMode) {
    if (this.envLock) return;
    this.weather = mode;
    this.applyEnvironmentState();
    this.audio.setRainLevel(mode === 'rain' ? 0.55 : mode === 'storm' ? 1.0 : 0);
  }

  public setPlaySpeed(speed: number) {
    this.playSpeed = speed;
  }

  public setShowDimensions(show: boolean) {
    this.field.dimensionsGroup.visible = show;
  }

  public setAutoRotate(on: boolean) {
    this.controls.autoRotate = on && !this.isSoftwareGl;
    if (on) {
      this.camTransitioning = false;
    }
    this.callbacks.onAutoRotateChanged?.(on);
  }

  public setQuality(mode: 'sharp' | 'fast') {
    this.qualityMode = mode;
    if (this.isSoftwareGl) return;
    const isSharp = mode === 'sharp';
    this.qualitySharp = isSharp;
    const cw0 = Math.max(1, this.container.clientWidth);
    const ch0 = Math.max(1, this.container.clientHeight);
    this.renderer.setPixelRatio(this.pickPixelRatio(cw0, ch0, isSharp));
    this.renderer.shadowMap.enabled = isSharp;
    this.sunLight.castShadow = isSharp;
    this.renderer.shadowMap.needsUpdate = true;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h);
    this.postfx.setSize(w, h);
  }

  public async setAudioEnabled(on: boolean) {
    await this.audio.setEnabled(on);
    if (on) {
      this.audio.setRainLevel(this.weather === 'rain' ? 0.55 : this.weather === 'storm' ? 1.0 : 0);
    }
  }

  public playOrganCharge() {
    this.audio.playOrganCharge();
    this.cheerTimer = Math.max(this.cheerTimer, 3.2);
  }

  public playWalkupRiff() {
    this.audio.playWalkupRiff();
  }

  public playUnlockCelebration() {
    this.audio.playLevelUpFanfare();
    this.spawnFireworksShow(4);
    this.cheerTimer = Math.max(this.cheerTimer, 3.4);
  }

  public playPurchaseChime() {
    this.audio.playChime();
  }

  public setMusicEnabled(on: boolean) {
    this.audio.setMusicEnabled(on);
  }

  public setTrafficLevel(level: number) {
    this.trafficLevel = THREE.MathUtils.clamp(level, 0.2, 1.0);
  }

  public playTrafficHorn() {
    this.audio.playTrafficHorn();
  }

  public playBoo() {
    this.audio.playBoo();
  }

  public setReducedMotion(on: boolean) {
    this.reducedMotion = on;
    if (on && this.controls.autoRotate) {
      this.setAutoRotate(false);
    }
  }

  public setKidPaused(paused: boolean) {
    this.kidPaused = paused;
    if (this.kidGame.active) {
      this.kidGame.paused = paused;
      this.callbacks.onKidGameUpdate?.({ ...this.kidGame });
    }
  }

  public playWalkieAlert() {
    this.audio.playWalkieAlert();
  }

  public setSuiteAmbience(inSuite: boolean) {
    this.audio.setSuiteAmbience(inSuite);
  }

  public setFollowBallMode(on: boolean) {
    this.followBallMode = on;
    this.userManualHold = false;
    if (!on && this.specBallCamActive) {
      this.specBallCamActive = false;
    }
  }

  public setFollowPrefs(prefs: CameraFollowPrefs) {
    const styleChanged = this.followPrefs.style !== prefs.style;
    this.followPrefs = { ...prefs };
    this.followBallMode = prefs.style !== 'off';
    if (styleChanged) {
      this.userManualHold = false;
    }
    if (prefs.style === 'off') {
      this.followBallCamera = false;
      this.specBallCamActive = false;
    }
  }

  public setFollowStyle(style: CameraFollowStyle) {
    this.setFollowPrefs({ ...this.followPrefs, style });
  }

  public canReplay(): boolean {
    return this.lastReplayPath.length >= 10;
  }

  /** TV-style establishing sweep: skyline postcard -> outfield flyover -> behind the plate. Any input cancels it. */
  public playCinematicIntro(): void {
    if (this.kidGame.active || this.replayActive) return;
    this.playCutscene('opening_flyover');
  }

  /** Stop any cutscene now (the director restores the camera). */
  public stopCutscene(_restoreCamera = true): void {
    if (this.director.isCutscene) this.director.cancel();
  }

  /** One fireworks system for every show (home runs, promos, cutscenes, celebrations). */
  public spawnFireworksShow(bursts = 7) {
    this.audio.playFireworksLaunch();
    this.fireworks.show(new THREE.Vector3(0, 0, -400), bursts, (delay) => window.setTimeout(() => this.audio.playFireworkBoom(), delay + 380));
  }

  public triggerInstantReplay(): boolean {
    if (this.lastReplayPath.length < 10) {
      // Seed a quick demo HR swing so the user can always experience replay on demand
      this.triggerAction('homerun');
      this.callbacks.onCommentary?.(
        'No swing logged yet — teeing up a live home run right now!',
        'pbp',
        true,
      );
      return false;
    }
    if (this.director.active) this.director.cancel();
    this.replayActive = true;
    this.replayElapsed = 0;
    this.replayDuration = Math.max(2.6, this.lastReplayPath.length * 0.045);
    this.replaySavedPreset = this.activePreset;
    this.replayShot = -1;
    this.camTransitioning = false;
    this.userManualHold = false;
    this.audio.playReplayStinger();
    this.callbacks.onReplayChanged?.(true, this.lastReplayLabel);
    this.callbacks.onCommentary?.(
      `Instant replay: ${this.lastReplayLabel || 'last big swing'} in slow motion.`,
      'pbp',
      true,
    );
    return true;
  }

  public stopInstantReplay() {
    if (!this.replayActive) return;
    this.replayActive = false;
    this.callbacks.onReplayChanged?.(false);
    this.setCameraPreset(this.kidGame.active ? 'homeplate' : this.replaySavedPreset);
  }

  private applySmoothFollowCamera(bp: THREE.Vector3, dt: number) {
    const style = this.followPrefs.style;
    if (this.userManualHold || style === 'off' || style === 'bottlenecks') return;

    const smoothMul =
      this.followPrefs.smoothness === 'snappy' ? 1.65 : this.followPrefs.smoothness === 'cinematic' ? 0.55 : 1.0;
    const dampCam = (this.reducedMotion ? 8.0 : 2.6) * smoothMul;
    const dampTgt = (this.reducedMotion ? 9.0 : 4.6) * smoothMul;

    if (style === 'glance') {
      // Gentle target glance: keeps camera position fixed where user placed it
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, bp.x * 0.72, dampTgt, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, Math.max(4, bp.y * 0.55), dampTgt, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, bp.z * 0.72, dampTgt, dt);
      return;
    }

    if (style === 'broadcast' || style === 'tour' || style === 'homeruns') {
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, bp.x * 0.88, dampTgt, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, Math.max(5, bp.y * 0.7), dampTgt, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, bp.z * 0.9, dampTgt, dt);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, bp.x * 0.35 + 16, dampCam, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, Math.max(26, bp.y * 0.65 + 18), dampCam, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, Math.min(96, bp.z + 92), dampCam, dt);
    } else if (style === 'chase') {
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, bp.x, dampTgt * 1.2, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, Math.max(3, bp.y * 0.85), dampTgt * 1.2, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, bp.z, dampTgt * 1.2, dt);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, bp.x * 0.82, dampCam * 1.35, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, Math.max(11, bp.y + 8), dampCam * 1.35, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, bp.z + 44, dampCam * 1.35, dt);
    } else {
      // skyline wide dramatic track
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, bp.x * 0.6, dampTgt * 0.75, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, Math.max(12, bp.y * 0.45), dampTgt * 0.75, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, bp.z * 0.65, dampTgt * 0.75, dt);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, -110 + bp.x * 0.2, dampCam * 0.6, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 118, dampCam * 0.6, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, 175, dampCam * 0.6, dt);
    }
  }

  public setConcourseHealth(
    stands: { name: string; inventoryPct: number; queueMin: number }[],
    showAll: boolean,
  ) {
    this.opsHeatmapVisible = showAll;
    this.venues.standIndicators.forEach((ind) => {
      const st = stands.find((s) => s.name === ind.name);
      if (!st) {
        ind.group.visible = false;
        return;
      }
      const isCrit = st.inventoryPct <= 26 || st.queueMin >= 8.2;
      const isWarn = st.inventoryPct <= 48 || st.queueMin >= 6.0;
      ind.group.visible = showAll || isCrit;
      ind.beaconMat.color.setHex(isCrit ? 0xef4444 : isWarn ? 0xf59e0b : 0x22c55e);
      ind.fillBar.scale.x = Math.max(0.08, st.inventoryPct / 100);
      // Show live standing crowd queue directly proportional to wait time
      const visibleCount = Math.max(2, Math.min(ind.queueFans.length, Math.round(st.queueMin * 1.45)));
      ind.queueFans.forEach((fg, idx) => {
        fg.visible = idx < visibleCount;
      });
    });
  }

  public setConstructionActive(on: boolean) {
    this.constructionActive = on;
    this.skyline.constructionZone.visible = on;
  }

  public triggerWave() {
    this.waveProgress = 0;
    this.audio.playCheer(0.8);
    this.gameState.crowdMood = 'Doing The Wave!';
    this.callbacks.onGameUpdate({ ...this.gameState });
  }

  public celebrateWithRowdie() {
    this.rowdieCelebrateTimer = 4.6;
    this.cheerTimer = Math.max(this.cheerTimer, 4.5);
    this.audio.playOrganCharge();
    this.spawnConfetti(this.actors.rowdie.group.position);
    this.gameState.lastCall = 'Hoot fires the T-Shirt Cannon to the Crowd!';
    this.gameState.crowdMood = 'Wild for Hoot';
    this.updateScoreboardTexture();
    this.callbacks.onGameUpdate({ ...this.gameState });
  }

  public triggerAction(kind: 'single' | 'homerun') {
    this.forceNextHit = kind;
    if (this.playPhase === 'idle' || this.playPhase === 'return') {
      this.playPhase = 'windup';
      this.rigs?.play('pitcher', 'pitch', 0.08);
      this.phaseTime = 0;
    }
  }

  // --- PLAYABLE GAME MODE: HOME RUN DERBY & 3-INNING PLAY BALL ---

  private getDifficultyConfig(diff: DifficultyMode) {
    if (diff === 'easy') return { pitchDur: 1.85, sweetStart: 0.56, sweetEnd: 0.96 };
    if (diff === 'allstar') return { pitchDur: 1.38, sweetStart: 0.68, sweetEnd: 0.95 };
    return { pitchDur: 1.02, sweetStart: 0.76, sweetEnd: 0.94 };
  }

  private getAimSprayDeg(aim: AimZone): number {
    return aim === 'lf' ? -27 : aim === 'rf' ? 27 : 0;
  }

  /** Umpire call: the voice plus the matching arm signal. */
  private umpCall(kind: 'strike' | 'out' | 'safe') {
    this.audio.playUmpireCall(kind);
    this.rigs?.umpireCall(kind);
  }

  // ---------- base runners: leads, advances, tag-ups and slides ----------
  private static readonly BASE_PTS = [
    new THREE.Vector3(63.64, 0, -63.64),
    new THREE.Vector3(0, 0, -127.28),
    new THREE.Vector3(-63.64, 0, -63.64),
    new THREE.Vector3(0, 0, 0),
  ];
  private static readonly RUNNER_ROLES = ['runner1', 'runner2', 'runner3'];
  private runnerAt: (string | null)[] = [null, null, null];
  private runnerMoves = new Map<string, { pts: THREE.Vector3[]; seg: number; delay: number; speed: number; to: number; slide: boolean; slid: boolean }>();
  private runnersManaged = false;

  /** Hide every runner and forget assignments (new game, new inning, leaving a game). */
  private resetRunners() {
    this.runnerAt = [null, null, null];
    this.runnerMoves.clear();
    for (const r of VictoryFieldEngine.RUNNER_ROLES) {
      const rig = this.actors.players[r];
      if (rig) rig.group.visible = false;
    }
  }

  /** Runners advance on a hit (n bases) or a walk (forced runners only). */
  private queueRunnerAdvance(before: [boolean, boolean, boolean], n: number, kind: 'hit' | 'walk') {
    if (!this.kidGame.active) return;
    const forced = [before[0], before[0] && before[1], before[0] && before[1] && before[2]];
    for (let i = 2; i >= 0; i--) {
      const role = this.runnerAt[i];
      if (!before[i] || !role) continue;
      const adv = kind === 'walk' ? (forced[i] ? 1 : 0) : n;
      if (adv <= 0) continue;
      const to = Math.min(3, i + adv);
      const rig = this.actors.players[role];
      const pts = [rig.group.position.clone()];
      for (let b = i + 1; b <= to; b++) pts.push(VictoryFieldEngine.BASE_PTS[b].clone());
      const close = kind === 'hit' && n < 4 && Math.random() < 0.65;
      this.runnerMoves.set(role, { pts, seg: 0, delay: 0.12 + (2 - i) * 0.05, speed: kind === 'walk' ? 11 : n >= 4 ? 17 : 26, to, slide: close, slid: false });
      this.runnerAt[i] = null;
    }
  }

  /** Sac fly: the runner on third goes back to tag, waits for the catch, then races home and slides. */
  private queueSacFly() {
    const role = this.runnerAt[2];
    if (!role) return;
    const rig = this.actors.players[role];
    const bag = VictoryFieldEngine.BASE_PTS[2];
    this.runnerMoves.set(role, { pts: [rig.group.position.clone(), bag.clone(), VictoryFieldEngine.BASE_PTS[3].clone()], seg: 0, delay: 0, speed: 26, to: 3, slide: true, slid: false });
    // hold on the bag until the ball is caught
    this.runnerMoves.get(role)!.delay = -1.9;
    this.runnerAt[2] = null;
  }

  private updateRunners(dt: number) {
    const kg = this.kidGame;
    if (!this.runnersManaged) {
      this.runnersManaged = true;
      this.resetRunners();
    }
    const P = VictoryFieldEngine.BASE_PTS;
    const batter = this.actors.players.batter;
    const batterHome = !batter || Math.hypot(batter.group.position.x, batter.group.position.z) < 12;
    const incoming = new Set([...this.runnerMoves.values()].map((m) => m.to));
    for (let i = 0; i < 3; i++) {
      const role = this.runnerAt[i];
      if (kg.bases[i] && !role && !incoming.has(i) && kg.phase === 'ready' && batterHome) {
        const free = VictoryFieldEngine.RUNNER_ROLES.find((r) => !this.runnerAt.includes(r) && !this.runnerMoves.has(r));
        const rig = free ? this.actors.players[free] : null;
        if (free && rig) {
          rig.group.position.copy(P[i]);
          rig.group.visible = true;
          this.movers.delete(free);
          this.runnerAt[i] = free;
          this.rigs?.setBase(free, 'ready');
        }
      } else if (!kg.bases[i] && role) {
        this.actors.players[role].group.visible = false;
        this.runnerAt[i] = null;
      }
    }
    // runners on the move
    for (const [role, m] of this.runnerMoves) {
      const rig = this.actors.players[role];
      rig.group.visible = true;
      if (m.delay > 0) {
        m.delay -= dt;
        continue;
      }
      if (m.delay < 0) {
        // tagging up: stand on the bag until the catch
        this.moveToward(rig, m.pts[1].x, m.pts[1].z, dt, 10, 30);
        rig.group.rotation.y = Math.atan2(-rig.group.position.x, -rig.group.position.z);
        m.delay = Math.min(0, m.delay + dt);
        if (m.delay === 0) m.seg = 1;
        continue;
      }
      const to = m.pts[m.seg + 1];
      if (!to) {
        this.runnerMoves.delete(role);
        if (m.to >= 3) {
          rig.group.visible = false;
        } else if (kg.bases[m.to]) {
          this.runnerAt[m.to] = role;
        } else {
          rig.group.visible = false;
        }
        continue;
      }
      const last = m.seg + 1 === m.pts.length - 1;
      const d = last ? this.moveToward(rig, to.x, to.z, dt, m.speed, 30) : Math.hypot(to.x - rig.group.position.x, to.z - rig.group.position.z);
      if (!last) {
        // round the bag without stopping
        const sp = m.speed * dt;
        const k = Math.min(1, sp / Math.max(0.01, d));
        rig.group.position.x += (to.x - rig.group.position.x) * k;
        rig.group.position.z += (to.z - rig.group.position.z) * k;
        if (d - sp < 1.2) m.seg += 1;
      } else {
        if (m.slide && !m.slid && d < 9) {
          m.slid = true;
          this.rigs?.slide(role);
        }
        if (d < 0.25) m.seg += 1;
      }
    }
    // leads: a primary lead between pitches, a secondary lead as the pitch is thrown
    for (let i = 0; i < 3; i++) {
      const role = this.runnerAt[i];
      if (!role || this.runnerMoves.has(role)) continue;
      const rig = this.actors.players[role];
      const dir = P[i + 1].clone().sub(P[i]).normalize();
      const lead = kg.phase === 'pitching' ? (i === 2 ? 12 : 16) : kg.phase === 'ready' ? (i === 2 ? 7 : 10) : 0;
      const t = P[i].clone().addScaledVector(dir, lead);
      this.moveToward(rig, t.x, t.z, dt, 9, 18);
      // square up to the pitcher
      rig.group.rotation.y = Math.atan2(0 - rig.group.position.x, -60.5 - rig.group.position.z);
    }
  }

  private advanceBases(bases: [boolean, boolean, boolean], advance: number): { bases: [boolean, boolean, boolean]; runs: number } {
    let runs = 0;
    const next: [boolean, boolean, boolean] = [false, false, false];
    for (let i = 2; i >= 0; i--) {
      if (!bases[i]) continue;
      const dest = i + advance;
      if (dest >= 3) runs += 1;
      else next[dest] = true;
    }
    if (advance >= 4) runs += 1;
    else next[advance - 1] = true;
    return { bases: next, runs };
  }

  private returnCameraToPlate(force = false) {
    this.followBallCamera = false;
    if (force) this.userManualHold = false;
    if (!force && (!this.followPrefs.returnAfterPlay || this.userManualHold)) return;
    if (this.kidGame.active && this.kidGame.mode === 'duel') {
      this.camGoalPos.set(2.5, 10.5, -84);
      this.camGoalTarget.set(0, 3.2, 0);
      this.camGoalFov = this.getResponsiveFov(34, this.camera.aspect);
      this.camTransitioning = true;
      return;
    }
    // behind the catcher; the umpire steps aside while you bat so he never blocks the pitch
    this.camGoalPos.set(0.4, 8.2, 19);
    this.camGoalTarget.set(0, 4.2, -155);
    this.camGoalFov = this.getResponsiveFov(52, this.camera.aspect);
    this.camTransitioning = true;
  }

  private syncMatchToScoreboard() {
    if (
      this.kidGame.mode === 'match' ||
      this.kidGame.mode === 'career' ||
      this.kidGame.mode === 'duel' ||
      this.kidGame.mode === 'clutch'
    ) {
      this.gameState.inning = this.kidGame.inning;
      this.gameState.isTop = this.kidGame.mode === 'duel';
      this.gameState.homeScore = this.kidGame.homeScore;
      this.gameState.awayScore = this.kidGame.awayScore;
      this.gameState.outs = this.kidGame.outs;
      this.gameState.strikes = this.kidGame.strikes;
      this.gameState.balls = this.kidGame.balls;
      this.gameState.bases = [...this.kidGame.bases] as [boolean, boolean, boolean];
    } else {
      this.gameState.bases = [false, false, false];
    }
  }

  private placeTargetBlitzSpot(spotIdx: number, combo: number, targetsHit: number) {
    const safeIdx = ((spotIdx % TARGET_BLITZ_SPOTS.length) + TARGET_BLITZ_SPOTS.length) % TARGET_BLITZ_SPOTS.length;
    this.targetRingSpotIdx = safeIdx;
    const spot = TARGET_BLITZ_SPOTS[safeIdx];
    this.targetRingGroup.position.set(spot.x, 0.35, spot.z);
    this.targetRingGroup.visible = true;
    this.kidGame.targetChallenge = {
      targetName: spot.name,
      targetX: spot.x,
      targetZ: spot.z,
      radius: spot.radius,
      combo,
      targetsHit,
    };
  }

  public startKidGame(
    diff: DifficultyMode = this.kidGame.difficulty,
    mode: PlayableGameMode = this.kidGame.mode,
  ) {
    const cfg = this.getDifficultyConfig(diff);
    const isPractice = mode === 'practice';
    const isTargets = mode === 'targets';
    const isClutch = mode === 'clutch';
    this.kidPaused = false;
    this.stopCutscene(false);
    this.kidGame = {
      active: true,
      mode,
      difficulty: diff,
      aim: this.kidGame.aim,
      phase: 'ready',
      score: 0,
      bestScore: this.kidGame.bestScore,
      homeRuns: 0,
      hits: 0,
      streak: 0,
      stars: 0,
      pitchesLeft: mode === 'derby' ? 999 : isTargets ? 12 : 99,
      totalPitches: isTargets ? 12 : 10,
      timeLeft: mode === 'derby' ? 120 : undefined,
      inning: isClutch ? 9 : 1,
      totalInnings: isClutch ? 9 : 3,
      homeScore: isClutch ? 3 : 0,
      awayScore: isClutch ? 5 : 0,
      outs: isClutch ? 1 : 0,
      strikes: 0,
      balls: 0,
      bases: isClutch ? [true, true, false] : [false, false, false],
      pitchKind: 'Fastball',
      timingProgress: 0,
      sweetStart: isPractice ? Math.max(0.45, cfg.sweetStart - 0.12) : cfg.sweetStart,
      sweetEnd: isPractice ? Math.min(1.03, cfg.sweetEnd + 0.06) : cfg.sweetEnd,
      lastBanner:
        isPractice
          ? 'Practice Mode (unscored) — watch the marker reach the gold bar!'
          : isTargets
            ? 'Target Blitz — land hits inside the glowing gold outfield ring!'
            : isClutch
              ? 'Bottom 9th, Down 3–5 · Runners on 1st & 2nd · Walk it off!'
              : mode === 'derby'
                ? 'Home Run Derby: 2 minutes, every homer scores its distance in feet!'
                : 'Play Ball! 3-inning game vs. Toledo — step up to bat!',
      lastDistanceFt: 0,
      lastExitVeloMph: 0,
      lastPoints: 0,
      hitTargetBonus: false,
      paused: false,
      hintText: isPractice
        ? 'Hint: Press Space or tap SWING when the dot hits the gold center.'
        : isTargets
          ? 'Aim LF/CF/RF toward the glowing ring for combo multipliers!'
          : isClutch
            ? 'Trailing by 2 with 1 out in the 9th — clutch hits & walks keep the rally alive!'
            : 'Space: Pitch/Swing · P: Pause · R: Replay',
    };
    this.kidPitchDuration = isPractice ? cfg.pitchDur * 1.18 : cfg.pitchDur;
    this.kidSwung = false;
    this.kidSwingTimer = 0;
    this.kidBonusAwarded = false;
    this.physics.active = false;
    this.field.derbyTargetsGroup.visible = mode === 'derby' || isPractice;
    this.targetRingGroup.visible = isTargets;
    if (isTargets) {
      this.placeTargetBlitzSpot(2, 0, 0);
    }
    this.strikeZoneGuide.visible = true;
    this.actors.baseball.position.set(0.8, 5.4, -59);
    this.careerLevel = null;
    this.envLock = null;
    this.hitterBook = newHitterBook();
    this.atBatPrev = undefined;
    this.atBatPitch = null;
    this.atBatPitcher = isClutch ? QUICK_PITCHER.pro : QUICK_PITCHER[diff];
    this.kidGame.stats = { pa: 0, ab: 0, h: 0, hr: 0, xbh: 0, rbi: 0, bb: 0, k: 0, maxEv: 0, onbase: 0 };
    this.kidGame.abMarks = [];
    this.kidGame.reach = this.batterReach();
    this.kidGame.aimX = 0;
    this.kidGame.aimY = 2.45;
    this.kidGame.opponent = {
      name: this.atBatPitcher.name,
      team: mode === 'match' || isClutch ? 'Toledo' : this.atBatPitcher.team,
      bio: this.atBatPitcher.bio,
    };
    this.kidGame.duel = undefined;
    this.kidGame.career = undefined;
    this.kidGame.scouting = isClutch ? 'High-leverage closer throws late-breaking gas.' : '';
    this.kidGame.playLabel = '';
    this.kidGame.pitchInfo = undefined;
    if (mode === 'duel') this.setupDuel(diff, null);
    this.dressPlayers();
    this.returnCameraToPlate(true);
    this.derbyClock = 0;
    this.lastWalkupPa = 0;
    this.pendingCutscene = null;
    if (this.cutscenesOn && (mode === 'match' || mode === 'derby' || mode === 'clutch')) window.setTimeout(() => this.kidGame.active && this.playCutscene('walkup'), 350);
    this.syncMatchToScoreboard();
    this.updateScoreboardTexture();
    this.audio.playWalkupRiff();
    this.callbacks.onGameUpdate({ ...this.gameState });
    this.callbacks.onKidGameUpdate?.({ ...this.kidGame });
    this.callbacks.onCommentary?.(
      isPractice
        ? 'Batting practice underway — take your time and wait for the gold zone.'
        : isTargets
          ? 'Target Blitz underway! Aim your spray zone at the lit outfield ring!'
          : isClutch
            ? 'Bottom of the ninth! Two on, one out, trailing by two at Victory Field!'
            : mode === 'derby'
              ? 'Welcome to the Victory Field Home Run Derby!'
              : 'Play ball! Three innings against Toledo.',
      'pbp',
      true,
    );
  }

  public toggleKidGame() {
    if (this.kidGame.active) this.exitKidGame();
    else this.startKidGame(this.kidGame.difficulty, this.kidGame.mode);
  }

  private syncLegacyCrowdSeats() {
    const crowd = this.actors.crowd;
    const slots = crowd.slots;
    for (let i = 0; i < slots.length; i++) {
      if (this.crowdFillRank[i] > this.targetAttendancePct) {
        _dummy.position.set(0, -100, 0);
        _dummy.scale.set(0.0001, 0.0001, 0.0001);
        _dummy.updateMatrix();
        crowd.bodies.setMatrixAt(i, _dummy.matrix);
        crowd.heads.setMatrixAt(i, _dummy.matrix);
      } else {
        const slot = slots[i];
        const sc = 0.9 + ((i * 37) % 10) * 0.022;
        _dummy.position.set(slot.x, slot.y + 1.15 * sc, slot.z);
        _dummy.rotation.set(0, slot.rotY, 0);
        _dummy.scale.set(sc, sc, sc);
        _dummy.updateMatrix();
        crowd.bodies.setMatrixAt(i, _dummy.matrix);
        _dummy.position.set(slot.x, slot.y + 2.65 * sc, slot.z);
        _dummy.scale.setScalar(sc);
        _dummy.updateMatrix();
        crowd.heads.setMatrixAt(i, _dummy.matrix);
      }
    }
    crowd.bodies.instanceMatrix.needsUpdate = true;
    crowd.heads.instanceMatrix.needsUpdate = true;
  }

  public setAttendanceFill(pct: number) {
    this.targetAttendancePct = THREE.MathUtils.clamp(pct, 0.08, 1);
    this.syncLegacyCrowdSeats();
    this.audio.setCrowdBaseLevel(this.targetAttendancePct);
  }

  public triggerEventCelebration(effect: string) {
    this.cheerTimer = 5.5;
    this.rowdieCelebrateTimer = 5.0;
    if (effect === 'fireworks') {
      this.setHourOfDay(21.2);
      this.spawnFireworksShow(8);
      this.spawnConfetti(new THREE.Vector3(-85, 85, -270));
      this.spawnConfetti(new THREE.Vector3(75, 92, -260));
      this.audio.playCheer(1.0);
    } else if (effect === 'concert') {
      this.waveProgress = 0;
      this.spawnConfetti(new THREE.Vector3(0, 38, -280));
      this.audio.playOrganCharge();
      this.audio.playCheer(0.95);
    } else if (effect === 'rowdie') {
      this.spawnConfetti(new THREE.Vector3(-75, 22, -32));
      this.audio.playCheer(0.8);
    } else {
      this.waveProgress = 0;
      this.audio.playOrganCharge();
      this.audio.playCheer(0.75);
    }
  }

  public setKidDifficulty(diff: DifficultyMode) {
    if (this.kidGame.active) this.startKidGame(diff, this.kidGame.mode);
  }

  public setKidMode(mode: PlayableGameMode) {
    if (this.kidGame.active) this.startKidGame(this.kidGame.difficulty, mode);
  }

  public setKidAim(aim: AimZone) {
    this.kidGame.aim = aim;
    this.callbacks.onKidGameUpdate?.({ ...this.kidGame });
  }

  public exitKidGame() {
    if (this.director.isCutscene && !this.menuLoop) this.director.cancel();
    if (this.runnersManaged) {
      this.resetRunners();
      this.runnersManaged = false;
      const r1 = this.actors.players.runner1;
      if (r1) {
        r1.group.visible = true;
        r1.group.position.set(63.64, 0, -63.64);
      }
    }
    this.envLock = null;
    this.kidGame.active = false;
    this.dressPlayers();
    this.kidGame.phase = 'ready';
    this.followBallCamera = false;
    this.field.derbyTargetsGroup.visible = false;
    this.targetRingGroup.visible = false;
    this.strikeZoneGuide.visible = false;
    this.playPhase = 'idle';
    this.phaseTime = 0;
    this.setCameraPreset('aerial');
    this.callbacks.onKidGameUpdate?.({ ...this.kidGame });
  }

  // ------------------------------------------------------------------ at-bat engine
  private isMatchLike() {
    return this.kidGame.mode === 'match' || this.kidGame.mode === 'career' || this.kidGame.mode === 'clutch';
  }

  /** Radius of the bat's sweet area in feet; 0 means the game aims for you. */
  private batterReach(): number {
    const kg = this.kidGame;
    if (kg.mode === 'duel') return 0;
    if (kg.difficulty === 'easy' || kg.mode === 'practice') return 0;
    return (kg.difficulty === 'allstar' ? 0.56 : 0.44) + this.perks.contact * 0.035;
  }

  private emitKid() {
    const kg = this.kidGame;
    if (kg.career && kg.phase !== 'finished' && this.careerLevel) {
      kg.career = { ...kg.career, objectives: this.evaluateObjectives(false, false) };
    }
    this.callbacks.onKidGameUpdate?.({ ...kg });
  }

  private pushMark(pt: ThrownPitch, res: 'S' | 'B' | 'F' | 'X' | 'H') {
    const spec = PITCHES[pt.type];
    this.kidGame.abMarks = [...(this.kidGame.abMarks ?? []).slice(-7), { x: pt.x, y: pt.y, short: spec.short, color: spec.color, res }];
    if (this.kidGame.mode !== 'duel' && this.kidGame.difficulty !== 'easy' && this.atBatPitcher.smarts >= 0.3 && pt.intent) {
      this.kidGame.scouting = `${this.atBatPitcher.name.split(' ').slice(-1)[0]} ${pt.intent}.`;
    }
  }

  public setKidAimPoint(x: number, y: number) {
    this.kidGame.aimX = THREE.MathUtils.clamp(x, -1.6, 1.6);
    this.kidGame.aimY = THREE.MathUtils.clamp(y, 0.6, 4.4);
    if (this.kidGame.phase !== 'pitching') this.callbacks.onKidGameUpdate?.({ ...this.kidGame });
  }

  public pitchNextKidBall() {
    const kg = this.kidGame;
    if (!kg.active || kg.phase !== 'ready' || kg.mode === 'duel') return;
    if ((kg.mode === 'derby' || kg.mode === 'targets') && kg.pitchesLeft <= 0) return;
    const cfg = this.getDifficultyConfig(kg.difficulty);
    let pitch = choosePitch(this.atBatPitcher, this.hitterBook, {
      balls: kg.balls,
      strikes: kg.strikes,
      outs: kg.outs,
      runnersOn: kg.bases.filter(Boolean).length,
      pitchCount: this.gameState.pitchCount,
      last: this.atBatPrev,
      sharpness: kg.difficulty === 'easy' ? 0.1 : kg.difficulty === 'allstar' ? 0.55 : 1,
    });
    if (kg.mode === 'practice' || kg.mode === 'derby' || kg.mode === 'targets') {
      // batting practice / derby / targets: mostly hittable strikes, still with real pitch types
      if (!pitch.strike || Math.random() < 0.55) {
        const x = gauss() * 0.3;
        const y = 2.55 + gauss() * 0.3;
        pitch = { ...pitch, x, y, strike: inZone(x, y) };
      }
    }
    this.startPitchFlight(pitch, kg.mode === 'practice' ? cfg.pitchDur * 1.18 : cfg.pitchDur);
    kg.lastBanner = `${Math.round(pitch.mph)} mph — read it and swing!`;
    this.callbacks.onGameEvent?.('pitch');
    this.callbacks.onKidGameUpdate?.({ ...kg });
  }

  private startPitchFlight(pitch: ThrownPitch, baseDur: number) {
    const kg = this.kidGame;
    this.atBatPitch = pitch;
    kg.pitchKind = pitch.type;
    this.kidPitchDuration = baseDur * (92 / pitch.mph);
    kg.phase = 'pitching';
    kg.timingProgress = 0;
    kg.hitTargetBonus = false;
    kg.playLabel = '';
    const spec = PITCHES[pitch.type];
    kg.pitchInfo = { type: pitch.type, short: spec.short, mph: Math.round(pitch.mph), color: spec.color, x: pitch.x, y: pitch.y, strike: pitch.strike, revealed: false, progress: 0 };
    // the delivery starts at the leg lift; the ball leaves the hand on the clip's release frame
    this.kidPitchElapsed = -0.43;
    this.pitchReleased = false;
    this.aiCheckDone = false;
    this.ballReturn = null;
    this.kidSwung = false;
    this.kidSwingTimer = 0;
    this.kidBonusAwarded = false;
    this.physics.active = false;
    this.actors.baseball.position.set(0.8, 5.9, -56.5);
    this.gameState.pitchCount += 1;
    this.rigs?.play('pitcher', 'pitch', 0.45);
  }

  public swingKidBat() {
    const kg = this.kidGame;
    if (!kg.active || kg.phase !== 'pitching' || this.kidSwung || kg.mode === 'duel') return;
    const pt = this.atBatPitch;
    if (!pt) return;
    this.kidSwung = true;
    this.kidSwingTimer = 0.001;
    this.rigs?.play('batter', 'swing', 0.1);
    this.callbacks.onGameEvent?.('swing');

    const center = (kg.sweetStart + kg.sweetEnd) / 2;
    const risp = kg.bases[1] || kg.bases[2];
    const window = ((kg.sweetEnd - kg.sweetStart) / 2) * (1 + (risp ? this.perks.clutch * 0.07 : 0)) * (1 + this.perks.contact * 0.03);
    const timingErr = kg.timingProgress - center;
    const reach = this.batterReach();
    const auto = reach === 0;
    const lift = kg.mode === 'derby' || kg.mode === 'targets' ? 0.2 : 0.1;
    const aimX = auto ? pt.x + gauss() * 0.04 : (kg.aimX ?? 0);
    const aimY = auto ? pt.y - lift + gauss() * 0.04 : (kg.aimY ?? 2.45);
    const contact = evaluateSwing(pt, {
      timingErr,
      timingWindow: window,
      aimX,
      aimY,
      reach: auto ? 0.62 : reach,
      power: 0.55 + this.perks.power * 0.07,
      bats: 'R',
      sprayBias: this.getAimSprayDeg(kg.aim) * (auto ? 1 : 0.6),
    });
    if (kg.mode === 'derby' || kg.mode === 'targets') kg.pitchesLeft = Math.max(0, kg.pitchesLeft - 1);
    learn(this.hitterBook, pt, { swung: true, timingErr, whiff: contact.kind === 'whiff', hard: contact.kind === 'inplay' && contact.ev >= 98 });
    this.resolveContact(pt, contact, true);
  }

  /** Shared resolution for the player's swings and the AI hitter's swings. */
  private resolveContact(pt: ThrownPitch, c: Contact, playerBatting: boolean) {
    const kg = this.kidGame;
    let finished = false;
    if (c.kind === 'whiff') {
      this.scheduleThrowBack();
      this.audio.playMittPop();
      this.scheduleThrowBack();
      this.pushMark(pt, 'S');
      kg.streak = 0;
      kg.lastPoints = 0;
      kg.lastExitVeloMph = 0;
      const note = `Swing and miss (${c.timingNote})`;
      if (kg.mode === 'duel') finished = this.duelStrike('Swing and miss', false);
      else if (this.isMatchLike()) finished = this.recordMatchStrike(note);
      else {
        kg.lastBanner = `${note}${pt.strike ? '' : ' — that pitch was off the plate'}`;
        if (kg.mode === 'practice') kg.hintText = c.timingNote === 'early' ? 'Wait a beat longer.' : c.timingNote === 'late' ? 'Start your swing sooner.' : 'Timing was good, so line the circle up with the ball.';
      }
    } else if (c.kind === 'foul') {
      this.audio.playFoulPing();
      this.physics.launchBattedBall('foul', c.spray || 50);
      this.pushMark(pt, 'F');
      kg.streak = 0;
      kg.lastPoints = 0;
      if (kg.mode === 'duel' || this.isMatchLike()) {
        if (kg.strikes < 2) kg.strikes += 1;
        kg.lastBanner = `${kg.mode === 'duel' ? `${kg.duel?.batter.name} fouls it off` : 'Foul ball'} (${kg.balls}-${kg.strikes})`;
      } else {
        kg.lastBanner = `Foul ball — you were ${c.timingNote}.`;
      }
    } else {
      const sim = this.physics.simulateBattedBall(c.ev, c.la, c.spray, c.backspin, c.sidespin);
      const fielders = Object.values(this.actors.players)
        .filter((pl) => pl.team === 'home' && pl.role !== 'catcher')
        .map((pl) => ({ role: pl.role, x: pl.homePos.x, z: pl.homePos.z }));
      const call = callPlay(c, sim, fielders);
      this.motionSim = { landX: sim.landX, landZ: sim.landZ, carry: sim.carry };
      this.lastCallKind = call.kind;
      this.chaserThrew = false;
      this.physics.launchCustom(c.ev, c.la, c.spray, c.backspin, c.sidespin);
      this.activeRecord = [this.physics.pos.clone()];
      kg.lastExitVeloMph = Math.round(c.ev);
      kg.playLabel = `${cap(call.label)} · ${c.ev.toFixed(0)} mph · ${c.la.toFixed(0)}° · ${Math.round(sim.carry)} ft`;
      this.lastReplayLabel = `${call.label.toUpperCase()} · ${c.ev.toFixed(0)} mph`;
      this.pushMark(pt, call.kind === 'out' ? 'X' : 'H');
      finished = playerBatting ? this.applyHitForPlayer(call, c) : this.applyHitForAi(call, c);
      const style = this.followPrefs.style;
      if (!this.followPrefs.followInBatting || style === 'off' || style === 'bottlenecks' || this.userManualHold) {
        this.followBallCamera = false;
      } else if (style === 'homeruns') {
        this.followBallCamera = call.kind === 'homerun';
      } else {
        this.followBallCamera = true;
      }
    }
    this.atBatPrev = pt;
    if (kg.phase !== 'finished' && !finished) {
      kg.phase = 'result';
      this.kidResultTimer = this.followBallCamera ? 3.6 : c.kind === 'inplay' ? 2.8 : 1.6;
      if (this.hrCutPending) {
        this.hrCutPending = false;
        this.kidResultTimer = 7.2;
        this.playCutscene('homerun');
      }
    }
    this.hrCutPending = false;
    if ((kg.mode === 'derby' || kg.mode === 'match') && kg.score > kg.bestScore) {
      kg.bestScore = kg.score;
      try {
        localStorage.setItem('vf-kids-best-score', String(kg.bestScore));
      } catch {
        // ignore
      }
    }
    this.gameState.lastCall = kg.lastBanner;
    this.syncMatchToScoreboard();
    this.updateScoreboardTexture();
    this.callbacks.onGameUpdate({ ...this.gameState });
    this.emitKid();
  }

  private applyHitForPlayer(call: PlayCall, c: Contact): boolean {
    const kg = this.kidGame;
    const st = kg.stats;
    const ev = c.ev.toFixed(0);
    if (st) st.maxEv = Math.max(st.maxEv, Math.round(c.ev));
    if (call.kind === 'out') {
      this.audio.playBatCrack(0.5);
      kg.streak = 0;
      kg.lastPoints = 0;
      if (this.isMatchLike()) {
        if (st) {
          st.pa += 1;
          st.ab += 1;
        }
        kg.balls = 0;
        kg.strikes = 0;
        kg.abMarks = [];
        kg.outs += 1;
        let runs = 0;
        if (/popped/.test(call.label)) this.catcherStands();
        if (kg.outs < 3 && kg.bases[2] && /flied/.test(call.label)) {
          this.queueSacFly();
          kg.bases[2] = false;
          runs = 1;
          kg.homeScore += 1;
          if (st) st.rbi += 1;
        }
        kg.lastBanner = `${cap(call.label)}${runs ? ' — sac fly, run scores!' : ''} (${kg.outs} out${kg.outs === 1 ? '' : 's'})`;
        this.umpCall('out');
        this.callbacks.onCommentary?.(`${cap(call.label)}.`, 'pbp');
        if (kg.outs >= 3) return this.handleInningEnd();
        if (runs) return this.checkWalkoff();
        return false;
      }
      kg.lastBanner = `${cap(call.label)} (${ev} mph)`;
      if (kg.mode === 'practice') {
        kg.hintText = c.la < 10 ? 'Topped it: aim a little under the ball to lift it.' : c.la > 40 ? 'Got under it: aim a touch higher.' : 'Hit hard, right at a fielder. Pull or push it with timing.';
      }
      return false;
    }
    const bases = call.kind === 'homerun' ? 4 : call.kind === 'triple' ? 3 : call.kind === 'double' ? 2 : 1;
    this.audio.playBatCrack(bases === 4 ? 1 : bases >= 2 ? 0.82 : 0.62);
    this.startBatterRun(bases);
    this.audio.playCheer(bases === 4 ? 1 : bases >= 2 ? 0.75 : 0.45);
    kg.hits += 1;
    kg.stars += bases === 4 ? 3 : bases >= 2 ? 2 : 1;
    if (st) {
      st.pa += 1;
      st.ab += 1;
      st.h += 1;
      st.onbase += 1;
      if (bases >= 2) st.xbh += 1;
      if (bases === 4) st.hr += 1;
    }
    if (bases === 4) kg.homeRuns += 1;
    kg.streak = bases === 4 ? kg.streak + 1 : 0;
    const mult = Math.min(3, 1 + Math.floor((Math.max(1, kg.streak) - 1) / 2));
    const basePts = kg.difficulty === 'pro' ? 500 : kg.difficulty === 'allstar' ? 350 : 250;
    const pts =
      kg.mode === 'practice'
        ? 0
        : kg.mode === 'derby'
          ? bases === 4
            ? Math.round((this.motionSim?.carry ?? 400) * mult)
            : 0
          : bases === 4
            ? basePts * mult
            : bases >= 2
              ? 150
              : 75;
    kg.score += pts;
    kg.lastPoints = pts;
    if (this.isMatchLike()) {
      const res = this.advanceBases(kg.bases, bases);
      this.queueRunnerAdvance([...kg.bases] as [boolean, boolean, boolean], bases, 'hit');
      kg.bases = res.bases;
      kg.homeScore += res.runs;
      if (st) st.rbi += res.runs;
      kg.strikes = 0;
      kg.balls = 0;
      kg.abMarks = [];
      kg.lastBanner =
        bases === 4
          ? res.runs > 1
            ? `${res.runs}-RUN HOME RUN! (${ev} mph)`
            : `SOLO HOME RUN! (${ev} mph)`
          : `${cap(call.label)}${res.runs ? ` — ${res.runs === 1 ? 'a run scores' : `${res.runs} runs score`}!` : '!'}`;
    } else {
      kg.lastBanner =
        bases === 4
          ? kg.mode === 'derby'
            ? `HOME RUN! ${Math.round(this.motionSim?.carry ?? 0)} ft${mult > 1 ? ` · ${mult}x STREAK` : ''} (+${pts})`
            : `HOME RUN! (${ev} mph)`
          : `${cap(call.label)} (${ev} mph)`;
    }
    this.callbacks.onGameEvent?.(bases === 4 ? 'homerun' : 'hit');
    this.startBatterRun(bases);
    if (bases === 4) {
      this.hrCutPending = this.cutscenesOn;
      this.audio.playHomeRunStinger();
      if (this.motionSim) {
        const L = new THREE.Vector3(this.motionSim.landX, 0, this.motionSim.landZ);
        this.fireworks.show(L.multiplyScalar(0.9), kg.mode === 'derby' ? 3 : 6, (delay) => window.setTimeout(() => this.audio.playFireworkBoom(), delay + 380));
      }
      this.cheerTimer = 4.6;
      this.rowdieCelebrateTimer = 4.6;
      this.waveProgress = 0;
      this.spawnConfetti(new THREE.Vector3(0, 2, -20));
      this.rigs?.play('batter', 'celebrate');
      if (kg.mode !== 'practice') this.callbacks.onBattingBoost?.(6, 4500, 'Home Run excitement drew walk-up fans!');
      this.callbacks.onHomeRunHit?.();
      this.callbacks.onCommentary?.(`High and deep — gone! ${ev} miles per hour off the bat!`, 'pbp', true);
    } else {
      this.cheerTimer = bases >= 2 ? 2.8 : 1.8;
      if (bases >= 2 && kg.mode !== 'practice') this.callbacks.onBattingBoost?.(3, 1800, 'Big hit energized the crowd!');
      this.callbacks.onCommentary?.(`${cap(call.label)}!`, 'pbp');
    }
    if (this.isMatchLike()) return this.checkWalkoff();
    return false;
  }

  private applyHitForAi(call: PlayCall, c: Contact): boolean {
    const kg = this.kidGame;
    const d = kg.duel;
    if (!d) return false;
    const who = d.batter.name;
    if (call.kind === 'out') {
      this.audio.playBatCrack(0.5);
      this.audio.playCheer(0.4);
      kg.outs += 1;
      kg.balls = 0;
      kg.strikes = 0;
      kg.abMarks = [];
      let runs = 0;
      if (/popped/.test(call.label)) this.catcherStands();
      if (kg.outs < 3 && kg.bases[2] && /flied/.test(call.label)) {
        this.queueSacFly();
        kg.bases[2] = false;
        runs = 1;
        kg.awayScore += 1;
        d.r += 1;
      }
      kg.lastBanner = `${who} ${call.label}${runs ? ' — sac fly, a run scores' : ''} (${kg.outs} out${kg.outs === 1 ? '' : 's'})`;
      this.cheerTimer = 1.6;
      this.nextDuelBatter();
      if (kg.outs >= 3) return this.duelInningEnd();
      return false;
    }
    const bases = call.kind === 'homerun' ? 4 : call.kind === 'triple' ? 3 : call.kind === 'double' ? 2 : 1;
    this.audio.playBatCrack(bases === 4 ? 1 : 0.7);
    if (bases >= 2) this.audio.playBoo();
    const res = this.advanceBases(kg.bases, bases);
    this.queueRunnerAdvance([...kg.bases] as [boolean, boolean, boolean], bases, 'hit');
    kg.bases = res.bases;
    kg.awayScore += res.runs;
    d.r += res.runs;
    d.h += 1;
    kg.balls = 0;
    kg.strikes = 0;
    kg.abMarks = [];
    kg.lastBanner = `${who}: ${call.label}${res.runs ? ` — ${res.runs === 1 ? 'a run scores' : `${res.runs} runs score`}` : ''} (${c.ev.toFixed(0)} mph)`;
    this.callbacks.onCommentary?.(`${who} with a ${call.label}.`, 'pbp');
    this.nextDuelBatter();
    return false;
  }

  private finishTakenPitch() {
    const kg = this.kidGame;
    const pt = this.atBatPitch;
    if (!pt) return;
    let finished = false;
    if (kg.mode !== 'duel') learn(this.hitterBook, pt, { swung: false });
    this.scheduleThrowBack();
    this.pushMark(pt, pt.strike ? 'S' : 'B');
    if (kg.mode === 'derby' || kg.mode === 'targets') {
      kg.pitchesLeft = Math.max(0, kg.pitchesLeft - 1);
      kg.streak = 0;
      if (kg.targetChallenge) kg.targetChallenge.combo = 0;
      kg.lastBanner = pt.strike ? 'Taken for a strike. Swing at strikes!' : 'Ball — good take, still costs a pitch.';
    } else if (kg.mode === 'practice') {
      kg.lastBanner = pt.strike ? 'Strike — that one was hittable.' : 'Ball — nice take.';
    } else if (kg.mode === 'duel') {
      finished = pt.strike ? this.duelStrike('Called strike', true) : this.duelBall();
    } else {
      finished = pt.strike ? this.recordMatchStrike('Called strike') : this.recordBall();
    }
    this.atBatPrev = pt;
    kg.lastPoints = 0;
    if (!finished && kg.phase !== 'finished') {
      kg.phase = 'result';
      this.kidResultTimer = 1.4;
    }
    this.syncMatchToScoreboard();
    this.updateScoreboardTexture();
    this.callbacks.onGameUpdate({ ...this.gameState });
    this.emitKid();
  }

  private forceWalk(): number {
    const b = this.kidGame.bases;
    let runs = 0;
    if (b[0]) {
      if (b[1]) {
        if (b[2]) runs = 1;
        b[2] = true;
      }
      b[1] = true;
    }
    b[0] = true;
    return runs;
  }

  private recordBall(): boolean {
    const kg = this.kidGame;
    kg.balls += 1;
    if (kg.balls >= 4) {
      kg.balls = 0;
      kg.strikes = 0;
      this.queueRunnerAdvance([...kg.bases] as [boolean, boolean, boolean], 1, 'walk');
      const runs = this.forceWalk();
      kg.homeScore += runs;
      if (kg.stats) {
        kg.stats.bb += 1;
        kg.stats.pa += 1;
        kg.stats.onbase += 1;
        kg.stats.rbi += runs;
      }
      kg.abMarks = [];
      this.atBatPrev = undefined;
      kg.lastBanner = runs ? 'Ball four with the bases loaded — a run scores!' : 'Ball four. Take your base.';
      this.umpCall('safe');
      return this.checkWalkoff();
    }
    kg.lastBanner = `Ball ${kg.balls} (${kg.balls}-${kg.strikes})`;
    return false;
  }

  // ------------------------------------------------------------------ Pitcher's Duel
  private setupDuel(diff: DifficultyMode, level: CareerLevel | null) {
    const kg = this.kidGame;
    this.duelLineup = level?.lineup ?? DUEL_LINEUP[diff];
    this.duelIdx = 0;
    kg.duel = { batter: { ...this.duelLineup[0] }, arsenal: [...(level?.arsenal ?? DUEL_ARSENAL)], k: 0, bb: 0, h: 0, r: 0, pitchCount: 0, fatigue: 0 };
    kg.inning = level?.setup.startInning ?? 1;
    kg.totalInnings = level ? level.setup.startInning + level.setup.innings - 1 : 3;
    kg.homeScore = level?.setup.home ?? 2;
    kg.awayScore = level?.setup.away ?? 0;
    kg.outs = level?.setup.outs ?? 0;
    kg.bases = level ? ([...level.setup.bases] as [boolean, boolean, boolean]) : [false, false, false];
    kg.opponent = { name: 'Opposing lineup', team: level ? 'the visitors' : diff === 'pro' ? 'Capital City Monarchs' : 'Ohio Valley Ironmen', bio: '' };
    kg.reach = 0;
    kg.lastBanner = level ? `${level.title} — protect the lead` : `Pitcher's Duel — protect a ${kg.homeScore}-${kg.awayScore} lead for ${kg.totalInnings} innings`;
    kg.hintText = 'Pick a pitch, tap a target, then stop the meter in the center.';
    this.field.derbyTargetsGroup.visible = false;
  }

  public throwDuelPitch(type: string, tx: number, ty: number, meter: number) {
    const kg = this.kidGame;
    const d = kg.duel;
    if (!kg.active || kg.mode !== 'duel' || kg.phase !== 'ready' || !d) return;
    const spec = PITCHES[type as PitchType];
    if (!spec) return;
    const m = THREE.MathUtils.clamp(meter, -1, 1);
    const sd = Math.max(0.03, 0.05 + Math.abs(m) * 0.5 + d.fatigue * 0.25 - this.perks.command * 0.012);
    const x = tx + gauss() * sd + m * 0.22;
    const y = ty + gauss() * sd;
    const mph = spec.mph + (Math.abs(m) < 0.12 ? 1.5 : 0) - d.fatigue * 3 + gauss() * 0.6;
    const pitch: ThrownPitch = {
      type: spec.type,
      mph,
      targetX: tx,
      targetY: ty,
      x,
      y,
      breakX: spec.breakX * (1 - d.fatigue * 0.3),
      breakY: spec.breakY * (1 - d.fatigue * 0.3),
      strike: inZone(x, y),
      intent: '',
    };
    d.pitchCount += 1;
    d.fatigue = Math.max(0, (d.pitchCount - 25) / 40);
    d.target = { x: tx, y: ty };
    this.callbacks.onGameEvent?.('throw');
    this.duelAiSwing = aiHitterSwing(d.batter, pitch, { balls: kg.balls, strikes: kg.strikes }, this.atBatPrev);
    this.duelSwingDone = false;
    const cfg = this.getDifficultyConfig(kg.difficulty);
    this.startPitchFlight(pitch, cfg.pitchDur);
    if (kg.pitchInfo) kg.pitchInfo.revealed = true;
    kg.lastBanner = `${spec.type} · ${Math.round(mph)} mph`;
    this.callbacks.onKidGameUpdate?.({ ...kg });
  }

  private duelStrike(msg: string, looking: boolean): boolean {
    const kg = this.kidGame;
    const d = kg.duel;
    if (!d) return false;
    kg.strikes += 1;
    if (kg.strikes >= 3) {
      d.k += 1;
      kg.outs += 1;
      kg.strikes = 0;
      kg.balls = 0;
      kg.abMarks = [];
      this.umpCall('out');
      this.audio.playCheer(0.7);
      this.cheerTimer = 2.4;
      kg.lastBanner = `STRIKEOUT! ${d.batter.name} ${looking ? 'is caught looking' : 'goes down swinging'} (${kg.outs} out${kg.outs === 1 ? '' : 's'})`;
      this.callbacks.onCommentary?.(`Struck him out! ${d.batter.name} ${looking ? 'watched strike three' : 'swung through it'}.`, 'pbp');
      this.nextDuelBatter();
      if (kg.outs >= 3) return this.duelInningEnd();
      return false;
    }
    this.umpCall('strike');
    kg.lastBanner = `${msg} (${kg.balls}-${kg.strikes})`;
    return false;
  }

  private duelBall(): boolean {
    const kg = this.kidGame;
    const d = kg.duel;
    if (!d) return false;
    kg.balls += 1;
    if (kg.balls >= 4) {
      kg.balls = 0;
      kg.strikes = 0;
      kg.abMarks = [];
      const runs = this.forceWalk();
      kg.awayScore += runs;
      d.r += runs;
      d.bb += 1;
      kg.lastBanner = `Ball four — ${d.batter.name} walks${runs ? ' and a run is forced in' : ''}.`;
      this.nextDuelBatter();
      return false;
    }
    kg.lastBanner = `Ball ${kg.balls} (${kg.balls}-${kg.strikes})`;
    return false;
  }

  private nextDuelBatter() {
    const d = this.kidGame.duel;
    if (!d || !this.duelLineup.length) return;
    this.duelIdx = (this.duelIdx + 1) % this.duelLineup.length;
    d.batter = { ...this.duelLineup[this.duelIdx] };
    this.atBatPrev = undefined;
    this.dressPlayers();
  }

  private duelInningEnd(): boolean {
    const kg = this.kidGame;
    kg.outs = 0;
    kg.balls = 0;
    kg.strikes = 0;
    kg.bases = [false, false, false];
    if (kg.inning >= kg.totalInnings) return this.endMatch();
    const rate = this.careerLevel?.otherSideRunRate ?? 0.3;
    const ours = Math.random() < rate ? 1 : 0;
    kg.homeScore += ours;
    kg.inning += 1;
    kg.lastBanner = `Side retired!${ours ? ' Your offense adds a run.' : ''} Inning ${kg.inning}.`;
    return false;
  }

  // ------------------------------------------------------------------ Career
  public startCareerLevel(level: CareerLevel, perks: { contact: number; power: number; eye: number; clutch: number; command: number }) {
    this.startKidGame(level.difficulty, level.kind === 'pitch' ? 'duel' : 'career');
    this.envLock = null;
    this.setHourOfDay(level.hour);
    this.setWeather(level.weather);
    this.envLock = { hour: level.hour, weather: level.weather };
    this.perks = { ...perks };
    this.careerLevel = level;
    const kg = this.kidGame;
    if (level.kind === 'pitch') {
      this.setupDuel(level.difficulty, level);
    } else {
      kg.inning = level.setup.startInning;
      kg.totalInnings = level.setup.startInning + level.setup.innings - 1;
      kg.outs = level.setup.outs;
      kg.bases = [...level.setup.bases] as [boolean, boolean, boolean];
      kg.homeScore = level.setup.home;
      kg.awayScore = level.setup.away;
      if (level.pitcher) {
        this.atBatPitcher = level.pitcher;
        kg.opponent = { name: level.pitcher.name, team: level.pitcher.team, bio: level.pitcher.bio };
      }
      kg.reach = this.batterReach();
      kg.lastBanner = `${level.title} — ${level.setting}`;
      kg.hintText = kg.reach ? 'Drag the circle where the ball will cross. Space or tap to swing.' : 'Space or tap SWING when the ball reaches the plate.';
    }
    kg.career = { levelId: level.id, title: level.title, objectives: level.objectives.map((o) => ({ label: o.label, done: false })) };
    this.dressPlayers();
    this.returnCameraToPlate(true);
    this.syncMatchToScoreboard();
    this.updateScoreboardTexture();
    this.callbacks.onGameUpdate({ ...this.gameState });
    this.emitKid();
  }

  private playerName = 'ROOKIE';
  public setPlayerName(name: string) {
    this.playerName = (name || 'Rookie').toUpperCase().slice(0, 14);
  }

  /** Dresses the scene for the current mode: who bats, names on jerseys, batter handedness. */
  private dressPlayers() {
    const kg = this.kidGame;
    const b = this.actors.players.batter;
    let hand: 'R' | 'L' = 'R';
    if (kg.active && kg.mode === 'duel' && kg.duel) {
      hand = kg.duel.batter.bats;
      this.rigs?.setBattingTeam('away');
      const num = String(((kg.duel.batter.name.length * 7) % 60) + 1);
      this.rigs?.setNameplate('batter', kg.duel.batter.name.split(' ').slice(-1)[0], num);
      this.rigs?.setNameplate('pitcher', this.playerName, '27');
    } else if (kg.active) {
      this.rigs?.setBattingTeam('home');
      this.rigs?.setNameplate('batter', this.playerName, '27');
      this.rigs?.setNameplate('pitcher', (this.atBatPitcher.name.replace(/".*"\s*/, '').split(' ').slice(-1)[0] || 'ACE'), String((this.atBatPitcher.name.length * 3) % 50 + 10));
    } else {
      this.rigs?.setBattingTeam('away');
      this.rigs?.setNameplate('batter', 'MERCER', '27');
      this.rigs?.setNameplate('pitcher', 'CALLOWAY', '34');
    }
    if (b) {
      b.homePos.x = hand === 'L' ? 3.6 : -3.6;
      b.group.position.x = b.homePos.x;
      b.group.rotation.y = hand === 'L' ? -Math.PI * 0.48 : Math.PI * 0.48;
    }
    this.rigs?.setBatterHand(hand);
  }

  public setPerks(perks: { contact: number; power: number; eye: number; clutch: number; command: number }) {
    this.perks = { ...perks };
    this.kidGame.reach = this.batterReach();
  }

  private recordMatchStrike(msg: string): boolean {
    this.kidGame.strikes += 1;
    if (this.kidGame.strikes >= 3) {
      this.kidGame.strikes = 0;
      this.kidGame.balls = 0;
      this.kidGame.outs += 1;
      this.kidGame.abMarks = [];
      this.atBatPrev = undefined;
      if (this.kidGame.stats) {
        this.kidGame.stats.k += 1;
        this.kidGame.stats.pa += 1;
        this.kidGame.stats.ab += 1;
      }
      if (this.kidGame.outs >= 3) {
        return this.handleInningEnd();
      }
      this.umpCall('out');
      this.kidGame.lastBanner = `STRIKE THREE! (${this.kidGame.outs} out${this.kidGame.outs > 1 ? 's' : ''})`;
      this.callbacks.onCommentary?.(`Strike three! Batter is out.`, 'pbp');
    } else {
      this.umpCall('strike');
      this.kidGame.lastBanner = `${msg} (${this.kidGame.balls}-${this.kidGame.strikes})`;
    }
    return false;
  }

  private handleInningEnd(): boolean {
    const kg = this.kidGame;
    kg.outs = 0;
    kg.bases = [false, false, false];
    kg.abMarks = [];
    const career = kg.mode === 'career';
    if (kg.inning >= kg.totalInnings && (career || kg.homeScore !== kg.awayScore)) {
      return this.endMatch();
    }
    // Opponent's half-inning is simulated quickly
    const rate = career ? (this.careerLevel?.otherSideRunRate ?? 0) : 0.42;
    const awayRuns = Math.random() < rate ? (Math.random() < 0.25 ? 2 : 1) : 0;
    kg.awayScore += awayRuns;
    kg.inning += 1;
    const opp = kg.opponent?.team ?? 'Toledo';
    this.pendingCutscene = { id: 'inning', label: `Middle of the ${kg.inning}${this.ordinal(kg.inning)} · You ${kg.homeScore}, ${opp} ${kg.awayScore}` };
    this.callbacks.onGameEvent?.('inning');
    kg.lastBanner =
      awayRuns > 0
        ? `3 outs! ${opp} scored ${awayRuns} — your half of the ${kg.inning}${this.ordinal(kg.inning)} is up!`
        : `3 outs! Scoreless frame — your half of the ${kg.inning}${this.ordinal(kg.inning)} is up!`;
    return false;
  }

  private ordinal(n: number) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return s[(v - 20) % 10] || s[v] || s[0];
  }

  /** Ends a match, Career level or Pitcher's Duel and reports the result. */
  private endMatch(): boolean {
    const kg = this.kidGame;
    kg.phase = 'finished';
    const won = kg.homeScore > kg.awayScore;
    const opp = kg.opponent?.team ?? 'Toledo';
    kg.lastBanner = won
      ? `${kg.mode === 'match' ? 'INDY WINS' : 'YOU WIN'} ${kg.homeScore}–${kg.awayScore}!`
      : `Final: ${opp} ${kg.awayScore}–${kg.homeScore}`;
    if (this.careerLevel) this.finishCareer(won);
    this.callbacks.onGameEvent?.('finished');
    if (won) this.fireworksShow(8);
    if (this.cutscenesOn) {
      const label = kg.lastBanner;
      window.setTimeout(() => {
        if (this.kidGame.phase === 'finished') this.playCutscene('recap', label);
      }, 1600);
    }
    this.callbacks.onRoundFinished?.({
      mode: kg.mode,
      difficulty: kg.difficulty,
      score: kg.score,
      homeRuns: kg.homeRuns,
      hits: kg.hits,
    });
    const celebrate = kg.career ? !!kg.career.won : won;
    if (celebrate) {
      this.cheerTimer = 5.2;
      this.spawnConfetti(new THREE.Vector3(0, 2, -20));
      if (kg.mode === 'clutch') {
        this.spawnFireworksShow(7);
      }
      this.rigs?.play('pitcher', 'celebrate');
      this.callbacks.onCommentary?.(
        kg.mode === 'match' || kg.mode === 'clutch'
          ? `Indy wins it ${kg.homeScore} to ${kg.awayScore} at Victory Field!`
          : `That's the ballgame! ${kg.lastBanner}`,
        'pbp',
        true,
      );
    }
    return true;
  }

  /** Walk-off: the home side takes the lead in the last inning. */
  private checkWalkoff(): boolean {
    const kg = this.kidGame;
    if ((kg.mode === 'match' || kg.mode === 'career' || kg.mode === 'clutch') && kg.inning >= kg.totalInnings && kg.homeScore > kg.awayScore) {
      this.rigs?.play('batter', 'celebrate');
      this.spawnFireworksShow(6);
      this.callbacks.onCommentary?.('Walk-off! They are mobbing at home plate!', 'pbp', true);
      return this.endMatch();
    }
    return false;
  }

  private evaluateObjectives(final: boolean, won: boolean) {
    const lvl = this.careerLevel;
    if (!lvl) return [];
    const st = this.kidGame.stats ?? { pa: 0, ab: 0, h: 0, hr: 0, xbh: 0, rbi: 0, bb: 0, k: 0, maxEv: 0, onbase: 0 };
    const d = this.kidGame.duel;
    return lvl.objectives.map((o) => {
      let done = false;
      switch (o.type) {
        case 'win': done = final && won; break;
        case 'hits': done = st.h >= o.target; break;
        case 'hr': done = st.hr >= o.target; break;
        case 'rbi': done = st.rbi >= o.target; break;
        case 'xbh': done = st.xbh >= o.target; break;
        case 'walks': done = st.bb >= o.target; break;
        case 'onbase': done = st.onbase >= o.target; break;
        case 'ev': done = st.maxEv >= o.target; break;
        case 'maxK': done = final && st.k <= o.target; break;
        case 'k': done = (d?.k ?? 0) >= o.target; break;
        case 'maxRuns': done = final && (d?.r ?? 0) <= o.target; break;
        case 'maxWalks': done = final && (d?.bb ?? 0) <= o.target; break;
      }
      return { label: o.label, done };
    });
  }

  private finishCareer(won: boolean) {
    const lvl = this.careerLevel;
    const kg = this.kidGame;
    if (!lvl || !kg.career) return;
    const objs = this.evaluateObjectives(true, won);
    const passed = objs[0]?.done ?? false;
    const stars = passed ? 1 + objs.slice(1).filter((o) => o.done).length : 0;
    kg.career = { ...kg.career, objectives: objs, won: passed, stars };
    kg.lastBanner = passed ? `${lvl.title} complete! ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : `${lvl.title}: objective missed. Try again!`;
    this.callbacks.onCareerFinished?.({ levelId: lvl.id, won: passed, stars, objectives: objs });
  }

  private spawnConfetti(origin: THREE.Vector3) {
    this.confettiActive = true;
    for (let i = 0; i < this.confettiParticles.length; i++) {
      const p = this.confettiParticles[i];
      p.x = origin.x + (Math.random() - 0.5) * 4;
      p.y = origin.y + 7.5;
      p.z = origin.z + (Math.random() - 0.5) * 4;
      const a = Math.random() * Math.PI * 2;
      const spd = 12 + Math.random() * 28;
      p.vx = Math.cos(a) * spd;
      p.vy = 22 + Math.random() * 26;
      p.vz = Math.sin(a) * spd;
      p.rx = Math.random() * 6;
      p.ry = Math.random() * 6;
      p.life = 2.6 + Math.random() * 1.6;
    }
  }

  private applyEnvironmentState(initial = false) {
    const h = this.hourOfDay;
    // Daylight factor: 0 = deep night, 1 = midday
    const dayAngle = ((h - 6) / 12) * Math.PI; // 6am -> 0, 12pm -> PI/2, 6pm -> PI
    const sunElev = Math.sin(dayAngle);
    const isDay = sunElev > 0;

    // Position sun arc across Victory Field (rising east/RF, setting west/LF behind downtown sky!)
    const sunX = Math.cos(dayAngle) * 580;
    const sunY = Math.max(sunElev * 520, 45);
    const sunZ = -180 + Math.sin(dayAngle) * 160;
    this.sunLight.position.set(isDay ? sunX : -220, isDay ? sunY : 360, isDay ? sunZ : 240);

    // Blend sky zenith & horizon colors smoothly (zero allocation)
    const top = _tmpTop;
    const hor = _tmpHor;
    let glowStrength = 0.0;
    let lightNightMix = 0.0; // 0 = full day, 1 = full night (stadium lights ON!)

    if (sunElev > 0.25) {
      top.copy(_zenithDay);
      hor.copy(_horizonDay);
      glowStrength = 0.55;
      lightNightMix = 0;
    } else if (sunElev > -0.14) {
      const t = (sunElev + 0.14) / 0.39; // 0 = night edge, 1 = golden edge
      if (t > 0.5) {
        const k = (t - 0.5) * 2;
        top.lerpColors(_zenithSunset, _zenithDay, k);
        hor.lerpColors(_horizonSunset, _horizonDay, k);
        glowStrength = THREE.MathUtils.lerp(1.0, 0.55, k);
        lightNightMix = THREE.MathUtils.lerp(0.65, 0.0, k);
      } else {
        const k = t * 2;
        top.lerpColors(_zenithNight, _zenithSunset, k);
        hor.lerpColors(_horizonNight, _horizonSunset, k);
        glowStrength = THREE.MathUtils.lerp(0.0, 1.0, k);
        lightNightMix = THREE.MathUtils.lerp(1.0, 0.65, k);
      }
    } else {
      top.copy(_zenithNight);
      hor.copy(_horizonNight);
      glowStrength = 0.0;
      lightNightMix = 1.0;
    }

    // Weather atmosphere override
    const isRain = this.weather === 'rain' || this.weather === 'storm';
    const isSnow = this.weather === 'snow';
    const isFog = this.weather === 'fog';
    const isOvercast = this.weather === 'overcast' || isRain || isSnow || isFog;

    if (this.weather === 'storm') {
      top.lerp(_stormColor, 0.85);
      hor.lerp(_stormColor, 0.8);
      glowStrength *= 0.1;
      lightNightMix = Math.max(lightNightMix, 0.85);
    } else if (isFog) {
      top.lerp(_fogTop, 0.84);
      hor.lerp(_fogHor, 0.88);
      glowStrength *= 0.15;
      lightNightMix = Math.max(lightNightMix, 0.52);
    } else if (this.weather === 'rain' || this.weather === 'overcast') {
      top.lerp(_overcastColor, 0.72);
      hor.lerp(_overcastColor, 0.68);
      glowStrength *= 0.2;
      lightNightMix = Math.max(lightNightMix, 0.45);
    } else if (this.weather === 'snow') {
      top.lerp(_snowTop, 0.75);
      hor.lerp(_snowHor, 0.72);
      glowStrength *= 0.25;
      lightNightMix = Math.max(lightNightMix, 0.3);
    }

    this.skyMat.uniforms.topColor.value.copy(top);
    this.skyMat.uniforms.horizonColor.value.copy(hor);
    this.skyMat.uniforms.sunDir.value.copy(this.sunLight.position).normalize();
    this.skyMat.uniforms.sunGlowStrength.value = glowStrength;
    const grey = this.weather === 'storm' || this.weather === 'rain' || this.weather === 'overcast' || isFog;
    this.skyMat.uniforms.cloudAmount.value = this.photoClouds ? (grey ? 0.25 : 0.9) : 0;
    this.skyMat.uniforms.sunGlowColor.value.copy(sunElev > 0.25 ? _sunColorDay : _sunColorSunset);

    // Match fog to horizon seamlessly
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(hor);
    fog.density =
      this.weather === 'fog'
        ? 0.00245
        : this.weather === 'storm'
          ? 0.00095
          : this.weather === 'rain'
            ? 0.00072
            : this.weather === 'snow'
              ? 0.0008
              : this.weather === 'overcast'
                ? 0.00052
                : 0.00024;

    // Stars & cloud visibility
    this.starMat.opacity = isOvercast ? 0 : Math.max(0, lightNightMix - 0.35) * 1.1;
    this.clouds.forEach((cg) => {
      cg.visible = !this.photoClouds;
      cg.children.forEach((m) => {
        const mat = (m as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (this.weather === 'storm') {
          mat.color.setHex(0x283240);
          mat.opacity = 0.92;
        } else if (isOvercast) {
          mat.color.setHex(0x8894a1);
          mat.opacity = 0.88;
        } else {
          mat.color.lerpColors(_cloudWhite, _cloudSunset, glowStrength * 0.45);
          mat.opacity = this.weather === 'partly' ? 0.82 : 0.42;
        }
      });
    });

    // Crisp warm-sun vs cool-sky contrast — stadium floodlights keep grass green at night without glare
    const baseSun = sunElev > 0.2 ? 1.62 : sunElev > -0.08 ? 1.24 : 0.92;
    this.sunLight.intensity =
      (isOvercast ? baseSun * 0.72 : baseSun) + this.lightningFlash * 1.6;
    this.sunLight.color.copy(
      this.lightningFlash > 0.2
        ? _lightningColor
        : sunElev > 0.25
          ? _sunColorDay
          : sunElev > -0.08
            ? _sunColorSunset
            : _moonColor,
    );
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.68, 0.52, lightNightMix);
    this.rimLight.intensity = THREE.MathUtils.lerp(0.30, 0.45, lightNightMix);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.38, 0.22, lightNightMix);

    // Clear stadium floodlight racks & restrained high-altitude beam flare (keeps field & players sharp!)
    const towerGlow = THREE.MathUtils.clamp(lightNightMix * 1.0, 0, 1);
    this.stadium.floodlightHeads.forEach((m) => {
      m.emissiveIntensity = 0.06 + towerGlow * 0.55;
    });
    this.stadium.floodlightCones.forEach((cone) => {
      const cm = cone.material as THREE.MeshBasicMaterial;
      cm.opacity = towerGlow * 0.04;
      cone.visible = towerGlow > 0.2;
    });

    // Skyline & stadium suite warm windows (soft cozy glow, not neon!)
    this.skyline.windowMaterials.forEach((m) => {
      m.emissiveIntensity = 0.04 + lightNightMix * 0.4;
    });
    this.stadium.windowMats.forEach((m) => {
      m.emissiveIntensity = 0.06 + lightNightMix * 0.36;
    });
    this.venues.emissiveMats.forEach((m) => {
      m.emissiveIntensity = 0.16 + lightNightMix * 0.28;
    });

    // Street car headlight beam cones glow softly at dusk/night/fog/storm
    this.skyline.headlightBeamMat.opacity =
      lightNightMix > 0.35 ? Math.min(0.42, (lightNightMix - 0.35) * 0.65) : 0;

    // Precipitation, umbrellas & matte turf (zero harsh glare!)
    this.rainLines.visible = isRain;
    this.snowPoints.visible = isSnow;
    this.actors.crowd.umbrellas.visible = isRain;
    this.field.fieldMaterial.roughness = isRain ? 0.85 : 0.94;
    this.field.fieldMaterial.color.setHex(isRain ? 0xddebe0 : 0xffffff);

    if (!initial) {
      this.updateScoreboardTexture();
    }
  }

  private formatClockText() {
    const h24 = Math.floor(this.hourOfDay);
    const mins = Math.floor((this.hourOfDay - h24) * 60);
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(mins).padStart(2, '0')} ${ampm}`;
  }

  private updateScoreboardTexture() {
    const tel = this.physics ? this.physics.getTelemetry() : { lastExitVeloMph: 0, lastProjectedDistFt: 0 };
    this.stadium.scoreboard.update(this.gameState, this.formatClockText(), tel.lastExitVeloMph, tel.lastProjectedDistFt);
  }

  private updateKidGameLoop(dt: number) {
    if (this.kidPaused) return;
    this.updateRunners(dt);
    if (this.runPath && this.kidGame.phase === 'result') this.updateBatterRun(dt);
    const { pitcher, batter, leftField, centerField, rightField } = this.actors.players;
    this.physics.setWeather(this.weather, this.elapsed);

    if (this.kidSwingTimer > 0 && batter.batPivot) {
      this.kidSwingTimer += dt;
      const st = Math.min(1, this.kidSwingTimer / 0.14);
      batter.batPivot.rotation.y = THREE.MathUtils.lerp(0.35, -2.38, st);
    }

    if (this.kidGame.phase !== 'result') this.moveHome(dt);
    if (this.kidGame.phase === 'ready' || this.kidGame.phase === 'finished') {
      if (this.ballReturn) {
        // catcher throws it back to the mound on a soft arc
        this.ballReturn.t += dt / 0.75;
        const k = Math.min(1, this.ballReturn.t);
        const b = this.actors.baseball.position;
        b.lerpVectors(this.ballReturn.from, _vec3b.set(0.8, 5.4, -59), k);
        b.y += Math.sin(k * Math.PI) * 4;
        if (k >= 1) this.ballReturn = null;
      } else this.actors.baseball.position.set(0.8, 5.4, -59);
      this.kidSwingTimer = 0;
      if (batter.batPivot) batter.batPivot.rotation.y = THREE.MathUtils.damp(batter.batPivot.rotation.y, 0.3, 6, dt);
      pitcher.rightArm.rotation.x = THREE.MathUtils.damp(pitcher.rightArm.rotation.x, 0, 5, dt);
      pitcher.leftLeg.rotation.x = THREE.MathUtils.damp(pitcher.leftLeg.rotation.x, 0, 5, dt);
    } else if (this.kidGame.phase === 'pitching') {
      this.kidPitchElapsed += dt;
      const p = Math.max(0, this.kidPitchElapsed) / this.kidPitchDuration;
      if (!this.pitchReleased && this.kidPitchElapsed >= 0) {
        this.pitchReleased = true;
        this.audio.playPitchWhoosh();
        if (!this.kidSwung) this.rigs?.nudge('batter', -0.22, 0.32);
        ['firstBase', 'secondBase', 'shortstop', 'thirdBase', 'leftField', 'centerField', 'rightField'].forEach((r) => this.rigs?.nudge(r, 0.7, 0.5));
      }
      this.kidGame.timingProgress = Math.min(1.18, p);
      if (!this.pitchReleased && this.kidPitchElapsed >= 0) {
        this.pitchReleased = true;
        this.audio.playPitchWhoosh();
        // batter loads, fielders take their prep step
        if (!this.kidSwung) this.rigs?.nudge('batter', -0.22, 0.32);
        ['firstBase', 'secondBase', 'shortstop', 'thirdBase', 'leftField', 'centerField', 'rightField'].forEach((r) => this.rigs?.nudge(r, 0.7, 0.5));
      }

      // Visual pitcher windup early in pitch
      if (p < 0.22) {
        const w = p / 0.22;
        pitcher.leftLeg.rotation.x = Math.sin(w * Math.PI) * -0.95;
        pitcher.rightArm.rotation.x = Math.sin(w * Math.PI) * -1.8;
      } else {
        pitcher.leftLeg.rotation.x = THREE.MathUtils.damp(pitcher.leftLeg.rotation.x, 0, 8, dt);
        pitcher.rightArm.rotation.x = THREE.MathUtils.damp(pitcher.rightArm.rotation.x, 0.7, 8, dt);
      }

      // Pitch flight: aimed line plus late break that finishes exactly at the plate crossing point
      const pt = this.atBatPitch;
      const t = THREE.MathUtils.clamp(p, 0, 1.15);
      if (pt) {
        const bx = -pt.breakX;
        const sx = 0.8;
        const sy = 5.9;
        const sz = -56.5;
        const tt = Math.min(1, t);
        const ex = pt.x - bx;
        const ey = pt.y - pt.breakY;
        let x = sx + (ex - sx) * tt + bx * tt * tt;
        let y = sy + (ey - sy) * tt + pt.breakY * tt * tt + Math.sin(tt * Math.PI) * 0.9 * (92 / pt.mph);
        const z = Math.min(4.6, THREE.MathUtils.lerp(sz, 0, t));
        if (t > 1) {
          const k = t - 1;
          x += (pt.x - sx) * k * 0.2;
          y -= k * 3;
        }
        if (this.kidPitchElapsed < 0) this.actors.baseball.position.set(0.8, 6.2, -58.8);
        else this.actors.baseball.position.set(x, Math.max(0.5, y), z);
        const info = this.kidGame.pitchInfo;
        if (info) {
          info.progress = t;
          const revealAt =
            this.kidGame.mode === 'duel' || this.kidGame.difficulty === 'easy'
              ? 0
              : (this.kidGame.difficulty === 'allstar' ? 0.32 : 0.5) - this.perks.eye * 0.07;
          info.revealed = t >= revealAt;
        }
        // close takes sometimes get a check swing from the AI hitter
        if (this.kidGame.mode === 'duel' && !this.aiCheckDone && this.duelAiSwing && !this.duelAiSwing.swing && t >= 0.9) {
          this.aiCheckDone = true;
          const edge = Math.abs(Math.abs(pt.x) - 0.71) < 0.25 || Math.abs(pt.y - 1.6) < 0.25 || Math.abs(pt.y - 3.5) < 0.25;
          if (edge && Math.random() < 0.45) this.rigs?.checkSwing('batter');
        }
        // In Pitcher's Duel the AI hitter swings on his own timing
        if (this.kidGame.mode === 'duel' && !this.duelSwingDone && this.duelAiSwing?.swing && this.duelAiSwing.input) {
          if (t >= 0.97 + this.duelAiSwing.input.timingErr) {
            this.duelSwingDone = true;
            this.kidSwung = true;
            this.kidSwingTimer = 0.001;
            this.rigs?.play('batter', 'swing', 0.1);
            this.resolveContact(pt, evaluateSwing(pt, this.duelAiSwing.input), false);
          }
        }
      }

      if (this.kidGame.phase === 'pitching' && p >= 1.16) {
        this.audio.playMittPop();
        this.finishTakenPitch();
      } else if (this.elapsed - this.lastKidEmit > 0.03) {
        this.lastKidEmit = this.elapsed;
        this.callbacks.onKidGameUpdate?.({ ...this.kidGame });
      }
    } else if (this.kidGame.phase === 'result') {
      this.physics.step(dt);
      if (this.physics.active) {
        this.actors.baseball.position.copy(this.physics.pos);
        if (this.activeRecord.length > 0 && this.activeRecord.length < 180) {
          this.activeRecord.push(this.physics.pos.clone());
        }
        if (this.physics.hitWall) {
          this.audio.playWallThud();
          this.physics.hitWall = false;
        }
        this.kidGame.lastDistanceFt = Math.round(this.physics.lastDistanceFt);
        const bx = this.physics.pos.x;
        const bz = this.physics.pos.z;
        const lx = this.motionSim?.landX ?? bx;
        const lz = this.motionSim?.landZ ?? bz;
        const chaser = lx < -45 ? leftField : lx > 45 ? rightField : centerField;
        // read the ball, then run a route to where it comes down
        const dist = this.moveToward(chaser, THREE.MathUtils.clamp(lx, -215, 215), THREE.MathUtils.clamp(lz, -385, -140), dt, 27, 34);
        if (!this.chaserThrew && this.lastCallKind === 'out' && this.physics.vel.y < 0 && this.physics.pos.y < 8 && dist < 12 && Math.hypot(bx - chaser.group.position.x, bz - chaser.group.position.z) < 10) {
          this.chaserThrew = true;
          this.physics.active = false;
          this.actors.baseball.position.set(chaser.group.position.x, 5.5, chaser.group.position.z);
          this.audio.playMittPop();
          window.setTimeout(() => this.rigs?.play(chaser.role, 'throw', 0.1), 250);
        }

        // Check Derby & Target Blitz outfield target ring hits when ball lands in the outfield!
        if ((this.kidGame.mode === 'derby' || this.kidGame.mode === 'practice') && !this.kidBonusAwarded && this.physics.bounceCount >= 1) {
          const targets: [number, number][] = [[-125, -270], [0, -320], [125, -270]];
          for (const [tx, tz] of targets) {
            if (Math.hypot(bx - tx, bz - tz) <= 32) {
              this.kidBonusAwarded = true;
              this.kidGame.hitTargetBonus = true;
              if (this.kidGame.mode === 'derby') {
                this.kidGame.score += 150;
                this.kidGame.lastPoints += 150;
              }
              this.kidGame.lastBanner = 'BONUS TARGET HIT! +150 pts!';
              this.audio.playChime();
              this.spawnConfetti(new THREE.Vector3(tx, 3, tz));
              this.callbacks.onKidGameUpdate?.({ ...this.kidGame });
              break;
            }
          }
        } else if (this.kidGame.mode === 'targets' && !this.kidBonusAwarded && this.physics.bounceCount >= 1 && this.kidGame.targetChallenge) {
          const tc = this.kidGame.targetChallenge;
          if (Math.hypot(bx - tc.targetX, bz - tc.targetZ) <= tc.radius) {
            this.kidBonusAwarded = true;
            this.kidGame.hitTargetBonus = true;
            const nextCombo = tc.combo + 1;
            const nextHits = tc.targetsHit + 1;
            const pts = 250 * nextCombo;
            this.kidGame.score += pts;
            this.kidGame.lastPoints += pts;
            this.kidGame.lastBanner = `BULLSEYE ${tc.targetName.toUpperCase()}! +${pts} pts (${nextCombo}x)`;
            this.audio.playChime();
            this.audio.triggerRallyClap();
            this.spawnConfetti(new THREE.Vector3(tc.targetX, 3, tc.targetZ));
            this.spawnFireworksShow(2);
            this.callbacks.onTargetHit?.(nextCombo);
            this.placeTargetBlitzSpot(this.targetRingSpotIdx + 1 + Math.floor(Math.random() * 2), nextCombo, nextHits);
            this.callbacks.onKidGameUpdate?.({ ...this.kidGame });
          }
        }

        // Dynamic Follow-Ball Camera using selected smooth style!
        if (this.followBallCamera && !this.userManualHold && this.physics.pos.z < -20) {
          this.applySmoothFollowCamera(this.physics.pos, dt);
        }
      }

      this.kidResultTimer -= dt;
      if (this.kidResultTimer <= 0) {
        if (this.activeRecord.length >= 10) {
          this.lastReplayPath = [...this.activeRecord];
          this.activeRecord = [];
        }
        // the batter is the next batter now; fielders jog back to their spots (see moveHome)
        const bat = this.actors.players.batter;
        if (bat) bat.group.position.set(bat.homePos.x, bat.homePos.y, bat.homePos.z);
        this.runPath = null;
        if ((this.kidGame.mode === 'derby' || this.kidGame.mode === 'targets') && this.kidGame.pitchesLeft <= 0) {
          this.callbacks.onGameEvent?.('finished');
          this.kidGame.phase = 'finished';
          if (this.kidGame.score > this.kidGame.bestScore) {
            this.kidGame.bestScore = this.kidGame.score;
          }
          this.kidGame.lastBanner =
            this.kidGame.mode === 'targets'
              ? `Target Blitz Complete: ${this.kidGame.score} pts · ${this.kidGame.targetChallenge?.targetsHit ?? 0} Bullseyes!`
              : `Final Score: ${this.kidGame.score} pts · ${this.kidGame.homeRuns} Home Runs!`;
          this.spawnFireworksShow(5);
          this.callbacks.onRoundFinished?.({
            mode: this.kidGame.mode,
            difficulty: this.kidGame.difficulty,
            score: this.kidGame.score,
            homeRuns: this.kidGame.homeRuns,
            hits: this.kidGame.hits,
          });
          this.callbacks.onCommentary?.(
            this.kidGame.lastBanner,
            'pbp',
            true,
          );
        } else {
          this.kidGame.phase = 'ready';
          this.kidGame.lastBanner =
            this.isMatchLike()
              ? `Bot ${this.kidGame.inning} · ${this.kidGame.outs} out${this.kidGame.outs === 1 ? '' : 's'} · Batter Up!`
              : this.kidGame.mode === 'targets' && this.kidGame.targetChallenge
                ? `Next target: ${this.kidGame.targetChallenge.targetName}`
                : 'Ready for the next pitch!';
        }
        this.returnCameraToPlate(false);
        if (this.cutscenesOn && !this.director.isCutscene && this.kidGame.phase === 'ready') {
          const pa = this.kidGame.stats?.pa ?? 0;
          if (this.pendingCutscene) {
            const pc = this.pendingCutscene;
            this.pendingCutscene = null;
            this.playCutscene(pc.id, pc.label);
          } else if (this.isMatchLike() && this.kidGame.balls === 0 && this.kidGame.strikes === 0 && pa !== this.lastWalkupPa) {
            this.lastWalkupPa = pa;
            this.playCutscene('walkup');
          }
        }
        this.pendingCutscene = null;
        this.callbacks.onKidGameUpdate?.({ ...this.kidGame });
      }
    }

    const bp = this.actors.baseball.position;
    this.field.ballShadow.position.set(bp.x, 0.16, bp.z);
    const altScale = 0.75 + Math.min(bp.y * 0.045, 3.2);
    this.field.ballShadow.scale.setScalar(altScale);
    (this.field.ballShadow.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.clamp(0.75 - bp.y * 0.008, 0.14, 0.75);

    const reusedTrail = this.trailHistory.pop();
    if (reusedTrail) {
      reusedTrail.copy(bp);
      this.trailHistory.unshift(reusedTrail);
    }
    const attr = this.actors.ballTrail.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < this.trailHistory.length; i++) {
      attr.setXYZ(i, this.trailHistory[i].x, this.trailHistory[i].y, this.trailHistory[i].z);
    }
    attr.needsUpdate = true;
  }

  private updateBaseballGame(dt: number) {
    if (this.kidGame.active) {
      this.updateKidGameLoop(dt);
      return;
    }
    const spd = dt * this.playSpeed;
    if (spd <= 0) return;

    this.physics.setWeather(this.weather, this.elapsed);
    this.gameState.windMph = Math.round(Math.hypot(this.physics.wind.x, this.physics.wind.z) * 0.6818);

    this.phaseTime += spd;
    const { pitcher, batter, catcher, runner1, leftField, centerField, rightField, shortstop } = this.actors.players;

    // Reset players gently back to home position
    if (this.playPhase === 'idle') {
      if (this.historicalGame && this.historicalStage === 'cooldown') {
        this.historicalCooldown -= spd;
        if (this.historicalCooldown <= 0) {
          if (this.historicalAuto && this.historicalIndex + 1 < this.historicalGame.plays.length) {
            this.playHistoricalIndex(this.historicalIndex + 1);
            return;
          } else {
            this.historicalStage = 'idle';
            this.emitHistoricalState();
          }
        }
      }

      Object.values(this.actors.players).forEach((p) => {
        p.group.position.x = THREE.MathUtils.damp(p.group.position.x, p.homePos.x, 3, spd);
        p.group.position.z = THREE.MathUtils.damp(p.group.position.z, p.homePos.z, 3, spd);
        p.leftLeg.rotation.x = THREE.MathUtils.damp(p.leftLeg.rotation.x, 0, 5, spd);
        p.rightLeg.rotation.x = THREE.MathUtils.damp(p.rightLeg.rotation.x, 0, 5, spd);
        p.rightArm.rotation.x = THREE.MathUtils.damp(p.rightArm.rotation.x, 0, 5, spd);
      });
      if (batter.batPivot) {
        batter.batPivot.rotation.y = THREE.MathUtils.damp(batter.batPivot.rotation.y, 0, 6, spd);
      }
      this.actors.baseball.position.set(0.8, 5.4, -59);
      if (!this.historicalGame && this.phaseTime < spd * 1.5 && this.stepOut === 0 && Math.random() < 0.12) {
        // now and then the batter steps out to reset between pitches
        this.stepOut = 1.8;
        this.rigs?.nudge('batter', 1.1, 1.6);
      }
      if (!this.historicalGame && (this.phaseTime > 1.35 + this.stepOut || this.forceNextHit)) {
        this.stepOut = 0;
        this.playPhase = 'windup';
        this.rigs?.play('pitcher', 'pitch', 0.08);
        this.phaseTime = 0;
        this.stepOut = 0;
        // windup is 0.8 s; the clip releases at 0.88 s, so start it 0.08 s in
        this.rigs?.play('pitcher', 'pitch', 0.08);
      } else if (this.phaseTime < spd * 1.5 && Math.random() < 0.12) {
        // now and then the batter steps out to reset between pitches
        this.stepOut = 1.8;
        this.rigs?.nudge('batter', 1.1, 1.6);
      }
    } else if (this.playPhase === 'windup') {
      const k = Math.min(1, this.phaseTime / 0.8);
      pitcher.leftLeg.rotation.x = Math.sin(k * Math.PI) * -1.15;
      pitcher.rightArm.rotation.x = Math.sin(k * Math.PI * 0.9) * -2.3;
      if (batter.batPivot) batter.batPivot.rotation.y = Math.sin(k * Math.PI) * 0.35;

      if (this.phaseTime >= 0.8) {
        this.playPhase = 'pitch';
        this.phaseTime = 0;
        this.gameState.pitchCount += 1;

        const hp = this.pendingHistoricalPlay;
        if (hp) {
          this.currentOutcome =
            hp.outcome === 'BB'
              ? 'ball'
              : hp.outcome === 'K'
                ? 'strike'
                : hp.outcome === 'HR'
                  ? 'homerun'
                  : hp.outcome === '2B' || hp.outcome === '3B'
                    ? 'double'
                    : 'single';
          this.physics.launchPitch(hp.outcome !== 'BB');
        } else if (this.forceNextHit) {
          this.currentOutcome = this.forceNextHit;
          this.forceNextHit = null;
          this.physics.launchPitch(true);
        } else {
          const r = Math.random();
          if (r < 0.24) this.currentOutcome = 'ball';
          else if (r < 0.50) this.currentOutcome = 'strike';
          else if (r < 0.66) this.currentOutcome = 'foul';
          else if (r < 0.85) this.currentOutcome = 'single';
          else if (r < 0.94) this.currentOutcome = 'double';
          else this.currentOutcome = 'homerun';
          this.physics.launchPitch(this.currentOutcome !== 'ball');
        }
        // every pitch (random, forced or a historical play) gets a fresh swing decision
        this.ambientSwung = false;
        this.ambientSwingOnStrike = Math.random() < 0.5;
        this.rigs?.nudge('batter', -0.22, 0.3);
      }
    } else if (this.playPhase === 'pitch') {
      pitcher.rightArm.rotation.x = THREE.MathUtils.damp(pitcher.rightArm.rotation.x, 0.85, 8, spd);
      pitcher.leftLeg.rotation.x = THREE.MathUtils.damp(pitcher.leftLeg.rotation.x, 0, 8, spd);

      this.physics.step(spd);
      this.actors.baseball.position.copy(this.physics.pos);

      // Batter swings dynamically as the pitch nears the plate
      // swing once, only on a swinging outcome; the clip reaches contact 0.2 s in (~26 ft of flight)
      const swings = this.currentOutcome === 'foul' || this.currentOutcome === 'single' || this.currentOutcome === 'double' || this.currentOutcome === 'homerun' || (this.currentOutcome === 'strike' && this.ambientSwingOnStrike);
      if (!this.ambientSwung && this.physics.pos.z > -26) {
        this.ambientSwung = true;
        if (swings) this.rigs?.play('batter', 'swing', 0);
        else if (this.currentOutcome === 'strike' && Math.random() < 0.3) this.rigs?.checkSwing('batter');
      }

      if (!this.physics.active || this.physics.pos.z >= 1.2) {
        const hp = this.pendingHistoricalPlay;
        if (hp) {
          if (hp.outcome === 'K') {
            this.audio.playMittPop();
            this.umpCall('out');
            catcher.leftArm.rotation.x = -0.8;
            this.gameState.strikes = 0;
            this.gameState.balls = 0;
            this.gameState.outs = hp.outsAfter;
            this.gameState.bases = [...hp.basesAfter];
            this.gameState.lastCall = `${hp.pitchMph.toFixed(1)} mph ${hp.pitchType} — STRIKEOUT (${hp.pitcherName})`;
            this.cheerTimer = 2.6;
            this.audio.playCheer(0.65);
            this.callbacks.onCommentary?.(hp.call, 'pbp', true);
            this.playPhase = 'return';
          } else if (hp.outcome === 'BB') {
            this.audio.playMittPop();
            this.gameState.balls = 0;
            this.gameState.strikes = 0;
            this.gameState.homeScore = hp.scoreHomeAfter;
            this.gameState.awayScore = hp.scoreAwayAfter;
            this.gameState.bases = [...hp.basesAfter];
            this.gameState.lastCall = hp.call;
            this.cheerTimer = 2.4;
            this.audio.playCheer(0.55);
            this.callbacks.onCommentary?.(hp.call, 'pbp', true);
            this.playPhase = 'return';
          } else {
            const isHrOrWo = hp.outcome === 'HR' || hp.outcome === 'WALKOFF';
            this.audio.playBatCrack(isHrOrWo ? 1.0 : hp.outcome === '2B' || hp.outcome === '3B' ? 0.85 : 0.72);
            const exitMph = hp.exitMph ?? 100;
            const launchDeg = hp.launchDeg ?? 18;
            const sprayDeg = hp.sprayDeg ?? 0;
            this.physics.launchCustom(exitMph, launchDeg, sprayDeg, hp.outcome === 'HR' ? 2150 : 1200, sprayDeg * 12);
            const tel = this.physics.getTelemetry();
            this.activeRecord = [this.physics.pos.clone()];
            this.gameState.exitVeloMph = exitMph;
            this.gameState.launchDeg = launchDeg;
            this.gameState.distanceFt = 0;
            this.gameState.homeScore = hp.scoreHomeAfter;
            this.gameState.awayScore = hp.scoreAwayAfter;
            this.gameState.outs = hp.outsAfter;
            this.gameState.bases = [...hp.basesAfter];
            this.gameState.balls = 0;
            this.gameState.strikes = 0;
            this.gameState.lastCall = hp.call;
            this.lastReplayLabel = `${hp.outcome} · ${hp.batterName} · ${tel.lastExitVeloMph.toFixed(0)} mph`;
            if (isHrOrWo) {
              this.gameState.crowdMood = 'ROARING!';
              this.cheerTimer = 5.4;
              this.rowdieCelebrateTimer = 5.4;
              this.spawnConfetti(new THREE.Vector3(0, 2, -20));
              this.audio.playCheer(1.0);
            } else {
              this.cheerTimer = hp.outcome === 'OUT' ? 1.2 : 3.2;
              if (hp.outcome !== 'OUT') this.audio.playCheer(0.75);
            }
            this.callbacks.onCommentary?.(hp.call, 'pbp', true);
            this.playPhase = 'batted';
            this.runnerT = 0;
          }
        } else if (this.currentOutcome === 'ball') {
          this.audio.playMittPop();
          this.gameState.balls += 1;
          this.gameState.lastCall = 'Ball outside — slider breaks off the plate';
          if (this.gameState.balls >= 4) {
            this.gameState.balls = 0;
            this.gameState.strikes = 0;
            this.gameState.lastCall = 'Walk issued! Runner takes first base.';
          }
          this.playPhase = 'return';
        } else if (this.currentOutcome === 'strike') {
          this.audio.playMittPop();
          this.gameState.strikes += 1;
          this.gameState.lastCall = 'Called Strike — 95 mph heater on the corner!';
          catcher.leftArm.rotation.x = -0.8;
          // a called strike gets the punch; strike three gets the out call below
          if (!this.ambientSwung || !this.ambientSwingOnStrike) {
            if (this.gameState.strikes < 3) this.rigs?.umpireCall('strike');
          }
          if (this.gameState.strikes >= 3) {
            this.umpCall('out');
            this.gameState.strikes = 0;
            this.gameState.balls = 0;
            this.gameState.outs += 1;
            this.gameState.lastCall = 'STRIKE THREE! Punchout at Victory Field!';
            this.callbacks.onCommentary?.('Strike three! Punchout at Victory Field!', 'pbp');
            this.cheerTimer = 2.0;
            if (this.gameState.outs >= 3) {
              this.gameState.outs = 0;
              if (!this.gameState.isTop) this.gameState.inning = (this.gameState.inning % 9) + 1;
              this.gameState.isTop = !this.gameState.isTop;
            }
          }
          this.playPhase = 'return';
        } else {
          // Real aerodynamic batted ball launch!
          if (this.currentOutcome === 'foul') this.audio.playFoulPing();
          else this.audio.playBatCrack(this.currentOutcome === 'homerun' ? 1.0 : this.currentOutcome === 'double' ? 0.85 : 0.65);
          this.physics.launchBattedBall(this.currentOutcome);
          const tel = this.physics.getTelemetry();
          this.activeRecord = this.currentOutcome !== 'foul' ? [this.physics.pos.clone()] : [];
          this.gameState.exitVeloMph = tel.lastExitVeloMph;
          this.gameState.launchDeg = tel.lastLaunchDeg;
          this.gameState.distanceFt = 0;

          if (this.currentOutcome === 'homerun') {
            this.lastReplayLabel = `HOME RUN · ${tel.lastExitVeloMph.toFixed(0)} mph`;
            this.gameState.homeScore += 1;
            this.gameState.balls = 0;
            this.gameState.strikes = 0;
            this.gameState.bases = [false, false, false];
            this.gameState.lastCall = `CRUSHED! ${tel.lastExitVeloMph.toFixed(1)} mph exit velo off the bat!`;
            this.gameState.crowdMood = 'ROARING!';
            this.cheerTimer = 5.2;
            this.rowdieCelebrateTimer = 5.2;
            this.spawnConfetti(new THREE.Vector3(0, 2, -20));
            this.audio.playCheer(1.0);
            this.callbacks.onCommentary?.(`Way back to the berm — home run at Victory Field!`, 'pbp', true);
          } else if (this.currentOutcome === 'double') {
            this.lastReplayLabel = `DOUBLE · ${tel.lastExitVeloMph.toFixed(0)} mph`;
            this.gameState.bases = [false, true, true];
            this.gameState.lastCall = `RIPPED DOUBLE! ${tel.lastExitVeloMph.toFixed(1)} mph toward the gap!`;
            this.cheerTimer = 3.2;
            this.audio.playCheer(0.75);
            this.callbacks.onCommentary?.(`Line drive into the alley for a double!`, 'pbp');
          } else if (this.currentOutcome === 'single') {
            this.lastReplayLabel = `BASE HIT · ${tel.lastExitVeloMph.toFixed(0)} mph`;
            this.gameState.bases = [true, true, false];
            this.gameState.lastCall = `Line drive base hit (${tel.lastExitVeloMph.toFixed(0)} mph)!`;
            this.cheerTimer = 2.0;
            this.audio.playCheer(0.5);
          } else {
            if (this.gameState.strikes < 2) this.gameState.strikes += 1;
            this.gameState.lastCall = `Foul ball back into the seats (${tel.lastLaunchDeg.toFixed(0)}° launch)!`;
          }
          this.playPhase = 'batted';
          this.runnerT = 0;
        }
        this.phaseTime = 0;
        this.updateScoreboardTexture();
        this.callbacks.onGameUpdate({ ...this.gameState });
      }
    } else if (this.playPhase === 'batted') {
      this.physics.step(spd);
      this.actors.baseball.position.copy(this.physics.pos);
      if (this.activeRecord.length > 0 && this.activeRecord.length < 180) {
        this.activeRecord.push(this.physics.pos.clone());
      }
      this.gameState.distanceFt = Math.round(this.physics.lastDistanceFt);

      // Announce real physics wall ricochet!
      if (this.physics.hitWall && this.currentOutcome !== 'homerun') {
        this.audio.playWallThud();
        this.gameState.lastCall = `OFF THE GREEN WALL! (${this.gameState.distanceFt} ft)`;
        this.physics.hitWall = false;
        this.updateScoreboardTexture();
        this.callbacks.onGameUpdate({ ...this.gameState });
      }

      // Fielders chase the live physical ball position!
      if (this.currentOutcome !== 'foul') {
        const bx = this.physics.pos.x;
        const bz = this.physics.pos.z;
        const chaser = bx < -45 ? leftField : bx > 45 ? rightField : centerField;
        chaser.group.position.x = THREE.MathUtils.damp(chaser.group.position.x, THREE.MathUtils.clamp(bx, -210, 210), 2.5, spd);
        chaser.group.position.z = THREE.MathUtils.damp(chaser.group.position.z, THREE.MathUtils.clamp(bz, -370, -140), 2.5, spd);
        shortstop.group.position.x = THREE.MathUtils.damp(shortstop.group.position.x, -12, 2.0, spd);

        this.runnerT = Math.min(1, this.runnerT + spd * 0.44);
        runner1.group.position.x = THREE.MathUtils.lerp(63.64, 0, this.runnerT);
        runner1.group.position.z = THREE.MathUtils.lerp(-63.64, -127.28, this.runnerT);
        runner1.leftLeg.rotation.x = Math.sin(this.elapsed * 16) * 0.72;
        runner1.rightLeg.rotation.x = -Math.sin(this.elapsed * 16) * 0.72;
      }

      // Broadcast / Home Run Trajectory Camera Mode (respects user Follow Style & manual hold!)
      const style = this.followPrefs.style;
      const shouldTrack =
        !this.userManualHold &&
        style !== 'off' &&
        style !== 'bottlenecks' &&
        (style === 'homeruns'
          ? this.currentOutcome === 'homerun'
          : this.followBallMode || this.currentOutcome === 'homerun' || this.currentOutcome === 'double');
      if (shouldTrack && this.physics.pos.z < -8 && !this.replayActive) {
        this.specBallCamActive = true;
        this.camTransitioning = false;
        this.applySmoothFollowCamera(this.physics.pos, dt);
      }

      if (!this.physics.active || this.phaseTime > 4.8) {
        if (this.activeRecord.length >= 10) {
          this.lastReplayPath = [...this.activeRecord];
          this.activeRecord = [];
        }
        this.playPhase = 'return';
        this.phaseTime = 0;
        if (this.specBallCamActive) {
          this.specBallCamActive = false;
          if (this.followPrefs.returnAfterPlay && !this.userManualHold) {
            this.setCameraPreset(this.activePreset);
          }
        }
        this.updateScoreboardTexture();
        this.callbacks.onGameUpdate({ ...this.gameState });
      }
    } else if (this.playPhase === 'return') {
      if (this.phaseTime > 1.25) {
        this.playPhase = 'idle';
        this.phaseTime = 0;
        if (this.historicalGame && this.pendingHistoricalPlay) {
          this.pendingHistoricalPlay = null;
          this.historicalStage = 'cooldown';
          this.historicalCooldown = 2.4;
          this.emitHistoricalState();
        }
      }
    }

    // Grounded contact shadow tracks exact ball altitude for hyper-real 3D depth!
    const bp = this.actors.baseball.position;
    this.field.ballShadow.position.set(bp.x, 0.16, bp.z);
    const altScale = 0.75 + Math.min(bp.y * 0.045, 3.2);
    this.field.ballShadow.scale.setScalar(altScale);
    (this.field.ballShadow.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.clamp(0.75 - bp.y * 0.008, 0.14, 0.75);

    // Update baseball motion trail (zero allocation)
    const reusedTrail = this.trailHistory.pop();
    if (reusedTrail) {
      reusedTrail.copy(bp);
      this.trailHistory.unshift(reusedTrail);
    }
    const attr = this.actors.ballTrail.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < this.trailHistory.length; i++) {
      attr.setXYZ(i, this.trailHistory[i].x, this.trailHistory[i].y, this.trailHistory[i].z);
    }
    attr.needsUpdate = true;
  }

  private updateRowdieAndCrowd(dt: number) {
    const r = this.actors.rowdie;
    if (this.rowdieCelebrateTimer > 0) {
      this.rowdieCelebrateTimer = Math.max(0, this.rowdieCelebrateTimer - dt);
      r.group.position.y = 9.6 + Math.abs(Math.sin(this.elapsed * 9.5)) * 2.8;
      r.group.rotation.y += dt * 4.2;
      r.leftArm.rotation.z = -2.3 + Math.sin(this.elapsed * 18) * 0.45;
      r.rightArm.rotation.z = 2.3 - Math.sin(this.elapsed * 18) * 0.45;
    } else {
      // Hoot paces cheerfully along the 3rd-base dugout roof facing field/crowd!
      const patrol = Math.sin(this.elapsed * 0.45) * 18;
      r.group.position.set(
        -78.97 + patrol * 0.707,
        9.6 + Math.abs(Math.sin(this.elapsed * 3.8)) * 0.55,
        -31.03 + patrol * 0.707,
      );
      r.group.rotation.y = Math.PI * 0.25 + Math.sin(this.elapsed * 1.1) * 0.4;
      r.leftArm.rotation.z = -0.5 + Math.sin(this.elapsed * 4.2) * 0.7;
      r.rightArm.rotation.z = 0.8 + Math.cos(this.elapsed * 3.6) * 0.4;
    }
    r.head.rotation.y = Math.sin(this.elapsed * 2.2) * 0.25;

    // Crowd Wave + Cheering Bounce
    const crowd = this.actors.crowd;
    if (this.waveProgress >= 0) {
      this.waveProgress += dt * 0.28;
      if (this.waveProgress > 1.35) {
        this.waveProgress = -1;
        this.gameState.crowdMood = 'Energized';
      }
    }
    if (this.cheerTimer > 0) {
      this.cheerTimer = Math.max(0, this.cheerTimer - dt);
    }

    const doCrowdUpdate = !this.isSoftwareGl || Math.floor(this.elapsed * 6) !== Math.floor((this.elapsed - dt) * 6);
    if (doCrowdUpdate) {
      const fanDt = Math.min(0.5, this.elapsed - this.lastFanUpdate);
      this.lastFanUpdate = this.elapsed;
      this.fans.update({
        elapsed: this.elapsed,
        dt: fanDt,
        cheer: this.cheerTimer,
        wave: this.waveProgress,
        ballInPlay: this.physics.active && !this.physics.isPitch,
        ball: this.actors.baseball.position,
        fill: this.targetAttendancePct,
        fillRank: this.crowdFillRank,
        umbrellas: this.weather === 'rain' || this.weather === 'storm',
      });
    }

    // Confetti burst update
    if (this.confettiActive) {
      let alive = 0;
      for (let i = 0; i < this.confettiParticles.length; i++) {
        const p = this.confettiParticles[i];
        if (p.life > 0) {
          p.life -= dt;
          p.vy -= 26 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.rx += 5 * dt;
          p.ry += 4 * dt;
          if (p.y < 0.5) p.y = 0.5;
          _dummy.position.set(p.x, p.y, p.z);
          _dummy.rotation.set(p.rx, p.ry, 0);
          _dummy.scale.setScalar(Math.min(1, p.life));
          _dummy.updateMatrix();
          this.actors.confetti.setMatrixAt(i, _dummy.matrix);
          alive++;
        } else {
          _dummy.position.set(0, -100, 0);
          _dummy.scale.setScalar(0.001);
          _dummy.updateMatrix();
          this.actors.confetti.setMatrixAt(i, _dummy.matrix);
        }
      }
      this.actors.confetti.instanceMatrix.needsUpdate = true;
      if (alive === 0) this.confettiActive = false;
    }
  }

  private updateWeatherAndCity(dt: number) {
    // Subtle flowing White River water normal ripples
    this.skyline.waterNormalMap.offset.x += dt * 0.035;
    this.skyline.waterNormalMap.offset.y += dt * 0.085;

    // Wind flutter on CF flags driven directly by live wind physics!
    const liveWind = Math.hypot(this.physics.wind.x, this.physics.wind.z);
    const windSpeed = 2.5 + liveWind * 0.32;
    this.field.flags.forEach((flag, idx) => {
      const pos = flag.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const wave = Math.sin(this.elapsed * windSpeed + x * 0.42 + idx) * (x * (0.05 + liveWind * 0.004));
        pos.setZ(i, wave);
      }
      pos.needsUpdate = true;
    });

    // Drift sky clouds
    this.skyMat.uniforms.time.value = this.elapsed;
    const cloudDrift = this.weather === 'storm' ? 28 : 11;
    this.clouds.forEach((cg) => {
      cg.position.x += cloudDrift * dt;
      if (cg.position.x > 1650) cg.position.x = -1650;
    });

    // Ambient air traffic: blimp tangent heading + nose-first helicopter flight.
    if (this.airTraffic) {
      const t = this.elapsed;
      const blimp = this.airTraffic.blimp;
      blimp.position.x = -900 + ((t * 12) % 2200);
      blimp.position.z = -260 + Math.sin(t * 0.08) * 70;
      blimp.position.y = 320 + Math.sin(t * 0.18) * 8;
      const blimpVz = 5.6 * Math.cos(t * 0.08);
      blimp.rotation.y = Math.atan2(-blimpVz, 12);

      const heli = this.airTraffic.heli;
      const heliPhase = (t * 0.06) % (Math.PI * 2);
      const heliR = 720;
      heli.position.x = Math.cos(heliPhase) * heliR;
      heli.position.z = Math.sin(heliPhase) * heliR * 0.55 - 120;
      heli.position.y = 210 + Math.sin(t * 0.9) * 6;
      // Forward tangent vector along orbit for +Z-nose helicopter
      const heliVx = -Math.sin(heliPhase) * heliR;
      const heliVz = Math.cos(heliPhase) * heliR * 0.55;
      heli.rotation.y = Math.atan2(heliVx, heliVz);
      heli.rotation.x = 0.08;
      heli.rotation.z = -0.14;
      this.airTraffic.heliRotor.rotation.y += dt * 18;
      this.airTraffic.heliBlade2.rotation.x += dt * 22;
      const heliVisible = Math.sin(t * 0.04) > -0.35; // comes/goes periodically
      heli.visible = heliVisible;
    }

    // Ambient pedestrians strolling around the ballpark plazas & concourse sidewalks (grounded at TRUE_SCALE_PLAZA_Y).
    for (const w of this.ambientWalkers) {
      w.t += w.speed * dt * w.dir;
      if (w.t > 1) { w.t = 1; w.dir = -1; }
      if (w.t < 0) { w.t = 0; w.dir = 1; }
      const x = w.ax + (w.bx - w.ax) * w.t;
      const z = w.az + (w.bz - w.az) * w.t;
      const stride = Math.abs(Math.sin(this.elapsed * 6.5 + x * 0.1)) * 0.08;
      w.group.position.set(x, TRUE_SCALE_PLAZA_Y + stride, z);
      const dx = (w.bx - w.ax) * w.dir;
      const dz = (w.bz - w.az) * w.dir;
      if (Math.abs(dx) + Math.abs(dz) > 0.001) w.group.rotation.y = Math.atan2(dx, dz);
    }

    // Animate Rain streaks
    if (this.rainLines.visible) {
      const fall = this.weather === 'storm' ? 280 : 195;
      const windX = this.weather === 'storm' ? -45 : -14;
      for (let i = 0; i < this.rainPositions.length; i += 6) {
        this.rainPositions[i] += windX * dt;
        this.rainPositions[i + 1] -= fall * dt;
        if (this.rainPositions[i + 1] < 0) {
          this.rainPositions[i + 1] = 270;
          this.rainPositions[i] = (Math.random() - 0.5) * 900;
        }
        this.rainPositions[i + 3] = this.rainPositions[i] - (this.weather === 'storm' ? 2.4 : 0.9);
        this.rainPositions[i + 4] = this.rainPositions[i + 1] - 11;
        this.rainPositions[i + 5] = this.rainPositions[i + 2];
      }
      (this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }

    // Lightning in Storm mode
    if (this.weather === 'storm') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 1.0;
        this.lightningTimer = 4.5 + Math.random() * 6.5;
        this.audio.playThunder();
      }
      if (this.lightningFlash > 0) {
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
        this.applyEnvironmentState();
      }
    }

    // Animate Snowflakes
    if (this.snowPoints.visible) {
      for (let i = 0; i < this.snowPositions.length; i += 3) {
        this.snowPositions[i] += Math.sin(this.elapsed * 1.4 + i) * 6 * dt;
        this.snowPositions[i + 1] -= 22 * dt;
        if (this.snowPositions[i + 1] < 0) this.snowPositions[i + 1] = 260;
      }
      (this.snowPoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }

    // Signalized street traffic with safe bumper headway, brake lights, and dusk/night headlights
    const weatherSpeedFactor =
      this.weather === 'snow' ? 0.62 : this.weather === 'fog' ? 0.72 : this.weather === 'storm' ? 0.65 : 1.0;
    const isDuskOrNight = this.hourOfDay < 6.4 || this.hourOfDay >= 18.4 || this.weather === 'storm' || this.weather === 'fog';
    this.skyline.trafficSim.updateSignals(this.elapsed);
    this.skyline.trafficSim.updateStreetTraffic(
      this.elapsed,
      dt,
      this.trafficLevel,
      weatherSpeedFactor,
      this.constructionActive,
      isDuskOrNight,
    );
    this.skyline.trafficSim.updateParkingLotTraffic(
      dt,
      this.trafficLevel,
      this.reducedMotion ? 0.25 : 1.0,
      isDuskOrNight,
    );

    // Flash amber warning beacons on active W. Maryland St construction bottleneck
    if (this.constructionActive && this.skyline.constructionZone.visible) {
      const flash = this.reducedMotion ? 1.0 : Math.sin(this.elapsed * 6.5) > 0 ? 1.0 : 0.22;
      this.skyline.constructionZone.children.forEach((child) => {
        if (child instanceof THREE.Mesh && child.position.y > 7) {
          const bm = child.material as THREE.MeshBasicMaterial;
          bm.color.setRGB(flash, 0.65 * flash, 0.05 * flash);
        }
      });
    }

    // Subtle aviation red beacons blinking atop Indy skyscrapers
    const blink = Math.sin(this.elapsed * 2.5) > 0.2 ? 1 : 0.25;
    this.skyline.beaconMaterials.forEach((bm) => {
      _color.setRGB(blink, 0.08 * blink, 0.08 * blink);
      bm.color.copy(_color);
    });

    // Ribbon fascia board scroll texture
    if (this.stadium.ribbonMeshes.length > 0) {
      const m = this.stadium.ribbonMeshes[0].material as THREE.MeshStandardMaterial;
      if (m.map) m.map.offset.x = (this.elapsed * 0.04) % 1;
    }

    // Float & spin visible 3D concourse ops indicators + lively articulated queue fans
    this.venues.standIndicators.forEach((ind, i) => {
      if (ind.group.visible) {
        ind.group.position.y = 18.8 + Math.sin(this.elapsed * 3.2 + i) * 0.85;
        ind.group.children[0].rotation.y = this.elapsed * 2.1 + i;
      }
      if (!this.reducedMotion) {
        ind.queueFans.forEach((fg, q) => {
          if (!fg.visible) return;
          const phase = this.elapsed * (1.2 + (q % 3) * 0.25) + i * 1.1 + q * 0.9;
          fg.position.y = Math.sin(phase * 1.6) * 0.03;
          const baseZ = (fg.userData.baseRotZ as number | undefined) ?? 0;
          const baseYaw = (fg.userData.baseYaw as number | undefined) ?? Math.PI;
          fg.rotation.z = baseZ + Math.sin(phase * 0.7) * 0.022;
          fg.rotation.y = baseYaw + Math.sin(phase * 0.35 + q) * 0.14;
          const limbs = fg.userData.limbs as ArticulatedLimbRefs | undefined;
          if (limbs) {
            limbs.head.rotation.y = Math.sin(phase * 0.65 + q * 1.7) * 0.32;
            limbs.head.rotation.x = limbs.hasPhone ? -0.22 + Math.sin(phase * 0.5) * 0.05 : Math.sin(phase * 0.4) * 0.08;
            if (limbs.hasCup) {
              const sip = Math.max(0, Math.sin(this.elapsed * 0.55 + q * 1.9));
              limbs.armR.rotation.x = -0.32 - sip * sip * 0.38;
            } else if (!limbs.hasPhone && !limbs.hasBag) {
              limbs.armR.rotation.x = -0.06 + Math.sin(phase * 0.85) * 0.14;
            }
          } else {
            const head = fg.getObjectByName('head');
            if (head) head.rotation.y = Math.sin(phase * 0.45 + q) * 0.22;
          }
        });
      }
    });

    // Lifelike concourse walkers strolling, chatting in pairs, and pausing along plazas
    if (!this.reducedMotion) {
      const motionScale = this.targetAttendancePct > 0.15 ? 1 : 0.6;
      for (let i = 0; i < this.venues.walkers.length; i++) {
        const w = this.venues.walkers[i];
        const l = w.limbs;
        const p0 = w.waypoints[w.segment];
        const p1 = w.waypoints[(w.segment + 1) % w.waypoints.length];
        const dx = p1[0] - p0[0];
        const dz = p1[2] - p0[2];
        const segLen = Math.max(1, Math.hypot(dx, dz));

        if (w.pauseTimer > 0) {
          w.pauseTimer = Math.max(0, w.pauseTimer - dt);
          l.legL.rotation.x = THREE.MathUtils.damp(l.legL.rotation.x, 0, 7, dt);
          l.legR.rotation.x = THREE.MathUtils.damp(l.legR.rotation.x, 0, 7, dt);
          l.armL.rotation.x = THREE.MathUtils.damp(l.armL.rotation.x, l.hasTray ? -0.34 : 0, 6, dt);
          if (!l.hasCup && !l.hasPhone) {
            l.armR.rotation.x = THREE.MathUtils.damp(l.armR.rotation.x, Math.sin(this.elapsed * 2.1 + w.phase) * 0.16, 6, dt);
          }
          l.head.rotation.y = w.hasPartner
            ? w.partnerSide * (0.45 + Math.sin(this.elapsed * 1.4 + w.phase) * 0.15)
            : Math.sin(this.elapsed * 1.1 + w.phase) * 0.36;
          w.root.position.y = p0[1] + (p1[1] - p0[1]) * w.t;
        } else {
          w.t += (w.speed * motionScale * dt) / segLen;
          if (w.t >= 1) {
            w.t -= 1;
            w.segment = (w.segment + 1) % w.waypoints.length;
            if (((i + w.segment) % 4) === 0) {
              w.pauseTimer = 1.6 + (i % 3) * 0.8;
            }
          }
          const np0 = w.waypoints[w.segment];
          const np1 = w.waypoints[(w.segment + 1) % w.waypoints.length];
          const ndx = np1[0] - np0[0];
          const ndz = np1[2] - np0[2];
          const nlen = Math.max(1, Math.hypot(ndx, ndz));
          const nx = -ndz / nlen;
          const nz = ndx / nlen;
          const stridePhase = this.elapsed * w.speed * 0.95 + w.phase;
          const swing = Math.sin(stridePhase) * 0.44;
          const bob = Math.abs(Math.cos(stridePhase)) * 0.1;

          w.root.position.set(
            np0[0] + ndx * w.t + nx * w.lateralOffset,
            np0[1] + (np1[1] - np0[1]) * w.t + bob,
            np0[2] + ndz * w.t + nz * w.lateralOffset,
          );
          const targetYaw = Math.atan2(ndx, ndz);
          let yawDiff = targetYaw - w.root.rotation.y;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          w.root.rotation.y += yawDiff * Math.min(1, dt * 6);

          l.legL.rotation.x = swing;
          l.legR.rotation.x = -swing;
          if (!l.hasTray) l.armL.rotation.x = -swing * 0.65;
          if (!l.hasCup && !l.hasPhone && !l.hasBag) l.armR.rotation.x = swing * 0.65;
          else if (l.hasCup) l.armR.rotation.x = -0.32 - Math.max(0, Math.sin(this.elapsed * 0.6 + w.phase)) * 0.25;
          l.head.rotation.y = w.hasPartner
            ? w.partnerSide * 0.28 + Math.sin(this.elapsed * 1.5 + w.phase) * 0.18
            : Math.sin(this.elapsed * 0.8 + w.phase) * 0.22;
        }
      }

      // Outdoor OT Team Store cap-table shoppers & friendly counter staff
      for (let i = 0; i < this.venues.shoppers.length; i++) {
        const sh = this.venues.shoppers[i];
        const l = sh.limbs;
        const p = this.elapsed * 1.1 + sh.phase;
        sh.root.rotation.y = sh.baseYaw + Math.sin(p * 0.45) * 0.25;
        l.head.rotation.y = Math.sin(p * 0.9) * 0.35;
        l.head.rotation.x = Math.sin(p * 0.7) * 0.1;
        if (!l.hasCup && !l.hasPhone) {
          l.armR.rotation.x = -0.45 + Math.sin(p * 1.3) * 0.24;
        }
      }

      for (let i = 0; i < this.venues.workers.length; i++) {
        const wk = this.venues.workers[i];
        const l = wk.userData.limbs as ArticulatedLimbRefs | undefined;
        if (!l) continue;
        const p = this.elapsed * 1.6 + i * 1.7;
        l.head.rotation.y = Math.sin(p * 0.6) * 0.32;
        l.armR.rotation.x = -0.42 + Math.sin(p * 1.4) * 0.22;
        l.armL.rotation.x = -0.38 + Math.cos(p * 1.2) * 0.18;
      }
    }

    // Pulse Target Blitz outfield beacon if active
    if (this.targetRingGroup.visible) {
      const pulse = 1 + Math.sin(this.elapsed * 4.5) * 0.06;
      this.targetRingGroup.scale.set(pulse, 1, pulse);
      this.targetRingGroup.rotation.y += dt * 0.65;
    }

    // Refresh scoreboard clock occasionally
    if (this.elapsed - this.lastScoreboardPush > 15) {
      this.lastScoreboardPush = this.elapsed;
      this.updateScoreboardTexture();
    }
  }

  private updateCamera(dt: number) {
    // Track Hoot smoothly when Hoot preset is active
    if (this.activePreset === 'rowdie' && !this.camTransitioning) {
      const rp = this.actors.rowdie.group.position;
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, rp.x, 4, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, rp.y + 4.5, 4, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, rp.z, 4, dt);
    }

    if (this.camTransitioning) {
      const lam = 3.8;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.camGoalPos.x, lam, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.camGoalPos.y, lam, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.camGoalPos.z, lam, dt);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.camGoalTarget.x, lam, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.camGoalTarget.y, lam, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.camGoalTarget.z, lam, dt);

      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.camGoalFov, lam, dt);
      this.camera.updateProjectionMatrix();

      if (
        this.camera.position.distanceToSquared(this.camGoalPos) < 0.25 &&
        this.controls.target.distanceToSquared(this.camGoalTarget) < 0.25
      ) {
        this.camTransitioning = false;
      }
    }

    // Keyboard WASD / Arrow smooth pan
    if (this.keysPressed.size > 0) {
      let forward = 0;
      let right = 0;
      if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) forward += 1;
      if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) forward -= 1;
      if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) right += 1;
      if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) right -= 1;
      if (forward !== 0 || right !== 0) {
        this.camTransitioning = false;
        this.camera.getWorldDirection(_vec3);
        _vec3.y = 0;
        _vec3.normalize();
        _vec3b.crossVectors(_vec3, THREE.Object3D.DEFAULT_UP).normalize();
        const moveSpd = 120 * dt;
        this.camera.position.addScaledVector(_vec3, forward * moveSpd).addScaledVector(_vec3b, right * moveSpd);
        this.controls.target.addScaledVector(_vec3, forward * moveSpd).addScaledVector(_vec3b, right * moveSpd);
      }
    }

    this.controls.update();

    // Keep camera at/above ground level, but never below the surface.
    const minCamY = 1.6;
    const minTargetY = 0.2;
    if (this.camera.position.y < minCamY) this.camera.position.y = minCamY;
    if (this.controls.target.y < minTargetY) this.controls.target.y = minTargetY;
  }

  private afterDraw(cb: () => void) {
    if (this.disposed || this.contextLost) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext | null;
    if (!gl || gl.isContextLost() || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 120);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      this.frameId = window.setTimeout(cb, 120);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed || this.contextLost || gl.isContextLost()) {
        try {
          gl.deleteSync(sync);
        } catch {
          // ignore
        }
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  /**
   * Accelerate toward a target and ease to a stop on arrival, so the run clip's speed always
   * matches the ground speed (no sliding feet, no snapping into place).
   */
  private moveToward(rig: { role: string; group: THREE.Object3D }, tx: number, tz: number, dt: number, maxSpeed: number, accel: number) {
    const m = this.movers.get(rig.role) ?? { vx: 0, vz: 0 };
    const p = rig.group.position;
    const dx = tx - p.x;
    const dz = tz - p.z;
    const dist = Math.hypot(dx, dz);
    const want = Math.min(maxSpeed, Math.sqrt(2 * accel * Math.max(0, dist - 0.02)));
    const gx = dist > 0.01 ? (dx / dist) * want : 0;
    const gz = dist > 0.01 ? (dz / dist) * want : 0;
    const ax = gx - m.vx;
    const az = gz - m.vz;
    const a = Math.hypot(ax, az);
    const maxDv = accel * dt;
    if (a > maxDv) {
      m.vx += (ax / a) * maxDv;
      m.vz += (az / a) * maxDv;
    } else {
      m.vx = gx;
      m.vz = gz;
    }
    p.x += m.vx * dt;
    p.z += m.vz * dt;
    if (dist < 0.12 && Math.hypot(m.vx, m.vz) < 1.5) {
      p.x = tx;
      p.z = tz;
      m.vx = 0;
      m.vz = 0;
    }
    this.movers.set(rig.role, m);
    return dist;
  }

  /** Between pitches the fielders jog back to their positions. */
  private moveHome(dt: number) {
    const pl = this.actors.players as unknown as Record<string, { role: string; group: THREE.Object3D; homePos: THREE.Vector3 }>;
    ['firstBase', 'secondBase', 'shortstop', 'thirdBase', 'leftField', 'centerField', 'rightField', 'pitcher', 'catcher'].forEach((r) => {
      const rig = pl[r];
      if (!rig) return;
      const d = Math.hypot(rig.group.position.x - rig.homePos.x, rig.group.position.z - rig.homePos.z);
      if (d > 0.05 || (this.movers.get(r)?.vx ?? 0) !== 0) this.moveToward(rig, rig.homePos.x, rig.homePos.z, dt, 14, 16);
    });
    if (this.runPath) this.updateBatterRun(dt);
  }

  /** After a hit the batter runs it out: a hard run to first, a turn for extra bases, a trot on a homer. */
  private startBatterRun(bases: number) {
    const b = this.actors.players.batter;
    if (!b) return;
    const path = [new THREE.Vector3(b.group.position.x, 0, b.group.position.z), new THREE.Vector3(63.64, 0, -63.64), new THREE.Vector3(0, 0, -127.28), new THREE.Vector3(-63.64, 0, -63.64), new THREE.Vector3(0, 0, 0)];
    this.runPath = { pts: path.slice(0, Math.min(4, bases) + 1), seg: 0, speed: 0, maxSpeed: bases === 4 ? 16 : 27, slid: false, closePlay: Math.random() < 0.6 };
  }

  private updateBatterRun(dt: number) {
    const rp = this.runPath;
    const b = this.actors.players.batter;
    if (!rp || !b || rp.seg >= rp.pts.length - 1) return;
    rp.speed = Math.min(rp.maxSpeed, rp.speed + 20 * dt);
    const to = rp.pts[rp.seg + 1];
    const p = b.group.position;
    const d = Math.hypot(to.x - p.x, to.z - p.z);
    const last = rp.seg + 1 === rp.pts.length - 1;
    const sp = last ? Math.min(rp.speed, Math.sqrt(2 * 26 * Math.max(0, d - 0.2)) + 2) : rp.speed;
    if (last && !rp.slid && (rp.pts.length === 3 || rp.pts.length === 4) && d < 9 && rp.closePlay) {
      rp.slid = true;
      this.rigs?.slide('batter');
    }
    const step = Math.min(d, sp * dt);
    if (d > 0.01) {
      p.x += ((to.x - p.x) / d) * step;
      p.z += ((to.z - p.z) / d) * step;
    }
    if (d - step < 0.3) rp.seg += 1;
  }

  /** On a pop-up the catcher stands, tracks the ball, then settles back into his crouch. */
  private catcherStands() {
    this.rigs?.setBase('catcher', 'ready');
    window.setTimeout(() => this.rigs?.setBase('catcher', 'crouch'), 2600);
  }

  /** Catcher pops up, throws back to the mound, and the ball arcs back to the pitcher. */
  private scheduleThrowBack() {
    const c = this.actors.players.catcher;
    window.setTimeout(() => {
      if (!this.kidGame.active) return;
      this.rigs?.play('catcher', 'throw', 0.15);
      const from = c ? c.group.position.clone().setY(4.5) : new THREE.Vector3(0, 3, 3);
      window.setTimeout(() => {
        if (this.kidGame.active && this.kidGame.phase !== 'pitching') this.ballReturn = { t: 0, from };
      }, 320);
    }, 550);
  }

  private tick = () => {
    if (this.disposed || this.contextLost) return;
    const gl = this.renderer.getContext();
    // a lost context is handled by the webglcontextlost event (it waits for a restore before 2D)
    if (!gl || gl.isContextLost()) return;
    const rawDelta = this.clock.getDelta();
    const realDt = Math.min(rawDelta, 0.08);
    // cutscene slow motion scales the game, never the camera
    // the camera director keeps real time even on slow devices, so cutscenes and moves are not slowed down
    const directing = this.director.update(Math.min(rawDelta, 0.25));
    if (directing) this.camTransitioning = false;
    const dt = realDt * this.director.timeScale;
    this.elapsed += dt;

    // ?turbo=N (tests only) runs the game N steps per frame so slow software GL still plays at speed
    for (let sub = 0; sub < this.turbo; sub++) {
    if (sub > 0) this.elapsed += dt;
    if (this.replayActive && this.lastReplayPath.length >= 2) {
      this.replayElapsed += dt;
      const rawFrac = Math.min(1, this.replayElapsed / this.replayDuration);
      // Slow-mo ramp: ease in at contact and out at the landing for a broadcast feel
      const frac = rawFrac * rawFrac * (3 - 2 * rawFrac);
      const idx = Math.min(
        this.lastReplayPath.length - 1,
        Math.floor(frac * (this.lastReplayPath.length - 1)),
      );
      const rp = this.lastReplayPath[idx];
      this.actors.baseball.position.copy(rp);
      this.field.ballShadow.position.set(rp.x, 0.16, rp.z);
      const altScale = 0.75 + Math.min(rp.y * 0.045, 3.2);
      this.field.ballShadow.scale.setScalar(altScale);
      const reusedTrail = this.trailHistory.pop();
      if (reusedTrail) {
        reusedTrail.copy(rp);
        this.trailHistory.unshift(reusedTrail);
      }
      const attr = this.actors.ballTrail.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < this.trailHistory.length; i++) {
        attr.setXYZ(i, this.trailHistory[i].x, this.trailHistory[i].y, this.trailHistory[i].z);
      }
      attr.needsUpdate = true;

      // Broadcast replay director: three shots with hard cuts between them.
      // 1) low launch angle from behind the plate, 2) side tracking shot,
      // 3) wide high beauty shot settling on the landing spot.
      const rpStart = this.lastReplayPath[0];
      const rpEnd = this.lastReplayPath[this.lastReplayPath.length - 1];
      const shot = rawFrac < 0.28 ? 0 : rawFrac < 0.68 ? 1 : 2;
      let camX: number;
      let camY: number;
      let camZ: number;
      let tgtX: number;
      let tgtY: number;
      let tgtZ: number;
      if (shot === 0) {
        camX = rpStart.x + 7;
        camY = 3.4;
        camZ = rpStart.z + 12;
        tgtX = rp.x;
        tgtY = Math.max(1.5, rp.y);
        tgtZ = rp.z;
      } else if (shot === 1) {
        camX = rp.x - 24;
        camY = Math.max(9, rp.y * 0.9 + 2);
        camZ = rp.z + 16;
        tgtX = rp.x;
        tgtY = rp.y;
        tgtZ = rp.z;
      } else {
        camX = rpEnd.x + 18;
        camY = 32;
        camZ = rpEnd.z + 42;
        tgtX = rpEnd.x;
        tgtY = 3;
        tgtZ = rpEnd.z;
      }
      if (shot !== this.replayShot) {
        // Hard cut: snap the camera to the new shot's pose
        this.replayShot = shot;
        this.camera.position.set(camX, camY, camZ);
        this.controls.target.set(tgtX, tgtY, tgtZ);
      } else {
        const k = 6;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, camX, k, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, camY, k, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, camZ, k, dt);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, tgtX, k, dt);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, tgtY, k, dt);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, tgtZ, k, dt);
      }

      if (rawFrac >= 1) {
        this.stopInstantReplay();
      }
    } else if (this.mini.active) {
      this.mini.update(dt);
    } else {
      this.updateBaseballGame(dt);
      this.updateDerbyClock(dt);
    }
    this.fireworks.update(realDt);
    this.updateWetness(realDt);
    const ump = this.actors.players.umpire;
    if (ump) ump.group.visible = !(this.kidGame.active && this.kidGame.mode !== 'duel');
    this.rigs?.update(dt);
    this.updateRowdieAndCrowd(dt);
    this.updateWeatherAndCity(dt);
    }
    if (!directing) this.updateCamera(realDt);
    else this.controls.update();
    if (this.blimpOrbit && !directing && !this.controls.autoRotate) this.blimpOrbit = false;
    this.postfx.update(realDt, { hour: this.hourOfDay, wet: this.wetness, cinematic: this.director.isCutscene }, this.director.isCutscene ? this.director.focusDistance() : undefined);

    try {
      this.postfx.render(realDt);
    } catch (err) {
      console.error('[VictoryField3D] Render failed:', err);
      this.contextLost = true;
      this.callbacks.onContextLost?.();
      return;
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.postfx?.dispose();
    this.fireworks?.dispose();
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.controls.dispose();
    this.audio.dispose();
    this.rigs?.dispose();
    this.fans?.dispose();
    this.scene.environment?.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m?.dispose());
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
