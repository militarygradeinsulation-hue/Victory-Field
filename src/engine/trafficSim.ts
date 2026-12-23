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

export interface ParkingLotCar {
  mesh: THREE.Group;
  lotIndex: number;
  baseX: number;
  baseZ: number;
  phase: number;
  speed: number;
  desiredSpeed: number;
  braking: boolean;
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

  // NW corner pole & arm serving E-W traffic; SE corner pole serving N-S traffic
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

export class CityTrafficSimulator {
  private lanes = new Map<string, StreetCar[]>();
  private parkingLanes = new Map<number, ParkingLotCar[]>();
  private streetCars: StreetCar[];
  private parkingCars: ParkingLotCar[];
  private signals: TrafficSignalRig[];
  private mats: TrafficMaterials;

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

        // Construction work-zone slow-down on W. Maryland St near West St
        let cruise = car.desiredSpeed * speedScale;
        let inWorkZone = false;
        if (
          constructionActive &&
          car.axis === 'x' &&
          Math.abs(car.fixedCoord - INTERSECTION_COORDS.Z_MARYLAND_ST) < 28 &&
          car.pos > 280 &&
          car.pos < 560
        ) {
          cruise = Math.min(cruise, 11);
          inWorkZone = true;
        }

        // Car-following + signal IDM-style target speed
        const stopBuffer = 8.0;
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
        const minSafeCenter = car.halfLen + lead.halfLen + 6.5;
        let postDist = dir > 0 ? lead.pos - car.pos : car.pos - lead.pos;
        if (postDist <= 0 && n > 1 && Math.abs(lead.pos - car.pos) > span * 0.5) {
          postDist += span;
        }
        if (n > 1 && postDist > 0 && postDist < minSafeCenter) {
          car.pos = lead.pos - dir * minSafeCenter;
          car.speed = Math.min(car.speed, lead.speed);
        }

        if (car.pos > car.max) car.pos = car.min + (car.pos - car.max);
        if (car.pos < car.min) car.pos = car.max - (car.min - car.pos);

        // Apply mesh position and match CAD asphalt height inside TRUE_SCALE_PLATES
        if (car.axis === 'x') {
          car.mesh.position.x = car.pos;
          car.mesh.position.z = car.fixedCoord;
        } else {
          car.mesh.position.x = car.fixedCoord;
          car.mesh.position.z = car.pos;
        }

        // Transform cityGrid coords -> world coords to keep vehicles flush atop CAD street plates
        const wx = car.mesh.position.x * COS_GRID + car.mesh.position.z * SIN_GRID;
        const wz = -car.mesh.position.x * SIN_GRID + car.mesh.position.z * COS_GRID;
        car.mesh.position.y = insideTrueScalePlate(wx, wz) ? 1.56 : 0.12;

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
    const lotSlowdown = THREE.MathUtils.clamp(1.12 - trafficLevel * 0.58, 0.36, 1.0) * motionAmp;
    const stepDt = Math.min(dt, 0.05);
    const rx = 46;
    const rz = 28;
    const minPhaseGap = 0.62;

    this.parkingLanes.forEach((lane) => {
      const n = lane.length;
      if (n === 0) return;
      lane.sort((a, b) => a.phase - b.phase);

      for (let i = 0; i < n; i++) {
        const pc = lane[i];
        const lead = lane[(i + 1) % n];
        let phaseGap = lead.phase - pc.phase;
        if (phaseGap <= 0) phaseGap += Math.PI * 2;

        let targetAngSpeed = pc.desiredSpeed * lotSlowdown;
        if (n > 1 && phaseGap < minPhaseGap * 1.65) {
          const factor = THREE.MathUtils.clamp((phaseGap - minPhaseGap) / (minPhaseGap * 0.65), 0, 1);
          targetAngSpeed = Math.min(targetAngSpeed, lead.speed * 0.9 + factor * targetAngSpeed);
        }

        const prev = pc.speed;
        pc.speed = THREE.MathUtils.damp(pc.speed, targetAngSpeed, 3.8, stepDt);
        pc.phase = (pc.phase + pc.speed * stepDt) % (Math.PI * 2);

        // Enforce non-overlap along lot oval
        if (n > 1) {
          let postGap = lead.phase - pc.phase;
          if (postGap <= 0) postGap += Math.PI * 2;
          if (postGap < minPhaseGap) {
            pc.phase = (lead.phase - minPhaseGap + Math.PI * 2) % (Math.PI * 2);
            pc.speed = Math.min(pc.speed, lead.speed);
          }
        }

        const t = pc.phase;
        pc.mesh.position.x = pc.baseX + Math.cos(t) * rx;
        pc.mesh.position.z = pc.baseZ + Math.sin(t) * rz;
        pc.mesh.rotation.y = Math.atan2(-Math.cos(t) * rz, -Math.sin(t) * rx);

        pc.braking = pc.speed < 0.1 || pc.speed - prev < -0.015;
        const tlMesh = pc.mesh.userData.taillightMesh as THREE.Mesh | undefined;
        if (tlMesh) {
          tlMesh.material = pc.braking ? this.mats.taillightBrakeMat : this.mats.taillightIdleMat;
        }
        const beam = pc.mesh.userData.headlightBeam as THREE.Mesh | undefined;
        if (beam) {
          beam.visible = isNightOrDusk;
        }
      }
    });
  }

  public getStreetCars(): readonly StreetCar[] {
    return this.streetCars;
  }

  public getParkingCars(): readonly ParkingLotCar[] {
    return this.parkingCars;
  }
}
