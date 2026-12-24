import * as THREE from 'three';
import {
  createBrickBundle,
  createGroundUrbanTexture,
  createLimestoneTexture,
  createParkingLotTexture,
  createRoadTexture,
  createSignTexture,
  createSkyscraperFacade,
  createWaterNormalMap,
} from '../textures';
import {
  buildInstancedParkedCars,
  buildRealisticCar,
  getSharedHeadlightBeamMaterial,
  VEHICLE_HALF_LEN,
  type VehicleStyle,
} from './vehicles';
import {
  CityTrafficSimulator,
  createTrafficSignalRig,
  type ParkingLotCar,
  type StreetCar,
  type TrafficSignalRig,
} from '../trafficSim';
import { TRUE_SCALE_PLATES } from '../../data/trueScalePark';

export interface SkylineBuildResult {
  group: THREE.Group;
  windowMaterials: THREE.MeshStandardMaterial[];
  beaconMaterials: THREE.MeshBasicMaterial[];
  waterNormalMap: THREE.CanvasTexture;
  trafficSim: CityTrafficSimulator;
  taillightMat: THREE.MeshBasicMaterial;
  headlightBeamMat: THREE.MeshBasicMaterial;
  constructionZone: THREE.Group;
}

export function buildIndianapolisSkyline(maxAnisotropy = 4): SkylineBuildResult {
  const group = new THREE.Group();
  group.name = 'Indianapolis_Skyline';
  const windowMaterials: THREE.MeshStandardMaterial[] = [];
  const beaconMaterials: THREE.MeshBasicMaterial[] = [];
  const streetCars: StreetCar[] = [];

  // Procedural urban Midwest aerial ground plane (city blocks, lawns, alleys — seamless to horizon fog)
  const groundTex = createGroundUrbanTexture(maxAnisotropy, 16);
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.96, metalness: 0.0 });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(4600, 64), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.35;
  ground.receiveShadow = true;
  group.add(ground);

  // --- VICTORY FIELD SURFACE PARKING LOTS (Positioned cleanly outside CAD stadium footprint!) ---
  const parkLotTex = createParkingLotTexture();
  const parkLotMat = new THREE.MeshStandardMaterial({ map: parkLotTex, roughness: 0.92 });
  const lotConfigs: [number, number, number, number][] = [
    [-260, 232, 148, 114], // SW surface lot shifted cleanly clear of CAD plates
    [305, 255, 134, 114],  // SE accessible/VIP lot (outside TRUE_SCALE_PLATES)
  ];
  const parkedCoords: [number, number][] = [];
  lotConfigs.forEach(([lx, lz, lw, ld]) => {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.22, ld), parkLotMat);
    pad.position.set(lx, 0.02, lz);
    pad.receiveShadow = true;
    group.add(pad);

    for (let r = -1; r <= 1; r += 2) {
      for (let cx = -lw / 2 + 16; cx <= lw / 2 - 16; cx += 15) {
        if ((Math.round(cx + lx + r * 7)) % 5 !== 0) {
          parkedCoords.push([lx + cx, lz + r * 30]);
        }
      }
    }
  });
  // Shared vehicle lighting materials (taillightBrakeMat triggers per-car when braking!)
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const headlightNightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const taillightIdleMat = new THREE.MeshBasicMaterial({ color: 0x7f1d1d });
  const taillightBrakeMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
  const parkedTaillightMat = new THREE.MeshBasicMaterial({ color: 0x5c1111 });
  const parkedHeadlightMat = new THREE.MeshBasicMaterial({ color: 0xdbe3ec });
  const headlightBeamMat = getSharedHeadlightBeamMaterial();
  const vehicleStyles: VehicleStyle[] = ['sedan', 'coupe', 'suv', 'pickup', 'van'];

  // Realistic multi-part instanced parked cars
  const parkedCarsGroup = buildInstancedParkedCars(parkedCoords, parkedHeadlightMat, parkedTaillightMat);
  group.add(parkedCarsGroup);

  const cTmp = new THREE.Color();
  const dummy = new THREE.Object3D();

  // --- LIVE PARKING LOT CARS (arrive, park, leave) ---
  const parkingCars: ParkingLotCar[] = [];
  const lotDims = (baseX: number, baseZ: number) => {
    if (baseX < 0) return { w: 148, d: 114, baseX, baseZ }; // SW lot
    return { w: 134, d: 114, baseX, baseZ }; // SE lot
  };
  const makeSpots = (baseX: number, baseZ: number) => {
    const { w, d } = lotDims(baseX, baseZ);
    const aisleX = baseX + w * 0.06;
    const westX = baseX - w * 0.22;
    const eastX = baseX + w * 0.30;
    const zSlotsWest = [baseZ - d * 0.28, baseZ, baseZ + d * 0.28];
    const zSlotsEast = [baseZ - d * 0.14, baseZ + d * 0.18];
    const spots: Array<{ x: number; z: number; face: number; aisleX: number }> = [];
    for (const z of zSlotsWest) spots.push({ x: westX, z, face: Math.PI / 2, aisleX });
    for (const z of zSlotsEast) spots.push({ x: eastX, z, face: -Math.PI / 2, aisleX });
    return spots;
  };
  const makeEntry = (baseX: number, baseZ: number, spot: { x: number; z: number; aisleX: number }) => {
    const { d } = lotDims(baseX, baseZ);
    const entryX = baseX + (baseX < 0 ? 10 : -6);
    const entryZ = baseZ + d * 0.52;
    const gateZ = baseZ + d * 0.36;
    const aisleX = spot.aisleX;
    const alignZ = spot.z + (spot.z < baseZ ? 8 : -8);
    return [
      { x: entryX, z: entryZ, speed: 7.5 }, { x: entryX, z: gateZ, speed: 5.5 },
      { x: aisleX, z: gateZ, speed: 5.0 }, { x: aisleX, z: alignZ, speed: 4.0 },
      { x: spot.x, z: spot.z, speed: 2.0 },
    ];
  };

  lotConfigs.forEach(([lx, lz], lotIdx) => {
    const nLot = 5;
    const spots = makeSpots(lx, lz);
    for (let k = 0; k < nLot; k++) {
      const style = vehicleStyles[(k + lotIdx * 2) % vehicleStyles.length];
      const pc = buildRealisticCar(style, k + lotIdx * 3, headlightMat, taillightIdleMat);
      const spot = spots[k % spots.length];
      const roll = (k + lotIdx) % 3;
      let state: 'parked' | 'entering' | 'cooldown' = 'parked';
      let timer = 8 + k * 7 + lotIdx * 3;
      let waypoints: Array<{ x: number; z: number; speed: number }> = [];
      let wpIndex = 0;
      let heading = spot.face;
      if (roll === 0) {
        state = 'parked';
        pc.position.set(spot.x, 0.14, spot.z);
        pc.rotation.y = spot.face - Math.PI / 2;
        timer = 10 + k * 9 + lotIdx * 5;
      } else if (roll === 1) {
        state = 'entering';
        waypoints = makeEntry(lx, lz, spot);
        wpIndex = 1;
        pc.position.set(waypoints[0].x, 0.14, waypoints[0].z);
        heading = Math.atan2(waypoints[1].x - waypoints[0].x, waypoints[1].z - waypoints[0].z);
        pc.rotation.y = heading - Math.PI / 2;
        timer = 0;
      } else {
        state = 'cooldown';
        pc.position.set(lx + 18, -10, lz + 130);
        timer = 3 + k * 4 + lotIdx * 2;
      }
      group.add(pc);
      const desiredSpeed = 5.5 + (k % 3) * 0.8;
      parkingCars.push({
        mesh: pc,
        lotIndex: lotIdx,
        baseX: lx,
        baseZ: lz,
        state,
        spotIndex: k % spots.length,
        waypoints,
        wpIndex,
        timer,
        dwellMin: 18,
        dwellMax: 45,
        speed: state === 'entering' ? desiredSpeed * 0.6 : 0,
        desiredSpeed,
        braking: state !== 'entering',
        heading,
        phase: 0,
      });
    }
  });

  // --- TRUE COMPASS-ALIGNED INDIANAPOLIS CITY GRID GROUP ---
  // Victory Field home plate -> CF faces ~55° NE in real life.
  // Inside cityGridGroup: +X = TRUE EAST (ft), -Z = TRUE NORTH (ft), +Z = TRUE SOUTH (ft).
  // Rotating +55° around Y puts true North 55° to the LEFT of center field (exact Google Maps alignment!).
  const cityGrid = new THREE.Group();
  cityGrid.name = 'Indianapolis_CityGrid_TrueNorth';
  cityGrid.rotation.y = THREE.MathUtils.degToRad(55);
  group.add(cityGrid);

  // White River State Park lush green lawn framing Victory Field, Museums, and Riverwalk (aligned west of S. West St)
  const parkMat = new THREE.MeshStandardMaterial({ color: 0x2d5e34, roughness: 0.95 });
  const parkPad = new THREE.Mesh(new THREE.PlaneGeometry(1080, 1980), parkMat);
  parkPad.rotation.x = -Math.PI / 2;
  parkPad.position.set(-30, -0.22, -550);
  parkPad.receiveShadow = true;
  cityGrid.add(parkPad);

  // Downtown concrete ground apron east of S. West St (Convention Center, Lucas Oil, Capitol, Monument Circle)
  const concretePadMat = new THREE.MeshStandardMaterial({ color: 0x767874, roughness: 0.94 });
  const eastDistrict = new THREE.Mesh(new THREE.BoxGeometry(2400, 0.2, 3500), concretePadMat);
  eastDistrict.position.set(1740, -0.24, -200);
  eastDistrict.receiveShadow = true;
  cityGrid.add(eastDistrict);

  // White River curving along the true WEST side of White River State Park & Victory Field
  const riverShape = new THREE.Shape();
  riverShape.moveTo(-640, 2200);
  riverShape.quadraticCurveTo(-510, 500, -560, -450);
  riverShape.quadraticCurveTo(-650, -1350, -520, -2400);
  riverShape.lineTo(-840, -2400);
  riverShape.quadraticCurveTo(-960, -1350, -860, -450);
  riverShape.quadraticCurveTo(-810, 500, -940, 2200);
  riverShape.closePath();
  const riverGeo = new THREE.ShapeGeometry(riverShape);
  riverGeo.rotateX(-Math.PI / 2);
  const waterNormalMap = createWaterNormalMap();
  const riverMat = new THREE.MeshStandardMaterial({
    color: 0x2a607d,
    roughness: 0.56,
    metalness: 0.08,
    normalMap: waterNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
  });
  const river = new THREE.Mesh(riverGeo, riverMat);
  river.position.y = -0.1;
  cityGrid.add(river);

  // --- SHARED MATERIALS FOR CITY STREETS & LANDMARKS ---
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xb8b5ac, roughness: 0.9 });
  const stripeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe6e5df, roughness: 0.85 });
  const steelGreenMat = new THREE.MeshStandardMaterial({ color: 0x1a4233, roughness: 0.65, metalness: 0.22 });
  const limeTex = createLimestoneTexture(maxAnisotropy, 4, 2);
  const brickCityBundle = createBrickBundle(maxAnisotropy, 5, 2);
  const limeMat = new THREE.MeshStandardMaterial({ map: limeTex, roughness: 0.84, metalness: 0.02 });
  const brickDarkMat = new THREE.MeshStandardMaterial({
    map: brickCityBundle.map,
    normalMap: brickCityBundle.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.88,
  });
  const garageConcreteMat = new THREE.MeshStandardMaterial({ color: 0x9b9890, roughness: 0.88 });

  // True Indianapolis street coordinates (ft from Victory Field Home Plate: +X=East, -Z=North, +Z=South)
  const X_WEST_ST = 540; // S. West St (east edge of Victory Field, west edge of Convention Center/JW Marriott/Westin)
  const X_CAPITOL_AVE = 1580; // S. Capitol Ave (east edge of Convention Center/Lucas Oil, west of Monument Circle)
  const X_MERIDIAN_ST = 1960; // Meridian St (Monument Circle north-south axis)
  const Z_MARYLAND_ST = -480; // W. Maryland St (between Victory Field and JW Marriott/Westin)
  const Z_WASHINGTON_ST = -1020; // W. Washington St / US-40 (south of Eiteljorg/ISM/NCAA/Capitol)
  const Z_MARKET_ST = -1320; // W. Market St (past State Capitol to Monument Circle)
  const Z_SOUTH_ST = 540; // W. South St (between Convention Center and Lucas Oil Stadium)

  const buildEastWestRoad = (z: number, width: number, len: number, centerX: number, lanes: number) => {
    const tex = createRoadTexture(lanes, Math.round(len / 88));
    tex.anisotropy = maxAnisotropy;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0.0 });
    const road = new THREE.Mesh(new THREE.BoxGeometry(len, 0.24, width), mat);
    road.position.set(centerX, -0.02, z);
    road.receiveShadow = true;
    cityGrid.add(road);

    [-1, 1].forEach((s) => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(len, 0.44, 10), sidewalkMat);
      sw.position.set(centerX, 0.04, z + s * (width / 2 + 5));
      sw.receiveShadow = true;
      cityGrid.add(sw);
    });
  };

  const buildNorthSouthRoad = (x: number, width: number, len: number, centerZ: number, lanes: number) => {
    const tex = createRoadTexture(lanes, Math.round(len / 88));
    tex.anisotropy = maxAnisotropy;
    tex.center.set(0.5, 0.5);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0.0 });
    const road = new THREE.Mesh(new THREE.BoxGeometry(len, 0.24, width), mat);
    road.rotation.y = Math.PI / 2;
    road.position.set(x, -0.01, centerZ);
    road.receiveShadow = true;
    cityGrid.add(road);

    [-1, 1].forEach((s) => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(10, 0.44, len), sidewalkMat);
      sw.position.set(x + s * (width / 2 + 5), 0.04, centerZ);
      sw.receiveShadow = true;
      cityGrid.add(sw);
    });
  };

  // True Downtown Indianapolis Grid Streets (exact East-West & North-South!)
  buildEastWestRoad(Z_WASHINGTON_ST, 58, 4200, 920, 4); // W. Washington St (US-40)
  buildEastWestRoad(Z_MARYLAND_ST, 52, 2600, 1280, 4); // W. Maryland St
  buildEastWestRoad(Z_SOUTH_ST, 50, 2600, 1180, 4); // W. South St
  buildEastWestRoad(Z_MARKET_ST, 44, 2400, 1620, 4); // W. Market St
  buildNorthSouthRoad(X_WEST_ST, 62, 3800, -180, 4); // S. West St
  buildNorthSouthRoad(X_CAPITOL_AVE, 52, 3800, -240, 4); // S. Capitol Ave
  buildNorthSouthRoad(X_MERIDIAN_ST, 48, 3600, -400, 4); // Meridian St

  // Zebra Crosswalks at key real-world intersections
  const addCrosswalks = (ix: number, iz: number, rwX: number, rwZ: number) => {
    for (let k = -rwZ / 2 + 6; k <= rwZ / 2 - 6; k += 8) {
      const z1 = new THREE.Mesh(new THREE.BoxGeometry(7, 0.08, 3.2), stripeWhiteMat);
      z1.position.set(ix - rwX / 2 - 5, 0.14, iz + k);
      cityGrid.add(z1);
      const z2 = new THREE.Mesh(new THREE.BoxGeometry(7, 0.08, 3.2), stripeWhiteMat);
      z2.position.set(ix + rwX / 2 + 5, 0.14, iz + k);
      cityGrid.add(z2);
    }
    for (let k = -rwX / 2 + 6; k <= rwX / 2 - 6; k += 8) {
      const z3 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 7), stripeWhiteMat);
      z3.position.set(ix + k, 0.14, iz - rwZ / 2 - 5);
      cityGrid.add(z3);
      const z4 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 7), stripeWhiteMat);
      z4.position.set(ix + k, 0.14, iz + rwZ / 2 + 5);
      cityGrid.add(z4);
    }
  };
  addCrosswalks(X_WEST_ST, Z_WASHINGTON_ST, 62, 58);
  addCrosswalks(X_WEST_ST, Z_MARYLAND_ST, 62, 52);
  addCrosswalks(X_WEST_ST, Z_SOUTH_ST, 62, 50);
  addCrosswalks(X_CAPITOL_AVE, Z_WASHINGTON_ST, 52, 58);
  addCrosswalks(X_CAPITOL_AVE, Z_MARYLAND_ST, 52, 52);
  addCrosswalks(X_MERIDIAN_ST, Z_WASHINGTON_ST, 48, 58);

  // --- WHITE RIVER BRIDGES (True locations on west bank!) ---
  const waBridge = new THREE.Group();
  waBridge.position.set(-700, 0, Z_WASHINGTON_ST);
  [-130, -45, 45, 130].forEach((px) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(16, 10, 74), limeMat);
    pier.position.set(px, -3, 0);
    waBridge.add(pier);
  });
  [-32, 32].forEach((rz) => {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(340, 4.5, 3.2), limeMat);
    parapet.position.set(0, 2.2, rz);
    waBridge.add(parapet);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(340, 1.4, 1.2), steelGreenMat);
    rail.position.set(0, 5.1, rz);
    waBridge.add(rail);
  });
  cityGrid.add(waBridge);

  // White River Pedestrian Truss Bridge connecting White River State Park to Indianapolis Zoo
  const pedBridge = new THREE.Group();
  pedBridge.position.set(-700, 0, -180);
  [-14, 14].forEach((rz) => {
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-155, 2, rz),
      new THREE.Vector3(-75, 28, rz),
      new THREE.Vector3(0, 36, rz),
      new THREE.Vector3(75, 28, rz),
      new THREE.Vector3(155, 2, rz),
    ]);
    const arch = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 24, 1.4, 8, false), steelGreenMat);
    pedBridge.add(arch);
    for (let sx = -120; sx <= 120; sx += 30) {
      const h = 34 - Math.pow(sx / 155, 2) * 32;
      const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, h, 6), steelGreenMat);
      hanger.position.set(sx, h / 2 + 1, rz);
      pedBridge.add(hanger);
    }
  });
  cityGrid.add(pedBridge);

  // --- STREETLIGHTS (Aligned to true city streets!) ---
  const lampPositions: [number, number][] = [];
  for (let x = -480; x <= 2380; x += 170) {
    if (Math.abs(x - X_WEST_ST) < 48 || Math.abs(x - X_CAPITOL_AVE) < 44 || Math.abs(x - X_MERIDIAN_ST) < 42) continue;
    lampPositions.push([x, Z_WASHINGTON_ST - 36], [x, Z_WASHINGTON_ST + 36]);
    if (x > X_WEST_ST - 300) lampPositions.push([x, Z_MARYLAND_ST - 34], [x, Z_MARYLAND_ST + 34]);
  }
  for (let z = -1680; z <= 1280; z += 170) {
    if (Math.abs(z - Z_WASHINGTON_ST) < 45 || Math.abs(z - Z_MARYLAND_ST) < 42 || Math.abs(z - Z_SOUTH_ST) < 40) continue;
    lampPositions.push([X_WEST_ST - 38, z], [X_WEST_ST + 38, z]);
  }
  const poleGeo = new THREE.CylinderGeometry(0.5, 0.8, 21, 7);
  const bulbGeo = new THREE.SphereGeometry(1.4, 8, 8);
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5dc,
    emissive: 0xffd584,
    emissiveIntensity: 0.08,
    roughness: 0.5,
  });
  windowMaterials.push(lampBulbMat);

  const polesIM = new THREE.InstancedMesh(poleGeo, steelGreenMat, lampPositions.length);
  const bulbsIM = new THREE.InstancedMesh(bulbGeo, lampBulbMat, lampPositions.length);
  lampPositions.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 10.5, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    polesIM.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, 21.6, lz);
    dummy.updateMatrix();
    bulbsIM.setMatrixAt(i, dummy.matrix);
  });
  polesIM.instanceMatrix.needsUpdate = true;
  bulbsIM.instanceMatrix.needsUpdate = true;
  polesIM.computeBoundingSphere();
  bulbsIM.computeBoundingSphere();
  cityGrid.add(polesIM, bulbsIM);

  // --- SIGNALIZED DOWNTOWN INTERSECTIONS ---
  const signalMaterials = {
    redOn: new THREE.MeshBasicMaterial({ color: 0xff2b2b }),
    redOff: new THREE.MeshBasicMaterial({ color: 0x3a1010 }),
    yellowOn: new THREE.MeshBasicMaterial({ color: 0xffc824 }),
    yellowOff: new THREE.MeshBasicMaterial({ color: 0x3b2c0a }),
    greenOn: new THREE.MeshBasicMaterial({ color: 0x22e565 }),
    greenOff: new THREE.MeshBasicMaterial({ color: 0x0b361a }),
  };
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.6 });
  const signalRigs: TrafficSignalRig[] = [];
  [
    [X_WEST_ST, Z_WASHINGTON_ST, 0],
    [X_WEST_ST, Z_MARYLAND_ST, 0],
    [X_WEST_ST, Z_SOUTH_ST, 0],
    [X_CAPITOL_AVE, Z_WASHINGTON_ST, 4.5],
    [X_CAPITOL_AVE, Z_MARYLAND_ST, 4.5],
    [X_CAPITOL_AVE, Z_SOUTH_ST, 4.5],
  ].forEach(([ix, iz, offset]) => {
    const { group: sg, rig } = createTrafficSignalRig(ix, iz, offset, steelGreenMat, housingMat, signalMaterials);
    cityGrid.add(sg);
    signalRigs.push(rig);
  });

  // --- MOVING MULTI-LANE CITY TRAFFIC (10 isolated directional lanes with natural spacing!) ---
  const laneSpecs: {
    laneId: string;
    axis: 'x' | 'z';
    dir: 1 | -1;
    fixedCoord: number;
    min: number;
    max: number;
    count: number;
    baseSpeed: number;
  }[] = [
    { laneId: 'wash_eb', axis: 'x', dir: 1, fixedCoord: Z_WASHINGTON_ST - 15, min: -920, max: 2560, count: 6, baseSpeed: 40 },
    { laneId: 'wash_wb', axis: 'x', dir: -1, fixedCoord: Z_WASHINGTON_ST + 15, min: -920, max: 2560, count: 6, baseSpeed: 38 },
    { laneId: 'mary_eb', axis: 'x', dir: 1, fixedCoord: Z_MARYLAND_ST - 13, min: 100, max: 2450, count: 4, baseSpeed: 32 },
    { laneId: 'mary_wb', axis: 'x', dir: -1, fixedCoord: Z_MARYLAND_ST + 13, min: 100, max: 2450, count: 5, baseSpeed: 31 },
    { laneId: 'south_eb', axis: 'x', dir: 1, fixedCoord: Z_SOUTH_ST - 12, min: -40, max: 2380, count: 4, baseSpeed: 33 },
    { laneId: 'south_wb', axis: 'x', dir: -1, fixedCoord: Z_SOUTH_ST + 12, min: -40, max: 2380, count: 4, baseSpeed: 32 },
    { laneId: 'west_sb', axis: 'z', dir: 1, fixedCoord: X_WEST_ST - 15, min: -1800, max: 1480, count: 5, baseSpeed: 36 },
    { laneId: 'west_nb', axis: 'z', dir: -1, fixedCoord: X_WEST_ST + 15, min: -1800, max: 1480, count: 5, baseSpeed: 35 },
    { laneId: 'cap_sb', axis: 'z', dir: 1, fixedCoord: X_CAPITOL_AVE - 13, min: -1850, max: 1450, count: 4, baseSpeed: 35 },
    { laneId: 'cap_nb', axis: 'z', dir: -1, fixedCoord: X_CAPITOL_AVE + 13, min: -1850, max: 1450, count: 4, baseSpeed: 34 },
  ];

  let carGlobalIdx = 0;
  laneSpecs.forEach((spec) => {
    const span = spec.max - spec.min;
    const spacing = span / spec.count;
    for (let k = 0; k < spec.count; k++) {
      const idx = carGlobalIdx++;
      const roll = (idx * 7 + 3) % 14;
      const style: VehicleStyle =
        roll === 0
          ? 'shuttle'
          : roll < 5
            ? 'sedan'
            : roll < 8
              ? 'coupe'
              : roll < 11
                ? 'suv'
                : roll < 13
                  ? 'pickup'
                  : 'van';
      const cg = buildRealisticCar(style, idx, headlightMat, taillightIdleMat);
      const jitter = ((idx * 31) % 45) - 22;
      const pos = spec.min + (k + 0.5) * spacing + jitter;
      const gridRad = THREE.MathUtils.degToRad(55);
      const cosG = Math.cos(gridRad);
      const sinG = Math.sin(gridRad);
      const gx = spec.axis === 'x' ? pos : spec.fixedCoord;
      const gz = spec.axis === 'x' ? spec.fixedCoord : pos;
      const wx = gx * cosG + gz * sinG;
      const wz = -gx * sinG + gz * cosG;
      const onCadPlate = TRUE_SCALE_PLATES.some((poly) => {
        let inside = false;
        for (let pi = 0, pj = poly.length - 1; pi < poly.length; pj = pi++) {
          const [xi, zi] = poly[pi];
          const [xj, zj] = poly[pj];
          if (zi > wz !== zj > wz && wx < ((xj - xi) * (wz - zi)) / (zj - zi) + xi) inside = !inside;
        }
        return inside;
      });
      const initY = onCadPlate ? 1.56 : 0.12;
      if (spec.axis === 'x') {
        cg.position.set(pos, initY, spec.fixedCoord);
        cg.rotation.y = spec.dir > 0 ? 0 : Math.PI;
      } else {
        cg.position.set(spec.fixedCoord, initY, pos);
        cg.rotation.y = spec.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      }
      cityGrid.add(cg);
      const desiredSpeed = spec.baseSpeed + ((idx % 4) - 1.5) * 2.5;
      streetCars.push({
        mesh: cg,
        laneId: spec.laneId,
        axis: spec.axis,
        dir: spec.dir,
        pos,
        fixedCoord: spec.fixedCoord,
        min: spec.min,
        max: spec.max,
        speed: desiredSpeed * 0.85,
        desiredSpeed,
        halfLen: VEHICLE_HALF_LEN[style],
        style,
        braking: false,
      });
    }
  });

  const trafficSim = new CityTrafficSimulator(streetCars, parkingCars, signalRigs, {
    taillightIdleMat,
    taillightBrakeMat,
    headlightDayMat: headlightMat,
    headlightNightMat,
    signalMaterials,
  });

  // --- VISIBLE 3D CONSTRUCTION WORK ZONE (W. Maryland St & West St gate bottleneck) ---
  const constructionZone = new THREE.Group();
  constructionZone.position.set(X_WEST_ST - 110, 0.2, Z_MARYLAND_ST + 12);
  const coneGeo = new THREE.ConeGeometry(1.9, 5.2, 8);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.35, roughness: 0.5 });
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.45, roughness: 0.45 });
  const warnBeaconMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
  for (let i = 0; i < 10; i++) {
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(-90 + i * 20, 2.6, i % 2 === 0 ? -12 : 12);
    constructionZone.add(cone);
  }
  [-55, 0, 55].forEach((bx) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(28, 5.5, 2.8), barrierMat);
    bar.position.set(bx, 3.0, 0);
    constructionZone.add(bar);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 8), warnBeaconMat);
    beacon.position.set(bx, 7.6, 0);
    constructionZone.add(beacon);
  });
  constructionZone.visible = false;
  cityGrid.add(constructionZone);

  // --- FACADE MATERIALS ---
  const makeFacadeMat = (base: string, lit: string, dark: string, cols: number, rows: number, seed: number, metal = 0.24, rough = 0.44) => {
    const tex = createSkyscraperFacade(base, lit, dark, cols, rows, seed, maxAnisotropy);
    const mat = new THREE.MeshStandardMaterial({
      map: tex.map,
      emissive: 0xffe8ba,
      emissiveMap: tex.emissiveMap,
      roughnessMap: tex.roughnessMap,
      emissiveIntensity: 0.02,
      metalness: Math.min(metal, 0.28),
      roughness: Math.max(rough, 0.42),
    });
    windowMaterials.push(mat);
    return mat;
  };

  const jwBlueMat = makeFacadeMat('#496a8d', '#d6eeff', '#1b3e62', 20, 42, 101, 0.28, 0.42);
  const salesforceRedMat = makeFacadeMat('#8d6e60', '#ffdfb0', '#2b2424', 18, 52, 202, 0.16, 0.58);
  const oneAmericaMat = makeFacadeMat('#cec7b8', '#fff2ce', '#3b4652', 18, 44, 303, 0.14, 0.62);
  const darkGlassMat = makeFacadeMat('#2b3847', '#ffdca2', '#17222e', 20, 40, 404, 0.28, 0.44);
  const terraMat = makeFacadeMat('#8e5a49', '#ffe2af', '#2f2523', 16, 36, 505, 0.14, 0.62);
  const copperMat = new THREE.MeshStandardMaterial({ color: 0x4b8071, roughness: 0.56, metalness: 0.26 });
  const graniteRedMat = new THREE.MeshStandardMaterial({ color: 0x7a5146, roughness: 0.72, metalness: 0.08 });
  const trimSilverMat = new THREE.MeshStandardMaterial({ color: 0xd0d6de, roughness: 0.48, metalness: 0.35 });
  const slateDarkMat = new THREE.MeshStandardMaterial({ color: 0x26313d, roughness: 0.68, metalness: 0.2 });

  const addLocalBeacon = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    const bm = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
    beaconMaterials.push(bm);
    const b = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 8), bm);
    b.position.set(x, y, z);
    parent.add(b);
  };

  // --- WHITE RIVER STATE PARK & CENTRAL CANAL (TRUE NORTH OF W. WASHINGTON ST!) ---
  const canalMat = new THREE.MeshStandardMaterial({
    color: 0x2b6e8a,
    roughness: 0.52,
    metalness: 0.08,
    normalMap: waterNormalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
  });
  // Central Canal running north-south right between Indiana State Museum & Eiteljorg Museum
  const canal = new THREE.Mesh(new THREE.BoxGeometry(38, 0.25, 1180), canalMat);
  canal.position.set(125, -0.08, -1620);
  cityGrid.add(canal);
  [-21, 21].forEach((ox) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.5, 1180), limeMat);
    wall.position.set(125 + ox, 1.4, -1620);
    cityGrid.add(wall);
    const walkway = new THREE.Mesh(new THREE.BoxGeometry(11, 0.5, 1180), sidewalkMat);
    walkway.position.set(125 + ox + (ox > 0 ? 6 : -6), 0.15, -1620);
    cityGrid.add(walkway);
  });
  for (let cz = -2100; cz <= -1100; cz += 95) {
    [-26, 26].forEach((ox) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 9.5, 6), steelGreenMat);
      post.position.set(125 + ox, 4.8, cz);
      cityGrid.add(post);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.95, 7, 7), lampBulbMat);
      globe.position.set(125 + ox, 10.1, cz);
      cityGrid.add(globe);
    });
  }
  const canalBridge = new THREE.Mesh(new THREE.BoxGeometry(52, 2.2, 16), steelGreenMat);
  canalBridge.position.set(125, 5.2, -1210);
  cityGrid.add(canalBridge);

  // Everwise / TCU Amphitheater at White River State Park (tensioned stage canopy & lawn terrace)
  const ampGroup = new THREE.Group();
  ampGroup.position.set(-340, 0, -680);
  ampGroup.rotation.y = 0.25;
  const ampStage = new THREE.Mesh(new THREE.BoxGeometry(92, 6, 46), limeMat);
  ampStage.position.y = 3;
  ampGroup.add(ampStage);
  const ampCanopy = new THREE.Mesh(
    new THREE.ConeGeometry(62, 24, 4, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, side: THREE.DoubleSide }),
  );
  ampCanopy.scale.set(1.25, 0.65, 0.78);
  ampCanopy.rotation.y = Math.PI / 4;
  ampCanopy.position.set(0, 26, -2);
  ampGroup.add(ampCanopy);
  [-38, 38].forEach((mx) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.3, 38, 8), trimSilverMat);
    mast.position.set(mx, 19, -8);
    ampGroup.add(mast);
  });
  cityGrid.add(ampGroup);

  // Indianapolis Zoo Dome & Plains Pavilion across the White River Bridge
  const zooGroup = new THREE.Group();
  zooGroup.position.set(-1060, 0, -420);
  const zooPad = new THREE.Mesh(new THREE.CylinderGeometry(140, 146, 2.4, 24), sidewalkMat);
  zooPad.position.y = 1.2;
  zooGroup.add(zooPad);
  const zooPavilion = new THREE.Mesh(
    new THREE.SphereGeometry(56, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
    jwBlueMat,
  );
  zooPavilion.position.set(0, 2.4, 0);
  zooGroup.add(zooPavilion);
  const zooDrum = new THREE.Mesh(new THREE.CylinderGeometry(58, 60, 14, 18), limeMat);
  zooDrum.position.y = 7;
  zooGroup.add(zooDrum);
  cityGrid.add(zooGroup);

  // 1. EITELJORG MUSEUM (500 W. Washington St — EAST side of Central Canal, closest to West St & JW Marriott!)
  const eitGroup = new THREE.Group();
  eitGroup.position.set(300, 0, -1200);
  const adobeMat = new THREE.MeshStandardMaterial({ color: 0xb87a56, roughness: 0.9 });
  const eitBase = new THREE.Mesh(new THREE.BoxGeometry(156, 30, 82), adobeMat);
  eitBase.position.y = 15;
  eitGroup.add(eitBase);
  const eitStep = new THREE.Mesh(new THREE.BoxGeometry(96, 20, 54), limeMat);
  eitStep.position.set(-14, 36, -4);
  eitGroup.add(eitStep);
  const eitCanopy = new THREE.Mesh(new THREE.BoxGeometry(164, 3.6, 16), steelGreenMat);
  eitCanopy.position.set(0, 20, 44);
  eitGroup.add(eitCanopy);
  cityGrid.add(eitGroup);

  // 2. INDIANA STATE MUSEUM & IMAX (650 W. Washington St — WEST of Eiteljorg across Central Canal!)
  const ismGroup = new THREE.Group();
  ismGroup.position.set(-60, 0, -1220);
  const ismMain = new THREE.Mesh(new THREE.BoxGeometry(164, 44, 86), limeMat);
  ismMain.position.y = 22;
  ismGroup.add(ismMain);
  const ismWing = new THREE.Mesh(new THREE.BoxGeometry(92, 60, 54), darkGlassMat);
  ismWing.position.set(22, 30, 6);
  ismGroup.add(ismWing);
  const ismRoof = new THREE.Mesh(new THREE.CylinderGeometry(32, 42, 12, 16), steelGreenMat);
  ismRoof.scale.set(1.8, 1, 1);
  ismRoof.position.set(0, 50, 0);
  ismGroup.add(ismRoof);
  cityGrid.add(ismGroup);

  // 3. NCAA HALL OF CHAMPIONS & HEADQUARTERS (700 W. Washington St — WESTERNMOST beside White River!)
  const ncaaGroup = new THREE.Group();
  ncaaGroup.position.set(-390, 0, -1210);
  const ncaaBase = new THREE.Mesh(new THREE.BoxGeometry(132, 40, 78), limeMat);
  ncaaBase.position.y = 20;
  ncaaGroup.add(ncaaBase);
  const ncaaAtrium = new THREE.Mesh(new THREE.CylinderGeometry(28, 28, 56, 18), darkGlassMat);
  ncaaAtrium.position.set(24, 28, 14);
  ncaaGroup.add(ncaaAtrium);
  const ncaaRoof = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 3.2, 18), steelGreenMat);
  ncaaRoof.position.set(24, 57, 14);
  ncaaGroup.add(ncaaRoof);
  cityGrid.add(ncaaGroup);

  // 4. WHITE RIVER STATE PARK / WASHINGTON ST GARAGE (North of W. Washington St, east of Eiteljorg)
  const garGroup = new THREE.Group();
  garGroup.position.set(760, 0, -1180);
  for (let lv = 0; lv < 6; lv++) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(186, 4.4, 96), garageConcreteMat);
    deck.position.y = 4 + lv * 10.5;
    garGroup.add(deck);
  }
  const garCore1 = new THREE.Mesh(new THREE.BoxGeometry(18, 68, 22), brickDarkMat);
  garCore1.position.set(-84, 34, 40);
  garGroup.add(garCore1);
  const garCore2 = new THREE.Mesh(new THREE.BoxGeometry(18, 68, 22), brickDarkMat);
  garCore2.position.set(84, 34, 40);
  garGroup.add(garCore2);
  cityGrid.add(garGroup);

  // 5. JW MARRIOTT INDIANAPOLIS (10 S. West St — Directly between Washington & Maryland, WEST side of West St!)
  const jwGroup = new THREE.Group();
  jwGroup.position.set(345, 0, -760);
  jwGroup.rotation.y = 0.08;
  const jwPodium = new THREE.Mesh(new THREE.BoxGeometry(240, 44, 90), limeMat);
  jwPodium.position.y = 22;
  jwGroup.add(jwPodium);
  const jwPodGlass = new THREE.Mesh(new THREE.BoxGeometry(232, 24, 94), darkGlassMat);
  jwPodGlass.position.y = 24;
  jwGroup.add(jwPodGlass);
  const jwPodCap = new THREE.Mesh(new THREE.BoxGeometry(244, 4, 94), trimSilverMat);
  jwPodCap.position.y = 45.5;
  jwGroup.add(jwPodCap);

  const sailShape = new THREE.Shape();
  sailShape.moveTo(-102, -18);
  sailShape.quadraticCurveTo(0, 38, 102, -18);
  sailShape.lineTo(94, -40);
  sailShape.quadraticCurveTo(0, -12, -94, -40);
  sailShape.closePath();
  const sailGeo = new THREE.ExtrudeGeometry(sailShape, { depth: 340, bevelEnabled: false, curveSegments: 24 });
  sailGeo.rotateX(-Math.PI / 2);
  const jwSail = new THREE.Mesh(sailGeo, jwBlueMat);
  jwSail.position.set(0, 46, 0);
  jwSail.castShadow = true;
  jwGroup.add(jwSail);

  [-96, -48, 0, 48, 96].forEach((rx) => {
    const zCurve = Math.cos((rx / 104) * (Math.PI / 2)) * 24 - 4;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(rx) > 80 ? 7.5 : 2.8, 348, 11), trimSilverMat);
    rib.position.set(rx, 218, zCurve);
    jwGroup.add(rib);
  });
  [196, 366].forEach((by) => {
    const band = new THREE.Mesh(new THREE.BoxGeometry(194, 4.5, 46), trimSilverMat);
    band.position.set(0, by, 4);
    jwGroup.add(band);
  });
  const jwCrownBand = new THREE.Mesh(
    new THREE.BoxGeometry(188, 12, 36),
    new THREE.MeshStandardMaterial({ color: 0x16385c, emissive: 0x38bdf8, emissiveIntensity: 0.16, roughness: 0.45 }),
  );
  jwCrownBand.position.set(0, 390, 6);
  jwGroup.add(jwCrownBand);
  const jwSignTex = createSignTexture('JW MARRIOTT', 'INDIANAPOLIS', '#0f2744', '#ffffff', '#7dd3fc', 512, 128);
  const jwSign = new THREE.Mesh(
    new THREE.PlaneGeometry(92, 24),
    new THREE.MeshStandardMaterial({ map: jwSignTex, emissive: 0x93c5fd, emissiveMap: jwSignTex, emissiveIntensity: 0.35 }),
  );
  jwSign.position.set(0, 370, 32.5);
  jwGroup.add(jwSign);
  addLocalBeacon(jwGroup, 0, 404, 0);
  cityGrid.add(jwGroup);

  // 6. COURTYARD / SPRINGHILL SUITES (East of JW Marriott across S. West St!)
  const mpGroup = new THREE.Group();
  mpGroup.position.set(780, 0, -760);
  const mpBase = new THREE.Mesh(new THREE.BoxGeometry(132, 30, 88), limeMat);
  mpBase.position.y = 15;
  mpGroup.add(mpBase);
  const mpShaft = new THREE.Mesh(new THREE.BoxGeometry(122, 152, 78), terraMat);
  mpShaft.position.y = 106;
  mpGroup.add(mpShaft);
  const mpTop = new THREE.Mesh(new THREE.BoxGeometry(92, 18, 58), slateDarkMat);
  mpTop.position.y = 191;
  mpGroup.add(mpTop);
  cityGrid.add(mpGroup);

  // Pedestrian Skywalk spanning cleanly over S. West St (linking JW Marriott & Convention/Courtyard!)
  const skywalk = new THREE.Mesh(new THREE.BoxGeometry(200, 11, 18), jwBlueMat);
  skywalk.position.set(X_WEST_ST, 28, -730);
  cityGrid.add(skywalk);
  const skywalkFrame = new THREE.Mesh(new THREE.BoxGeometry(202, 2.4, 20), steelGreenMat);
  skywalkFrame.position.set(X_WEST_ST, 22.2, -730);
  cityGrid.add(skywalkFrame);

  // 7. THE WESTIN INDIANAPOLIS (241 W. Washington St — East of Courtyard, South of Washington St!)
  const westinGroup = new THREE.Group();
  westinGroup.position.set(1180, 0, -720);
  const wPodium = new THREE.Mesh(new THREE.BoxGeometry(132, 34, 96), limeMat);
  wPodium.position.y = 17;
  westinGroup.add(wPodium);
  const wTower = new THREE.Mesh(new THREE.BoxGeometry(118, 192, 84), oneAmericaMat);
  wTower.position.y = 130;
  westinGroup.add(wTower);
  const wCrown = new THREE.Mesh(new THREE.BoxGeometry(122, 8, 88), slateDarkMat);
  wCrown.position.y = 229;
  westinGroup.add(wCrown);
  cityGrid.add(westinGroup);

  // 8. INDIANA CONVENTION CENTER (100 S. Capitol Ave — Spanning West St to Capitol Ave, Maryland to South St!)
  const iccGroup = new THREE.Group();
  iccGroup.position.set(1060, 0, 20);
  const iccBase = new THREE.Mesh(new THREE.BoxGeometry(780, 58, 760), limeMat);
  iccBase.position.y = 29;
  iccGroup.add(iccBase);
  const iccGlass = new THREE.Mesh(new THREE.BoxGeometry(786, 16, 700), darkGlassMat);
  iccGlass.position.y = 46;
  iccGroup.add(iccGlass);
  for (let bz = -280; bz <= 280; bz += 140) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(790, 60, 24), brickDarkMat);
    pier.position.set(0, 30, bz);
    iccGroup.add(pier);
  }
  const iccRoofMat = new THREE.MeshStandardMaterial({ color: 0x3f4750, roughness: 0.85 });
  [-210, 0, 210].forEach((rz) => {
    const hall = new THREE.Mesh(new THREE.BoxGeometry(720, 12, 136), iccRoofMat);
    hall.position.set(0, 64, rz);
    iccGroup.add(hall);
  });
  const iccCanopy = new THREE.Mesh(new THREE.BoxGeometry(32, 3.8, 380), steelGreenMat);
  iccCanopy.position.set(-400, 19, 0);
  iccGroup.add(iccCanopy);
  cityGrid.add(iccGroup);

  // 9. LUCAS OIL STADIUM (500 S. Capitol Ave — Directly SOUTH of Convention Center across W. South St!)
  const loGroup = new THREE.Group();
  loGroup.position.set(1020, 0, 960);
  const loBase = new THREE.Mesh(new THREE.BoxGeometry(420, 146, 330), brickDarkMat);
  loBase.position.y = 73;
  loGroup.add(loBase);
  [26, 108, 144].forEach((by, i) => {
    const band = new THREE.Mesh(new THREE.BoxGeometry(426, i === 2 ? 10 : 6, 336), limeMat);
    band.position.y = by;
    loGroup.add(band);
  });
  for (let pz = -130; pz <= 130; pz += 52) {
    [-212, 212].forEach((px) => {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(10, 144, 12), brickDarkMat);
      pil.position.set(px, 72, pz);
      loGroup.add(pil);
    });
  }
  [-204, 204].forEach((tx) => {
    [-158, 158].forEach((tz) => {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(34, 166, 34), brickDarkMat);
      tower.position.set(tx, 83, tz);
      loGroup.add(tower);
      const tCap = new THREE.Mesh(new THREE.BoxGeometry(38, 8, 38), limeMat);
      tCap.position.set(tx, 168, tz);
      loGroup.add(tCap);
      const tLouver = new THREE.Mesh(new THREE.BoxGeometry(22, 24, 36), slateDarkMat);
      tLouver.position.set(tx, 140, tz);
      loGroup.add(tLouver);
    });
  });
  const loWin = new THREE.Mesh(new THREE.BoxGeometry(246, 94, 7), jwBlueMat);
  loWin.position.set(0, 86, -166);
  loGroup.add(loWin);
  [-62, 0, 62].forEach((mx) => {
    const mull = new THREE.Mesh(new THREE.BoxGeometry(3.6, 96, 8.5), slateDarkMat);
    mull.position.set(mx, 86, -167);
    loGroup.add(mull);
  });
  const loAccent = new THREE.Mesh(
    new THREE.BoxGeometry(430, 4.5, 340),
    new THREE.MeshStandardMaterial({ color: 0x002c5f, emissive: 0x0284c7, emissiveIntensity: 0.25 }),
  );
  loAccent.position.y = 152;
  loGroup.add(loAccent);
  [-1, 1].forEach((s) => {
    const rPanel = new THREE.Mesh(new THREE.BoxGeometry(430, 12, 174), slateDarkMat);
    rPanel.position.set(0, 162, s * 82);
    rPanel.rotation.x = s * 0.14;
    loGroup.add(rPanel);
  });
  const loRidge = new THREE.Mesh(new THREE.BoxGeometry(434, 9, 20), trimSilverMat);
  loRidge.position.y = 172;
  loGroup.add(loRidge);
  [-150, -75, 0, 75, 150].forEach((rx) => {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(8, 11, 336), trimSilverMat);
    truss.position.set(rx, 164, 0);
    loGroup.add(truss);
  });
  const loNorthPortal = new THREE.Mesh(new THREE.BoxGeometry(118, 22, 14), limeMat);
  loNorthPortal.position.set(0, 11, -172);
  loGroup.add(loNorthPortal);
  cityGrid.add(loGroup);

  // 10. AES INDIANA / PERRY K GENERATING STATION (370 S. Kentucky Ave — Directly behind 1B/RF line!)
  const aesGroup = new THREE.Group();
  aesGroup.position.set(625, 0, 745);
  const plantHall = new THREE.Mesh(new THREE.BoxGeometry(156, 64, 118), brickDarkMat);
  plantHall.position.y = 32;
  aesGroup.add(plantHall);
  const plantCornice = new THREE.Mesh(new THREE.BoxGeometry(162, 5, 124), limeMat);
  plantCornice.position.y = 65;
  aesGroup.add(plantCornice);
  for (let wx = -50; wx <= 50; wx += 33) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(18, 38, 121), slateDarkMat);
    win.position.set(wx, 35, 0);
    aesGroup.add(win);
  }
  const stackWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.8 });
  const stackRedMat = new THREE.MeshStandardMaterial({ color: 0xb51e2e, roughness: 0.78 });
  [-44, 44].forEach((sx) => {
    for (let seg = 0; seg < 6; seg++) {
      const h = 39;
      const rBot = 14 - seg * 1.1;
      const rTop = 12.9 - seg * 1.1;
      const part = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, h, 14),
        seg >= 4 ? (seg === 4 ? stackRedMat : stackWhiteMat) : garageConcreteMat,
      );
      part.position.set(sx, 64 + seg * h + h / 2, 0);
      aesGroup.add(part);
    }
    const band = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.6, 14, 14), stackRedMat);
    band.position.set(sx, 64 + 6 * 39 - 7, 0);
    aesGroup.add(band);
  });
  cityGrid.add(aesGroup);

  // 11. GAINBRIDGE FIELDHOUSE (125 S. Pennsylvania St — East across Capitol Ave & Meridian St!)
  const gbfGroup = new THREE.Group();
  gbfGroup.position.set(2210, 0, 110);
  const gbfBase = new THREE.Mesh(new THREE.BoxGeometry(280, 92, 235), brickDarkMat);
  gbfBase.position.y = 46;
  gbfGroup.add(gbfBase);
  const gbfGlass = new THREE.Mesh(new THREE.BoxGeometry(284, 56, 148), jwBlueMat);
  gbfGlass.position.y = 46;
  gbfGroup.add(gbfGlass);
  const gbfTrim = new THREE.Mesh(new THREE.BoxGeometry(288, 6, 240), limeMat);
  gbfTrim.position.y = 92;
  gbfGroup.add(gbfTrim);
  const gbfVault = new THREE.Mesh(
    new THREE.CylinderGeometry(122, 122, 288, 24, 1, false, 0, Math.PI),
    slateDarkMat,
  );
  gbfVault.rotation.z = Math.PI / 2;
  gbfVault.scale.set(1, 0.38, 1);
  gbfVault.position.set(0, 92, 0);
  gbfGroup.add(gbfVault);
  [-110, -55, 0, 55, 110].forEach((rx) => {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(122, 3.4, 8, 28, Math.PI), trimSilverMat);
    rib.rotation.y = Math.PI / 2;
    rib.scale.set(1, 0.41, 1);
    rib.position.set(rx, 92, 0);
    gbfGroup.add(rib);
  });
  cityGrid.add(gbfGroup);

  // 12. INDIANA STATE CAPITOL (200 W. Washington St — North of Washington, EAST of West St!)
  const capGroup = new THREE.Group();
  capGroup.position.set(1200, 0, -1220);
  const capPlinth = new THREE.Mesh(new THREE.BoxGeometry(236, 5, 196), sidewalkMat);
  capPlinth.position.y = 2.5;
  capGroup.add(capPlinth);
  const capBody = new THREE.Mesh(new THREE.BoxGeometry(210, 76, 116), limeMat);
  capBody.position.y = 38;
  capGroup.add(capBody);
  const capCross = new THREE.Mesh(new THREE.BoxGeometry(118, 74, 172), limeMat);
  capCross.position.y = 37;
  capGroup.add(capCross);
  for (let cx = -84; cx <= 84; cx += 21) {
    [-61, 61].forEach((cz) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.5, 58, 8), limeMat);
      col.position.set(cx, 34, cz);
      capGroup.add(col);
    });
  }
  // North/South Corinthian porticos + triangular classical pediments
  [-89, 89].forEach((pz) => {
    const portBase = new THREE.Mesh(new THREE.BoxGeometry(84, 58, 16), limeMat);
    portBase.position.set(0, 29, pz * 0.94);
    capGroup.add(portBase);
    for (let px = -30; px <= 30; px += 12) {
      const pCol = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.7, 54, 8), limeMat);
      pCol.position.set(px, 32, pz);
      capGroup.add(pCol);
    }
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 88, 3), limeMat);
    ped.rotation.z = Math.PI / 2;
    ped.scale.set(0.45, 1, 1.85);
    ped.position.set(0, 68, pz * 0.97);
    capGroup.add(ped);
  });
  const capCornice = new THREE.Mesh(new THREE.BoxGeometry(218, 6, 124), limeMat);
  capCornice.position.y = 78;
  capGroup.add(capCornice);
  const capDrum = new THREE.Mesh(new THREE.CylinderGeometry(36, 39, 48, 16), limeMat);
  capDrum.position.y = 100;
  capGroup.add(capDrum);
  const capBalcony = new THREE.Mesh(new THREE.CylinderGeometry(41, 41, 4, 16), trimSilverMat);
  capBalcony.position.y = 123;
  capGroup.add(capBalcony);
  const capDome = new THREE.Mesh(new THREE.SphereGeometry(35, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), copperMat);
  capDome.position.y = 124;
  capGroup.add(capDome);
  const capLantern = new THREE.Mesh(new THREE.CylinderGeometry(6, 9, 24, 10), copperMat);
  capLantern.position.y = 162;
  capGroup.add(capLantern);
  const capFinial = new THREE.Mesh(
    new THREE.ConeGeometry(4.5, 18, 8),
    new THREE.MeshStandardMaterial({ color: 0xd4a34b, roughness: 0.4, metalness: 0.45 }),
  );
  capFinial.position.y = 182;
  capGroup.add(capFinial);
  cityGrid.add(capGroup);

  // --- ICONIC DOWNTOWN INDIANAPOLIS SKYLINE TOWERS (EXACT GOOGLE MAPS COMPASS LOCATIONS!) ---

  // 13. ONEAMERICA TOWER (1 American Square — NW of Monument Circle, LEFT of Salesforce from Home Plate!)
  const oaGroup = new THREE.Group();
  oaGroup.position.set(1480, 0, -1580);
  const oaBase = new THREE.Mesh(new THREE.BoxGeometry(142, 385, 126), oneAmericaMat);
  oaBase.position.y = 192.5;
  oaGroup.add(oaBase);
  [-68, 68].forEach((px) => {
    [-60, 60].forEach((pz) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(18, 392, 18), limeMat);
      col.position.set(px, 196, pz);
      oaGroup.add(col);
    });
  });
  const oaStep = new THREE.Mesh(new THREE.BoxGeometry(102, 98, 96), oneAmericaMat);
  oaStep.position.y = 434;
  oaGroup.add(oaStep);
  const oaCrownTrim = new THREE.Mesh(new THREE.BoxGeometry(108, 7, 102), limeMat);
  oaCrownTrim.position.y = 483;
  oaGroup.add(oaCrownTrim);
  const oaCrown = new THREE.Mesh(new THREE.ConeGeometry(60, 46, 4), limeMat);
  oaCrown.position.y = 509;
  oaCrown.rotation.y = Math.PI / 4;
  oaGroup.add(oaCrown);
  addLocalBeacon(oaGroup, 0, 536, 0);
  cityGrid.add(oaGroup);

  // 14. SALESFORCE TOWER (111 Monument Circle — Indiana's Tallest, just RIGHT of Center Field!)
  const sfGroup = new THREE.Group();
  sfGroup.position.set(1930, 0, -1380);
  const sfBase = new THREE.Mesh(new THREE.BoxGeometry(152, 420, 152), salesforceRedMat);
  sfBase.position.y = 210;
  sfGroup.add(sfBase);
  [-72, 72].forEach((px) => {
    [-72, 72].forEach((pz) => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(22, 428, 22), graniteRedMat);
      pier.position.set(px, 214, pz);
      sfGroup.add(pier);
    });
  });
  const sfLedge1 = new THREE.Mesh(new THREE.BoxGeometry(162, 8, 162), graniteRedMat);
  sfLedge1.position.y = 422;
  sfGroup.add(sfLedge1);
  const sfMid = new THREE.Mesh(new THREE.BoxGeometry(116, 134, 116), salesforceRedMat);
  sfMid.position.y = 489;
  sfGroup.add(sfMid);
  [-55, 55].forEach((px) => {
    [-55, 55].forEach((pz) => {
      const mp = new THREE.Mesh(new THREE.BoxGeometry(17, 138, 17), graniteRedMat);
      mp.position.set(px, 491, pz);
      sfGroup.add(mp);
    });
  });
  const sfLedge2 = new THREE.Mesh(new THREE.BoxGeometry(124, 6, 124), graniteRedMat);
  sfLedge2.position.y = 558;
  sfGroup.add(sfLedge2);
  const sfTop = new THREE.Mesh(new THREE.BoxGeometry(82, 80, 82), salesforceRedMat);
  sfTop.position.y = 598;
  sfGroup.add(sfTop);
  const sfRing = new THREE.Mesh(
    new THREE.BoxGeometry(88, 13, 88),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0ea5e9, emissiveIntensity: 0.42 }),
  );
  sfRing.position.y = 632;
  sfGroup.add(sfRing);
  [-20, 20].forEach((sx) => {
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 3.2, 130, 8), trimSilverMat);
    spire.position.set(sx, 700, 0);
    sfGroup.add(spire);
    addLocalBeacon(sfGroup, sx, 768, 0);
  });
  cityGrid.add(sfGroup);

  // 15. MARKET TOWER (10 W. Market St — Rose granite mansard, directly west of Monument Circle!)
  const mktGroup = new THREE.Group();
  mktGroup.position.set(1700, 0, -1080);
  const mktShaft = new THREE.Mesh(new THREE.BoxGeometry(118, 390, 106), terraMat);
  mktShaft.position.y = 195;
  mktGroup.add(mktShaft);
  [-56, 56].forEach((px) => {
    [-50, 50].forEach((pz) => {
      const mp = new THREE.Mesh(new THREE.BoxGeometry(16, 398, 16), graniteRedMat);
      mp.position.set(px, 199, pz);
      mktGroup.add(mp);
    });
  });
  const mktLedge = new THREE.Mesh(new THREE.BoxGeometry(126, 8, 114), limeMat);
  mktLedge.position.y = 394;
  mktGroup.add(mktLedge);
  const mktCrown = new THREE.Mesh(new THREE.CylinderGeometry(38, 68, 60, 8), slateDarkMat);
  mktCrown.position.y = 428;
  mktCrown.rotation.y = Math.PI / 8;
  mktGroup.add(mktCrown);
  const mktSpire = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 4.5, 34, 8), trimSilverMat);
  mktSpire.position.y = 474;
  mktGroup.add(mktSpire);
  cityGrid.add(mktGroup);

  // 16. REGIONS TOWER (211 N. Pennsylvania St — NE of Salesforce!)
  const regGroup = new THREE.Group();
  regGroup.position.set(2220, 0, -1380);
  const regPod = new THREE.Mesh(new THREE.BoxGeometry(132, 46, 120), slateDarkMat);
  regPod.position.y = 23;
  regGroup.add(regPod);
  const regMain = new THREE.Mesh(new THREE.BoxGeometry(108, 412, 102), darkGlassMat);
  regMain.position.y = 252;
  regGroup.add(regMain);
  [-36, 0, 36].forEach((fx) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(3.4, 416, 106), trimSilverMat);
    fin.position.set(fx, 253, 0);
    regGroup.add(fin);
  });
  const regCap = new THREE.Mesh(new THREE.BoxGeometry(114, 11, 106), slateDarkMat);
  regCap.position.y = 462;
  regGroup.add(regCap);
  addLocalBeacon(regGroup, 0, 474, 0);
  cityGrid.add(regGroup);

  // 17. SOLDIERS & SAILORS MONUMENT (Monument Circle — 0 Meridian & Market St!)
  const monGroup = new THREE.Group();
  monGroup.position.set(1960, 0, -1040);
  const circlePlaza = new THREE.Mesh(new THREE.CylinderGeometry(96, 98, 0.5, 28), sidewalkMat);
  circlePlaza.position.y = 0.25;
  monGroup.add(circlePlaza);
  const circleBrick = new THREE.Mesh(new THREE.CylinderGeometry(84, 84, 0.7, 28), brickDarkMat);
  circleBrick.position.y = 0.4;
  monGroup.add(circleBrick);
  const fountainBasin = new THREE.Mesh(new THREE.CylinderGeometry(58, 60, 3.6, 24), limeMat);
  fountainBasin.position.y = 2.0;
  monGroup.add(fountainBasin);
  const fountainWater = new THREE.Mesh(new THREE.CylinderGeometry(54, 54, 0.4, 24), canalMat);
  fountainWater.position.y = 3.7;
  monGroup.add(fountainWater);
  const monBase = new THREE.Mesh(new THREE.BoxGeometry(50, 32, 50), limeMat);
  monBase.position.y = 16;
  monGroup.add(monBase);
  const monShaft = new THREE.Mesh(new THREE.CylinderGeometry(9, 18, 240, 4), limeMat);
  monShaft.position.y = 148;
  monShaft.rotation.y = Math.PI / 4;
  monGroup.add(monShaft);
  const monBalcony = new THREE.Mesh(new THREE.BoxGeometry(24, 6, 24), copperMat);
  monBalcony.position.y = 244;
  monGroup.add(monBalcony);
  const monStatue = new THREE.Mesh(new THREE.ConeGeometry(8, 28, 8), copperMat);
  monStatue.position.y = 280;
  monGroup.add(monStatue);
  // Historic Monument Circle quadrant facades (Columbia Club / Circle Theatre / Circle Centre style)
  [
    [-118, -118, 128, brickDarkMat],
    [118, -118, 142, terraMat],
    [-118, 118, 114, limeMat],
    [118, 118, 136, oneAmericaMat],
  ].forEach(([qx, qz, qh, qmat]) => {
    const q = new THREE.Mesh(new THREE.BoxGeometry(74, qh as number, 74), qmat as THREE.Material);
    q.position.set(qx as number, (qh as number) / 2, qz as number);
    monGroup.add(q);
    const qTrim = new THREE.Mesh(new THREE.BoxGeometry(78, 5, 78), limeMat);
    qTrim.position.set(qx as number, (qh as number) + 2, qz as number);
    monGroup.add(qTrim);
  });
  cityGrid.add(monGroup);

  // 18. INDIANAPOLIS CITY-COUNTY BUILDING (200 E. Washington St — Iconic 28-story civic slab east of Circle!)
  const ccbGroup = new THREE.Group();
  ccbGroup.position.set(2480, 0, -760);
  const ccbBase = new THREE.Mesh(new THREE.BoxGeometry(210, 48, 126), limeMat);
  ccbBase.position.y = 24;
  ccbGroup.add(ccbBase);
  const ccbSlab = new THREE.Mesh(new THREE.BoxGeometry(118, 354, 84), oneAmericaMat);
  ccbSlab.position.y = 225;
  ccbGroup.add(ccbSlab);
  const ccbGlass = new THREE.Mesh(new THREE.BoxGeometry(122, 336, 54), darkGlassMat);
  ccbGlass.position.y = 225;
  ccbGroup.add(ccbGlass);
  const ccbCrown = new THREE.Mesh(new THREE.BoxGeometry(92, 26, 62), slateDarkMat);
  ccbCrown.position.y = 414;
  ccbGroup.add(ccbCrown);
  addLocalBeacon(ccbGroup, 0, 430, 0);
  cityGrid.add(ccbGroup);

  // Surrounding downtown mid-rise urban infill blocks (aligned to true city blocks east of West St & north of Washington!)
  const infillCoords: [number, number, number, number, number, THREE.MeshStandardMaterial][] = [
    [1640, 210, -760, 128, 104, terraMat],
    [1940, 175, -760, 134, 108, oneAmericaMat],
    [2240, 240, -760, 120, 98, darkGlassMat],
    [2280, 195, -420, 128, 104, terraMat],
    [1860, 185, -360, 124, 98, darkGlassMat],
    [1840, 150, 160, 120, 96, oneAmericaMat],
    [1880, 165, 920, 128, 102, terraMat],
    [2520, 255, -1100, 130, 106, jwBlueMat],
    [2520, 210, -1420, 120, 98, terraMat],
    [1180, 195, -1620, 130, 104, darkGlassMat],
    [1720, 260, -1820, 132, 108, salesforceRedMat],
    [2160, 285, -1780, 128, 106, jwBlueMat],
    [760, 155, -1620, 126, 102, oneAmericaMat],
    [-1120, 96, -1040, 120, 92, oneAmericaMat],
    [-1120, 120, -640, 128, 102, terraMat],
  ];
  infillCoords.forEach(([x, h, z, w, d, mat]) => {
    const bg = new THREE.Group();
    bg.position.set(x, 0, z);
    const podium = new THREE.Mesh(new THREE.BoxGeometry(w + 8, 22, d + 8), limeMat);
    podium.position.y = 11;
    bg.add(podium);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    shaft.position.y = h / 2;
    bg.add(shaft);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 4, 4.5, d + 4), slateDarkMat);
    cornice.position.y = h + 1;
    bg.add(cornice);
    const mech = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 12, d * 0.52), garageConcreteMat);
    mech.position.y = h + 8;
    bg.add(mech);
    cityGrid.add(bg);
  });

  // --- WHITE RIVER STATE PARK & STREET TREES (In true cityGrid, strictly cleared of Victory Field, roads, river & landmarks!) ---
  const treeCoords: [number, number, number][] = [];
  for (let i = 0; i < 260; i++) {
    const a = (i / 260) * Math.PI * 2;
    const rad = 360 + ((i * 71) % 680);
    const tx = Math.cos(a) * rad + 120;
    const tz = Math.sin(a) * rad - 420;
    // Transform back to Victory Field local coords to keep ballpark bowl & parking lots 100% clear
    const rot = -THREE.MathUtils.degToRad(55);
    const wx = tx * Math.cos(rot) + tz * Math.sin(rot);
    const wz = -tx * Math.sin(rot) + tz * Math.cos(rot);
    if (wz > -465 && wz < 320 && Math.abs(wx) < 350) continue; // Victory Field bowl, rotunda & parking lots
    if (Math.abs(tx - X_WEST_ST) < 55) continue;
    if (Math.abs(tx - X_CAPITOL_AVE) < 50) continue;
    if (Math.abs(tx - X_MERIDIAN_ST) < 48) continue;
    if (Math.abs(tz - Z_WASHINGTON_ST) < 54) continue;
    if (Math.abs(tz - Z_MARYLAND_ST) < 48) continue;
    if (Math.abs(tz - Z_SOUTH_ST) < 48) continue;
    if (tx > 600 && tx < 1520 && tz > -420 && tz < 460) continue; // Convention Center
    if (tx > 210 && tx < 490 && tz > -910 && tz < -620) continue; // JW Marriott
    if (tx > -520 && tx < 420 && tz > -1360 && tz < -1080) continue; // Museums & NCAA
    if (tx > 660 && tx < 1420 && tz > -920 && tz < -600) continue; // Hotels & Garage
    if (Math.abs(tx - 125) < 42 && tz < -1050) continue; // Central Canal
    if (tx < -490 && tx > -910) continue; // White River
    if (tx > 520 && tz > 620) continue; // Perry K & Lucas Oil
    treeCoords.push([tx, tz, 0.78 + ((i * 19) % 10) * 0.08]);
  }

  const trunkGeo = new THREE.CylinderGeometry(1.1, 1.7, 13, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4e3629, roughness: 0.94 });
  const canopyGeo = new THREE.IcosahedronGeometry(9.2, 1);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCoords.length * 3);
  const treePalette = [0x265c2b, 0x326e34, 0x204d24, 0x3b7a38, 0x4b7d34];

  treeCoords.forEach(([tx, tz, sc], i) => {
    const yaw = (i * 1.7) % 6.28;
    dummy.position.set(tx, 6.5 * sc, tz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    const offsets: [number, number, number, number, number][] = [
      [0, 17.5, 0, 1.18, 0.88],
      [Math.cos(yaw) * 5.2, 15.2, Math.sin(yaw) * 5.2, 0.86, 0.78],
      [-Math.cos(yaw + 0.8) * 4.8, 15.8, -Math.sin(yaw + 0.8) * 4.8, 0.82, 0.74],
    ];
    offsets.forEach(([ox, oy, oz, sx, sy], oi) => {
      dummy.position.set(tx + ox * sc, oy * sc, tz + oz * sc);
      dummy.rotation.set(oi * 0.6, yaw + oi, 0);
      dummy.scale.set(sc * sx, sc * sy, sc * sx);
      dummy.updateMatrix();
      canopies.setMatrixAt(i * 3 + oi, dummy.matrix);
      cTmp.setHex(treePalette[(i + oi) % treePalette.length]);
      canopies.setColorAt(i * 3 + oi, cTmp);
    });
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();
  cityGrid.add(trunks, canopies);

  return {
    group,
    windowMaterials,
    beaconMaterials,
    waterNormalMap,
    trafficSim,
    taillightMat: taillightBrakeMat,
    headlightBeamMat,
    constructionZone,
  };
}
