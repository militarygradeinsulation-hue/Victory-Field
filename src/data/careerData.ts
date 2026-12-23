import type { AiHitter } from '../engine/batting/contact';
import type { PitchType, PitcherProfile } from '../engine/batting/pitches';
import type { DifficultyMode, WeatherMode } from '../types/stadium';

/**
 * "Road to Victory Field" â€" an original story. Every person and club here is
 * fictional; only the city and the ballpark are real.
 */
export interface StoryLine {
  who: string;
  text: string;
}

export type ObjectiveType =
  | 'win'
  | 'hits'
  | 'hr'
  | 'rbi'
  | 'xbh'
  | 'walks'
  | 'onbase'
  | 'maxK'
  | 'ev'
  | 'k'
  | 'maxRuns'
  | 'maxWalks';

export interface Objective {
  type: ObjectiveType;
  target: number;
  label: string;
}

export interface CareerLevel {
  id: string;
  chapter: number;
  title: string;
  setting: string;
  kind: 'bat' | 'pitch';
  difficulty: DifficultyMode;
  hour: number;
  weather: WeatherMode;
  pitcher?: PitcherProfile;
  lineup?: AiHitter[];
  arsenal?: PitchType[];
  setup: { innings: number; startInning: number; outs: number; bases: [boolean, boolean, boolean]; home: number; away: number };
  /** chance per simulated opponent half-inning that they score (bat levels) or your offense scores (pitch levels) */
  otherSideRunRate: number;
  objectives: Objective[];
  intro: StoryLine[];
  win: StoryLine[];
  lose: StoryLine[];
  xp: number;
}

const COACH = 'Coach Lena Ruiz';
const GRAN = 'Grandpa Walt';
const RIVAL = 'Jax Mercer';
const SCOUT = 'Scout Dana Price';
const SKIP = 'Skipper Hal Brandt';
const YOU = 'You';

const P = (p: Omit<PitcherProfile, 'id'> & { id?: string }): PitcherProfile => ({ id: p.id ?? p.name.toLowerCase().replace(/\W+/g, '-'), ...p });

