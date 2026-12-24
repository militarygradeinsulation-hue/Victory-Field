import * as THREE from 'three';
import type { SeatSlot } from './stadium';

export interface PlayerRig {
  group: THREE.Group;
  role: string;
  homePos: THREE.Vector3;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  batPivot?: THREE.Object3D;
  team: 'home' | 'away' | 'ump';
}

export interface RowdieRig {
  group: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  head: THREE.Object3D;
  cannon: THREE.Object3D;
  hitbox: THREE.Mesh;
}

export interface CrowdRig {
  bodies: THREE.InstancedMesh;
  heads: THREE.InstancedMesh;
  umbrellas: THREE.InstancedMesh;
  slots: SeatSlot[];
  phases: Float32Array;
  baseMatricesBody: Float32Array;
}

export interface ActorsBuildResult {
  group: THREE.Group;
  players: Record<string, PlayerRig>;
  rowdie: RowdieRig;
  crowd: CrowdRig;
  baseball: THREE.Mesh;
  ballTrail: THREE.Line;
  confetti: THREE.InstancedMesh;
}

function makeBaseballPlayer(
  role: string,
  team: 'home' | 'away' | 'ump',
  pos: THREE.Vector3,
  rotY: number,
  options?: { withBat?: boolean; withGlove?: boolean; catcherGear?: boolean },
): PlayerRig {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.rotation.y = rotY;

  const jerseyColor = team === 'home' ? 0xf8fafc : team === 'away' ? 0xcbd5e1 : 0x111827;
  const trimColor = team === 'home' ? 0xb51e2e : team === 'away' ? 0x1d4ed8 : 0x374151;
  const pantColor = team === 'home' ? 0xf1f5f9 : team === 'away' ? 0xb8c4d0 : 0x334155;
  const skinTones = [0xe8be9e, 0xc68e65, 0x8d5524, 0xf1c27d];
  const skin = skinTones[role.length % skinTones.length];

  const jerseyMat = new THREE.MeshStandardMaterial({ color: jerseyColor, roughness: 0.72 });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.55 });
  const pantMat = new THREE.MeshStandardMaterial({ color: pantColor, roughness: 0.78 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.68 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });

  // Legs (articulated at hip)
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.45, 2.75, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 2.4, 8), pantMat);
    thigh.position.y = -1.2;
    thigh.castShadow = true;
    leg.add(thigh);
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.9, 8), trimMat);
    sock.position.y = -2.0;
    leg.add(sock);
    const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.78), shoeMat);
    cleat.position.set(0, -2.58, 0.14);
    leg.add(cleat);
    g.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Torso (jersey + red/blue belt + catcher chest protector if catcher)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.72, 2.35, 10), jerseyMat);
  torso.position.y = 3.9;
  torso.castShadow = true;
  g.add(torso);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.24, 10), trimMat);
  belt.position.y = 2.8;
  g.add(belt);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.5, 1.62), trimMat);
  stripe.position.set(0, 4.0, 0);
  g.add(stripe);

  if (options?.catcherGear) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.75, 0.45), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }));
    pad.position.set(0, 3.95, 0.78);
    g.add(pad);
  }

  // Head + Cap/Helmet
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 12), skinMat);
  head.position.y = 5.65;
  head.castShadow = true;
  g.add(head);
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.65, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    options?.withBat ? new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.28, metalness: 0.25 }) : trimMat,
  );
  cap.position.y = 5.7;
  g.add(cap);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.09, 0.62), trimMat);
  brim.position.set(0, 5.78, 0.62);
  g.add(brim);

  // Arms
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 1.02, 4.75, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.85, 8), trimMat);
    sleeve.position.y = -0.35;
    arm.add(sleeve);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 1.45, 8), skinMat);
    forearm.position.y = -1.35;
    forearm.castShadow = true;
    arm.add(forearm);
    g.add(arm);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  if (options?.withGlove) {
    const glove = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x8b4513, roughness: 0.82 }),
    );
    glove.scale.set(0.75, 1.1, 1.15);
    glove.position.set(0, -2.1, 0.12);
    leftArm.add(glove);
  }

  let batPivot: THREE.Object3D | undefined;
  if (options?.withBat) {
    batPivot = new THREE.Group();
    batPivot.position.set(0.65, 4.45, 0.4);
    const bat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.085, 3.25, 10),
      new THREE.MeshStandardMaterial({ color: 0xc99c62, roughness: 0.42 }),
    );
    bat.position.y = 1.45;
    bat.castShadow = true;
    batPivot.add(bat);
    batPivot.rotation.set(0.25, 0, -0.95);
    g.add(batPivot);
  }

  return { group: g, role, homePos: pos.clone(), leftArm, rightArm, leftLeg, rightLeg, batPivot, team };
}

