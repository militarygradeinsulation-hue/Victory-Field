export interface IndyLandmark {
  id: string;
  name: string;
  shortName: string;
  category: 'ballpark' | 'civic' | 'monument' | 'museum' | 'arena' | 'park' | 'hotel';
  address: string;
  lat: number;
  lng: number;
  summary: string;
  /** Position in 3D Victory Field coordinates (ft, home plate = 0,0,0) */
  worldTarget: [number, number, number];
  /** Ideal 3D camera vantage point in Victory Field coordinates */
  cameraPos: [number, number, number];
  fov?: number;
}

const GRID_RAD = (55 * Math.PI) / 180;
const COS_G = Math.cos(GRID_RAD);
const SIN_G = Math.sin(GRID_RAD);
const SKYLINE_Y_OFFSET = -6.7;

/** Convert cityGrid (East +X, South +Z, height +Y) into Victory Field 3D world space */
export function gridToWorld(gx: number, gy: number, gz: number): [number, number, number] {
  return [
    Math.round(gx * COS_G + gz * SIN_G),
    Math.round(gy + SKYLINE_Y_OFFSET),
    Math.round(-gx * SIN_G + gz * COS_G),
  ];
}

export const INDIANAPOLIS_LANDMARKS: IndyLandmark[] = [
  {
    id: 'victory-field',
    name: 'Victory Field',
    shortName: 'Victory Field',
    category: 'ballpark',
    address: '501 W. Maryland St, Indianapolis, IN 46225',
    lat: 39.765,
    lng: -86.1684,
    summary: 'Home of the Triple-A Indianapolis Indians since July 11, 1996, acclaimed as one of minor league baseball’s premier downtown ballparks.',
    worldTarget: [0, 12, -160],
    cameraPos: [0, 140, 290],
    fov: 50,
  },
  {
    id: 'jw-marriott',
    name: 'JW Marriott Indianapolis',
    shortName: 'JW Marriott',
    category: 'hotel',
    address: '10 S. West St, Indianapolis, IN 46204',
    lat: 39.7676,
    lng: -86.1667,
    summary: '34-story curved blue-glass tower framing Victory Field’s center field skyline view across W. Maryland Street.',
    worldTarget: gridToWorld(345, 190, -760),
    cameraPos: gridToWorld(120, 230, -340),
    fov: 48,
  },
  {
    id: 'convention-center',
    name: 'Indiana Convention Center',
    shortName: 'Convention Center',
    category: 'civic',
    address: '100 S. Capitol Ave, Indianapolis, IN 46225',
    lat: 39.7647,
    lng: -86.1631,
    summary: '750,000+ sq ft limestone convention hub hosting Gen Con, NFL Combine events, and skywalk-connected downtown conventions.',
    worldTarget: gridToWorld(1060, 42, 20),
    cameraPos: gridToWorld(460, 180, -140),
    fov: 50,
  },
  {
    id: 'lucas-oil',
    name: 'Lucas Oil Stadium',
    shortName: 'Lucas Oil Stadium',
    category: 'arena',
    address: '500 S. Capitol Ave, Indianapolis, IN 46225',
    lat: 39.7601,
    lng: -86.1639,
    summary: 'Retractable-roof brick and limestone home of the Indianapolis Colts and major NCAA Final Four tournaments.',
    worldTarget: gridToWorld(1020, 95, 960),
    cameraPos: gridToWorld(490, 220, 560),
    fov: 48,
  },
  {
    id: 'indiana-capitol',
    name: 'Indiana State House (Capitol)',
    shortName: 'State Capitol',
    category: 'civic',
    address: '200 W. Washington St, Indianapolis, IN 46204',
    lat: 39.7686,
    lng: -86.1626,
    summary: '1888 Renaissance Revival Indiana limestone capitol featuring Corinthian porticos and an iconic copper-clad dome.',
    worldTarget: gridToWorld(1200, 95, -1220),
    cameraPos: gridToWorld(820, 175, -860),
    fov: 46,
  },
  {
    id: 'monument-circle',
    name: 'Soldiers & Sailors Monument',
    shortName: 'Monument Circle',
    category: 'monument',
    address: '1 Monument Cir, Indianapolis, IN 46204',
    lat: 39.7684,
    lng: -86.158,
    summary: '284-foot limestone obelisk and fountain plaza at the exact heart of Alexander Ralston’s original Mile Square plan.',
    worldTarget: gridToWorld(1960, 120, -1040),
    cameraPos: gridToWorld(1460, 210, -760),
    fov: 46,
  },
  {
    id: 'salesforce-tower',
    name: 'Salesforce Tower',
    shortName: 'Salesforce Tower',
    category: 'civic',
    address: '111 Monument Cir, Indianapolis, IN 46204',
    lat: 39.7695,
    lng: -86.1573,
    summary: 'At 811 feet with dual spires, Indiana’s tallest skyscraper anchoring the northeast skyline behind Victory Field.',
    worldTarget: gridToWorld(1930, 340, -1380),
    cameraPos: gridToWorld(1180, 360, -720),
    fov: 48,
  },
  {
    id: 'oneamerica-tower',
    name: 'OneAmerica Tower',
    shortName: 'OneAmerica Tower',
    category: 'civic',
    address: '1 American Square, Indianapolis, IN 46282',
    lat: 39.7706,
    lng: -86.1604,
    summary: '38-story limestone-clad tower north of Washington Street paired with Regions Tower and Market Tower.',
    worldTarget: gridToWorld(1480, 260, -1580),
    cameraPos: gridToWorld(920, 280, -980),
    fov: 48,
  },
  {
    id: 'eiteljorg',
    name: 'Eiteljorg Museum',
    shortName: 'Eiteljorg Museum',
    category: 'museum',
    address: '500 W. Washington St, Indianapolis, IN 46204',
    lat: 39.7679,
    lng: -86.1684,
    summary: 'Southwest-inspired limestone and sandstone museum of American Indians and Western Art facing the Central Canal.',
    worldTarget: gridToWorld(300, 28, -1200),
    cameraPos: gridToWorld(140, 120, -760),
    fov: 48,
  },
  {
    id: 'state-museum',
    name: 'Indiana State Museum & IMAX',
    shortName: 'State Museum',
    category: 'museum',
    address: '650 W. Washington St, Indianapolis, IN 46204',
    lat: 39.7681,
    lng: -86.1704,
    summary: 'Limestone and glass riverfront museum celebrating Indiana’s 92 counties along the Central Canal.',
    worldTarget: gridToWorld(-60, 36, -1220),
    cameraPos: gridToWorld(60, 130, -820),
    fov: 48,
  },
  {
    id: 'ncaa-hall',
    name: 'NCAA Hall of Champions',
    shortName: 'NCAA HQ',
    category: 'museum',
    address: '700 W. Washington St, Indianapolis, IN 46204',
    lat: 39.7678,
    lng: -86.1725,
    summary: 'National collegiate athletics headquarters and interactive two-level museum bordering White River State Park.',
    worldTarget: gridToWorld(-390, 32, -1210),
    cameraPos: gridToWorld(-180, 120, -820),
    fov: 48,
  },
  {
    id: 'gainbridge',
    name: 'Gainbridge Fieldhouse',
    shortName: 'Gainbridge',
    category: 'arena',
    address: '125 S. Pennsylvania St, Indianapolis, IN 46204',
    lat: 39.7639,
    lng: -86.1555,
    summary: 'Fieldhouse-style arched arena home to the Indiana Pacers and Indiana Fever.',
    worldTarget: gridToWorld(2210, 72, 110),
    cameraPos: gridToWorld(1620, 190, -140),
    fov: 48,
  },
  {
    id: 'white-river-park',
    name: 'White River State Park & Amphitheater',
    shortName: 'White River Park',
    category: 'park',
    address: '801 W. Washington St, Indianapolis, IN 46204',
    lat: 39.7672,
    lng: -86.1726,
    summary: '250-acre urban riverfront park linking Victory Field, Central Canal Walk, Everwise Amphitheater, and the Indianapolis Zoo.',
    worldTarget: gridToWorld(-310, 20, -560),
    cameraPos: gridToWorld(-40, 130, -280),
    fov: 52,
  },
];
