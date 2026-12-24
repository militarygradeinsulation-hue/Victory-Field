/**
 * Coach: step-by-step tutorials for each way to play, plus short business lessons that the
 * game triggers when something happens ("your queue hit 7 minutes..."). Every lesson can be
 * replayed from the Playbook.
 */

export type CoachTopic = 'baseball' | 'business';

export interface TutorialStep {
  title: string;
  body: string;
  /** optional event the step waits for before it moves on by itself */
  waitFor?: 'pitch' | 'swing' | 'hit' | 'throw' | 'catch' | 'run' | 'gameday' | 'price' | 'staff' | 'crisis';
}

export interface Tutorial {
  id: string;
  topic: CoachTopic;
  title: string;
  steps: TutorialStep[];
}

export const TUTORIALS: Tutorial[] = [
  {
    id: 'tut-guide-baseball',
    topic: 'baseball',
    title: 'Hitting and pitching playbook',
    steps: [
      { title: 'Read the pitcher and work the count', body: 'Watch the release point and the scouting note after each pitch. Pitches outside the strike box are balls. Four balls is a walk, and walks put runners on and tire the pitcher.' },
      { title: 'Master the timing bar and aim', body: 'Swing when the moving pitch dot reaches the gold center of the timing bar. On All-Star and Pro, aim the circle a little below the ball to lift fly balls.' },
      { title: 'Spray the ball and stack Target Blitz combos', body: 'Use the LF, CF and RF aim zones to hit away from fielders. In Target Blitz, matching your aim to the lit outfield ring multiplies your score. The corners here are 320 ft, much shorter than 402 ft to center.' },
      { title: "Pitch backward in Pitcher's Duel", body: 'Mix speeds and locations instead of repeating fastballs down the middle. A high fastball, then a changeup at the knees, gets swings and misses.' },
    ],
  },
  {
    id: 'tut-guide-business',
    topic: 'business',
    title: 'Front office playbook',
    steps: [
      { title: 'Ticket price and demand', body: 'Every club has a price fans will happily pay. Go above it and attendance drops fast (that is demand elasticity). The Front Office shows the projected crowd before you commit.' },
      { title: 'Fixed payroll vs. per-fan margin', body: 'Staff wages are fixed every game day. Tickets, food and merch grow with every fan through the gate. Fill the park before you hire expensive specialists.' },
      { title: 'Queues and stock', body: 'Busy stands run low on stock and build long lines. Past about 8 minutes, fans stop buying and Buzz drops. Move spare staff to the worst stand or rush a restock.' },
      { title: 'Sponsors vs. investors', body: 'Sponsors pay cash and you keep the whole club. Investors pay a big lump sum now but take a share of every future profit. Take equity only when the cash earns more than the share you give up.' },
      { title: 'Pick your tier', body: 'Rookie gives you more cash and slower problems while you learn. Minor League is balanced. Pro has tight cash, sharp price swings and fast problems, but earns more XP.' },
    ],
  },
  {
    id: 'tut-batting',
    topic: 'baseball',
    title: 'Batting basics',
    steps: [
      { title: 'Call for a pitch', body: 'Press Space or tap PITCH. The pitcher winds up and the ball comes in at real speed.', waitFor: 'pitch' },
      { title: 'Watch the timing bar', body: 'The marker slides toward the plate. Swing when it sits inside the gold band. Early pulls the ball foul, late pushes it the other way.', waitFor: 'swing' },
      { title: 'Aim the barrel', body: 'Drag the circle on the strike-zone pad onto the ball. Aim a touch under it to lift it, over it to hit a grounder.' },
      { title: 'Read the count', body: 'Balls and strikes are shown as B-S. Four balls is a walk, three strikes is an out. Ahead in the count (2-0, 3-1) expect a fastball you can drive.' },
      { title: 'Read the pitch', body: 'Each pitch has its own color and speed. Fastballs are straight and quick. Sliders break away. Changeups look like fastballs but arrive late, so wait on them.' },
    ],
  },
  {
    id: 'tut-pitching',
    topic: 'baseball',
    title: 'Pitching basics',
    steps: [
      { title: 'Pick a pitch', body: 'Choose a pitch type. Each one moves differently and tires your arm differently.' },
      { title: 'Set the target', body: 'Tap the strike-zone pad where you want the catcher\'s mitt.' },
      { title: 'Stop the meter', body: 'Tap THROW to stop the command meter. Closer to the center means the ball goes closer to your target.', waitFor: 'throw' },
      { title: 'Change speeds', body: 'Hitters time the last pitch they saw. A changeup after two fastballs, or a curve low after a high fastball, gets swings and misses.' },
    ],
  },
  {
    id: 'tut-fielding',
    topic: 'baseball',
    title: 'Outfield catches',
    steps: [
      { title: 'Read it off the bat', body: 'Watch the ball leave the bat. High and slow means it stays in the park. A low line drive gets to you fast.' },
      { title: 'Run a route', body: 'Tap the field map, or use the arrow keys, to send the outfielder where the ball will come down. Run to the spot, then wait for it.', waitFor: 'catch' },
      { title: 'Dive when you must', body: 'If you are a step short, tap DIVE. A dive covers more ground but a miss lets the ball roll.' },
    ],
  },
  {
    id: 'tut-baserun',
    topic: 'baseball',
    title: 'Base running',
    steps: [
      { title: 'Sprint', body: 'Tap RUN fast (or hold Space) to build speed. Speed costs stamina, so pace yourself.', waitFor: 'run' },
      { title: 'Cut the bag', body: 'Tap TURN as you reach each base. A clean turn keeps your speed. A late turn drifts wide and costs time.' },
    ],
  },
  {
    id: 'tut-club-rookie',
    topic: 'business',
    title: 'Running the club: first game day',
    steps: [
      { title: 'Your scoreboard is cash', body: 'The top bar shows cash, how full the park is and today\'s game. Every decision moves those numbers.' },
      { title: 'Set the ticket price', body: 'Open the Front Office and set a ticket price. Too high and fans stay home; too low and you leave money on the table.', waitFor: 'price' },
      { title: 'Play a game day', body: 'Press Run Game Day. Fans arrive, buy food and merch, and you see the result in the daily report.', waitFor: 'gameday' },
      { title: 'Read the report', body: 'Revenue minus costs is net profit. Keep it positive and grow it over time.' },
    ],
  },
  {
    id: 'tut-club-minor',
    topic: 'business',
    title: 'Minor League operations',
    steps: [
      { title: 'Watch the stands', body: 'Each stand shows its queue in minutes. Long lines lose sales because fans give up and walk away.' },
      { title: 'Move staff', body: 'Add a staff shift to the stand with the longest line. More staff means shorter lines.', waitFor: 'staff' },
      { title: 'Answer alerts', body: 'Weather, traffic and stand problems pop up during games. Fix them before the timer runs out or they bleed money.', waitFor: 'crisis' },
    ],
  },
  {
    id: 'tut-club-pro',
    topic: 'business',
    title: 'Pro front office',
    steps: [
      { title: 'Season budget', body: 'You have a profit target for the season. The Finance tab tracks how far ahead or behind you are.' },
      { title: 'Loans and cash flow', body: 'A loan gives cash now for a project that earns later. Each game day you pay interest plus some principal. Only borrow for things that earn more than the interest.' },
      { title: 'Capacity', body: 'New seats cost money and take days to build, but every sellout after that sells more tickets.' },
    ],
  },
];

