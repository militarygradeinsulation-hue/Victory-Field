import * as THREE from 'three';
import {
  VICTORY_FIELD_WALL,
  VICTORY_FIELD_WALL_HEIGHTS,
  VICTORY_FIELD_WALL_LABELS,
} from '../../data/parkData';
import {
  createBrickBundle,
  createFieldTextures,
  createOutfieldWallTexture,
  createRadialGlowTexture,
  createSignTexture,
} from '../textures';
import { addGroundDetail } from '../scans';

export interface FieldBuildResult {
  group: THREE.Group;
  flags: THREE.Mesh[];
  interactiveTargets: { mesh: THREE.Object3D; type: 'dugout3b' | 'dugout1b' | 'field'; name: string }[];
  wallPoints: THREE.Vector3[];
  fieldMaterial: THREE.MeshStandardMaterial;
  ballShadow: THREE.Mesh;
  dimensionsGroup: THREE.Group;
  derbyTargetsGroup: THREE.Group;
  /** The playing-surface mesh and its texture bounds (the true-scale park swaps in its exact outline). */
  fieldSurface: THREE.Mesh;
  fieldBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export function buildField(maxAnisotropy: number): FieldBuildResult {
  const group = new THREE.Group();
  group.name = 'VictoryField_Diamond';
  const flags: THREE.Mesh[] = [];
  const interactiveTargets: { mesh: THREE.Object3D; type: 'dugout3b' | 'dugout1b' | 'field'; name: string }[] = [];

  const fieldTex = createFieldTextures(maxAnisotropy);
  const brickBundle = createBrickBundle(maxAnisotropy, 4, 1);

  // Main playing field plane (exact bounds matching texture, matte eye-friendly PBR)
  const fieldW = fieldTex.bounds.maxX - fieldTex.bounds.minX;
  const fieldH = fieldTex.bounds.maxZ - fieldTex.bounds.minZ;
  const fieldGeo = new THREE.PlaneGeometry(fieldW, fieldH, 1, 1);
  fieldGeo.rotateX(-Math.PI / 2);
  const fieldMat = new THREE.MeshStandardMaterial({
    map: fieldTex.colorMap,
    roughnessMap: fieldTex.roughnessMap,
    bumpMap: fieldTex.bumpMap,
    bumpScale: 0.025,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });
  addGroundDetail(fieldMat, maxAnisotropy);
  const fieldMesh = new THREE.Mesh(fieldGeo, fieldMat);
  fieldMesh.position.set(
    (fieldTex.bounds.minX + fieldTex.bounds.maxX) / 2,
    0.04,
    (fieldTex.bounds.minZ + fieldTex.bounds.maxZ) / 2,
  );
  fieldMesh.receiveShadow = true;
  group.add(fieldMesh);

  // Dynamic ground shadow disc directly under the live baseball for crisp 3D depth perception
  const shadowTex = createRadialGlowTexture('rgba(0,0,0,0.62)', 'rgba(0,0,0,0)');
  const ballShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 4.2),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.72 }),
  );
  ballShadow.rotation.x = -Math.PI / 2;
  ballShadow.position.set(0, 0.16, -59);
  group.add(ballShadow);

  // Shared materials (matte / satin, zero harsh glare)
  const clayMat = new THREE.MeshStandardMaterial({
    color: 0xa45834,
    bumpMap: fieldTex.bumpMap,
    bumpScale: 0.16,
    roughness: 0.94,
    metalness: 0.0,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.72, metalness: 0.0 });
  const limestoneMat = new THREE.MeshStandardMaterial({ color: 0xdbd3c4, roughness: 0.78 });
  const brickMat = new THREE.MeshStandardMaterial({
    map: brickBundle.map,
    normalMap: brickBundle.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: brickBundle.roughnessMap,
    roughness: 0.88,
  });
  const steelGreenMat = new THREE.MeshStandardMaterial({
    color: 0x153e2d,
    roughness: 0.62,
    metalness: 0.25,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x122e22,
    roughness: 0.56,
    metalness: 0.42,
  });
  const wallYellowMat = new THREE.MeshStandardMaterial({
    color: 0xeab82e,
    roughness: 0.58,
    metalness: 0.08,
  });

  // Official MLB/AAA Raised Pitcher's Mound (10" = 0.833 ft tall, 9 ft radius, 5 ft flat table)
  const moundGeo = new THREE.CylinderGeometry(2.8, 9.0, 0.833, 36);
  const mound = new THREE.Mesh(moundGeo, clayMat);
  mound.position.set(0, 0.417, -60.5);
  mound.receiveShadow = true;
  group.add(mound);

  // Official 24" x 6" Pitcher's rubber slab
  const rubber = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 0.5), whiteMat);
  rubber.position.set(0, 0.86, -60.5);
  group.add(rubber);

  // Official 17" x 17" Home Plate pentagon (flush beveled)
  const plateShape = new THREE.Shape();
  plateShape.moveTo(-0.71, -0.71);
  plateShape.lineTo(0.71, -0.71);
  plateShape.lineTo(0.71, 0);
  plateShape.lineTo(0, 0.71);
  plateShape.lineTo(-0.71, 0);
  plateShape.closePath();
  const plateGeo = new THREE.ExtrudeGeometry(plateShape, { depth: 0.1, bevelEnabled: false });
  plateGeo.rotateX(Math.PI / 2);
  const plate = new THREE.Mesh(plateGeo, whiteMat);
  plate.position.set(0, 0.15, 0);
  group.add(plate);

  // Official modern 18" x 18" MiLB/MLB bases (1B, 2B, 3B)
  const baseGeo = new THREE.BoxGeometry(1.5, 0.28, 1.5);
  const basePositions: [number, number][] = [
    [63.64, -63.64],
    [0, -127.28],
    [-63.64, -63.64],
  ];
  basePositions.forEach(([bx, bz]) => {
    const base = new THREE.Mesh(baseGeo, whiteMat);
    base.position.set(bx, 0.18, bz);
    base.rotation.y = Math.PI / 4;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);
  });

  // Exact shared Victory Field asymmetrical outfield wall points (LF -> RF)
  const wallPoints = VICTORY_FIELD_WALL.map(([x, z]) => new THREE.Vector3(x, 0, z));

  for (let i = 0; i < wallPoints.length - 1; i++) {
    const a = wallPoints[i];
    const b = wallPoints[i + 1];
    const seg = new THREE.Vector3().subVectors(b, a);
    const len = seg.length();
    const h = VICTORY_FIELD_WALL_HEIGHTS[i];
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const angle = Math.atan2(seg.x, seg.z);

    // Matte dark forest-green padded vinyl wall with vertical seam panels
    const panelTex = createOutfieldWallTexture(maxAnisotropy, Math.max(2, Math.round(len / 28)));
    const wallMat = new THREE.MeshStandardMaterial({
      map: panelTex,
      roughness: 0.82,
      metalness: 0.0,
    });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2.6, h, len + 1.4), wallMat);
    wall.position.set(mid.x, h / 2, mid.z);
    wall.rotation.y = angle;
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    // Subtle dark rubber kickboard along bottom edge of outfield padding
    const kick = new THREE.Mesh(
      new THREE.BoxGeometry(2.75, 0.6, len + 1.4),
      new THREE.MeshStandardMaterial({ color: 0x161d1a, roughness: 0.92 }),
    );
    kick.position.set(mid.x, 0.3, mid.z);
    kick.rotation.y = angle;
    group.add(kick);

    // Authentic yellow home-run cap strip
    const cap = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.65, len + 1.7), wallYellowMat);
    cap.position.set(mid.x, h + 0.28, mid.z);
    cap.rotation.y = angle;
    group.add(cap);

    // Protective railing above wall facing outfield lawn berm (top rail + vertical pickets)
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, len + 0.4), railMat);
    topRail.position.set(mid.x, h + 2.65, mid.z);
    topRail.rotation.y = angle;
    group.add(topRail);

    const posts = Math.max(3, Math.round(len / 12));
    for (let p = 0; p <= posts; p++) {
      const tp = p / posts;
      const pp = new THREE.Vector3().lerpVectors(a, b, tp);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.3, 6), railMat);
      post.position.set(pp.x, h + 1.55, pp.z);
      group.add(post);
    }

    // Subtle heritage concrete seam pilaster at wall angle joints
    if (i > 0) {
      const cornerPost = new THREE.Mesh(new THREE.BoxGeometry(3.1, h + 0.8, 3.1), steelGreenMat);
      cornerPost.position.set(a.x, (h + 0.8) / 2, a.z);
      group.add(cornerPost);
    }
  }

  // Official Distance Marker Plaques facing home plate
  VICTORY_FIELD_WALL_LABELS.forEach(({ text, segIndex, t }) => {
    const a = wallPoints[segIndex];
    const b = wallPoints[segIndex + 1];
    const pos = new THREE.Vector3().lerpVectors(a, b, t);
    const h = VICTORY_FIELD_WALL_HEIGHTS[segIndex];
    const signTex = createSignTexture(text, undefined, '#0d2b1e', '#ffffff', '#eab82e', 160, 112);
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 8.0),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.72, metalness: 0.0 }),
    );
    const toHome = new THREE.Vector3(-pos.x, 0, -pos.z).normalize();
    plaque.position.set(pos.x + toHome.x * 1.55, h * 0.62, pos.z + toHome.z * 1.55);
    plaque.lookAt(0, h * 0.62, 0);
    group.add(plaque);
  });

  // Low outfield corner side walls leading along foul territory toward dugouts/seating bowl
  const sideWallMat = new THREE.MeshStandardMaterial({
    map: createOutfieldWallTexture(maxAnisotropy, 6),
    roughness: 0.82,
    metalness: 0.0,
  });
  const sideWalls: [THREE.Vector3, THREE.Vector3][] = [
    // LF side wall flares outside dugout back wall, behind the Home bullpen, then closes to LF pole
    [new THREE.Vector3(-105, 0, -48), new THREE.Vector3(-246, 0, -196)],
    [new THREE.Vector3(-246, 0, -196), new THREE.Vector3(-226.27, 0, -226.27)],
    // RF side wall flares outside dugout back wall, behind the Visitor bullpen, then closes to RF pole
    [new THREE.Vector3(105, 0, -48), new THREE.Vector3(246, 0, -196)],
    [new THREE.Vector3(246, 0, -196), new THREE.Vector3(226.27, 0, -226.27)],
  ];
  sideWalls.forEach(([a, b]) => {
    const seg = new THREE.Vector3().subVectors(b, a);
    const len = seg.length();
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const angle = Math.atan2(seg.x, seg.z);
    const sw = new THREE.Mesh(new THREE.BoxGeometry(2.0, 4.8, len), sideWallMat);
    sw.position.set(mid.x, 2.4, mid.z);
    sw.rotation.y = angle;
    sw.castShadow = true;
    sw.receiveShadow = true;
    group.add(sw);

    // Subtle dark cap along side wall
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.35, len), railMat);
    cap.position.set(mid.x, 4.95, mid.z);
    cap.rotation.y = angle;
    group.add(cap);
  });

  // Bright Yellow Foul Poles (LF & RF) with concrete base collar & perforated wing screen
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0xf4c430,
    roughness: 0.48,
    metalness: 0.28,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0xf4c430,
    roughness: 0.52,
    metalness: 0.18,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
  });
  [
    { x: -226.27, z: -226.27, dir: 1 },
    { x: 226.27, z: -226.27, dir: -1 },
  ].forEach(({ x, z, dir }) => {
    const poleGroup = new THREE.Group();
    poleGroup.position.set(x, 0, z);
    // Grounded base pad collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 1.2, 12), railMat);
    collar.position.y = 0.6;
    poleGroup.add(collar);
    // Tall mast
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 46, 12), poleMat);
    pole.position.y = 23;
    pole.castShadow = true;
    poleGroup.add(pole);
    // Fair-side mesh screen wing
    const wing = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 34), wingMat);
    wing.position.set(dir * 1.4, 26, 1.4);
    wing.rotation.y = dir * (Math.PI / 4);
    poleGroup.add(wing);

    group.add(poleGroup);
  });

  // Authentic Victory Field Foul-Territory Bullpens (LF = Home Indians, RF = Visitors)
  const buildBullpen = (side: -1 | 1) => {
    const bp = new THREE.Group();
    bp.name = side === -1 ? 'Bullpen_Home_LF' : 'Bullpen_Visitor_RF';
    bp.position.set(side * 166, 0, -140);
    bp.rotation.y = side === -1 ? Math.PI / 4 : -Math.PI / 4;

    const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x8a5b2e, roughness: 0.78 });
    const coolerMat = new THREE.MeshStandardMaterial({
      color: side === -1 ? 0xc2410c : 0x1d4ed8,
      roughness: 0.52,
    });

    // Dual bullpen pitching mounds (parallel lanes inside the 14-ft clay apron)
    [-3.2, 3.2].forEach((lx) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 3.8, 0.65, 20), clayMat);
      m.position.set(lx, 0.32, 20);
      m.receiveShadow = true;
      bp.add(m);
      const rub = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.42), whiteMat);
      rub.position.set(lx, 0.68, 20);
      bp.add(rub);
      // Warm-up catcher home plate at far end of lane
      const hp = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 1.25), whiteMat);
      hp.position.set(lx, 0.09, -22);
      bp.add(hp);
    });

    // Field-facing low safety railing separating warm-up pitchers from fair play
    const bpRailX = side * -7.6;
    const bpRailTop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 74), railMat);
    bpRailTop.position.set(bpRailX, 3.2, 0);
    bp.add(bpRailTop);
    for (let pz = -36; pz <= 36; pz += 12) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.2, 6), railMat);
      post.position.set(bpRailX, 1.6, pz);
      bp.add(post);
    }

    // Warming bench along outer wall side
    const benchX = side * 6.4;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 20), benchWoodMat);
    bench.position.set(benchX, 1.4, -4);
    bp.add(bench);
    [-8, 8].forEach((bz) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.3, 0.4), railMat);
      leg.position.set(benchX, 0.65, -4 + bz);
      bp.add(leg);
    });

    // Ball bucket & cooler
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.55, 1.3, 10), whiteMat);
    bucket.position.set(side * 4.6, 0.7, 14);
    bp.add(bucket);
    const cooler = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.85, 2.0, 12), coolerMat);
    cooler.position.set(side * 5.8, 1.0, 11.5);
    bp.add(cooler);

    group.add(bp);
  };
  buildBullpen(-1);
  buildBullpen(1);

  // Rolled-up infield rain tarp resting neatly along the 3B/LF flared corner warning track
  const tarpGroup = new THREE.Group();
  tarpGroup.position.set(-124, 1.6, -78);
  tarpGroup.rotation.y = Math.PI / 4;
  const tarpRoll = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.55, 34, 16),
    new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.78 }),
  );
  tarpRoll.rotation.x = Math.PI / 2;
  tarpRoll.castShadow = true;
  tarpGroup.add(tarpRoll);
  // Signature red end caps & tie straps
  const tarpCapMat = new THREE.MeshStandardMaterial({ color: 0xb51e2e, roughness: 0.7 });
  [-12, 0, 12].forEach((sz) => {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.12, 6, 16), tarpCapMat);
    strap.position.z = sz;
    tarpGroup.add(strap);
  });
  group.add(tarpGroup);

  // Victory Field iconic Evergreen Batter's Eye Grove behind squared-off CF wall
  const evergreenMat1 = new THREE.MeshStandardMaterial({ color: 0x225830, roughness: 0.9 });
  const evergreenMat2 = new THREE.MeshStandardMaterial({ color: 0x2c6b3b, roughness: 0.88 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c402e, roughness: 0.94 });
  for (let i = -36; i <= 36; i += 6.0) {
    const tGroup = new THREE.Group();
    const jitter = ((Math.abs(i * 17) % 10) - 5) * 0.65;
    const hScale = 0.88 + (Math.abs(i * 7) % 5) * 0.08;
    tGroup.position.set(i, 0, -412.5 - jitter);
    tGroup.rotation.y = (i * 0.7) % (Math.PI * 2);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.0, 6, 7), trunkMat);
    trunk.position.y = 3;
    tGroup.add(trunk);

    [
      [11, 8.6, 11],
      [17, 6.8, 10],
      [22.5, 4.6, 8],
    ].forEach(([py, rad, ch], li) => {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(rad * hScale, ch * hScale, 9),
        (li + Math.abs(Math.round(i))) % 2 === 0 ? evergreenMat1 : evergreenMat2,
      );
      cone.position.y = py * hScale;
      cone.castShadow = true;
      tGroup.add(cone);
    });
    group.add(tGroup);
  }

  // Flagpoles behind center field wall (USA, Indiana, Indianapolis Indians)
  const flagConfigs: { x: number; color: number }[] = [
    { x: -16, color: 0x1e3a8a },
    { x: 0, color: 0xb51e2e },
    { x: 16, color: 0x1d4ed8 },
  ];
  const mastMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.55, roughness: 0.42 });
  flagConfigs.forEach(({ x, color }) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 58, 8), mastMat);
    mast.position.set(x, 29, -432);
    group.add(mast);

    const fGeo = new THREE.PlaneGeometry(14, 8.2, 8, 4);
    fGeo.translate(7, 0, 0);
    const flag = new THREE.Mesh(
      fGeo,
      new THREE.MeshStandardMaterial({ color, roughness: 0.78, side: THREE.DoubleSide }),
    );
    flag.position.set(x, 53.5, -432);
    flag.userData.baseX = x;
    flags.push(flag);
    group.add(flag);
  });

  // Home Plate Backstop (curved brick knee wall + dark green padding + structural steel posts + net)
  const backstopGroup = new THREE.Group();
  const bsPts: THREE.Vector3[] = [];
  for (let i = -8; i <= 8; i++) {
    const a = (i / 8) * (Math.PI * 0.42);
    bsPts.push(new THREE.Vector3(Math.sin(a) * 52, 0, Math.cos(a) * 32 + 12));
  }
  const netMat = new THREE.MeshBasicMaterial({
    color: 0x1f2937,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    wireframe: true,
  });
  const padBackMat = new THREE.MeshStandardMaterial({
    map: createOutfieldWallTexture(maxAnisotropy, 3),
    roughness: 0.85,
    metalness: 0.0,
  });

  for (let i = 0; i < bsPts.length - 1; i++) {
    const a = bsPts[i];
    const b = bsPts[i + 1];
    const seg = new THREE.Vector3().subVectors(b, a);
    const len = seg.length();
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const rotY = Math.atan2(seg.x, seg.z);

    // Exterior brick wall backing
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.6, len + 0.4), brickMat);
    wall.position.set(mid.x, 1.8, mid.z);
    wall.rotation.y = rotY;
    wall.receiveShadow = true;
    wall.castShadow = true;
    backstopGroup.add(wall);

    // Field-facing dark green padded panels
    const toHome = new THREE.Vector3(-mid.x, 0, -mid.z).normalize();
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.4, len + 0.2), padBackMat);
    pad.position.set(mid.x + toHome.x * 1.0, 1.7, mid.z + toHome.z * 1.0);
    pad.rotation.y = rotY;
    backstopGroup.add(pad);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, len + 0.5), limestoneMat);
    cap.position.set(mid.x, 3.75, mid.z);
    cap.rotation.y = rotY;
    backstopGroup.add(cap);

    // Slim support posts every 4 segments
    if (i % 4 === 0) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 26, 8), railMat);
      post.position.set(a.x, 13, a.z);
      backstopGroup.add(post);
    }

    // Tall protective backstop net
    const net = new THREE.Mesh(new THREE.PlaneGeometry(len + 0.4, 24, 2, 4), netMat);
    net.position.set(mid.x, 16, mid.z);
    net.rotation.y = rotY + Math.PI / 2;
    backstopGroup.add(net);
  }

  // Behind-the-plate Victory Field Indians heritage banner
  const hpSignTex = createSignTexture(
    "INDY'S ORIGINAL HOME TEAM",
    'EST. 1902 • 12 CHAMPIONSHIPS • VICTORY FIELD',
    '#14284b',
    '#f3efe6',
    '#d4a34b',
    512,
    96,
  );
  const hpBanner = new THREE.Mesh(
    new THREE.BoxGeometry(28, 3.1, 0.35),
    new THREE.MeshStandardMaterial({ map: hpSignTex, roughness: 0.72 }),
  );
  hpBanner.position.set(0, 1.85, 42.5);
  backstopGroup.add(hpBanner);
  group.add(backstopGroup);

  // Build Detailed Sunken Dugouts (3B = Home Indians, 1B = Visitors)
  // Accurately aligned at (side * 76, 0, -34) — ~48 to 108 ft from home plate!
  const buildDugout = (
    side: -1 | 1,
    title: string,
    subtitle: string,
    accentHex: string,
    tagType: 'dugout3b' | 'dugout1b',
  ) => {
    const dg = new THREE.Group();
    dg.position.set(side * 76, 0, -34);
    dg.rotation.y = side === -1 ? Math.PI / 4 : -Math.PI / 4;

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xbcb7aa, roughness: 0.88 });
    const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.78 });
    const coolerMat = new THREE.MeshStandardMaterial({
      color: side === -1 ? 0xd9480f : 0x1d4ed8,
      roughness: 0.54,
    });

    // Recessed floor slab with crisp curb
    const floor = new THREE.Mesh(new THREE.BoxGeometry(14, 0.5, 60), concreteMat);
    floor.position.set(side * 4, 0.06, 0);
    floor.receiveShadow = true;
    dg.add(floor);

    // Front step-down concrete lip facing the field
    const lip = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.65, 60), concreteMat);
    lip.position.set(side * -2.6, 0.35, 0);
    lip.receiveShadow = true;
    dg.add(lip);

    // Brick back wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.5, 9.2, 60), brickMat);
    backWall.position.set(side * 10.5, 4.5, 0);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    dg.add(backWall);

    // Brick wing walls
    [-29.5, 29.5].forEach((sz) => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(14, 8.8, 1.5), brickMat);
      sw.position.set(side * 4, 4.3, sz);
      sw.castShadow = true;
      dg.add(sw);
    });

    // Dugout flat roof (Rowdie stands & dances squarely on Home 3B roof!)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(15.2, 1.2, 61.4), steelGreenMat);
    roof.position.set(side * 4.2, 9.0, 0);
    roof.castShadow = true;
    roof.receiveShadow = true;
    dg.add(roof);

    // Roof fascia facing field with team sign
    const signTex = createSignTexture(title, subtitle, '#153e2d', '#ffffff', accentHex, 512, 96);
    const fascia = new THREE.Mesh(
      new THREE.PlaneGeometry(54, 4.2),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.68 }),
    );
    fascia.position.set(side * -3.55, 8.2, 0);
    fascia.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
    dg.add(fascia);

    // Support columns along open dugout front
    [-20, -6.5, 6.5, 20].forEach((cz) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 8.6, 10), steelGreenMat);
      col.position.set(side * -2.2, 4.3, cz);
      col.castShadow = true;
      dg.add(col);
    });

    // Safety top rail + low protective railing posts along dugout lip
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.25, 58), wallYellowMat);
    topRail.position.set(side * -2.8, 2.9, 0);
    dg.add(topRail);
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 58), railMat);
    midRail.position.set(side * -2.8, 1.75, 0);
    dg.add(midRail);

    // Interior bench + backrest + helmet shelf
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.52, 50), benchWoodMat);
    bench.position.set(side * 7.8, 1.8, 0);
    dg.add(bench);
    const benchBack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.0, 50), benchWoodMat);
    benchBack.position.set(side * 9.2, 2.9, 0);
    dg.add(benchBack);
    const helmetShelf = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 28), steelGreenMat);
    helmetShelf.position.set(side * 9.2, 6.2, 0);
    dg.add(helmetShelf);

    // Bat rack with hardwood baseball bats
    const batMat = new THREE.MeshStandardMaterial({ color: 0xc89b60, roughness: 0.52 });
    for (let b = -10; b <= 10; b += 2.2) {
      const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.08, 3.1, 8), batMat);
      bat.position.set(side * 8.9, 3.1, b);
      bat.rotation.z = side * -0.18;
      dg.add(bat);
    }

    // Hydration cooler
    const cooler = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.05, 2.4, 14), coolerMat);
    cooler.position.set(side * 6.5, 2.1, 21);
    dg.add(cooler);
    const coolerLid = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.3, 14), whiteMat);
    coolerLid.position.set(side * 6.5, 3.4, 21);
    dg.add(coolerLid);

    // Invisible click hitbox
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(16, 10, 62),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitBox.position.set(side * 4, 4.5, 0);
    dg.add(hitBox);
    interactiveTargets.push({ mesh: hitBox, type: tagType, name: title });

    group.add(dg);
  };

  buildDugout(-1, 'INDIANAPOLIS INDIANS', 'HOME DUGOUT • THIRD BASE', '#b51e2e', 'dugout3b');
  buildDugout(1, 'VISITING CLUBHOUSE', 'VISITOR DUGOUT • FIRST BASE', '#d4a34b', 'dugout1b');

  // Playing field click target
  const fieldHit = new THREE.Mesh(
    new THREE.PlaneGeometry(360, 360),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  fieldHit.rotation.x = -Math.PI / 2;
  fieldHit.position.set(0, 0.25, -165);
  group.add(fieldHit);
  interactiveTargets.push({ mesh: fieldHit, type: 'field', name: 'Victory Field Diamond' });

  // Toggleable 3D Dimensions Overlay (dashed gold sightlines + raised callout boards)
  const dimensionsGroup = new THREE.Group();
  dimensionsGroup.name = 'VictoryField_DimensionsOverlay';
  dimensionsGroup.visible = false;

  const dimTargets: { label: string; x: number; z: number; h: number }[] = [
    { label: 'LF 320 ft', x: -226.27, z: -226.27, h: 12 },
    { label: 'LC 418 ft', x: -129.17, z: -397.54, h: 10.5 },
    { label: 'CF 402 ft', x: 0, z: -402.5, h: 9.5 },
    { label: 'RC 362 ft', x: 135.6, z: -335.65, h: 8.75 },
    { label: 'RF 320 ft', x: 226.27, z: -226.27, h: 8.5 },
  ];

  const rayLineMat = new THREE.LineDashedMaterial({
    color: 0xf4c430,
    dashSize: 12,
    gapSize: 8,
    transparent: true,
    opacity: 0.9,
  });

  const makeDimSprite = (text: string): THREE.Sprite => {
    const cw = 256;
    const ch = 76;
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d')!;
    // Deep navy card with red heritage bottom bar
    ctx.fillStyle = 'rgba(13, 25, 42, 0.94)';
    ctx.beginPath();
    ctx.roundRect(4, 4, cw - 8, ch - 8, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 196, 48, 0.72)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#b51e2e';
    ctx.fillRect(14, ch - 13, cw - 28, 6);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px "Barlow Condensed", "Arial Narrow", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cw / 2, ch / 2 - 4);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(42, 12.5, 1);
    sp.renderOrder = 20;
    return sp;
  };

  dimTargets.forEach(({ label, x, z, h }) => {
    const pts = [new THREE.Vector3(0, 0.75, 0), new THREE.Vector3(x, 0.75, z)];
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(g, rayLineMat);
    line.computeLineDistances();
    dimensionsGroup.add(line);

    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 18, 6),
      wallYellowMat,
    );
    post.position.set(x, h + 9, z);
    dimensionsGroup.add(post);

    const sprite = makeDimSprite(label);
    sprite.position.set(x, h + 24, z);
    dimensionsGroup.add(sprite);
  });

  group.add(dimensionsGroup);

  // Home Run Derby Outfield Bonus Target Rings (visible only in Derby mode)
  const derbyTargetsGroup = new THREE.Group();
  derbyTargetsGroup.name = 'VictoryField_DerbyTargets';
  derbyTargetsGroup.visible = false;

  const targetCoords: [number, number][] = [
    [-125, -270],
    [0, -320],
    [125, -270],
  ];
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: 0xeab82e,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: 0xb51e2e,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  targetCoords.forEach(([tx, tz]) => {
    const outer = new THREE.Mesh(new THREE.RingGeometry(19, 24, 32), outerRingMat);
    outer.rotation.x = -Math.PI / 2;
    outer.position.set(tx, 0.28, tz);
    derbyTargetsGroup.add(outer);

    const mid = new THREE.Mesh(new THREE.RingGeometry(9, 13.5, 32), innerRingMat);
    mid.rotation.x = -Math.PI / 2;
    mid.position.set(tx, 0.3, tz);
    derbyTargetsGroup.add(mid);

    const bull = new THREE.Mesh(new THREE.CircleGeometry(5.5, 24), outerRingMat);
    bull.rotation.x = -Math.PI / 2;
    bull.position.set(tx, 0.32, tz);
    derbyTargetsGroup.add(bull);
  });

  group.add(derbyTargetsGroup);

  return {
    group,
    flags,
    interactiveTargets,
    wallPoints,
    fieldMaterial: fieldMat,
    ballShadow,
    dimensionsGroup,
    derbyTargetsGroup,
    fieldSurface: fieldMesh,
    fieldBounds: fieldTex.bounds,
  };
}
