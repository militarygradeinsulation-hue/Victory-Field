import * as THREE from 'three';
import { TRUE_SCALE_PLATES } from '../data/trueScalePark';
import type { VehicleStyle } from './geometry/vehicles';

export type SignalColor = 'green' | 'yellow' | 'red';

export interface StreetCar {
  mesh: THREE.Group;
  laneId: string;
  axis: 'x' | 'z';
  dir: 1 | -1;
  pos: number;
  fixedCoord: number;
  min: number;
  max: number;
  speed: number;
  desiredSpeed: number;
  halfLen: number;
  style: VehicleStyle;
  braking: boolean;
}

export type ParkingCarState = 'entering' | 'maneuvering' | 'parked' | 'leaving' | 'cooldown';

export interface ParkingLotCar {
  mesh: THREE.Group;
  lotIndex: number;
  baseX: number;
  baseZ: number;
  // state machine
  state: ParkingCarState;
  spotIndex: number;
  waypoints: Array<{ x: number; z: number; speed: number }>;
  wpIndex: number;
  timer: number;
  dwellMin: number;
  dwellMax: number;
  speed: number;
  desiredSpeed: number;
  braking: boolean;
  heading: number;
  // legacy fields kept for compatibility
  phase: number;
}

export interface TrafficSignalRig {
  x: number;
  z: number;
  phaseOffset: number;
  ewBulbs: { red: THREE.Mesh; yellow: THREE.Mesh; green: THREE.Mesh };
  nsBulbs: { red: THREE.Mesh; yellow: THREE.Mesh; green: THREE.Mesh };
}

export interface TrafficMaterials {
  taillightIdleMat: THREE.MeshBasicMaterial;
  taillightBrakeMat: THREE.MeshBasicMaterial;
  headlightDayMat: THREE.MeshBasicMaterial;
  headlightNightMat: THREE.MeshBasicMaterial;
  signalMaterials: {
    redOn: THREE.MeshBasicMaterial;
    redOff: THREE.MeshBasicMaterial;
    yellowOn: THREE.MeshBasicMaterial;
    yellowOff: THREE.MeshBasicMaterial;
    greenOn: THREE.MeshBasicMaterial;
    greenOff: THREE.MeshBasicMaterial;
  };
}

export const INTERSECTION_COORDS = {
  X_WEST_ST: 540,
  X_CAPITOL_AVE: 1580,
  Z_WASHINGTON_ST: -1020,
  Z_MARYLAND_ST: -480,
  Z_SOUTH_ST: 540,
} as const;

const CYCLE_SEC = 18;
const GRID_ROT_RAD = THREE.MathUtils.degToRad(55);
const COS_GRID = Math.cos(GRID_ROT_RAD);
const SIN_GRID = Math.sin(GRID_ROT_RAD);

function insideTrueScalePlate(wx: number, wz: number): boolean {
  return TRUE_SCALE_PLATES.some((poly) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, zi] = poly[i];
      const [xj, zj] = poly[j];
      if (zi > wz !== zj > wz && wx < ((xj - xi) * (wz - zi)) / (zj - zi) + xi) {
        inside = !inside;
      }
    }
    return inside;
  });
}

export function getSignalState(elapsed: number, phaseOffset = 0): { ew: SignalColor; ns: SignalColor } {
  const t = (((elapsed + phaseOffset) % CYCLE_SEC) + CYCLE_SEC) % CYCLE_SEC;
  if (t < 7.4) return { ew: 'green', ns: 'red' };
  if (t < 9.0) return { ew: 'yellow', ns: 'red' };
  if (t < 16.4) return { ew: 'red', ns: 'green' };
  return { ew: 'red', ns: 'yellow' };
}