export interface Lesson {
  id: string;
  topic: CoachTopic;
  title: string;
  body: string;
}

export const LESSONS: Lesson[] = [
  { id: 'les-count', topic: 'baseball', title: 'The count', body: 'Hitters ahead in the count (2-0, 3-1) see more fastballs over the plate. Pitchers ahead (0-2, 1-2) throw more breaking balls off the plate. Be patient when ahead and protect the plate with two strikes.' },
  { id: 'les-readpitch', topic: 'baseball', title: 'Reading pitches', body: 'Speed and spin tell you the pitch. A fastball rises on your eye line, a curve starts high and drops, a slider slides away late. Watch the release, not the pitcher\'s body.' },
  { id: 'les-launch', topic: 'baseball', title: 'Launch angle', body: 'Between about 25 and 35 degrees at high exit speed is the home run zone. Under 10 degrees is a grounder; over 45 is an easy fly.' },
  { id: 'les-margin', topic: 'business', title: 'Margin', body: 'Margin is what you keep from each sale after the cost of making it. A $6 hot dog that costs $1.50 to make has a $4.50 margin, which is 75%. Push high-margin items.' },
  { id: 'les-unit', topic: 'business', title: 'Unit economics', body: 'Look at one fan: ticket plus food plus merch, minus what it costs to serve them. If one fan is profitable, more fans make more money. If not, more fans make you lose faster.' },
  { id: 'les-cashflow', topic: 'business', title: 'Cash flow', body: 'Profit is on paper; cash is in the bank. Payroll and loan payments are due even on a rainy day with no fans, so keep a cushion.' },
  { id: 'les-elasticity', topic: 'business', title: 'Price elasticity', body: 'Raise the price and fewer fans come. If attendance drops a little, revenue goes up. If it drops a lot, revenue goes down. Test small changes and watch fill %.' },
  { id: 'les-bottleneck', topic: 'business', title: 'Bottlenecks', body: 'A bottleneck is the slowest step. One slow stand caps sales for the whole concourse. Fix the slowest point first; speeding up anything else does nothing.' },
  { id: 'les-staffing', topic: 'business', title: 'Staffing', body: 'Staff cost money every game. Put them where demand is highest at that moment, then move them as the crowd moves.' },
  { id: 'les-cx', topic: 'business', title: 'Customer experience', body: 'Fans who wait, sweat or miss the game come back less. Reputation builds slowly and drops fast, and it drives future ticket sales.' },
  { id: 'les-roi', topic: 'business', title: 'Marketing ROI', body: 'Return on investment = (extra profit from the campaign − its cost) ÷ its cost. A $5,000 promo that adds $8,000 profit returns 60%. Track it per campaign and repeat what works.' },
  { id: 'les-debt', topic: 'business', title: 'Using debt', body: 'Borrowing makes sense when the project earns more per game than the loan costs per game. Otherwise interest eats your profit.' },
];