export const PITCHERS = {
  uncleRay: P({ name: 'Uncle Ray Booker', team: 'Westside Sandlot', hand: 'R', bio: 'Soft-tossing family legend. Throws strikes and talks trash.', smarts: 0.15, aggression: 0.9, stamina: 80,
    repertoire: [{ type: 'Four-Seam', usage: 5, veloAdj: -18, control: 0.85 }, { type: 'Changeup', usage: 1, veloAdj: -14, control: 0.7 }] }),
  coachRuiz: P({ name: 'Coach Lena Ruiz', team: 'Tryout Field', hand: 'R', bio: 'Former college ace. Wants to see if you can hit a curve.', smarts: 0.35, aggression: 0.6, stamina: 80,
    repertoire: [{ type: 'Four-Seam', usage: 4, veloAdj: -10, control: 0.8 }, { type: 'Curveball', usage: 3, veloAdj: -6, control: 0.65 }] }),
  jaxTeen: P({ name: 'Jax Mercer', team: 'Northside Hawks', hand: 'L', bio: 'Cocky lefty with a sharp slider. Your rival since Little League.', smarts: 0.45, aggression: 0.55, stamina: 70,
    repertoire: [{ type: 'Four-Seam', usage: 4, veloAdj: -6, control: 0.7 }, { type: 'Slider', usage: 3, veloAdj: -4, control: 0.6 }, { type: 'Changeup', usage: 1, veloAdj: -4, control: 0.55 }] }),
  heat: P({ name: 'Diego "Heat" Alvarez', team: 'Showcase All-Stars', hand: 'R', bio: 'Throws 98 and knows it. Rarely changes speeds.', smarts: 0.3, aggression: 0.85, stamina: 60,
    repertoire: [{ type: 'Four-Seam', usage: 7, veloAdj: 4, control: 0.62 }, { type: 'Slider', usage: 2, veloAdj: 2, control: 0.5 }] }),
  pops: P({ name: 'Pops Whitaker', team: 'Lakeshore Gulls', hand: 'R', bio: 'Forty-one years old. Nothing straight, nothing hard, everything on the edge.', smarts: 0.8, aggression: 0.25, stamina: 90,
    repertoire: [{ type: 'Sinker', usage: 3, veloAdj: -6, control: 0.85 }, { type: 'Changeup', usage: 4, veloAdj: -4, control: 0.85 }, { type: 'Curveball', usage: 2, veloAdj: -4, control: 0.8 }] }),
  reyes: P({ name: 'Marco Reyes', team: 'Prairie Thunder', hand: 'R', bio: 'Heavy sinker that turns good swings into ground balls.', smarts: 0.55, aggression: 0.6, stamina: 85,
    repertoire: [{ type: 'Sinker', usage: 6, control: 0.75 }, { type: 'Slider', usage: 2, control: 0.6 }, { type: 'Changeup', usage: 1, control: 0.6 }] }),
  sato: P({ name: 'Kenji Sato', team: 'Ohio Valley Ironmen', hand: 'R', bio: 'Splitter that falls off the table. Feeds on hitters who chase.', smarts: 0.7, aggression: 0.4, stamina: 85,
    repertoire: [{ type: 'Four-Seam', usage: 4, control: 0.72 }, { type: 'Splitter', usage: 4, control: 0.65 }, { type: 'Slider', usage: 1, control: 0.6 }] }),
  debut: P({ name: 'Trey Lockwood', team: 'Great Lakes Comets', hand: 'R', bio: 'Top prospect on a rehab start. Mixes four pitches.', smarts: 0.65, aggression: 0.55, stamina: 90,
    repertoire: [{ type: 'Four-Seam', usage: 4, veloAdj: 1, control: 0.72 }, { type: 'Cutter', usage: 2, control: 0.7 }, { type: 'Curveball', usage: 2, control: 0.62 }, { type: 'Changeup', usage: 2, control: 0.65 }] }),
  jaxPro: P({ name: 'Jax Mercer', team: 'Great Lakes Comets', hand: 'L', bio: 'Your old rival, now a closer. Upper-90s and a wipeout slider.', smarts: 0.8, aggression: 0.65, stamina: 40,
    repertoire: [{ type: 'Four-Seam', usage: 5, veloAdj: 3, control: 0.7 }, { type: 'Slider', usage: 4, veloAdj: 2, control: 0.68 }] }),
  professor: P({ name: 'Silas "The Professor" Grant', team: 'Capital City Monarchs', hand: 'R', bio: 'Fifteen-year veteran. Studies every swing you take and never throws the same sequence twice.', smarts: 1, aggression: 0.45, stamina: 110,
    repertoire: [{ type: 'Four-Seam', usage: 3, control: 0.82 }, { type: 'Sinker', usage: 2, control: 0.82 }, { type: 'Slider', usage: 2, control: 0.78 }, { type: 'Changeup', usage: 2, control: 0.8 }, { type: 'Curveball', usage: 1, control: 0.75 }] }),
};

const H = (name: string, pos: string, bats: 'R' | 'L', contact: number, power: number, eye: number): AiHitter => ({ name, pos, bats, contact, power, eye });

export const LINEUPS = {
  ironmen: [H('Ty Okafor', 'CF', 'L', 0.55, 0.3, 0.5), H('Ben Kowalski', 'SS', 'R', 0.5, 0.35, 0.45), H('Luis Ortega', '1B', 'R', 0.5, 0.65, 0.4), H('Sam Pruitt', 'C', 'R', 0.4, 0.5, 0.35),
    H('Andre Hill', 'LF', 'L', 0.45, 0.45, 0.4), H('Cal Dennison', '3B', 'R', 0.42, 0.4, 0.38), H('Nico Vance', 'RF', 'R', 0.4, 0.35, 0.3), H('Eli Grant', '2B', 'L', 0.45, 0.2, 0.45), H('Max Ferro', 'DH', 'R', 0.4, 0.55, 0.3)],
  monarchs: [H('Isaiah Cole', 'CF', 'L', 0.7, 0.4, 0.7), H('Ryo Tanaka', '2B', 'L', 0.72, 0.3, 0.72), H('Damon Pike', '1B', 'R', 0.62, 0.85, 0.55), H('Gabe Ruiz', 'DH', 'R', 0.6, 0.8, 0.5),
    H('Wes Harlan', 'C', 'R', 0.55, 0.55, 0.5), H('Theo Banks', 'RF', 'L', 0.58, 0.6, 0.5), H('Owen Marsh', '3B', 'R', 0.55, 0.5, 0.45), H('Kip Dorsey', 'SS', 'R', 0.6, 0.35, 0.55), H('Lou Varga', 'LF', 'R', 0.52, 0.45, 0.45)],
};

