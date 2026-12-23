import * as THREE from 'three';
import { createBrickTexture, createMenuBoardTexture, createSignTexture } from '../textures';
import { buildRealisticPerson, type ArticulatedLimbRefs } from './people';

export interface StandIndicator {
  name: string;
  group: THREE.Group;
  beaconMat: THREE.MeshBasicMaterial;
  fillBar: THREE.Mesh;
  queueFans: THREE.Group[];
}

export interface ConcourseWalker {
  root: THREE.Group;
  limbs: ArticulatedLimbRefs;
  waypoints: [number, number, number][];
  segment: number;
  t: number;
  speed: number;
  lateralOffset: number;
  pauseTimer: number;
  phase: number;
  hasPartner: boolean;
  partnerSide: number;
}

export interface BrowsingShopper {
  root: THREE.Group;
  limbs: ArticulatedLimbRefs;
  baseYaw: number;
  phase: number;
}

export interface VenueBuildResult {
  group: THREE.Group;
  interactiveTargets: { mesh: THREE.Object3D; type: 'concessions' | 'store'; name: string }[];
  emissiveMats: THREE.MeshStandardMaterial[];
  standIndicators: StandIndicator[];
  walkers: ConcourseWalker[];
  shoppers: BrowsingShopper[];
  workers: THREE.Group[];
}

/**
 * Builds hyper-detailed 3D Concession Stands and Team Stores on Victory Field's 360° concourse.
 */