/** Context the game passes in so the coach can spot teaching moments. */
export interface CoachContext {
  maxQueueMin: number;
  worstStand?: string;
  lossPerMin: number;
  fillPct: number;
  ticketPrice: number;
  cash: number;
  lastNet?: number;
  payroll?: number;
  crisisOpen: boolean;
  strikes?: number;
  balls?: number;
  loanCount?: number;
}

export interface CoachTrigger {
  id: string;
  lessonId: string;
  cooldownSec: number;
  test: (c: CoachContext) => string | null;
}

const money = (n: number) => `$${Math.round(n).toLocaleString()}`;

export const COACH_TRIGGERS: CoachTrigger[] = [
  {
    id: 'trg-queue',
    lessonId: 'les-bottleneck',
    cooldownSec: 120,
    test: (c) =>
      c.maxQueueMin >= 7
        ? `${c.worstStand ?? 'A stand'} has a ${c.maxQueueMin.toFixed(0)} min line. That is a bottleneck: fans give up and you lose about ${money(Math.max(40, c.lossPerMin))}/min. Add a staff shift there first.`
        : null,
  },
  {
    id: 'trg-empty',
    lessonId: 'les-elasticity',
    cooldownSec: 180,
    test: (c) =>
      c.fillPct > 0 && c.fillPct < 45 && c.ticketPrice > 22
        ? `Only ${c.fillPct}% of seats are full at ${money(c.ticketPrice)} a ticket. Try a lower price: if attendance rises more than the price falls, revenue goes up.`
        : null,
  },
  {
    id: 'trg-sellout-cheap',
    lessonId: 'les-elasticity',
    cooldownSec: 180,
    test: (c) => (c.fillPct >= 98 && c.ticketPrice < 20 ? `Sold out at ${money(c.ticketPrice)}. Demand is higher than your price. Raise it a dollar or two and watch fill %.` : null),
  },
  {
    id: 'trg-loss',
    lessonId: 'les-unit',
    cooldownSec: 150,
    test: (c) => (c.lastNet !== undefined && c.lastNet < 0 ? `Yesterday lost ${money(-c.lastNet)}. Check one fan: ticket + food + merch must cover payroll per fan, or more fans just lose more.` : null),
  },
  {
    id: 'trg-cash',
    lessonId: 'les-cashflow',
    cooldownSec: 200,
    test: (c) => (c.cash < 25000 ? `Cash is down to ${money(c.cash)}. Payroll is due every game even if it rains. Keep a cushion before you spend.` : null),
  },
  {
    id: 'trg-crisis',
    lessonId: 'les-cx',
    cooldownSec: 160,
    test: (c) => (c.crisisOpen ? 'An alert is open. Every minute it stays open costs cash and fan goodwill. Fix it, then check what caused it.' : null),
  },
  {
    id: 'trg-twostrikes',
    lessonId: 'les-count',
    cooldownSec: 90,
    test: (c) => (c.strikes === 2 && (c.balls ?? 0) <= 1 ? 'Two strikes: the pitcher can waste one off the plate. Widen up, protect the zone, and just make contact.' : null),
  },
  {
    id: 'trg-ahead',
    lessonId: 'les-count',
    cooldownSec: 90,
    test: (c) => ((c.balls ?? 0) >= 2 && (c.strikes ?? 0) === 0 ? `${c.balls}-0 count: you are ahead. Expect a fastball in the zone. Sit on it and drive it.` : null),
  },
  {
    id: 'trg-debt',
    lessonId: 'les-debt',
    cooldownSec: 300,
    test: (c) => ((c.loanCount ?? 0) >= 2 ? 'You carry more than one loan. Make sure each one pays for a project that earns more per game than its interest.' : null),
  },
];