export function createTrafficSignalRig(
  x: number,
  z: number,
  phaseOffset: number,
  poleMat: THREE.Material,
  housingMat: THREE.Material,
  mats: TrafficMaterials['signalMaterials'],
): { group: THREE.Group; rig: TrafficSignalRig } {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const poleGeo = new THREE.CylinderGeometry(0.55, 0.72, 20, 7);
  const armGeo = new THREE.BoxGeometry(14, 0.55, 0.55);
  const boxGeo = new THREE.BoxGeometry(1.7, 4.4, 1.4);
  const bulbGeo = new THREE.SphereGeometry(0.42, 7, 7);

  const poleEW = new THREE.Mesh(poleGeo, poleMat);
  poleEW.position.set(-35, 10, -34);
  group.add(poleEW);
  const armEW = new THREE.Mesh(armGeo, poleMat);
  armEW.position.set(-28, 19.2, -34);
  group.add(armEW);

  const headEW = new THREE.Group();
  headEW.position.set(-22, 18.2, -33.2);
  headEW.add(new THREE.Mesh(boxGeo, housingMat));
  const ewRed = new THREE.Mesh(bulbGeo, mats.redOff);
  ewRed.position.set(0, 1.25, 0.65);
  const ewYellow = new THREE.Mesh(bulbGeo, mats.yellowOff);
  ewYellow.position.set(0, 0, 0.65);
  const ewGreen = new THREE.Mesh(bulbGeo, mats.greenOn);
  ewGreen.position.set(0, -1.25, 0.65);
  headEW.add(ewRed, ewYellow, ewGreen);
  group.add(headEW);

  const poleNS = new THREE.Mesh(poleGeo, poleMat);
  poleNS.position.set(35, 10, 34);
  group.add(poleNS);
  const armNS = new THREE.Mesh(armGeo, poleMat);
  armNS.rotation.y = Math.PI / 2;
  armNS.position.set(35, 19.2, 27);
  group.add(armNS);

  const headNS = new THREE.Group();
  headNS.position.set(34.2, 18.2, 21);
  headNS.rotation.y = Math.PI / 2;
  headNS.add(new THREE.Mesh(boxGeo, housingMat));
  const nsRed = new THREE.Mesh(bulbGeo, mats.redOn);
  nsRed.position.set(0, 1.25, 0.65);
  const nsYellow = new THREE.Mesh(bulbGeo, mats.yellowOff);
  nsYellow.position.set(0, 0, 0.65);
  const nsGreen = new THREE.Mesh(bulbGeo, mats.greenOff);
  nsGreen.position.set(0, -1.25, 0.65);
  headNS.add(nsRed, nsYellow, nsGreen);
  group.add(headNS);

  return {
    group,
    rig: {
      x,
      z,
      phaseOffset,
      ewBulbs: { red: ewRed, yellow: ewYellow, green: ewGreen },
      nsBulbs: { red: nsRed, yellow: nsYellow, green: nsGreen },
    },
  };
}

const INTERSECTION_X = [INTERSECTION_COORDS.X_WEST_ST, INTERSECTION_COORDS.X_CAPITOL_AVE];
const INTERSECTION_Z = [
  INTERSECTION_COORDS.Z_WASHINGTON_ST,
  INTERSECTION_COORDS.Z_MARYLAND_ST,
  INTERSECTION_COORDS.Z_SOUTH_ST,
];

function getPhaseOffsetForIntersection(x: number): number {
  return x === INTERSECTION_COORDS.X_CAPITOL_AVE ? 4.5 : 0;
}

type LotSpot = { x: number; z: number; face: number; aisleX: number };

function lotDims(baseX: number, baseZ: number) {
  // Known lot configs from skyline.ts
  if (baseX < 0) return { w: 148, d: 114, baseX, baseZ }; // SW lot shifted cleanly clear of CAD plates
  return { w: 134, d: 114, baseX, baseZ }; // SE lot
}

function buildLotSpots(baseX: number, baseZ: number): LotSpot[] {
  // 5 spots per lot inside actual lot bounds, facing a central aisle.
  const { w, d } = lotDims(baseX, baseZ);
  const aisleX = baseX + w * 0.06;
  const westX = baseX - w * 0.22;
  const eastX = baseX + w * 0.30;
  const zSlotsWest = [baseZ - d * 0.28, baseZ, baseZ + d * 0.28];
  const zSlotsEast = [baseZ - d * 0.14, baseZ + d * 0.18];
  const spots: LotSpot[] = [];
  for (const z of zSlotsWest) spots.push({ x: westX, z, face: Math.PI / 2, aisleX });
  for (const z of zSlotsEast) spots.push({ x: eastX, z, face: -Math.PI / 2, aisleX });
  return spots;
}