/**
 * Builds Hoot, the game's original owl mascot (feather tufts, face disk, beak, navy jersey).
 */
function makeRowdieMascot(): RowdieRig {
  const g = new THREE.Group();
  g.name = 'Hoot_Mascot';
  // Starts grounded squarely on the home 3rd-base dugout roof!
  g.position.set(-78.97, 9.6, -31.03);

  const furMat = new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.96 });
  const snoutMat = new THREE.MeshStandardMaterial({ color: 0xe8d7b8, roughness: 0.9 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf2b33d, roughness: 0.5 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, roughness: 0.35 });
  const redJerseyMat = new THREE.MeshStandardMaterial({ color: 0x1d3a6b, roughness: 0.65 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x142238, roughness: 0.55 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.3 });

  // Oversized mascot sneakers & chunky legs
  [-0.7, 0.7].forEach((sx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.55, 2.2, 10), furMat);
    leg.position.set(sx, 1.5, 0);
    leg.castShadow = true;
    g.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 1.85), redJerseyMat);
    shoe.position.set(sx, 0.35, 0.38);
    g.add(shoe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.2, 1.95), whiteMat);
    sole.position.set(sx, 0.1, 0.38);
    g.add(sole);
  });

  // Big round fuzzy belly wearing Indy #00 Red Jersey!
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.85, 16, 14), redJerseyMat);
  body.scale.set(1.0, 1.25, 0.94);
  body.position.y = 4.2;
  body.castShadow = true;
  g.add(body);

  // Jersey white stripe & collar
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.16, 8, 20), whiteMat);
  stripe.position.set(0, 3.0, 0);
  stripe.rotation.x = Math.PI / 2;
  g.add(stripe);

  // Big round owl head
  const head = new THREE.Group();
  head.position.set(0, 7.1, 0);
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(1.48, 16, 14), furMat);
  cranium.castShadow = true;
  head.add(cranium);

  // Feather ear tufts
  [-0.9, 0.9].forEach((ex) => {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.1, 6), furMat);
    tuft.position.set(ex, 1.35, 0.1);
    tuft.rotation.z = ex < 0 ? 0.45 : -0.45;
    head.add(tuft);
  });

  // Pale face disk with a short gold beak
  const disk = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 12), snoutMat);
  disk.scale.set(1.25, 1.0, 0.45);
  disk.position.set(0, 0.05, 0.98);
  head.add(disk);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 6), beakMat);
  beak.position.set(0, -0.2, 1.55);
  beak.rotation.x = Math.PI * 0.62;
  head.add(beak);

  // Big round owl eyes with gold rings
  [-0.52, 0.52].forEach((ex) => {
    const ring = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), irisMat);
    ring.scale.set(1, 1, 0.4);
    ring.position.set(ex, 0.35, 1.32);
    head.add(ring);
    const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 10), whiteMat);
    eyeW.scale.set(1, 1, 0.5);
    eyeW.position.set(ex, 0.35, 1.42);
    head.add(eyeW);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), noseMat);
    pupil.position.set(ex, 0.35, 1.56);
    head.add(pupil);
  });

  // Hoot's signature tilted baseball cap!
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(1.38, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    navyMat,
  );
  cap.position.set(0, 0.52, -0.1);
  cap.rotation.z = -0.18;
  head.add(cap);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.14, 1.25), redJerseyMat);
  brim.position.set(0.2, 0.75, 1.18);
  brim.rotation.z = -0.18;
  head.add(brim);

  g.add(head);

  // Articulated waving mascot arms
  const makeMascotArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 1.9, 5.2, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.5, 1.2, 10), redJerseyMat);
    sleeve.position.y = -0.4;
    arm.add(sleeve);
    const furArm = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 1.85, 10), furMat);
    furArm.position.y = -1.65;
    furArm.castShadow = true;
    arm.add(furArm);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.52, 10, 10), snoutMat);
    paw.position.y = -2.65;
    arm.add(paw);
    g.add(arm);
    return arm;
  };
  const leftArm = makeMascotArm(-1);
  const rightArm = makeMascotArm(1);

  // Hoot's T-Shirt Cannon held in right arm!
  const cannon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.34, 2.2, 10),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.65, roughness: 0.28 }),
  );
  cannon.rotation.x = Math.PI / 3;
  cannon.position.set(0.2, -2.5, 0.85);
  rightArm.add(cannon);

  // Invisible click hitbox so users can easily click Hoot to celebrate
  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(5.5, 10, 5.5), new THREE.MeshBasicMaterial({ visible: false }));
  hitbox.position.y = 4.6;
  g.add(hitbox);

  return { group: g, leftArm, rightArm, head, cannon, hitbox };
}