export const CAREER: CareerLevel[] = [
  {
    id: 'c1', chapter: 1, title: 'Sandlot on the Westside', setting: 'Summer, age 12', kind: 'bat', difficulty: 'easy', hour: 16, weather: 'clear',
    pitcher: PITCHERS.uncleRay, setup: { innings: 1, startInning: 1, outs: 0, bases: [false, false, false], home: 0, away: 1 }, otherSideRunRate: 0,
    objectives: [{ type: 'hits', target: 2, label: 'Get 2 hits' }, { type: 'xbh', target: 1, label: 'Hit a double or better' }, { type: 'maxK', target: 0, label: 'Never strike out' }],
    intro: [
      { who: GRAN, text: 'Your Uncle Ray says nobody on this block can touch his heater. Go show him.' },
      { who: 'Uncle Ray Booker', text: "Step in, kid. Two hits and I'll buy the ice cream." },
      { who: GRAN, text: 'Drag the circle to where the ball will cross, and swing when it reaches the plate. Easy mode helps you aim.' },
    ],
    win: [{ who: 'Uncle Ray Booker', text: 'Alright, alright. Ice cream is on me. You might be the real thing.' }, { who: GRAN, text: "Your great-grandpa watched the Indians at the old ballpark on 16th Street. Someday you'll play downtown." }],
    lose: [{ who: GRAN, text: 'Even the best hitters fail seven times out of ten. Run it back.' }],
    xp: 100,
  },
  {
    id: 'c2', chapter: 2, title: 'Tryout Day', setting: 'High school, freshman year', kind: 'bat', difficulty: 'easy', hour: 15, weather: 'partly',
    pitcher: PITCHERS.coachRuiz, setup: { innings: 1, startInning: 1, outs: 0, bases: [false, false, false], home: 0, away: 0 }, otherSideRunRate: 0,
    objectives: [{ type: 'hits', target: 1, label: 'Get a hit off the curveball coach' }, { type: 'walks', target: 1, label: 'Draw a walk (lay off pitches outside the box)' }, { type: 'xbh', target: 1, label: 'Hit for extra bases' }],
    intro: [
      { who: COACH, text: "Forty kids, twelve roster spots. I don't care how hard you swing. I care whether you know a ball from a strike." },
      { who: COACH, text: "Pitches outside the box are balls. Let them go. And watch for my curveball, it starts high and drops." },
    ],
    win: [{ who: COACH, text: "Varsity. Starting tomorrow. And don't get comfortable." }],
    lose: [{ who: COACH, text: 'Come back tomorrow. Same time. Show me you learned something.' }],
    xp: 140,
  },
  {
    id: 'c3', chapter: 3, title: 'City Championship', setting: 'Senior year Â| bottom of the last inning', kind: 'bat', difficulty: 'allstar', hour: 19.5, weather: 'clear',
    pitcher: PITCHERS.jaxTeen, setup: { innings: 1, startInning: 7, outs: 1, bases: [false, true, false], home: 2, away: 3 }, otherSideRunRate: 0,
    objectives: [{ type: 'win', target: 1, label: 'Win the city title' }, { type: 'rbi', target: 2, label: 'Drive in 2 runs' }, { type: 'hr', target: 1, label: 'Walk it off with a homer' }],
    intro: [
      { who: RIVAL, text: "Down a run, one out, tying run on second. Hope you like sliders." },
      { who: COACH, text: "He's a lefty, so his slider breaks in on you. Don't chase it in the dirt. Make him come to you." },
      { who: YOU, text: "All-Star difficulty from here: you aim the swing yourself." },
    ],
    win: [{ who: COACH, text: "City champs! Somebody in the stands wants to talk to you." }, { who: SCOUT, text: 'Dana Price. I scout Indiana for a big-league club. There is a showcase at Victory Field in July. You are invited.' }],
    lose: [{ who: RIVAL, text: "Same as always. Maybe next year." }, { who: COACH, text: 'Shake it off. Then go get him.' }],
    xp: 200,
  },
  {
    id: 'c4', chapter: 4, title: 'Showcase Under the Lights', setting: 'Victory Field Â| July showcase', kind: 'bat', difficulty: 'allstar', hour: 21, weather: 'clear',
    pitcher: PITCHERS.heat, setup: { innings: 1, startInning: 1, outs: 0, bases: [false, false, false], home: 0, away: 0 }, otherSideRunRate: 0,
    objectives: [{ type: 'ev', target: 100, label: 'Hit a ball 100+ mph' }, { type: 'hits', target: 1, label: 'Get a hit off 98' }, { type: 'hr', target: 1, label: 'Homer under the lights' }],
    intro: [
      { who: SCOUT, text: "Thirty scouts with radar guns behind the plate. Alvarez throws 98. Show them your bat speed." },
      { who: YOU, text: 'First time standing in Victory Field. The skyline looks huge from the box.' },
      { who: SCOUT, text: "He rarely changes speeds. Start your swing early and stay on the fastball." },
    ],
    win: [{ who: SCOUT, text: 'The radar guns all went up at once. Keep your phone on in June.' }],
    lose: [{ who: SCOUT, text: "Heat got you tonight. Scouts still saw the swing. There's another session tomorrow." }],
    xp: 240,
  },
  {
    id: 'c5', chapter: 5, title: 'Rookie Ball Debut', setting: 'Drafted in the 4th round Â| first pro game', kind: 'bat', difficulty: 'allstar', hour: 13, weather: 'partly',
    pitcher: PITCHERS.pops, setup: { innings: 2, startInning: 1, outs: 0, bases: [false, false, false], home: 0, away: 0 }, otherSideRunRate: 0.3,
    objectives: [{ type: 'onbase', target: 2, label: 'Reach base twice' }, { type: 'win', target: 1, label: 'Win the game' }, { type: 'maxK', target: 1, label: 'Strike out once at most' }],
    intro: [
      { who: SKIP, text: 'Welcome to pro ball. That old man on the mound is forty-one and he will eat you alive if you chase.' },
      { who: 'Pops Whitaker', text: "Nothing I throw is straight, rook. Nothing." },
      { who: SKIP, text: "He lives on the corners and changes speeds. Be patient and take what he gives you." },
    ],
    win: [{ who: SKIP, text: 'Not bad for day one. Pack a bag, you are moving up.' }],
    lose: [{ who: 'Pops Whitaker', text: "Welcome to the pros, kid. Come find me after. I'll tell you what you did wrong." }],
    xp: 260,
  },
  {
    id: 'c6', chapter: 6, title: 'Emergency Arm', setting: 'Double-A Â| extra innings, bullpen empty', kind: 'pitch', difficulty: 'allstar', hour: 22, weather: 'overcast',
    lineup: LINEUPS.ironmen, arsenal: ['Four-Seam', 'Curveball', 'Changeup'], setup: { innings: 1, startInning: 12, outs: 0, bases: [false, false, false], home: 1, away: 0 }, otherSideRunRate: 0,
    objectives: [{ type: 'maxRuns', target: 0, label: 'Hold the one-run lead' }, { type: 'k', target: 1, label: 'Record a strikeout' }, { type: 'maxWalks', target: 0, label: 'No walks' }],
    intro: [
      { who: SKIP, text: "Twelfth inning, we are out of pitchers. You threw in high school, right? Get three outs." },
      { who: YOU, text: 'Pick a pitch, tap a spot in the zone, then stop the meter in the center for good command.' },
      { who: SKIP, text: 'Change speeds. Hitters time the fastball, so the changeup after it looks like it is standing still.' },
    ],
    win: [{ who: SKIP, text: "A two-way player. The front office is going to love this." }],
    lose: [{ who: SKIP, text: "Not your job, kid. Thanks for taking the ball." }],
    xp: 280,
  },
  {
    id: 'c7', chapter: 7, title: 'Rain in the Valley', setting: 'Double-A Â| steady rain', kind: 'bat', difficulty: 'allstar', hour: 19, weather: 'rain',
    pitcher: PITCHERS.reyes, setup: { innings: 2, startInning: 1, outs: 0, bases: [false, false, false], home: 0, away: 1 }, otherSideRunRate: 0.25,
    objectives: [{ type: 'win', target: 1, label: 'Win in the rain' }, { type: 'xbh', target: 1, label: 'Lift one for extra bases' }, { type: 'rbi', target: 2, label: 'Drive in 2 runs' }],
    intro: [
      { who: SKIP, text: "Reyes's sinker drops and runs in on you. Swing over it and you'll pound it into the ground." },
      { who: COACH, text: '(text message) Aim a little lower than you think on that sinker. Get under it.' },
    ],
    win: [{ who: SKIP, text: 'Mud on your jersey and a win in the book. Triple-A is calling.' }],
    lose: [{ who: SKIP, text: 'Ground balls all night. Get under the sinker next time.' }],
    xp: 300,
  },
  {
    id: 'c8', chapter: 8, title: 'The Slump', setting: 'Triple-A Â| 0 for your last 21', kind: 'bat', difficulty: 'pro', hour: 18.5, weather: 'overcast',
    pitcher: PITCHERS.sato, setup: { innings: 2, startInning: 1, outs: 0, bases: [false, false, false], home: 0, away: 0 }, otherSideRunRate: 0.25,
    objectives: [{ type: 'walks', target: 1, label: 'Draw a walk' }, { type: 'hits', target: 1, label: 'Break the slump with a hit' }, { type: 'maxK', target: 1, label: 'Strike out once at most' }],
    intro: [
      { who: GRAN, text: "(voicemail) I watched the box score. You're pressing. Let the ball come to you, like the sandlot." },
      { who: SKIP, text: "Sato's splitter looks like a fastball, then it falls off the table. Pro difficulty now, so your aim has to be exact." },
    ],
    win: [{ who: GRAN, text: "(voicemail) There it is. That's my grandkid." }],
    lose: [{ who: SKIP, text: 'Slumps end. Keep your process.' }],
    xp: 320,
  },
  {
    id: 'c9', chapter: 9, title: 'Call-Up to Indy', setting: 'Victory Field Â| Triple-A debut', kind: 'bat', difficulty: 'pro', hour: 19, weather: 'clear',
    pitcher: PITCHERS.debut, setup: { innings: 3, startInning: 1, outs: 0, bases: [false, false, false], home: 0, away: 0 }, otherSideRunRate: 0.3,
    objectives: [{ type: 'win', target: 1, label: 'Win your hometown debut' }, { type: 'hits', target: 2, label: 'Two hits in front of the family' }, { type: 'hr', target: 1, label: 'Homer at Victory Field' }],
    intro: [
      { who: SKIP, text: "You're going home. Triple-A Indianapolis. Your whole family has seats behind the dugout." },
      { who: GRAN, text: 'Section 104. I brought the glove you used on the sandlot.' },
      { who: SKIP, text: 'Lockwood throws four pitches and pays attention. He will adjust to you, so you adjust back.' },
    ],
    win: [{ who: GRAN, text: "Victory Field, the skyline, my grandkid in the lineup. I'm not crying, it's the fireworks." }],
    lose: [{ who: SKIP, text: 'Tough debut. Tomorrow is another game.' }],
    xp: 360,
  },
  {
    id: 'c10', chapter: 10, title: 'Rivalry Night', setting: 'Victory Field Â| bottom 9th, tied', kind: 'bat', difficulty: 'pro', hour: 21.5, weather: 'clear',
    pitcher: PITCHERS.jaxPro, setup: { innings: 1, startInning: 9, outs: 1, bases: [false, false, true], home: 3, away: 3 }, otherSideRunRate: 0,
    objectives: [{ type: 'win', target: 1, label: 'Walk it off' }, { type: 'rbi', target: 1, label: 'Drive in the winning run' }, { type: 'hr', target: 1, label: 'Walk-off home run' }],
    intro: [
      { who: RIVAL, text: "Look who it is. Bottom nine, tie game, runner on third. Just like old times." },
      { who: SKIP, text: "He'll attack with the fastball up and bury the slider. A fly ball wins it." },
    ],
    win: [{ who: RIVAL, text: '...Good swing. See you in the playoffs.' }],
    lose: [{ who: RIVAL, text: 'Still mine.' }],
    xp: 400,
  },
  {
    id: 'c11', chapter: 11, title: 'Shutdown Inning', setting: 'Victory Field Â| playoffs, 9th inning', kind: 'pitch', difficulty: 'pro', hour: 21, weather: 'clear',
    lineup: LINEUPS.monarchs, arsenal: ['Four-Seam', 'Slider', 'Changeup', 'Curveball'], setup: { innings: 1, startInning: 9, outs: 0, bases: [false, false, false], home: 2, away: 1 }, otherSideRunRate: 0,
    objectives: [{ type: 'maxRuns', target: 0, label: 'Save the game' }, { type: 'k', target: 2, label: 'Two strikeouts' }, { type: 'maxWalks', target: 0, label: 'No walks' }],
    intro: [
      { who: SKIP, text: "Our closer's arm is barking. You've been throwing bullpens all month. Ninth inning, up one. The top of their order." },
      { who: SKIP, text: 'Cole and Tanaka will not chase. Pike will crush anything over the middle. Pitch backward.' },
    ],
    win: [{ who: SKIP, text: 'Ballgame! Championship series starts Friday. Rest that arm.' }],
    lose: [{ who: SKIP, text: "We'll get them tomorrow." }],
    xp: 420,
  },
  {
    id: 'c12', chapter: 12, title: 'Championship Night', setting: 'Victory Field Â| title game', kind: 'bat', difficulty: 'pro', hour: 20.5, weather: 'clear',
    pitcher: PITCHERS.professor, setup: { innings: 3, startInning: 7, outs: 0, bases: [false, false, false], home: 1, away: 2 }, otherSideRunRate: 0.2,
    objectives: [{ type: 'win', target: 1, label: 'Win the championship' }, { type: 'rbi', target: 2, label: 'Drive in 2 runs' }, { type: 'hr', target: 1, label: 'Hit a championship home run' }],
    intro: [
      { who: SKIP, text: 'Seventh inning, down one. The Professor has seen your swing on video a hundred times.' },
      { who: 'Silas "The Professor" Grant', text: "I know what you're early on. I know what you chase. Let's see if you know it too." },
      { who: COACH, text: "(text message) He'll throw what you've been missing. Watch the scouting notes after each pitch." },
    ],
    win: [
      { who: SKIP, text: 'CHAMPIONS! In Indianapolis!' },
      { who: GRAN, text: 'From the sandlot to Victory Field. Your great-grandpa would have loved this.' },
      { who: SCOUT, text: 'Pack a bag. The big club wants you in the lineup Tuesday.' },
    ],
    lose: [{ who: 'Silas "The Professor" Grant', text: 'Study the tape, kid. You are close.' }],
    xp: 600,
  },
];