function buildEntryPath(baseX: number, baseZ: number, spot: LotSpot): Array<{ x: number; z: number; speed: number }> {
  const { d } = lotDims(baseX, baseZ);
  const entryX = baseX + (baseX < 0 ? 10 : -6);
  const entryZ = baseZ + d * 0.52; // just inside south edge of lot (on asphalt)
  const gateZ = baseZ + d * 0.36;
  const aisleX = spot.aisleX;
  const alignZ = spot.z + (spot.z < baseZ ? 8 : -8);
  return [
    { x: entryX, z: entryZ, speed: 7.5 },
    { x: entryX, z: gateZ, speed: 5.5 },
    { x: aisleX, z: gateZ, speed: 5.0 },
    { x: aisleX, z: alignZ, speed: 4.0 },
    { x: spot.x, z: spot.z, speed: 2.0 },
  ];
}

function buildExitPath(baseX: number, baseZ: number, spot: LotSpot): Array<{ x: number; z: number; speed: number }> {
  const { d } = lotDims(baseX, baseZ);
  const exitX = baseX + (baseX < 0 ? 10 : -6);
  const exitZ = baseZ + d * 0.54; // exit at south edge of lot
  const gateZ = baseZ + d * 0.36;
  const aisleX = spot.aisleX;
  const alignZ = spot.z + (spot.z < baseZ ? 8 : -8);
  return [
    { x: aisleX, z: alignZ, speed: 3.0 },
    { x: aisleX, z: gateZ, speed: 5.0 },
    { x: exitX, z: gateZ, speed: 5.5 },
    { x: exitX, z: exitZ, speed: 7.5 },
  ];
}

