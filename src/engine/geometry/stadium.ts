import * as THREE from 'three';
import {
  createBrickBundle,
  createConcreteTexture,
  createDynamicScoreboard,
  createLimestoneTexture,
  createRadialGlowTexture,
  createSignTexture,
} from '../textures';

export interface SeatSlot {
  x: number;
  y: number;
  z: number;
  rotY: number;
  isLawn: boolean;
  angle: number;
}

export interface StadiumBuildResult {
  group: THREE.Group;
  seatSlots: SeatSlot[];
  scoreboard: ReturnType<typeof createDynamicScoreboard>;
  floodlightHeads: THREE.MeshStandardMaterial[];
  floodlightCones: THREE.Mesh[];
  ribbonMeshes: THREE.Mesh[];
  windowMats: THREE.MeshStandardMaterial[];
  /** The live video board, so the true-scale park can move it onto its board spot. */
  scoreboardGroup: THREE.Group;
  /** The board's lettered crown sign, hidden on the true-scale board. */
  scoreboardCrown: THREE.Mesh;
}

export function buildStadiumBowl(maxAnisotropy: number): StadiumBuildResult {
  const group = new THREE.Group();
  group.name = 'VictoryField_Bowl';
  const seatSlots: SeatSlot[] = [];
  const floodlightHeads: THREE.MeshStandardMaterial[] = [];
  const floodlightCones: THREE.Mesh[] = [];
  const ribbonMeshes: THREE.Mesh[] = [];
  const windowMats: THREE.MeshStandardMaterial[] = [];

  const brickBundle = createBrickBundle(maxAnisotropy, 12, 2);
  const concreteTex = createConcreteTexture(maxAnisotropy, 14, 14);
  const limeTex = createLimestoneTexture(maxAnisotropy, 6, 1);

  const brickMat = new THREE.MeshStandardMaterial({
    map: brickBundle.map,
    normalMap: brickBundle.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: brickBundle.roughnessMap,
    roughness: 0.88,
    metalness: 0.02,
  });
  const limestoneMat = new THREE.MeshStandardMaterial({ map: limeTex, roughness: 0.72, metalness: 0.03 });
  const concreteMat = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.86 });
  const steelGreenMat = new THREE.MeshStandardMaterial({
    color: 0x164030,
    roughness: 0.64,
    metalness: 0.22,
  });
  const roofGreenMat = new THREE.MeshStandardMaterial({
    color: 0x133527,
    roughness: 0.74,
    metalness: 0.14,
  });
  const seatGreenMat = new THREE.MeshStandardMaterial({ color: 0x1f563f, roughness: 0.82, metalness: 0.02 });
  const aisleMat = new THREE.MeshStandardMaterial({ color: 0xc99f4f, roughness: 0.84 });
  const archDarkMat = new THREE.MeshStandardMaterial({ color: 0x131a22, roughness: 0.92 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xd4a34b, roughness: 0.45, metalness: 0.35 });

  // Focus center for radial seating arc (centered behind mound)
  const arcCenterZ = -32;
  // Angle convention: 0 = straight behind home plate (+Z direction), negative = 3B/LF side (-X), positive = 1B/RF side (+X)
  const startAngle = -Math.PI * 0.56;
  const endAngle = Math.PI * 0.56;
  const segments = 34;

  // Lower seating bowl concrete risers (16 tiers) + Instanced green seats
  const seatPositions: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  const lowerRows = 14;
  const lowerStartR = 84;
  const rowDepth = 3.2;
  const rowRise = 1.05;

  for (let r = 0; r < lowerRows; r++) {
    const rad = lowerStartR + r * rowDepth;
    const yBase = 1.2 + r * rowRise;
    for (let s = 0; s < segments; s++) {
      const a0 = startAngle + (s / segments) * (endAngle - startAngle);
      const a1 = startAngle + ((s + 1) / segments) * (endAngle - startAngle);
      const aMid = (a0 + a1) / 2;
      const segW = 2 * rad * Math.sin((a1 - a0) / 2) + 0.35;

      const rx = Math.sin(aMid) * rad;
      const rz = arcCenterZ + Math.cos(aMid) * rad * 0.92;

      const riser = new THREE.Mesh(new THREE.BoxGeometry(segW, rowRise + 1.0, rowDepth + 0.4), concreteMat);
      riser.position.set(rx, yBase, rz);
      riser.rotation.y = aMid;
      riser.receiveShadow = true;
      group.add(riser);

      // Aisle stripes every 4 segments
      const isAisle = s % 5 === 0;
      if (isAisle && r === lowerRows - 1) {
        const ax = Math.sin(aMid) * (lowerStartR + lowerRows * rowDepth * 0.48);
        const az = arcCenterZ + Math.cos(aMid) * (lowerStartR + lowerRows * rowDepth * 0.48) * 0.92;
        const aisleStrip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, lowerRows * rowDepth), aisleMat);
        aisleStrip.position.set(ax, 1.2 + (lowerRows * rowRise) / 2 + 0.5, az);
        aisleStrip.rotation.y = aMid;
        aisleStrip.rotation.x = Math.atan2(lowerRows * rowRise, lowerRows * rowDepth);
        group.add(aisleStrip);
      }

      if (!isAisle) {
        const seatsInSeg = Math.max(3, Math.floor(segW / 2.8));
        for (let k = 0; k < seatsInSeg; k++) {
          const frac = (k + 0.5) / seatsInSeg - 0.5;
          const localA = aMid + frac * (a1 - a0) * 0.9;
          const sx = Math.sin(localA) * rad;
          const sz = arcCenterZ + Math.cos(localA) * rad * 0.92;
          dummy.position.set(sx, yBase + rowRise * 0.65, sz);
          dummy.rotation.set(0, localA + Math.PI, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          seatPositions.push(dummy.matrix.clone());

          // Sample crowd spectator slots (~78% attendance for lively game!)
          if ((r * 31 + s * 17 + k * 7) % 10 < 8) {
            seatSlots.push({
              x: sx,
              y: yBase + rowRise * 0.72,
              z: sz,
              rotY: localA + Math.PI,
              isLawn: false,
              angle: localA,
            });
          }
        }
      }
    }
  }

  // Lower bowl open concourse walkway (360° sightline terrace!)
  const concourseR = lowerStartR + lowerRows * rowDepth + 14;
  for (let s = 0; s < segments; s++) {
    const a0 = startAngle + (s / segments) * (endAngle - startAngle);
    const a1 = startAngle + ((s + 1) / segments) * (endAngle - startAngle);
    const aMid = (a0 + a1) / 2;
    const segW = 2 * concourseR * Math.sin((a1 - a0) / 2) + 1.4;
    const cx = Math.sin(aMid) * concourseR;
    const cz = arcCenterZ + Math.cos(aMid) * concourseR * 0.92;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(segW, 1.8, 34), concreteMat);
    slab.position.set(cx, 15.2, cz);
    slab.rotation.y = aMid;
    slab.receiveShadow = true;
    group.add(slab);

    // Exterior Victory Field red brick facade wall & cream limestone base plinth wrapping bowl
    const extR = concourseR + 18;
    const ex = Math.sin(aMid) * extR;
    const ez = arcCenterZ + Math.cos(aMid) * extR * 0.92;
    const extSegW = 2 * extR * Math.sin((a1 - a0) / 2) + 1.6;

    // Cream limestone foundation plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(extSegW + 0.4, 3.6, 3.8), limestoneMat);
    plinth.position.set(ex, 1.8, ez);
    plinth.rotation.y = aMid;
    group.add(plinth);

    const extWall = new THREE.Mesh(new THREE.BoxGeometry(extSegW, 21, 3.2), brickMat);
    extWall.position.set(ex, 14.0, ez);
    extWall.rotation.y = aMid;
    extWall.castShadow = true;
    extWall.receiveShadow = true;
    group.add(extWall);

    // True rounded arched colonnade opening framing the open concourse facade
    const archW = Math.max(4.5, extSegW * 0.54);
    const archR = archW / 2;
    const archShape = new THREE.Shape();
    archShape.moveTo(-archR, -6.2);
    archShape.lineTo(archR, -6.2);
    archShape.lineTo(archR, 2.2);
    archShape.absarc(0, 2.2, archR, 0, Math.PI, false);
    archShape.closePath();
    const archOpening = new THREE.Mesh(
      new THREE.ExtrudeGeometry(archShape, { depth: 0.7, bevelEnabled: false, curveSegments: 10 }),
      archDarkMat,
    );
    archOpening.position.set(
      ex + Math.sin(aMid) * 1.25,
      10.4,
      ez + Math.cos(aMid) * 1.25,
    );
    archOpening.rotation.y = aMid;
    group.add(archOpening);

    // Cream limestone keystone & arch header trim
    const archHeader = new THREE.Mesh(new THREE.BoxGeometry(archW + 1.8, 1.35, 1.05), limestoneMat);
    archHeader.position.set(
      ex + Math.sin(aMid) * 1.5,
      18.6,
      ez + Math.cos(aMid) * 1.5,
    );
    archHeader.rotation.y = aMid;
    group.add(archHeader);

    const keystone = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 1.25), limestoneMat);
    keystone.position.set(
      ex + Math.sin(aMid) * 1.58,
      12.6 + archR,
      ez + Math.cos(aMid) * 1.58,
    );
    keystone.rotation.y = aMid;
    group.add(keystone);

    // Cream limestone cornice trim
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(extSegW + 0.6, 1.6, 4.0), limestoneMat);
    cornice.position.set(ex, 24.8, ez);
    cornice.rotation.y = aMid;
    group.add(cornice);

    // Vertical structural brick pilasters & green steel upper roof columns
    if (s % 2 === 0) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(4.2, 42, 4.4), brickMat);
      pier.position.set(ex, 21, ez);
      pier.rotation.y = aMid;
      pier.castShadow = true;
      group.add(pier);

      const pierCap = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.5, 5.2), limestoneMat);
      pierCap.position.set(ex, 42.6, ez);
      pierCap.rotation.y = aMid;
      group.add(pierCap);

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 46, 10), steelGreenMat);
      col.position.set(cx, 38, cz);
      col.castShadow = true;
      group.add(col);
    }
  }

  // LED Ribbon Fascia Board separating Lower Bowl & Suite/Upper Level
  const ribbonTex = createSignTexture(
    "INDY'S ORIGINAL HOME TEAM  ★  EST. 1902  ★  12 CHAMPIONSHIPS  ★  VICTORY FIELD  ★  ",
    undefined,
    '#14284b',
    '#f3efe6',
    '#d4a34b',
    1024,
    64,
  );
  ribbonTex.wrapS = THREE.RepeatWrapping;
  const ribbonMat = new THREE.MeshStandardMaterial({
    map: ribbonTex,
    emissive: 0x0f203c,
    emissiveMap: ribbonTex,
    emissiveIntensity: 0.28,
    roughness: 0.72,
  });

  const suiteR = concourseR - 4;
  const suiteSegs = 22;
  const sStart = -Math.PI * 0.44;
  const sEnd = Math.PI * 0.44;

  const glassSuiteMat = new THREE.MeshStandardMaterial({
    color: 0x243b53,
    emissive: 0xe6b870,
    emissiveIntensity: 0.08,
    roughness: 0.58,
    metalness: 0.16,
  });
  windowMats.push(glassSuiteMat);

  for (let s = 0; s < suiteSegs; s++) {
    const a0 = sStart + (s / suiteSegs) * (sEnd - sStart);
    const a1 = sStart + ((s + 1) / suiteSegs) * (sEnd - sStart);
    const aMid = (a0 + a1) / 2;
    const segW = 2 * suiteR * Math.sin((a1 - a0) / 2) + 0.9;
    const sx = Math.sin(aMid) * suiteR;
    const sz = arcCenterZ + Math.cos(aMid) * suiteR * 0.92;

    // Suite deck slab
    const sDeck = new THREE.Mesh(new THREE.BoxGeometry(segW, 1.4, 24), concreteMat);
    sDeck.position.set(sx, 27.5, sz);
    sDeck.rotation.y = aMid;
    group.add(sDeck);

    // Elements Financial Club & Luxury Suite glass boxes (28 suites feeling)
    const suiteBox = new THREE.Mesh(new THREE.BoxGeometry(segW - 0.8, 9.5, 16), glassSuiteMat);
    suiteBox.position.set(sx + Math.sin(aMid) * 3, 33, sz + Math.cos(aMid) * 3);
    suiteBox.rotation.y = aMid;
    group.add(suiteBox);

    // Steel window mullions
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(1.1, 10.2, 16.5), steelGreenMat);
    mullion.position.set(
      Math.sin(a0) * (suiteR + 3),
      33,
      arcCenterZ + Math.cos(a0) * (suiteR + 3) * 0.92,
    );
    mullion.rotation.y = a0;
    group.add(mullion);

    // Ribbon board strip facing field
    const rib = new THREE.Mesh(new THREE.PlaneGeometry(segW, 3.2), ribbonMat);
    rib.position.set(sx - Math.sin(aMid) * 10.5, 27.8, sz - Math.cos(aMid) * 10.5);
    rib.rotation.y = aMid + Math.PI;
    ribbonMeshes.push(rib);
    group.add(rib);

    // Upper Deck Seating Rows above the suites
    const upperRows = 8;
    for (let ur = 0; ur < upperRows; ur++) {
      const urad = suiteR - 4 + ur * 3.1;
      const uy = 39.2 + ur * 1.45;
      const ux = Math.sin(aMid) * urad;
      const uz = arcCenterZ + Math.cos(aMid) * urad * 0.92;
      const uW = 2 * urad * Math.sin((a1 - a0) / 2) + 0.5;
      const uRiser = new THREE.Mesh(new THREE.BoxGeometry(uW, 1.5, 3.4), concreteMat);
      uRiser.position.set(ux, uy, uz);
      uRiser.rotation.y = aMid;
      uRiser.receiveShadow = true;
      group.add(uRiser);

      const uSeats = Math.max(3, Math.floor(uW / 3.2));
      for (let k = 0; k < uSeats; k++) {
        const frac = (k + 0.5) / uSeats - 0.5;
        const la = aMid + frac * (a1 - a0) * 0.88;
        const psx = Math.sin(la) * urad;
        const psz = arcCenterZ + Math.cos(la) * urad * 0.92;
        dummy.position.set(psx, uy + 0.95, psz);
        dummy.rotation.set(0, la + Math.PI, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        seatPositions.push(dummy.matrix.clone());

        if ((ur * 13 + s * 29 + k * 3) % 10 < 7) {
          seatSlots.push({
            x: psx,
            y: uy + 1.05,
            z: psz,
            rotY: la + Math.PI,
            isLawn: false,
            angle: la,
          });
        }
      }
    }

    // Iconic cantilevered Victory Field dark green steel roof canopy
    const roofR = suiteR + 4;
    const rx = Math.sin(aMid) * roofR;
    const rz = arcCenterZ + Math.cos(aMid) * roofR * 0.92;
    const roofPanel = new THREE.Mesh(new THREE.BoxGeometry(segW + 1.2, 2.2, 34), roofGreenMat);
    roofPanel.position.set(rx, 57, rz);
    roofPanel.rotation.y = aMid;
    roofPanel.rotation.x = -0.14;
    roofPanel.castShadow = true;
    group.add(roofPanel);

    // Front steel truss fascia on canopy + subtle gold accent trim strip
    const truss = new THREE.Mesh(new THREE.BoxGeometry(segW + 1.2, 3.0, 1.5), steelGreenMat);
    truss.position.set(rx - Math.sin(aMid) * 16.5, 59.5, rz - Math.cos(aMid) * 16.5);
    truss.rotation.y = aMid;
    group.add(truss);

    // Standing-seam rib rafter across each canopy bay
    const roofRib = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.9, 35), steelGreenMat);
    roofRib.position.set(rx, 58.2, rz);
    roofRib.rotation.y = aMid;
    roofRib.rotation.x = -0.14;
    group.add(roofRib);
  }

  // Commit all instanced dark green stadium seats in ONE draw call
  const seatGeo = new THREE.BoxGeometry(1.75, 1.25, 1.35);
  const instancedSeats = new THREE.InstancedMesh(seatGeo, seatGreenMat, seatPositions.length);
  seatPositions.forEach((m, i) => instancedSeats.setMatrixAt(i, m));
  instancedSeats.instanceMatrix.needsUpdate = true;
  instancedSeats.computeBoundingSphere();
  instancedSeats.receiveShadow = true;
  group.add(instancedSeats);

  // Press Box perched prominently behind home plate top edge
  const pressBox = new THREE.Mesh(new THREE.BoxGeometry(58, 8.5, 12), brickMat);
  pressBox.position.set(0, 52.5, arcCenterZ + (suiteR + 18) * 0.92);
  group.add(pressBox);
  const pressGlass = new THREE.Mesh(new THREE.BoxGeometry(52, 5.2, 1.2), glassSuiteMat);
  pressGlass.position.set(0, 53.0, arcCenterZ + (suiteR + 18) * 0.92 - 6.2);
  group.add(pressGlass);

  // Main Home Plate Rotunda Entry Sign (facing exterior Maryland St)
  const mainSignTex = createSignTexture(
    'VICTORY FIELD',
    "INDY'S ORIGINAL HOME TEAM • EST. 1902",
    '#14284b',
    '#f3efe6',
    '#d4a34b',
    1024,
    256,
  );
  const extSign = new THREE.Mesh(
    new THREE.BoxGeometry(66, 15, 2.2),
    new THREE.MeshStandardMaterial({ map: mainSignTex, roughness: 0.42 }),
  );
  extSign.position.set(0, 31, arcCenterZ + (concourseR + 21) * 0.92);
  group.add(extSign);

  // Entry Plaza radial concrete apron behind home plate (501 W. Maryland St.)
  const rotZ = arcCenterZ + (concourseR + 24) * 0.92;
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(148, 32, 0, Math.PI), concreteMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, 0.1, rotZ - 16);
  plaza.receiveShadow = true;
  group.add(plaza);

  // Iconic Victory Field Home Plate Entry Rotunda Pavilion & Green Standing-Seam Cupola
  const rotunda = new THREE.Group();
  rotunda.position.set(0, 0, rotZ + 12);
  const rotBase = new THREE.Mesh(new THREE.CylinderGeometry(28, 30, 6, 16), limestoneMat);
  rotBase.position.y = 3;
  rotunda.add(rotBase);
  const rotBody = new THREE.Mesh(new THREE.CylinderGeometry(25, 26, 22, 16), brickMat);
  rotBody.position.y = 17;
  rotBody.castShadow = true;
  rotunda.add(rotBody);
  const rotGlassBand = new THREE.Mesh(new THREE.CylinderGeometry(25.4, 25.4, 8, 16), glassSuiteMat);
  rotGlassBand.position.y = 20;
  rotunda.add(rotGlassBand);
  const rotCornice = new THREE.Mesh(new THREE.CylinderGeometry(28.5, 26.5, 2.5, 16), limestoneMat);
  rotCornice.position.y = 29;
  rotunda.add(rotCornice);
  const rotRoof = new THREE.Mesh(new THREE.ConeGeometry(29.5, 14, 16), roofGreenMat);
  rotRoof.position.y = 37;
  rotunda.add(rotRoof);
  const rotCupola = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.2, 6, 12), steelGreenMat);
  rotCupola.position.y = 46;
  rotunda.add(rotCupola);
  const rotSpire = new THREE.Mesh(new THREE.ConeGeometry(6.6, 5.5, 12), goldTrimMat);
  rotSpire.position.y = 51.5;
  rotunda.add(rotSpire);
  // Standing-seam radial ribs on the dark-green entry rotunda roof
  for (let ri = 0; ri < 8; ri++) {
    const a = (ri / 8) * Math.PI * 2;
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.65, 18.5, 0.9), steelGreenMat);
    seam.position.set(Math.sin(a) * 14.5, 37, Math.cos(a) * 14.5);
    seam.rotation.y = a;
    seam.rotation.x = -1.04;
    rotunda.add(seam);
  }
  group.add(rotunda);

  // Flanking Ticket Windows / Outfield Corner Brick Gatehouses (LF & RF entry pavilions)
  [
    [-255, -205, -0.78],
    [255, -205, 0.78],
  ].forEach(([gx, gz, rot]) => {
    const gh = new THREE.Group();
    gh.position.set(gx, 0, gz);
    gh.rotation.y = rot;
    const base = new THREE.Mesh(new THREE.BoxGeometry(26, 18, 18), brickMat);
    base.position.y = 9;
    base.castShadow = true;
    gh.add(base);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(28, 2.2, 20), limestoneMat);
    trim.position.y = 18.8;
    gh.add(trim);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(18, 11, 4), roofGreenMat);
    roof.position.y = 25;
    roof.rotation.y = Math.PI / 4;
    gh.add(roof);
    group.add(gh);
  });

  // Outfield Lawn Berm (grassy seating slope wrapping LF, LCF, RF!)
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x3b843e, roughness: 0.92 });
  const lawnSegments: [THREE.Vector3, THREE.Vector3][] = [
    [new THREE.Vector3(-232, 0, -242), new THREE.Vector3(-190, 0, -342)],
    [new THREE.Vector3(-190, 0, -342), new THREE.Vector3(-126, 0, -412)],
    [new THREE.Vector3(-126, 0, -412), new THREE.Vector3(-54, 0, -416)],
    [new THREE.Vector3(54, 0, -416), new THREE.Vector3(144, 0, -350)],
    [new THREE.Vector3(144, 0, -350), new THREE.Vector3(236, 0, -242)],
  ];
  lawnSegments.forEach(([a, b], sIdx) => {
    const seg = new THREE.Vector3().subVectors(b, a);
    const len = seg.length();
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const away = new THREE.Vector3(mid.x, 0, mid.z).normalize();
    const rotY = Math.atan2(seg.x, seg.z);

    const berm = new THREE.Mesh(new THREE.BoxGeometry(52, 18, len + 12), lawnMat);
    berm.position.set(mid.x + away.x * 24, 2.5, mid.z + away.z * 24);
    berm.rotation.y = rotY;
    berm.rotation.z = mid.x > 0 ? 0.34 : -0.34;
    berm.receiveShadow = true;
    group.add(berm);

    // Walkway railing along crest of lawn berm
    const crest = new THREE.Mesh(new THREE.BoxGeometry(10, 1.5, len + 10), concreteMat);
    crest.position.set(mid.x + away.x * 48, 12.2, mid.z + away.z * 48);
    crest.rotation.y = rotY;
    group.add(crest);

    // Populate relaxed lawn berm fans
    for (let k = 0; k < 22; k++) {
      const t = (k + 0.5) / 22;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      const depth = 6 + ((k * 13 + sIdx * 7) % 28);
      const lx = p.x + away.x * depth;
      const lz = p.z + away.z * depth;
      const ly = 5.0 + depth * 0.24;
      seatSlots.push({
        x: lx,
        y: ly,
        z: lz,
        rotY: Math.atan2(-lx, -lz),
        isLawn: true,
        angle: Math.atan2(lx, lz - arcCenterZ),
      });
    }
  });

  // World War II Heritage Memorial / Flag Plaza on Right-Field Berm Crest
  const memGroup = new THREE.Group();
  memGroup.position.set(178, 12.6, -342);
  memGroup.rotation.y = -0.68;
  const memPlinth = new THREE.Mesh(new THREE.BoxGeometry(24, 1.4, 10), limestoneMat);
  memGroup.add(memPlinth);
  const memWall = new THREE.Mesh(new THREE.BoxGeometry(18, 7.2, 2.2), brickMat);
  memWall.position.y = 4.2;
  memGroup.add(memWall);
  const memPlaqueTex = createSignTexture('VICTORY FIELD', 'HONORING WWII VETERANS', '#164030', '#fef3c7', '#d4a34b', 256, 96);
  const memPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 5.2),
    new THREE.MeshStandardMaterial({ map: memPlaqueTex, roughness: 0.65 }),
  );
  memPlaque.position.set(0, 4.4, 1.25);
  memGroup.add(memPlaque);
  group.add(memGroup);

  // Authentic Left-Center Field Video Scoreboard Tower (per real Victory Field layout!)
  const scoreboard = createDynamicScoreboard();
  const sbGroup = new THREE.Group();
  sbGroup.position.set(-112, 0, -396);
  sbGroup.rotation.y = 0.36;

  // Red brick monumental base + flanking architectural pilasters & limestone caps
  const sbBase = new THREE.Mesh(new THREE.BoxGeometry(104, 26, 14), brickMat);
  sbBase.position.y = 13;
  sbBase.castShadow = true;
  sbGroup.add(sbBase);
  [-54, 54].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(8, 84, 16), brickMat);
    pil.position.set(px, 42, 0);
    sbGroup.add(pil);
    const pCap = new THREE.Mesh(new THREE.BoxGeometry(10, 3.2, 18), limestoneMat);
    pCap.position.set(px, 85.2, 0);
    sbGroup.add(pCap);
  });

  // Dark green structural frame housing LED screen
  const sbFrame = new THREE.Mesh(new THREE.BoxGeometry(106, 56, 11), steelGreenMat);
  sbFrame.position.y = 53;
  sbFrame.castShadow = true;
  sbGroup.add(sbFrame);

  // Active updating HD video board canvas screen (soft, crisp, glare-free)
  const screenMat = new THREE.MeshStandardMaterial({
    map: scoreboard.texture,
    emissive: 0xffffff,
    emissiveMap: scoreboard.texture,
    emissiveIntensity: 0.24,
    roughness: 0.72,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(98, 49), screenMat);
  screen.position.set(0, 53, 5.75);
  sbGroup.add(screen);

  // Crown header sign & flanking PA speaker clusters (Wrought Iron Blue & Gold)
  const sbCrownTex = createSignTexture("INDY'S ORIGINAL • 1902", undefined, '#14284b', '#d4a34b', '#6ba4d9', 512, 96);
  const sbCrown = new THREE.Mesh(
    new THREE.BoxGeometry(78, 12, 6),
    new THREE.MeshStandardMaterial({ map: sbCrownTex, emissive: 0x1a2c4a, emissiveIntensity: 0.35 }),
  );
  sbCrown.position.y = 87;
  sbGroup.add(sbCrown);
  [-44, 44].forEach((sx) => {
    const spk = new THREE.Mesh(new THREE.BoxGeometry(10, 9, 8), archDarkMat);
    spk.position.set(sx, 86, 1);
    sbGroup.add(spk);
  });
  group.add(sbGroup);

  // 12 Championship Heritage Banners suspended along the upper green canopy fascia!
  const champBannerMatA = new THREE.MeshStandardMaterial({ color: 0x14284b, roughness: 0.72, side: THREE.DoubleSide });
  const champBannerMatB = new THREE.MeshStandardMaterial({ color: 0xb51e2e, roughness: 0.72, side: THREE.DoubleSide });
  for (let b = 0; b < 12; b++) {
    const a = sStart + 0.14 + (b / 11) * (sEnd - sStart - 0.28);
    const br = suiteR - 12;
    const bx = Math.sin(a) * br;
    const bz = arcCenterZ + Math.cos(a) * br * 0.92;
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 6.4), b % 2 === 0 ? champBannerMatA : champBannerMatB);
    banner.position.set(bx, 54.6, bz);
    banner.rotation.y = a + Math.PI;
    group.add(banner);
    const goldEdge = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.7), goldTrimMat);
    goldEdge.position.set(bx, 51.4, bz);
    goldEdge.rotation.y = a + Math.PI;
    group.add(goldEdge);
  }

  // 6 Iconic Tall Stadium Floodlight Towers with emissive heads & twilight light cones
  const coneTex = createRadialGlowTexture('rgba(255, 248, 224, 0.34)', 'rgba(255, 248, 224, 0)');
  const towerPositions: [number, number, number][] = [
    [-238, 0, -195], // LF Corner
    [-168, 0, -412], // LCF
    [182, 0, -342], // RCF
    [238, 0, -190], // RF Corner
    [-132, 0, 128], // 3B Deck Tower
    [132, 0, 128], // 1B Deck Tower
  ];

  towerPositions.forEach(([tx, ty, tz]) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, ty, tz);
    tGroup.lookAt(0, 20, -120);

    // Tall tapered green steel mast
    const mastH = tz > 0 ? 112 : 126;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.8, mastH, 10), steelGreenMat);
    mast.position.y = mastH / 2;
    mast.castShadow = true;
    tGroup.add(mast);

    // Angled lamp bank rack
    const rack = new THREE.Mesh(new THREE.BoxGeometry(24, 14, 3.2), steelGreenMat);
    rack.position.set(0, mastH, 0.5);
    rack.rotation.x = 0.25;
    tGroup.add(rack);

    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfff4cc,
      emissiveIntensity: 0.2,
      roughness: 0.15,
    });
    floodlightHeads.push(lampMat);

    // Grid of individual lamp fixtures
    for (let lx = -9; lx <= 9; lx += 3.6) {
      for (let ly = -4; ly <= 4; ly += 4) {
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.6, 0.6), lampMat);
        bulb.position.set(lx, mastH + ly, 2.3);
        bulb.rotation.x = 0.25;
        tGroup.add(bulb);
      }
    }

    // Soft additive volumetric beam cone (visible at dusk/night!)
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xfff4d6,
      alphaMap: coneTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(62, 165, 16, 1, true), coneMat);
    cone.position.set(0, mastH - 60, 56);
    cone.rotation.x = -Math.PI * 0.34;
    floodlightCones.push(cone);
    tGroup.add(cone);

    group.add(tGroup);
  });

  return {
    group,
    seatSlots,
    scoreboard,
    scoreboardGroup: sbGroup,
    scoreboardCrown: sbCrown,
    floodlightHeads,
    floodlightCones,
    ribbonMeshes,
    windowMats,
  };
}