export const PERKS = [
  { id: 'contact', label: 'Contact', desc: 'Bigger sweet spot around your aim point' },
  { id: 'power', label: 'Power', desc: 'Harder exit velocity on good contact' },
  { id: 'eye', label: 'Eye', desc: 'Read the pitch type sooner and see the break path' },
  { id: 'clutch', label: 'Clutch', desc: 'Wider timing window with runners in scoring position' },
  { id: 'command', label: 'Command', desc: 'Tighter pitch location in Pitcher\'s Duel' },
] as const;
export type PerkId = (typeof PERKS)[number]['id'];
export const PERK_MAX = 5;

export interface CareerSave {
  name: string;
  xp: number;
  points: number;
  perks: Record<PerkId, number>;
  stars: Record<string, number>;
  seenIntro: Record<string, boolean>;
}

const KEY = 'vf-career-v1';

export function xpLevel(xp: number) {
  // 1 perk point every 250 xp
  return Math.floor(xp / 250);
}

export function loadCareer(): CareerSave {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as CareerSave;
      return { name: s.name || 'Rookie', xp: s.xp || 0, points: s.points || 0, perks: Object.assign({ contact: 0, power: 0, eye: 0, clutch: 0, command: 0 }, s.perks), stars: s.stars || {}, seenIntro: s.seenIntro || {} };
    }
  } catch {
    // storage unavailable
  }
  return { name: 'Rookie', xp: 0, points: 0, perks: { contact: 0, power: 0, eye: 0, clutch: 0, command: 0 }, stars: {}, seenIntro: {} };
}

export function saveCareer(s: CareerSave) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // storage unavailable
  }
}

export function isUnlocked(save: CareerSave, idx: number) {
  return idx === 0 || (save.stars[CAREER[idx - 1].id] ?? 0) > 0;
}

/** Quick-play AI hitters and pitchers for the non-career modes. */
export const QUICK_PITCHER: Record<DifficultyMode, PitcherProfile> = {
  easy: PITCHERS.coachRuiz,
  allstar: PITCHERS.reyes,
  pro: PITCHERS.professor,
};
export const DUEL_LINEUP: Record<DifficultyMode, AiHitter[]> = {
  easy: LINEUPS.ironmen.map((h) => ({ ...h, contact: h.contact * 0.8, eye: h.eye * 0.7 })),
  allstar: LINEUPS.ironmen,
  pro: LINEUPS.monarchs,
};
export const DUEL_ARSENAL: PitchType[] = ['Four-Seam', 'Slider', 'Changeup', 'Curveball'];