function lerpAngle(a: number, b: number, t: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export class CityTrafficSimulator {
  private lanes = new Map<string, StreetCar[]>();
  private parkingLanes = new Map<number, ParkingLotCar[]>();
  private streetCars: StreetCar[];
  private parkingCars: ParkingLotCar[];
  private signals: TrafficSignalRig[];
  private mats: TrafficMaterials;
  private lotSpots: Map<number, LotSpot[]> = new Map();

  constructor(
    streetCars: StreetCar[],
    parkingCars: ParkingLotCar[],
    signals: TrafficSignalRig[],
    mats: TrafficMaterials,
  ) {
    this.streetCars = streetCars;
    this.parkingCars = parkingCars;
    this.signals = signals;
    this.mats = mats;

    for (const c of streetCars) {
      let arr = this.lanes.get(c.laneId);
      if (!arr) {
        arr = [];
        this.lanes.set(c.laneId, arr);
      }
      arr.push(c);
    }

    for (const pc of parkingCars) {
      let arr = this.parkingLanes.get(pc.lotIndex);
      if (!arr) {
        arr = [];
        this.parkingLanes.set(pc.lotIndex, arr);
      }
      arr.push(pc);
      if (!this.lotSpots.has(pc.lotIndex)) {
        this.lotSpots.set(pc.lotIndex, buildLotSpots(pc.baseX, pc.baseZ));
      }
    }
  }

  public updateSignals(elapsed: number) {
    const sm = this.mats.signalMaterials;
    for (const rig of this.signals) {
      const state = getSignalState(elapsed, rig.phaseOffset);
      rig.ewBulbs.red.material = state.ew === 'red' ? sm.redOn : sm.redOff;
      rig.ewBulbs.yellow.material = state.ew === 'yellow' ? sm.yellowOn : sm.yellowOff;
      rig.ewBulbs.green.material = state.ew === 'green' ? sm.greenOn : sm.greenOff;

      rig.nsBulbs.red.material = state.ns === 'red' ? sm.redOn : sm.redOff;
      rig.nsBulbs.yellow.material = state.ns === 'yellow' ? sm.yellowOn : sm.yellowOff;
      rig.nsBulbs.green.material = state.ns === 'green' ? sm.greenOn : sm.greenOff;
    }
  }
  public updateStreetTraffic(
    elapsed: number,
    dt: number,
    trafficLevel: number,
    weatherSpeedFactor: number,
    constructionActive: boolean,
    isNightOrDusk: boolean,
  ) {
    const speedScale = THREE.MathUtils.clamp(1.22 - trafficLevel * 0.72, 0.34, 1.05) * weatherSpeedFactor;
    const stepDt = Math.min(dt, 0.05);

    this.lanes.forEach((lane) => {
      const n = lane.length;
      if (n === 0) return;

      // Sort along direction of travel so lane[i+1] is strictly ahead of lane[i]
      const dir = lane[0].dir;
      lane.sort((a, b) => (dir > 0 ? a.pos - b.pos : b.pos - a.pos));

      const span = lane[0].max - lane[0].min;

      for (let i = 0; i < n; i++) {
        const car = lane[i];
        const lead = lane[(i + 1) % n];

        let rawCenterDist = dir > 0 ? lead.pos - car.pos : car.pos - lead.pos;
        if (rawCenterDist <= 0) rawCenterDist += span;
        const carGap = rawCenterDist - car.halfLen - lead.halfLen;

        // Check nearest red/yellow signal stop bar ahead
        let minSignalGap = Infinity;
        if (car.axis === 'x') {
          for (const ix of INTERSECTION_X) {
            const state = getSignalState(elapsed, getPhaseOffsetForIntersection(ix));
            if (state.ew !== 'green') {
              const stopBar = ix - dir * 38;
              const frontBumper = car.pos + dir * car.halfLen;
              const d = dir * (stopBar - frontBumper);
              if (d >= -4 && d < 125 && d < minSignalGap) {
                minSignalGap = Math.max(0, d);
              }
            }
          }
        } else {
          for (const iz of INTERSECTION_Z) {
            const state = getSignalState(elapsed, getPhaseOffsetForIntersection(car.fixedCoord));
            if (state.ns !== 'green') {
              const stopBar = iz - dir * 38;
              const frontBumper = car.pos + dir * car.halfLen;
              const d = dir * (stopBar - frontBumper);
              if (d >= -4 && d < 125 && d < minSignalGap) {
                minSignalGap = Math.max(0, d);
              }
            }
          }
        }

        // Construction work-zone slow-down & lane bypass on W. Maryland St near West St (x = 340..520)
        let cruise = car.desiredSpeed * speedScale;
        let inWorkZone = false;
        let targetLaneCoord = car.fixedCoord;
        if (
          constructionActive &&
          car.axis === 'x' &&
          car.laneId === 'mary_wb' &&
          car.pos > 230 &&
          car.pos < 610
        ) {
          inWorkZone = true;
          cruise = Math.min(cruise, 12.5);
          // Smoothly taper into the center bypass lane around the work cones (Z_MARYLAND_ST - 2)
          const mergeFactor =
            car.pos > 520
              ? THREE.MathUtils.clamp((610 - car.pos) / 90, 0, 1)
              : car.pos < 320
                ? THREE.MathUtils.clamp((car.pos - 230) / 90, 0, 1)
                : 1;
          targetLaneCoord = THREE.MathUtils.lerp(car.fixedCoord, INTERSECTION_COORDS.Z_MARYLAND_ST - 2, mergeFactor);
        }

        // Car-following + signal IDM-style target speed
        const stopBuffer = 8.5;
        const slowWindow = 58.0;

        let targetSpeed = cruise;

        if (carGap < slowWindow) {
          if (carGap <= stopBuffer) {
            targetSpeed = 0;
          } else {
            const t = (carGap - stopBuffer) / (slowWindow - stopBuffer);
            const followSpd = Math.min(cruise, lead.speed + t * cruise * 0.92);
            targetSpeed = Math.min(targetSpeed, followSpd);
          }
        }

        if (minSignalGap < 95) {
          if (minSignalGap <= 4.5) {
            targetSpeed = 0;
          } else {
            const t = (minSignalGap - 4.5) / 90.5;
            targetSpeed = Math.min(targetSpeed, cruise * Math.sqrt(t));
          }
        }

        const prevSpeed = car.speed;
        const rate = targetSpeed < car.speed ? 4.8 : 2.1;
        car.speed = THREE.MathUtils.damp(car.speed, targetSpeed, rate, stepDt);
        if (car.speed < 0.12 && targetSpeed === 0) car.speed = 0;

        car.pos += dir * car.speed * stepDt;

        // Hard non-overlap enforcement with leading car
        const minSafeCenter = car.halfLen + lead.halfLen + 7.5;
        let postDist = dir > 0 ? lead.pos - car.pos : car.pos - lead.pos;
        if (postDist <= 0 && n > 1 && Math.abs(lead.pos - car.pos) > span * 0.5) {
          postDist += span;
        }
        if (n > 1 && postDist > 0 && postDist < minSafeCenter) {
          car.pos = lead.pos - dir * minSafeCenter;
          car.speed = Math.min(car.speed, lead.speed);
        }

        if (car.pos > car.max) {
          const wrapped = car.min + (car.pos - car.max);
          const tail = lane[0];
          const minGap = car.halfLen + tail.halfLen + 10;
          car.pos = n > 1 && tail !== car ? Math.min(wrapped, tail.pos - minGap) : wrapped;
        }
        if (car.pos < car.min) {
          const wrapped = car.max - (car.min - car.pos);
          const tail = lane[0];
          const minGap = car.halfLen + tail.halfLen + 10;
          car.pos = n > 1 && tail !== car ? Math.max(wrapped, tail.pos + minGap) : wrapped;
        }

        // Apply mesh position & steer gently around construction bypass
        if (car.axis === 'x') {
          const prevZ = car.mesh.position.z;
          const nextZ = THREE.MathUtils.damp(prevZ, targetLaneCoord, 5.5, stepDt);
          const dz = nextZ - prevZ;
          const dx = Math.max(0.25, car.speed * stepDt) * dir;
          car.mesh.position.x = car.pos;
          car.mesh.position.z = nextZ;
          const baseYaw = dir > 0 ? 0 : Math.PI;
          const steerYaw = Math.atan2(-dz, dx);
          car.mesh.rotation.y = Math.abs(dz) > 0.002 ? steerYaw : baseYaw;
        } else {
          car.mesh.position.x = car.fixedCoord;
          car.mesh.position.z = car.pos;
          car.mesh.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
        }

        // Transform cityGrid coords -> world coords to keep vehicles flush atop CAD street plates smoothly
        const wx = car.mesh.position.x * COS_GRID + car.mesh.position.z * SIN_GRID;
        const wz = -car.mesh.position.x * SIN_GRID + car.mesh.position.z * COS_GRID;
        const targetY = insideTrueScalePlate(wx, wz) ? 1.56 : 0.12;
        car.mesh.position.y = THREE.MathUtils.damp(car.mesh.position.y, targetY, 9.5, stepDt);

        // Per-car brake lights & dusk/night headlight beams
        car.braking = inWorkZone || car.speed < 2.2 || car.speed - prevSpeed < -0.18;
        const tlMesh = car.mesh.userData.taillightMesh as THREE.Mesh | undefined;
        if (tlMesh) {
          tlMesh.material = car.braking ? this.mats.taillightBrakeMat : this.mats.taillightIdleMat;
        }
        const beam = car.mesh.userData.headlightBeam as THREE.Mesh | undefined;
        if (beam) {
          beam.visible = isNightOrDusk;
        }
      }
    });
  }


  public updateParkingLotTraffic(
    dt: number,
    trafficLevel: number,
    motionAmp: number,
    isNightOrDusk: boolean,
  ) {
    const speedScale = THREE.MathUtils.clamp(0.85 + trafficLevel * 0.35, 0.55, 1.25) * Math.max(0.35, motionAmp);
    const stepDt = Math.min(dt, 0.05);

    this.parkingLanes.forEach((lane, lotIndex) => {
      const spots = this.lotSpots.get(lotIndex) ?? buildLotSpots(lane[0]?.baseX ?? 0, lane[0]?.baseZ ?? 0);
      // target occupancy based on traffic level (business link): busier night = fuller lot
      const desiredParked = Math.round(THREE.MathUtils.clamp(1 + trafficLevel * (lane.length - 0.5), 1, lane.length));

      for (const pc of lane) {
        if (pc.state === 'parked') {
          pc.timer -= stepDt;
          pc.speed = 0;
          pc.braking = true;
          // leave when timer expires, but keep some cars parked to match desired occupancy
          const parkedCount = lane.filter((c) => c.state === 'parked').length;
          const shouldLeave = pc.timer <= 0 && (parkedCount > desiredParked || Math.random() < 0.02);
          if (shouldLeave) {
            const spot = spots[pc.spotIndex % spots.length];
            pc.state = 'leaving';
            pc.waypoints = buildExitPath(pc.baseX, pc.baseZ, spot);
            pc.wpIndex = 0;
            pc.timer = 0;
          }
        } else if (pc.state === 'cooldown') {
          pc.timer -= stepDt;
          pc.speed = 0;
          pc.braking = true;
          // hide off-map while waiting
          pc.mesh.position.set(pc.baseX + 18, -10, pc.baseZ + 130);
          const activeCount = lane.filter((c) => c.state !== 'cooldown').length;
          const parkedCount = lane.filter((c) => c.state === 'parked' || c.state === 'maneuvering').length;
          const wantMore = activeCount < lane.length && parkedCount < desiredParked + 1;
          if (pc.timer <= 0 && wantMore) {
            // pick a free spot
            const taken = new Set(lane.filter((c) => c !== pc && c.state !== 'cooldown' && c.state !== 'leaving').map((c) => c.spotIndex));
            let spotIndex = pc.spotIndex;
            for (let i = 0; i < spots.length; i++) {
              const cand = (pc.spotIndex + i + 1) % spots.length;
              if (!taken.has(cand)) { spotIndex = cand; break; }
            }
            pc.spotIndex = spotIndex;
            const spot = spots[spotIndex % spots.length];
            pc.state = 'entering';
            pc.waypoints = buildEntryPath(pc.baseX, pc.baseZ, spot);
            pc.wpIndex = 0;
            pc.mesh.position.set(pc.waypoints[0].x, 0.14, pc.waypoints[0].z);
            pc.heading = Math.atan2(
              pc.waypoints[1].x - pc.waypoints[0].x,
              pc.waypoints[1].z - pc.waypoints[0].z,
            );
            pc.mesh.rotation.y = pc.heading - Math.PI / 2;
          }
        } else {
          // entering / maneuvering / leaving -> follow waypoints
          const wp = pc.waypoints[pc.wpIndex];
          if (!wp) {
            if (pc.state === 'leaving') {
              pc.state = 'cooldown';
              pc.timer = 6 + Math.random() * 18 / Math.max(0.4, trafficLevel);
              pc.mesh.position.set(pc.baseX + 18, -10, pc.baseZ + 130);
            } else {
              // arrived at spot
              pc.state = 'parked';
              const spot = spots[pc.spotIndex % spots.length];
              pc.mesh.position.set(spot.x, 0.14, spot.z);
              pc.heading = spot.face;
              pc.mesh.rotation.y = pc.heading - Math.PI / 2;
              pc.timer = pc.dwellMin + Math.random() * (pc.dwellMax - pc.dwellMin);
              pc.braking = true;
              pc.speed = 0;
            }
            continue;
          }

          const dx = wp.x - pc.mesh.position.x;
          const dz = wp.z - pc.mesh.position.z;
          const dist = Math.hypot(dx, dz);
          const targetSpeed = wp.speed * speedScale;
          const prev = pc.speed;

          if (dist < 1.4) {
            pc.wpIndex += 1;
            // snap small overshoot
            pc.mesh.position.x = wp.x;
            pc.mesh.position.z = wp.z;
          } else {
            const desiredHeading = Math.atan2(dx, dz);
            pc.heading = lerpAngle(pc.heading, desiredHeading, Math.min(1, stepDt * 3.8));
            // slow down when turning sharply or approaching waypoint
            const turnSlow = 1 - Math.min(0.55, Math.abs(desiredHeading - pc.heading) * 0.25);
            const approachSlow = Math.min(1, dist / 10);
            const accel = targetSpeed > pc.speed ? 2.8 : 4.0;
            pc.speed = THREE.MathUtils.damp(pc.speed, targetSpeed * turnSlow * Math.max(0.25, approachSlow), accel, stepDt);
            const step = Math.min(dist, pc.speed * stepDt);
            pc.mesh.position.x += Math.sin(pc.heading) * step;
            pc.mesh.position.z += Math.cos(pc.heading) * step;
            pc.mesh.rotation.y = pc.heading - Math.PI / 2;
          }

          pc.braking = pc.speed < 0.25 || pc.speed - prev < -0.02;
        }

        // brake lights / headlights
        const tlMesh = pc.mesh.userData.taillightMesh as THREE.Mesh | undefined;
        if (tlMesh) tlMesh.material = (pc.braking || pc.state === 'parked') ? this.mats.taillightBrakeMat : this.mats.taillightIdleMat;
        const beam = pc.mesh.userData.headlightBeam as THREE.Mesh | undefined;
        if (beam) beam.visible = isNightOrDusk && pc.state !== 'parked' && pc.state !== 'cooldown';
      }
    });
  }

  public getParkingOccupancy(): { parked: number; total: number; pct: number } {
    const total = this.parkingCars.length;
    const parked = this.parkingCars.filter((c) => c.state === 'parked' || c.state === 'maneuvering').length;
    return { parked, total, pct: total > 0 ? parked / total : 0 };
  }

  public getStreetCars(): readonly StreetCar[] {
    return this.streetCars;
  }

  public getParkingCars(): readonly ParkingLotCar[] {
    return this.parkingCars;
  }
}