export function buildConcourseVenues(maxAnisotropy: number): VenueBuildResult {
  const group = new THREE.Group();
  group.name = 'VictoryField_Venues';
  const interactiveTargets: { mesh: THREE.Object3D; type: 'concessions' | 'store'; name: string }[] = [];
  const emissiveMats: THREE.MeshStandardMaterial[] = [];
  const standIndicators: StandIndicator[] = [];
  const walkers: ConcourseWalker[] = [];
  const shoppers: BrowsingShopper[] = [];
  const workers: THREE.Group[] = [];

  const barBgMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const diamondGeo = new THREE.OctahedronGeometry(2.4, 0);
  const barBgGeo = new THREE.BoxGeometry(8.5, 1.3, 0.7);
  const fillBarGeo = new THREE.BoxGeometry(7.8, 0.85, 0.9);

  const attachIndicator = (parent: THREE.Group, name: string, yHeight: number, queueStartZ: number) => {
    const indGroup = new THREE.Group();
    indGroup.position.set(0, yHeight, 2);
    indGroup.visible = false;
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const diamond = new THREE.Mesh(diamondGeo, beaconMat);
    diamond.position.y = 4.2;
    indGroup.add(diamond);
    const barBg = new THREE.Mesh(barBgGeo, barBgMat);
    barBg.position.y = 0.8;
    indGroup.add(barBg);
    const fillBar = new THREE.Mesh(fillBarGeo, beaconMat);
    fillBar.position.y = 0.8;
    indGroup.add(fillBar);
    parent.add(indGroup);

    // Build visible realistic fan queue winding back in front of the stand counter
    const queueFans: THREE.Group[] = [];
    for (let q = 0; q < 14; q++) {
      const row = Math.floor(q / 5);
      const col = q % 5;
      const snakeX = row % 2 === 0 ? -7 + col * 3.5 : 7 - col * 3.5;
      const qz = queueStartZ + row * 3.2;
      const fg = buildRealisticPerson({
        seed: q * 17 + name.length * 13 + row * 7,
        role: 'patron',
        preserveLimbs: true,
      });
      fg.position.set(snakeX, 0, qz);
      fg.rotation.y = Math.PI + ((q % 3) - 1) * 0.22;
      fg.userData.baseRotZ = ((q % 2) * 2 - 1) * 0.015;
      fg.userData.baseYaw = fg.rotation.y;
      fg.visible = q < 3; // start with a few fans at each stand
      parent.add(fg);
      queueFans.push(fg);
    }

    standIndicators.push({ name, group: indGroup, beaconMat, fillBar, queueFans });
  };

  const brickTex = createBrickTexture(maxAnisotropy, 3, 2);
  const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.85 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x164030, roughness: 0.48, metalness: 0.32 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xb51e2e, roughness: 0.46 });
  const counterMat = new THREE.MeshStandardMaterial({ color: 0xe2ddd2, roughness: 0.78 });
  const stainlessMat = new THREE.MeshStandardMaterial({ color: 0xbfc6ce, metalness: 0.35, roughness: 0.56 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4d28, roughness: 0.84 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.52,
    metalness: 0.08,
    transparent: true,
    opacity: 0.28,
  });

  // 1. INDY BURGER KITCHEN & HOT CORNER DOGS (Main Home Concourse behind Section 104/105)
  const buildFoodPavilion = (
    name: string,
    pos: THREE.Vector3,
    rotY: number,
    menuLines: [string, string][],
    accentColor: number,
  ) => {
    const g = new THREE.Group();
    g.position.copy(pos);
    g.rotation.y = rotY;

    // Back wall + side walls
    const back = new THREE.Mesh(new THREE.BoxGeometry(24, 10, 1.4), brickMat);
    back.position.set(0, 5, -4.5);
    g.add(back);
    [-11.5, 11.5].forEach((sx) => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(1.4, 10, 10), brickMat);
      side.position.set(sx, 5, 0);
      g.add(side);
    });

    // Canopy awning
    const awning = new THREE.Mesh(new THREE.BoxGeometry(26, 1.8, 12.6), new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.45 }));
    awning.position.set(0, 10.2, 0.5);
    awning.castShadow = true;
    g.add(awning);

    // Overhead illuminated sign
    const signTex = createSignTexture(name.toUpperCase(), 'ORDER NOW • CONCOURSE LEVEL', '#164030', '#ffffff', '#fbbf24', 512, 128);
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffe4b5,
      emissiveMap: signTex,
      emissiveIntensity: 0.55,
      roughness: 0.4,
    });
    emissiveMats.push(signMat);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(20, 4.2, 0.6), signMat);
    sign.position.set(0, 13.0, 4.2);
    g.add(sign);

    // Service counter
    const base = new THREE.Mesh(new THREE.BoxGeometry(22, 3.2, 3.6), brickMat);
    base.position.set(0, 1.6, 3.4);
    g.add(base);
    const top = new THREE.Mesh(new THREE.BoxGeometry(22.6, 0.35, 4.1), counterMat);
    top.position.set(0, 3.35, 3.5);
    g.add(top);

    // Glass sneeze guard
    const guard = new THREE.Mesh(new THREE.BoxGeometry(20, 1.2, 0.15), glassMat);
    guard.position.set(0, 4.1, 4.9);
    g.add(guard);

    // Hot dog roller grill + burger trays + condiments
    const grill = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.9, 2.2), stainlessMat);
    grill.position.set(-5, 3.9, 3.2);
    g.add(grill);
    // Tiny grilled hot dogs on rollers
    const dogMat = new THREE.MeshStandardMaterial({ color: 0xb94a2d, roughness: 0.4 });
    const bunMat = new THREE.MeshStandardMaterial({ color: 0xdca560, roughness: 0.72 });
    for (let i = -1.6; i <= 1.6; i += 0.8) {
      const dog = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.3, 8), dogMat);
      dog.rotation.x = Math.PI / 2;
      dog.position.set(-5 + i, 4.42, 3.2);
      g.add(dog);
    }
    // Checkered trays with hot dogs/burgers on counter
    for (let t = 0; t < 2; t++) {
      const bun = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.35, 0.55), bunMat);
      bun.position.set(1.5 + t * 2.2, 3.7, 3.6);
      g.add(bun);
      const frank = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.95, 8), dogMat);
      frank.rotation.z = Math.PI / 2;
      frank.position.set(1.5 + t * 2.2, 3.92, 3.6);
      g.add(frank);
    }

    // Ketchup & Mustard dispensers
    const ketchup = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.9, 8), redMat);
    ketchup.position.set(7.6, 3.95, 3.7);
    g.add(ketchup);
    const mustard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.9, 8),
      new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.45 }),
    );
    mustard.position.set(8.4, 3.95, 3.7);
    g.add(mustard);

    // Cash register
    const reg = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 1.4), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 }));
    reg.position.set(0, 4.0, 2.8);
    g.add(reg);

    // Menu board glowing on back wall
    const menuTex = createMenuBoardTexture(name, menuLines);
    const menuMat = new THREE.MeshStandardMaterial({
      map: menuTex,
      emissive: 0xffffff,
      emissiveMap: menuTex,
      emissiveIntensity: 0.38,
      roughness: 0.4,
    });
    emissiveMats.push(menuMat);
    const menuBoard = new THREE.Mesh(new THREE.PlaneGeometry(16, 6.2), menuMat);
    menuBoard.position.set(0, 6.8, -3.65);
    g.add(menuBoard);

    // Friendly concession workers behind counter
    const worker = buildRealisticPerson({ seed: name.length * 31 + 7, role: 'worker', preserveLimbs: true });
    worker.position.set(-2.5, 0, -0.4);
    worker.rotation.y = 0.1;
    worker.userData.workerSeed = name.length * 31 + 7;
    g.add(worker);
    workers.push(worker);
    const worker2 = buildRealisticPerson({ seed: name.length * 47 + 19, role: 'worker', preserveLimbs: true });
    worker2.position.set(4.2, 0, -0.6);
    worker2.rotation.y = -0.18;
    worker2.userData.workerSeed = name.length * 47 + 19;
    g.add(worker2);
    workers.push(worker2);

    // Click hitbox
    const hit = new THREE.Mesh(new THREE.BoxGeometry(26, 16, 14), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, 7, 1);
    g.add(hit);
    interactiveTargets.push({ mesh: hit, type: 'concessions', name });
    attachIndicator(g, name, 18.5, 7.2);

    group.add(g);
  };

  buildFoodPavilion(
    'Indy Burger Kitchen',
    new THREE.Vector3(-324, -5.25, 56),
    -1.074,
    [
      ['Double Indy Smashburger', '$13.50'],
      ['Victory All-Beef Hot Dog', '$7.50'],
      ['Loaded Circle City Tots', '$10.25'],
      ['Fresh-Squeezed Lemonade', '$6.75'],
    ],
    0xb51e2e,
  );

  buildFoodPavilion(
    'Hot Corner Dogs',
    new THREE.Vector3(196, -6.56, 152),
    0.625,
    [
      ['Indiana Chili Cheese Dog', '$9.75'],
      ['Victory All-Beef Hot Dog', '$7.50'],
      ['Warm Bavarian Pretzel', '$8.50'],
      ['Helmet Nachos Grande', '$14.00'],
    ],
    0x164030,
  );

  // Sun King Landing Bar Pavilion (plaza behind the Landing, LF corner)
  buildFoodPavilion(
    'Sun King Landing',
    new THREE.Vector3(-324, -6.56, -80),
    -1.449,
    [
      ['Sun King Indians Lager', '$11.50'],
      ['Sunlight Cream Ale', '$11.50'],
      ['Warm Bavarian Pretzel', '$8.50'],
      ['Loaded Circle City Tots', '$10.25'],
    ],
    0x9a3412,
  );

  // The Knot Hole Kids Zone Kiosk (plaza outside the center field gate)
  buildFoodPavilion(
    'The Knot Hole',
    new THREE.Vector3(-108, -6.56, -608),
    -2.92,
    [
      ['Helmet Nachos Grande', '$14.00'],
      ['Batting Helmet Sundae', '$8.25'],
      ['Fresh-Squeezed Lemonade', '$6.75'],
      ['Warm Bavarian Pretzel', '$8.50'],
    ],
    0x1d4ed8,
  );

  // 2. HOT CORNER GIFT SHOP (Official Team Store — Section 107, 3rd Base Concourse)
  const buildTeamStore = (name: string, pos: THREE.Vector3, rotY: number) => {
    const sg = new THREE.Group();
    sg.position.copy(pos);
    sg.rotation.y = rotY;

    // Warm brick retail building
    const shell = new THREE.Mesh(new THREE.BoxGeometry(28, 11.5, 13), brickMat);
    shell.position.set(0, 5.75, -2.5);
    shell.castShadow = true;
    sg.add(shell);

    // Warm lit interior backdrop plane visible through glass storefront
    const warmInteriorMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xffd788,
      emissiveIntensity: 0.45,
      roughness: 0.7,
    });
    emissiveMats.push(warmInteriorMat);
    const interior = new THREE.Mesh(new THREE.PlaneGeometry(24, 8.6), warmInteriorMat);
    interior.position.set(0, 4.6, 4.05);
    sg.add(interior);

    // Glass storefront panes
    const panes = new THREE.Mesh(new THREE.BoxGeometry(24, 8.4, 0.25), glassMat);
    panes.position.set(0, 4.6, 4.6);
    sg.add(panes);

    // Green steel awning + storefront framing
    const awning = new THREE.Mesh(new THREE.BoxGeometry(30, 1.8, 5.5), greenMat);
    awning.position.set(0, 9.8, 5.4);
    awning.rotation.x = 0.16;
    awning.castShadow = true;
    sg.add(awning);

    // Hanging Jersey displays inside window
    const jerseyColors = [0xffffff, 0xb51e2e, 0x164030, 0x142238];
    jerseyColors.forEach((col, i) => {
      const jGroup = new THREE.Group();
      jGroup.position.set(-8.5 + i * 5.6, 5.2, 4.25);
      const torso = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 0.3), new THREE.MeshStandardMaterial({ color: col, roughness: 0.65 }));
      jGroup.add(torso);
      const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 0.3), new THREE.MeshStandardMaterial({ color: col, roughness: 0.65 }));
      lSleeve.position.set(-1.3, 0.7, 0);
      lSleeve.rotation.z = 0.45;
      jGroup.add(lSleeve);
      const rSleeve = lSleeve.clone();
      rSleeve.position.x = 1.3;
      rSleeve.rotation.z = -0.45;
      jGroup.add(rSleeve);
      sg.add(jGroup);
    });

    // Display table with souvenir baseball caps & mini bats outside entrance
    const table = new THREE.Mesh(new THREE.BoxGeometry(10, 2.6, 2.4), woodMat);
    table.position.set(0, 1.3, 6.8);
    sg.add(table);
    [0xb51e2e, 0x142238, 0x164030, 0xb51e2e].forEach((col, i) => {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }));
      cap.position.set(-3.2 + i * 2.1, 2.6, 6.8);
      sg.add(cap);
    });

    // Team store associate greeting shoppers beside the outdoor cap table
    const associate = buildRealisticPerson({ seed: name.length * 53 + 11, role: 'worker', preserveLimbs: true });
    associate.position.set(6.4, 0, 6.6);
    associate.rotation.y = -0.28;
    associate.userData.workerSeed = name.length * 53 + 11;
    sg.add(associate);
    workers.push(associate);

    // Patrons browsing jerseys and souvenir caps outside the Team Store
    const shopperOffsets: [number, number, number][] = [
      [-4.2, 8.6, Math.PI - 0.18],
      [3.4, 8.7, Math.PI + 0.22],
    ];
    shopperOffsets.forEach(([sx, sz, sYaw], idx) => {
      const sh = buildRealisticPerson({
        seed: name.length * 71 + idx * 29 + 5,
        role: 'patron',
        preserveLimbs: true,
      });
      sh.position.set(sx, 0, sz);
      sh.rotation.y = sYaw;
      sg.add(sh);
      const limbs = sh.userData.limbs as ArticulatedLimbRefs | undefined;
      if (limbs) {
        shoppers.push({
          root: sh,
          limbs,
          baseYaw: sYaw,
          phase: name.length * 0.7 + idx * 2.1,
        });
      }
    });

    // Glowing Storefront Overhead Sign
    const stTex = createSignTexture(
      name.toUpperCase(),
      'JERSEYS • CAPS • ROWDIE PLUSH',
      '#b51e2e',
      '#ffffff',
      '#fbbf24',
      512,
      128,
    );
    const stMat = new THREE.MeshStandardMaterial({
      map: stTex,
      emissive: 0xffd5b0,
      emissiveMap: stTex,
      emissiveIntensity: 0.58,
      roughness: 0.38,
    });
    emissiveMats.push(stMat);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(24, 4.6, 0.7), stMat);
    sign.position.set(0, 12.6, 4.8);
    sg.add(sign);

    // Click hitbox
    const hit = new THREE.Mesh(new THREE.BoxGeometry(30, 16, 18), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, 7, 1);
    sg.add(hit);
    interactiveTargets.push({ mesh: hit, type: 'store', name });
    attachIndicator(sg, name, 18.5, 10.2);

    group.add(sg);
  };

  buildTeamStore('Hot Corner Gift Shop', new THREE.Vector3(-148, -6.7, 216), -0.416);
  buildTeamStore('Authentic OT Team Store', new THREE.Vector3(148, -6.56, 176), 0.464);

  // 3. LIFELIKE CONCOURSE & PLAZA WALKERS (pairs chatting, families, fans carrying food/merch)
  const walkerLoops: [number, number, number][][] = [
    // Loop 1: 3rd base concourse & Indy Burger Kitchen promenade
    [
      [-145, -6.6, 232],
      [-255, -5.8, 130],
      [-298, -5.25, 58],
      [-298, -6.5, -72],
      [-240, -6.2, 105],
    ],
    // Loop 2: 1st base concourse & front gate plaza
    [
      [135, -6.56, 198],
      [176, -6.56, 168],
      [65, -6.4, 245],
      [-70, -6.5, 245],
    ],
    // Loop 3: Left-field Sun King Landing patio
    [
      [-312, -6.56, -98],
      [-290, -6.5, -240],
      [-240, -6.5, -360],
      [-298, -6.56, -155],
    ],
    // Loop 4: Center-field Knot Hole plaza
    [
      [-108, -6.56, -582],
      [-40, -6.56, -565],
      [-150, -6.56, -520],
    ],
  ];

  const spawnWalker = (
    loop: [number, number, number][],
    seg: number,
    t: number,
    seed: number,
    lateralOffset: number,
    speed: number,
    hasPartner: boolean,
    partnerSide: number,
  ) => {
    const fg = buildRealisticPerson({ seed, role: 'patron', preserveLimbs: true });
    const limbs = fg.userData.limbs as ArticulatedLimbRefs | undefined;
    if (!limbs) return;
    const p0 = loop[seg];
    const p1 = loop[(seg + 1) % loop.length];
    const dx = p1[0] - p0[0];
    const dz = p1[2] - p0[2];
    const len = Math.max(1, Math.hypot(dx, dz));
    const nx = -dz / len;
    const nz = dx / len;
    fg.position.set(
      p0[0] + dx * t + nx * lateralOffset,
      p0[1] + (p1[1] - p0[1]) * t,
      p0[2] + dz * t + nz * lateralOffset,
    );
    fg.rotation.y = Math.atan2(dx, dz);
    group.add(fg);
    walkers.push({
      root: fg,
      limbs,
      waypoints: loop,
      segment: seg,
      t,
      speed,
      lateralOffset,
      pauseTimer: 0,
      phase: ((seed * 17) % 628) / 100,
      hasPartner,
      partnerSide,
    });
  };

  let walkerSeed = 310;
  walkerLoops.forEach((loop, loopIdx) => {
    const pairCount = loopIdx < 2 ? 3 : 2;
    for (let p = 0; p < pairCount; p++) {
      const seg = p % loop.length;
      const t = (0.15 + p * 0.28) % 1;
      const spd = 6.8 + (p % 3) * 0.9;
      // Chatting pair walking side-by-side
      spawnWalker(loop, seg, t, walkerSeed++, -1.35, spd, true, 1);
      spawnWalker(loop, seg, t, walkerSeed++, 1.35, spd, true, -1);
      // Plus 1 solo fan walking in the opposite/offset rhythm
      spawnWalker(loop, (seg + 1) % loop.length, (t + 0.42) % 1, walkerSeed++, (p % 2 === 0 ? 2.6 : -2.6), spd + 1.2, false, 0);
    }
  });

  return { group, interactiveTargets, emissiveMats, standIndicators, walkers, shoppers, workers };
}
