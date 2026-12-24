import type { WeatherMode } from '../types/stadium';
import { SEASON_SCHEDULE_2026 } from './indySchedule';

export type RadioSegmentKind = 'station_id' | 'news' | 'traffic_weather' | 'sports' | 'culture';

export interface IndyRadioContext {
  hourOfDay: number;
  weather: WeatherMode;
  weatherLabel: string;
  trafficLabel: string;
  trafficDelayMin: number;
  day: number;
  monthLabel: string;
  fillPct: number;
  homeScore: number;
  awayScore: number;
  inning: number;
  liveHeadlines: string[];
}

export interface RadioSegment {
  kind: RadioSegmentKind;
  headline: string;
  script: string;
}

const INDY_COMMUNITY_NEWS = [
  'WVF 1070 Circle City News: Downtown hotel bookings along West Street and Capitol Avenue are tracking above seasonal averages this week as conventions fill the Mile Square.',
  'Indy Local Brief: Crews along the Central Canal Walk finished fresh evening lighting upgrades between White River State Park and Walnut Street.',
  'Circle City Update: Monument Circle hosts live lunchtime acoustic sets and food trucks on the brick promenade through the weekend.',
  'Marion County Transit Note: IndyGo Red and Purple Line rapid buses are running on five-minute headways past Capitol Avenue for downtown ballpark commuters.',
  'Indianapolis Business Desk: Mass Ave and Fountain Square independent restaurants report strong pre-game dinner reservations on home stand nights.',
];

const INDY_CULTURE_SPOTS = [
  'Out and About in Indy: The Eiteljorg Museum and Indiana State Museum across White River State Park stay open late before first pitch.',
  'Local Flavor Check: Sun King Brewing pours fresh batches of Indians Lager just blocks away before gates open at 501 West Maryland.',
  'Circle City Spotlight: Families walking the pedestrian bridge from the Indianapolis Zoo into Victory Field can catch twilight batting practice on the left-field lawn.',
  'Indy Nightlife Guide: After the final out, catch live jazz on Indiana Avenue or a late skillet dinner along Wholesale District.',
];

const INDY_SPORTS_ROUNDUP = [
  'Indy Sports Desk: Gainbridge Fieldhouse ramps up practice sessions ahead of this week’s Pacers and Fever home slate downtown.',
  'Hoosier Gridiron Check: Scouts and fans are already circling Lucas Oil Stadium down South Street for upcoming Colts preseason workouts.',
  'Speedway Wire: Out west on 16th Street, Indianapolis Motor Speedway crews are prepping track surfaces and museum exhibits for visiting race fans.',
  'Triple-A Scoreboard: Across the International League, Indianapolis arms continue leading the division in late-inning strikeout rate.',
];

function formatRadioClock(hour: number): string {
  const h24 = ((Math.floor(hour) % 24) + 24) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  const ampm = h24 >= 12 ? 'P.M.' : 'A.M.';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

export function buildIndyRadioSegment(
  ctx: IndyRadioContext,
  turnIndex: number,
  preferredKind?: RadioSegmentKind,
): RadioSegment {
  const cycle: RadioSegmentKind[] = ['station_id', 'traffic_weather', 'news', 'sports', 'culture'];
  const kind = preferredKind ?? cycle[turnIndex % cycle.length];
  const clock = formatRadioClock(ctx.hourOfDay);
  const todaySched = SEASON_SCHEDULE_2026.find((s) => s.day === ctx.day);

  if (kind === 'station_id') {
    const scorePart =
      ctx.homeScore === ctx.awayScore
        ? `tied at ${ctx.homeScore} in inning ${ctx.inning}`
        : `Indians ${ctx.homeScore}, Visitors ${ctx.awayScore} in inning ${ctx.inning}`;
    return {
      kind,
      headline: `WVF 1070 Indy Radio · ${clock}`,
      script: `You are tuned to WVF 1070, Indianapolis’s home for local music, downtown news, and live Victory Field updates. It is ${clock} in ${ctx.monthLabel}, with ${Math.round(ctx.fillPct)}% capacity and the game ${scorePart}.`,
    };
  }

  if (kind === 'traffic_weather') {
    const roadTip =
      ctx.trafficDelayMin >= 14
        ? `Expect ${ctx.trafficDelayMin}-minute backups on I-65, I-70, and West Street; use White River State Park garages or IndyGo shuttles.`
        : ctx.trafficDelayMin >= 8
          ? `Moderate ${ctx.trafficDelayMin}-minute slowdowns around West Maryland and Capitol; allow a few extra minutes into Gate A.`
          : 'Downtown approaches along Washington, West Street, and the South Split are moving smoothly right into Victory Field.';
    return {
      kind,
      headline: `Indy Traffic & Weather · ${ctx.weatherLabel}`,
      script: `Indy Traffic and Weather on the 7s: Conditions over downtown Indianapolis are ${ctx.weatherLabel.toLowerCase()} with ${ctx.trafficLabel.toLowerCase()}. ${roadTip}`,
    };
  }

  if (kind === 'news') {
    if (ctx.liveHeadlines.length > 0) {
      const line = ctx.liveHeadlines[turnIndex % ctx.liveHeadlines.length];
      return {
        kind,
        headline: 'Live Indianapolis News Desk',
        script: `Indy Local News Desk: ${line}`,
      };
    }
    if (todaySched?.competingEvent) {
      const ev = todaySched.competingEvent;
      return {
        kind,
        headline: `Indy Event Wire · ${ev.name}`,
        script: `Indianapolis Event Alert: ${ev.name} is drawing crowds over at ${ev.venue}. Downtown streets near Maryland and West are buzzing as fans head to Victory Field against ${todaySched.opponent}.`,
      };
    }
    const item = INDY_COMMUNITY_NEWS[turnIndex % INDY_COMMUNITY_NEWS.length];
    return {
      kind,
      headline: 'Circle City Local News',
      script: item,
    };
  }

  if (kind === 'sports') {
    if (todaySched) {
      const base = `Indy Sports Update: Tonight at Victory Field, the Indians face the ${todaySched.opponent} for ${todaySched.homeTheme}. `;
      const extra = INDY_SPORTS_ROUNDUP[turnIndex % INDY_SPORTS_ROUNDUP.length];
      return {
        kind,
        headline: `Indy Sports · vs ${todaySched.opponent}`,
        script: `${base}${extra}`,
      };
    }
    return {
      kind,
      headline: 'Indy Sports Roundup',
      script: INDY_SPORTS_ROUNDUP[turnIndex % INDY_SPORTS_ROUNDUP.length],
    };
  }

  const spot = INDY_CULTURE_SPOTS[turnIndex % INDY_CULTURE_SPOTS.length];
  return {
    kind: 'culture',
    headline: 'Downtown Indy Culture & Eats',
    script: spot,
  };
}