export function buildActors(seatSlots: SeatSlot[]): ActorsBuildResult {
  const group = new THREE.Group();
  group.name = 'VictoryField_Actors';

  const players: Record<string, PlayerRig> = {};

  // Home team (Indy home team) defenders + Pitcher + Catcher
  const roster: [string, 'home' | 'away' | 'ump', [number, number, number], number, { withBat?: boolean; withGlove?: boolean; catcherGear?: boolean }][] = [
    ['pitcher', 'home', [0, 0.86, -60.5], 0, { withGlove: true }],
    ['catcher', 'home', [0, 0.05, 5.5], Math.PI, { withGlove: true, catcherGear: true }],
    ['umpire', 'ump', [0, 0.05, 9.8], Math.PI, {}],
    ['firstBase', 'home', [66, 0.05, -72], -0.45, { withGlove: true }],
    ['secondBase', 'home', [36, 0.05, -138], -0.25, { withGlove: true }],
    ['shortstop', 'home', [-36, 0.05, -138], 0.25, { withGlove: true }],
    ['thirdBase', 'home', [-66, 0.05, -72], 0.45, { withGlove: true }],
    ['leftField', 'home', [-145, 0.05, -245], 0.48, { withGlove: true }],
    ['centerField', 'home', [0, 0.05, -310], 0, { withGlove: true }],
    ['rightField', 'home', [145, 0.05, -245], -0.48, { withGlove: true }],
    // Away batter & on-deck / baserunner
    ['batter', 'away', [-3.6, 0.05, -0.4], Math.PI * 0.48, { withBat: true }],
    ['runner1', 'away', [64.5, 0.05, -62.5], -Math.PI * 0.65, {}],
    // extra runners for games you play (second and third base); hidden until a runner is on
    ['runner2', 'away', [0, 0.05, -127.28], Math.PI, {}],
    ['runner3', 'away', [-63.64, 0.05, -63.64], Math.PI * 0.75, {}],
  ];

  roster.forEach(([role, team, [x, y, z], rotY, opts]) => {
    const rig = makeBaseballPlayer(role, team, new THREE.Vector3(x, y, z), rotY, opts);
    if (role === 'runner2' || role === 'runner3') rig.group.visible = false;
    players[role] = rig;
    group.add(rig.group);
  });

  // Hoot the Mascot!
  const rowdie = makeRowdieMascot();
  group.add(rowdie.group);

  // Live Baseball + motion trail
  const baseball = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe8cc, emissiveIntensity: 0.35, roughness: 0.4 }),
  );
  baseball.position.set(0, 5.2, -59);
  baseball.castShadow = true;
  group.add(baseball);

  const trailPts = Array.from({ length: 14 }, () => new THREE.Vector3(0, 5.2, -59));
  const trailGeo = new THREE.BufferGeometry().setFromPoints(trailPts);
  const ballTrail = new THREE.Line(
    trailGeo,
    new THREE.LineBasicMaterial({ color: 0xfff8dc, transparent: true, opacity: 0.55 }),
  );
  group.add(ballTrail);

  // Instanced Animated Crowd (Bodies + Heads + Pop-Up Rain Umbrellas!)
  const count = seatSlots.length;
  const bodyGeo = new THREE.CylinderGeometry(0.62, 0.72, 2.25, 6);
  const headGeo = new THREE.SphereGeometry(0.48, 6, 6);
  const umbGeo = new THREE.ConeGeometry(2.1, 0.85, 8);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
  const umbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, side: THREE.DoubleSide });

  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, count);
  const heads = new THREE.InstancedMesh(headGeo, headMat, count);
  const umbrellas = new THREE.InstancedMesh(umbGeo, umbMat, count);
  umbrellas.visible = false;

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const shirtPalette = [0xb51e2e, 0xf8fafc, 0x164030, 0x142238, 0x3b82f6, 0xeab308, 0x64748b, 0x991b1b, 0xd97706];
  const skinPalette = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xf5d0b5];
  const umbPalette = [0xb51e2e, 0x1d4ed8, 0xf59e0b, 0x16a34a, 0xe2e8f0, 0x334155];

  const phases = new Float32Array(count);
  const baseMatricesBody = new Float32Array(count * 3); // store x, y, z

  seatSlots.forEach((slot, i) => {
    const scaleJitter = 0.9 + ((i * 37) % 10) * 0.022;
    phases[i] = ((i * 23) % 100) * 0.0628;
    baseMatricesBody[i * 3] = slot.x;
    baseMatricesBody[i * 3 + 1] = slot.y;
    baseMatricesBody[i * 3 + 2] = slot.z;

    dummy.position.set(slot.x, slot.y + 1.15 * scaleJitter, slot.z);
    dummy.rotation.set(0, slot.rotY, 0);
    dummy.scale.set(scaleJitter, scaleJitter, scaleJitter);
    dummy.updateMatrix();
    bodies.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(shirtPalette[(i * 7) % shirtPalette.length]);
    bodies.setColorAt(i, cTmp);

    dummy.position.set(slot.x, slot.y + 2.65 * scaleJitter, slot.z);
    dummy.scale.setScalar(scaleJitter);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(skinPalette[(i * 11) % skinPalette.length]);
    heads.setColorAt(i, cTmp);

    dummy.position.set(slot.x, slot.y + 3.65, slot.z);
    dummy.scale.setScalar((i * 13) % 3 === 0 ? 0.001 : 1); // ~66% fans pop umbrellas!
    dummy.updateMatrix();
    umbrellas.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(umbPalette[(i * 5) % umbPalette.length]);
    umbrellas.setColorAt(i, cTmp);
  });

  bodies.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  umbrellas.instanceMatrix.needsUpdate = true;
  if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
  if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
  if (umbrellas.instanceColor) umbrellas.instanceColor.needsUpdate = true;
  bodies.frustumCulled = false;
  heads.frustumCulled = false;
  umbrellas.frustumCulled = false;
  group.add(bodies, heads, umbrellas);

  // Confetti / T-shirt cannon burst particles (120 instanced quads)
  const confettiGeo = new THREE.PlaneGeometry(1.1, 0.7);
  const confettiMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const confetti = new THREE.InstancedMesh(confettiGeo, confettiMat, 120);
  const confPalette = [0xb51e2e, 0xf8fafc, 0xfbbf24, 0x16a34a, 0x3b82f6];
  for (let i = 0; i < 120; i++) {
    dummy.position.set(0, -100, 0);
    dummy.scale.setScalar(0.001);
    dummy.updateMatrix();
    confetti.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(confPalette[i % confPalette.length]);
    confetti.setColorAt(i, cTmp);
  }
  confetti.instanceMatrix.needsUpdate = true;
  if (confetti.instanceColor) confetti.instanceColor.needsUpdate = true;
  confetti.frustumCulled = false;
  group.add(confetti);

  return { group, players, rowdie, crowd: { bodies, heads, umbrellas, slots: seatSlots, phases, baseMatricesBody }, baseball, ballTrail, confetti };
}
