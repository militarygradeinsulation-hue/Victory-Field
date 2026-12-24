export type CameraPresetId =
  | 'overview'
  | 'aerial'
  | 'mapspin'
  | 'homeplate'
  | 'field'
  | 'dugout3b'
  | 'dugout1b'
  | 'upperdeck'
  | 'lawn'
  | 'rowdie'
  | 'concessions'
  | 'teamstore'
  | 'frontgate'
  | 'parking'
  | 'traffic'
  | 'construction'
  | 'helicopter'
  | 'pitcher_cam'
  | 'broadcast_booth'
  | 'canal_skyline';

/** One cutscene list for the whole game: broadcast sweeps plus game-flow scenes (walk-ups, homers, innings, recap). */
export type CutsceneId =
  | 'opening_flyover'
  | 'homerun_showcase'
  | 'fireworks_finale'
  | 'sellout_sweep'
  | 'intro'
  | 'walkup'
  | 'homerun'
  | 'inning'
  | 'recap';

export type WeatherMode = 'clear' | 'partly' | 'overcast' | 'fog' | 'rain' | 'storm' | 'snow';

export type CameraFollowStyle =
  | 'off'
  | 'glance'
  | 'homeruns'
  | 'broadcast'
  | 'chase'
  | 'skyline'
  | 'bottlenecks'
  | 'tour';

export type CameraSmoothness = 'snappy' | 'smooth' | 'cinematic';

export interface CameraFollowPrefs {
  style: CameraFollowStyle;
  followInBatting: boolean;
  returnAfterPlay: boolean;
  smoothness: CameraSmoothness;
}

export const DEFAULT_CAMERA_FOLLOW_PREFS: CameraFollowPrefs = {
  style: 'homeruns',
  followInBatting: true,
  returnAfterPlay: false,
  smoothness: 'smooth',
};

export type VenueDrawerTab = 'concessions' | 'store' | 'cart' | null;

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  description: string;
}

export interface GameSnapshot {
  inning: number;
  isTop: boolean;
  homeScore: number;
  awayScore: number;
  balls: number;
  strikes: number;
  outs: number;
  bases?: [boolean, boolean, boolean]; // [1st, 2nd, 3rd]
  lastCall: string;
  pitchCount: number;
  crowdMood: string;
  exitVeloMph?: number;
  launchDeg?: number;
  distanceFt?: number;
  windMph?: number;
}

export type DifficultyMode = 'easy' | 'allstar' | 'pro';
export type PlayableGameMode = 'practice' | 'derby' | 'match' | 'career' | 'duel' | 'targets' | 'clutch';
export type PitchKind = string;
export type AimZone = 'lf' | 'cf' | 'rf';

export interface KidGameState {
  active: boolean;
  mode: PlayableGameMode;
  difficulty: DifficultyMode;
  aim: AimZone;
  phase: 'ready' | 'pitching' | 'result' | 'finished';
  score: number;
  bestScore: number;
  homeRuns: number;
  hits: number;
  streak: number;
  stars: number;
  pitchesLeft: number;
  totalPitches: number;
  /** Home Run Derby clock in seconds */
  timeLeft?: number;
  // Play Ball 3-inning match fields
  inning: number;
  totalInnings: number;
  homeScore: number;
  awayScore: number;
  outs: number;
  strikes: number;
  balls: number;
  bases: [boolean, boolean, boolean];
  pitchKind: PitchKind;
  timingProgress: number; // 0 (released) -> 1 (crosses plate) -> 1.15 (past)
  sweetStart: number;
  sweetEnd: number;
  lastBanner: string;
  lastDistanceFt: number;
  lastExitVeloMph: number;
  lastPoints: number;
  hitTargetBonus: boolean;
  paused?: boolean;
  hintText?: string;
  /** live pitch shown on the strike-zone pad; x/y are plate coordinates in feet */
  pitchInfo?: { type: string; short: string; mph: number; color: string; x: number; y: number; strike: boolean; revealed: boolean; progress: number };
  aimX?: number;
  aimY?: number;
  /** radius of the bat's sweet area in feet; 0 means auto-aim */
  reach?: number;
  abMarks?: { x: number; y: number; short: string; color: string; res: 'S' | 'B' | 'F' | 'X' | 'H' }[];
  scouting?: string;
  playLabel?: string;
  opponent?: { name: string; team: string; bio: string };
  stats?: { pa: number; ab: number; h: number; hr: number; xbh: number; rbi: number; bb: number; k: number; maxEv: number; onbase: number };
  career?: { levelId: string; title: string; objectives: { label: string; done: boolean }[]; won?: boolean; stars?: number };
  duel?: {
    batter: { name: string; pos: string; bats: 'R' | 'L'; contact: number; power: number; eye: number };
    arsenal: string[];
    k: number;
    bb: number;
    h: number;
    r: number;
    pitchCount: number;
    fatigue: number;
    target?: { x: number; y: number };
  };
  targetChallenge?: {
    targetName: string;
    targetX: number;
    targetZ: number;
    radius: number;
    combo: number;
    targetsHit: number;
  };
}

export interface ConcessionItem {
  id: string;
  stand: 'Indy Burger Kitchen' | 'Hot Corner Dogs' | 'The Landing Taproom' | 'The Knot Hole';
  name: string;
  description: string;
  price: number;
  iconKey:
    | 'hotdog'
    | 'burger'
    | 'nachos'
    | 'pretzel'
    | 'tots'
    | 'beer'
    | 'lemonade'
    | 'icecream'
    | 'popcorn'
    | 'drink';
  tag: string;
}

export interface MerchItem {
  id: string;
  store: 'Hot Corner Gift Shop' | 'Authentic OT Team Store';
  name: string;
  description: string;
  price: number;
  sizes?: string[];
  colorways?: string[];
  iconKey:
    | 'jersey'
    | 'cap'
    | 'rowdie'
    | 'bat'
    | 'hoodie'
    | 'pennant'
    | 'ball'
    | 'jacket'
    | 'tshirt'
    | 'foamfinger'
    | 'bobblehead';
  category: 'Apparel' | 'Headwear' | 'Souvenirs';
}

export interface CartItem {
  id: string;
  name: string;
  source: string;
  price: number;
  quantity: number;
  kind: 'food' | 'merch';
  variant?: string;
}

export interface InteractiveHitEvent {
  type: 'concessions' | 'store' | 'rowdie' | 'dugout3b' | 'dugout1b' | 'field' | 'seat' | 'player';
  name: string;
}
