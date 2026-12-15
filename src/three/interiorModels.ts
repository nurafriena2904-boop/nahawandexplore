import * as THREE from 'three';
import type { BuildingInteriorDef } from '../game/gameLogic';
import type { ProceduralTextureSet } from './proceduralTextures';

export interface ExplorableBuildingHandle {
  id: string;
  group: THREE.Group;
  roofGroup: THREE.Group;
  doorPivot: THREE.Group;
  doorId: string;
  openAngle: number;
}

function makeContactShadow(tex: THREE.Texture, radius: number): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 24);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.58,
  });
  const disc = new THREE.Mesh(geo, mat);
  disc.position.y = 0.018;
  return disc;
}

interface ShellOptions {
  wallHeight: number;
  wallMat: THREE.Material;
  floorMat: THREE.Material;
  frameMat: THREE.Material;
  doorMat: THREE.Material;
  plinthMat?: THREE.Material;
  doorSide: 'south' | 'east';
  hasGlassDoor?: boolean;
}

function buildHollowShell(
  def: BuildingInteriorDef,
  opts: ShellOptions,
): {
  group: THREE.Group;
  roofGroup: THREE.Group;
  doorPivot: THREE.Group;
  wallHeight: number;
} {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);
  group.rotation.y = def.rotY;

  const roofGroup = new THREE.Group();
  group.add(roofGroup);

  const fY = def.floorElevation;
  const wallH = opts.wallHeight;
  const spanX = (def.interiorHalfW + 0.28) * 2;
  const spanZ = (def.interiorHalfD + 0.28) * 2;

  // 1. Raised Plinth / Floor Slab
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(spanX, Math.max(0.16, fY), spanZ),
    opts.plinthMat ?? opts.floorMat,
  );
  plinth.position.y = Math.max(0.08, fY * 0.5);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  const innerFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(def.interiorHalfW * 2, def.interiorHalfD * 2),
    opts.floorMat,
  );
  innerFloor.rotation.x = -Math.PI / 2;
  innerFloor.position.y = fY + 0.015;
  innerFloor.receiveShadow = true;
  group.add(innerFloor);

  // 2. Walkable Entry Ramp / Stairs outside the doorway
  if (fY > 0.22) {
    const stepCount = fY > 0.65 ? 3 : 2;
    for (let i = 0; i < stepCount; i++) {
      const t = (i + 1) / stepCount;
      const stepH = fY * (1 - i / stepCount);
      const stepMesh = new THREE.Mesh(
        opts.doorSide === 'south'
          ? new THREE.BoxGeometry(2.1, stepH, 0.42)
          : new THREE.BoxGeometry(0.42, stepH, 2.1),
        opts.plinthMat ?? opts.frameMat,
      );
      if (opts.doorSide === 'south') {
        stepMesh.position.set(0, stepH * 0.5, def.door.localZ + 0.36 + i * 0.38);
      } else {
        stepMesh.position.set(def.door.localX + 0.36 + i * 0.38, stepH * 0.5, 0);
      }
      stepMesh.receiveShadow = true;
      stepMesh.castShadow = true;
      if (t > 0) group.add(stepMesh);
    }
  }

  // 3. Real Hollow Walls matching BuildingInteriorDef.walls
  for (const w of def.walls) {
    const wallMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w.halfW * 2, wallH, w.halfD * 2),
      opts.wallMat,
    );
    wallMesh.position.set(w.cx, fY + wallH * 0.5, w.cz);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    group.add(wallMesh);
  }

  // 4. Doorway Frame Jambs + Transom Header + Articulated Hinged Door
  const doorHeight = Math.min(2.15, wallH - 0.35);
  const transomH = Math.max(0.25, wallH - doorHeight);
  const doorW = opts.doorSide === 'south' ? def.door.halfW * 2 : def.door.halfD * 2;

  const transom = new THREE.Mesh(
    opts.doorSide === 'south'
      ? new THREE.BoxGeometry(doorW + 0.2, transomH, 0.46)
      : new THREE.BoxGeometry(0.46, transomH, doorW + 0.2),
    opts.wallMat,
  );
  transom.position.set(def.door.localX, fY + doorHeight + transomH * 0.5, def.door.localZ);
  transom.castShadow = true;
  group.add(transom);

  const jambGeo = new THREE.BoxGeometry(0.14, doorHeight, 0.48);
  if (opts.doorSide === 'south') {
    const jL = new THREE.Mesh(jambGeo, opts.frameMat);
    jL.position.set(-doorW * 0.5, fY + doorHeight * 0.5, def.door.localZ);
    const jR = new THREE.Mesh(jambGeo, opts.frameMat);
    jR.position.set(doorW * 0.5, fY + doorHeight * 0.5, def.door.localZ);
    group.add(jL, jR);
  } else {
    const jGeoE = new THREE.BoxGeometry(0.48, doorHeight, 0.14);
    const jL = new THREE.Mesh(jGeoE, opts.frameMat);
    jL.position.set(def.door.localX, fY + doorHeight * 0.5, -doorW * 0.5);
    const jR = new THREE.Mesh(jGeoE, opts.frameMat);
    jR.position.set(def.door.localX, fY + doorHeight * 0.5, doorW * 0.5);
    group.add(jL, jR);
  }

  // Hinged Door Leaf Pivot
  const doorPivot = new THREE.Group();
  doorPivot.userData.doorId = def.door.id;
  if (opts.doorSide === 'south') {
    doorPivot.position.set(-doorW * 0.5, fY, def.door.localZ);
  } else {
    doorPivot.position.set(def.door.localX, fY, -doorW * 0.5);
  }

  const leafW = doorW - 0.08;
  const leaf = new THREE.Mesh(
    opts.doorSide === 'south'
      ? new THREE.BoxGeometry(leafW, doorHeight - 0.04, 0.1)
      : new THREE.BoxGeometry(0.1, doorHeight - 0.04, leafW),
    opts.doorMat,
  );
  if (opts.doorSide === 'south') {
    leaf.position.set(leafW * 0.5, doorHeight * 0.5, 0);
  } else {
    leaf.position.set(0, doorHeight * 0.5, leafW * 0.5);
  }
  leaf.userData.doorId = def.door.id;
  leaf.castShadow = true;
  doorPivot.add(leaf);

  // Brass / Steel Door Handle
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0xd4a34a,
    roughness: 0.35,
    metalness: 0.8,
  });
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.18), handleMat);
  if (opts.doorSide === 'south') {
    handle.position.set(leafW - 0.18, doorHeight * 0.48, 0);
  } else {
    handle.position.set(0, doorHeight * 0.48, leafW - 0.18);
  }
  handle.userData.doorId = def.door.id;
  doorPivot.add(handle);

  // Interior warm ceiling lamp (subtle glow only at night, realistic fixture always)
  const lampCord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.38, 6),
    opts.frameMat,
  );
  lampCord.position.set(0, fY + wallH - 0.2, 0);
  const lampBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 10, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.25,
      roughness: 0.3,
    }),
  );
  lampBulb.position.set(0, fY + wallH - 0.42, 0);
  lampBulb.userData.nightLamp = true;
  roofGroup.add(lampCord, lampBulb);

  group.add(doorPivot);
  return { group, roofGroup, doorPivot, wallHeight: wallH };
}

// =====================================================================
// 1. EXPLORABLE SURAU OSMAN (CP 1)
// =====================================================================
export function createExplorableSurau(
  def: BuildingInteriorDef,
  textures: ProceduralTextureSet,
): ExplorableBuildingHandle {
  const plasterMat = new THREE.MeshStandardMaterial({
    color: 0xe6dfd0,
    bumpMap: textures.plasterBump,
    bumpScale: 0.025,
    roughness: 0.85,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xd9cdb8,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.035,
    roughness: 0.78,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xd0d4dc,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.035,
    roughness: 0.88,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xc2b296,
    map: textures.thatchAlbedo,
    bumpMap: textures.thatchBump,
    bumpScale: 0.05,
    roughness: 0.9,
  });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x4d2d18, roughness: 0.65 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99a32,
    roughness: 0.28,
    metalness: 0.82,
    envMapIntensity: 0.75,
  });
  const sejadahMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.86 });
  const sejadahTrim = new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.6 });

  const { group, roofGroup, doorPivot, wallHeight } = buildHollowShell(def, {
    wallHeight: 2.8,
    wallMat: plasterMat,
    floorMat: woodMat,
    frameMat: woodMat,
    doorMat,
    plinthMat: stoneMat,
    doorSide: 'south',
  });
  const fY = def.floorElevation;

  // Interior: 2 Rows of Woven Sejadah Prayer Mats
  [-0.85, 0.35].forEach((rz) => {
    const mat = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.03, 0.88), sejadahMat);
    mat.position.set(0, fY + 0.025, rz);
    const border = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.02, 0.94), sejadahTrim);
    border.position.set(0, fY + 0.018, rz);
    group.add(border, mat);
  });

  // Interior: Carved Wooden Mimbar at Qibla (-Z)
  const mimbarBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 0.65), doorMat);
  mimbarBase.position.set(0, fY + 0.48, -2.1);
  const mimbarTop = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.75, 0.45), woodMat);
  mimbarTop.position.set(0, fY + 1.32, -2.15);
  group.add(mimbarBase, mimbarTop);

  // Interior: Rak Al-Quran & Rehal Stands
  [-1.9, 1.9].forEach((rx) => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.25, 0.6), woodMat);
    shelf.position.set(rx, fY + 0.62, -1.6);
    const kitab = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.32), sejadahMat);
    kitab.position.set(rx, fY + 1.3, -1.6);
    group.add(shelf, kitab);
  });

  // Exterior Corner Columns & Beduk Drum
  const colGeo = new THREE.CylinderGeometry(0.13, 0.15, wallHeight + 0.1, 10);
  [
    [-2.85, -2.85],
    [2.85, -2.85],
    [-2.85, 2.85],
    [2.85, 2.85],
  ].forEach(([cx, cz]) => {
    const col = new THREE.Mesh(colGeo, woodMat);
    col.position.set(cx, fY + wallHeight * 0.5, cz);
    col.castShadow = true;
    group.add(col);
  });

  const bedukStand = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.6), woodMat);
  bedukStand.position.set(3.4, 0.35, 1.5);
  const bedukDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.27, 1.05, 12), doorMat);
  bedukDrum.rotation.z = Math.PI / 2;
  bedukDrum.position.set(3.4, 0.88, 1.5);
  group.add(bedukStand, bedukDrum);

  // Roof Group (Hidden automatically in Isometric when player enters!)
  const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 1.85, 4), roofMat);
  lowerRoof.rotation.y = Math.PI / 4;
  lowerRoof.position.y = fY + wallHeight + 0.88;
  lowerRoof.castShadow = true;
  const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(2.75, 1.55, 4), roofMat);
  upperRoof.rotation.y = Math.PI / 4;
  upperRoof.position.y = fY + wallHeight + 2.15;
  upperRoof.castShadow = true;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), brassMat);
  finial.position.y = fY + wallHeight + 3.02;
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 10), brassMat);
  spire.position.y = fY + wallHeight + 3.45;
  roofGroup.add(lowerRoof, upperRoof, finial, spire);

  group.add(makeContactShadow(textures.contactShadow, 4.6));
  return {
    id: def.id,
    group,
    roofGroup,
    doorPivot,
    doorId: def.door.id,
    openAngle: def.door.openAngle,
  };
}

// =====================================================================
// 2. EXPLORABLE RUMAH KAMPUNG (Imam Amin CP2 + Neighborhood Houses)
// =====================================================================
export function createExplorableRumah(
  def: BuildingInteriorDef,
  textures: ProceduralTextureSet,
  wallHex = 0x6b4423,
): ExplorableBuildingHandle {
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xd6c8b2,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.035,
    roughness: 0.78,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: wallHex,
    bumpMap: textures.woodBump,
    bumpScale: 0.03,
    roughness: 0.82,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xc2b296,
    map: textures.thatchAlbedo,
    bumpMap: textures.thatchBump,
    bumpScale: 0.05,
    roughness: 0.9,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xc9ab72, roughness: 0.58 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x3b2313, roughness: 0.68 });
  const tikarMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.78 });

  const { group, roofGroup, doorPivot, wallHeight } = buildHollowShell(def, {
    wallHeight: 2.45,
    wallMat,
    floorMat: woodMat,
    frameMat: trimMat,
    doorMat,
    plinthMat: woodMat,
    doorSide: 'south',
  });
  const fY = def.floorElevation;

  // Interior: Woven Tikar Mengkuang
  const tikar = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.025, 1.8), tikarMat);
  tikar.position.set(0, fY + 0.022, 0.15);
  group.add(tikar);

  // Interior: Wooden Sofa / Settee
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.45, 0.72), woodMat);
  sofaBase.position.set(-1.75, fY + 0.225, -1.2);
  const sofaCushion = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.18, 0.62), cushionMat);
  sofaCushion.position.set(-1.75, fY + 0.48, -1.2);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.5, 0.14), cushionMat);
  sofaBack.position.set(-1.75, fY + 0.65, -1.5);
  group.add(sofaBase, sofaCushion, sofaBack);

  // Interior: Bookshelf / Rak Kitab
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.5, 0.72), woodMat);
  shelf.position.set(1.75, fY + 0.75, -1.2);
  const books = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.28, 0.5), cushionMat);
  books.position.set(1.75, fY + 1.05, -1.12);
  group.add(shelf, books);

  // Interior: Low Study Table
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.7), woodMat);
  tableTop.position.set(-1.7, fY + 0.52, 0.95);
  const tableLeg = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.48, 0.5), doorMat);
  tableLeg.position.set(-1.7, fY + 0.24, 0.95);
  group.add(tableTop, tableLeg);

  // Roof Group: Pitched Bumbung Panjang
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.7, 0);
  gableShape.lineTo(2.7, 0);
  gableShape.lineTo(0, 2.05);
  gableShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: 6.8,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  roofGeo.center();
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.rotation.y = Math.PI / 2;
  roof.position.y = fY + wallHeight + 0.92;
  roof.castShadow = true;
  roofGroup.add(roof);

  group.add(makeContactShadow(textures.contactShadow, 4.4));
  return {
    id: def.id,
    group,
    roofGroup,
    doorPivot,
    doorId: def.door.id,
    openAngle: def.door.openAngle,
  };
}

// =====================================================================
// 3. EXPLORABLE WARUNG CANAI PAK MAT (CP 3)
// =====================================================================
export function createExplorableWarung(
  def: BuildingInteriorDef,
  textures: ProceduralTextureSet,
): ExplorableBuildingHandle {
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xd6c6ae,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.035,
    roughness: 0.78,
  });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.76 });
  const awningMat = new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.72 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe7dec8, roughness: 0.75 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.55 });
  const canaiMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.68 });

  const { group, roofGroup, doorPivot, wallHeight } = buildHollowShell(def, {
    wallHeight: 2.65,
    wallMat,
    floorMat: woodMat,
    frameMat: woodMat,
    doorMat,
    plinthMat: woodMat,
    doorSide: 'south',
  });
  const fY = def.floorElevation;

  // Interior: Roti Canai Counter & Griddle against back-left wall
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.9, 0.88), woodMat);
  counter.position.set(-1.2, fY + 0.45, -1.35);
  counter.castShadow = true;
  const griddle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 16), metalMat);
  griddle.position.set(-1.6, fY + 0.92, -1.35);
  const roti = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12), canaiMat);
  roti.position.set(-1.55, fY + 0.97, -1.35);
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.4, 12), canaiMat);
  jar.position.set(-0.35, fY + 1.1, -1.35);
  group.add(counter, griddle, roti, jar);

  // Interior: Dining Tables inside warung
  [
    [1.85, -0.35],
    [-1.9, 0.85],
  ].forEach(([tx, tz]) => {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.85), stripeMat);
    top.position.set(tx, fY + 0.72, tz);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.68, 0.32), woodMat);
    leg.position.set(tx, fY + 0.34, tz);
    group.add(top, leg);
  });

  // Roof Group: Corrugated Canopy + Striped Valance
  const roof = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.18, 5.4), awningMat);
  roof.position.set(0, fY + wallHeight + 0.1, 0.1);
  roof.castShadow = true;
  const valance = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.28, 0.08), stripeMat);
  valance.position.set(0, fY + wallHeight - 0.12, 2.78);
  roofGroup.add(roof, valance);

  group.add(makeContactShadow(textures.contactShadow, 4.2));
  return {
    id: def.id,
    group,
    roofGroup,
    doorPivot,
    doorId: def.door.id,
    openAngle: def.door.openAngle,
  };
}

// =====================================================================
// 4. EXPLORABLE SUPERMARKET
// =====================================================================
export function createExplorableSupermarket(
  def: BuildingInteriorDef,
  textures: ProceduralTextureSet,
): ExplorableBuildingHandle {
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xdde3ea,
    bumpMap: textures.plasterBump,
    bumpScale: 0.02,
    roughness: 0.78,
  });
  const tileMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
  const fasciaMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.55 });
  const awningMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 });
  const doorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    roughness: 0.15,
    metalness: 0.2,
    transparent: true,
    opacity: 0.68,
    envMapIntensity: 0.65,
  });
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55 });
  const goodsColors = [0xef4444, 0x16a34a, 0x2563eb, 0xeab308];

  const { group, roofGroup, doorPivot, wallHeight } = buildHollowShell(def, {
    wallHeight: 3.3,
    wallMat,
    floorMat: tileMat,
    frameMat: shelfMat,
    doorMat,
    plinthMat: tileMat,
    doorSide: 'south',
  });
  const fY = def.floorElevation;

  // Interior: 3 Stocked Supermarket Aisles
  [-2.35, 0, 2.35].forEach((ax, idx) => {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.55, 2.35), shelfMat);
    rack.position.set(ax, fY + 0.78, -1.0);
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.35, 2.1),
      new THREE.MeshStandardMaterial({ color: goodsColors[idx % goodsColors.length], roughness: 0.6 }),
    );
    box.position.set(ax, fY + 1.15, -1.0);
    group.add(rack, box);
  });

  // Interior: Checkout Counter
  const checkout = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.92, 0.75), fasciaMat);
  checkout.position.set(2.4, fY + 0.46, 1.75);
  group.add(checkout);

  // Exterior Awning
  const awning = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.18, 1.2), awningMat);
  awning.position.set(0, fY + 2.45, def.door.localZ + 0.65);
  awning.rotation.x = 0.16;
  group.add(awning);

  // Roof Group
  const roof = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.75, 6.8), fasciaMat);
  roof.position.y = fY + wallHeight + 0.35;
  roof.castShadow = true;
  const ac = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.6, 1.2), tileMat);
  ac.position.set(-2.0, fY + wallHeight + 0.95, -0.8);
  roofGroup.add(roof, ac);

  group.add(makeContactShadow(textures.contactShadow, 5.2));
  return {
    id: def.id,
    group,
    roofGroup,
    doorPivot,
    doorId: def.door.id,
    openAngle: def.door.openAngle,
  };
}

// =====================================================================
// 5. EXPLORABLE LIBRARY (Perpustakaan)
// =====================================================================
export function createExplorableLibrary(
  def: BuildingInteriorDef,
  textures: ProceduralTextureSet,
): ExplorableBuildingHandle {
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xe6dac1,
    bumpMap: textures.stoneBump,
    bumpScale: 0.03,
    roughness: 0.8,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xb89c78,
    map: textures.woodAlbedo,
    roughness: 0.74,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.68 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.48 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x4d2d18, roughness: 0.65 });

  const { group, roofGroup, doorPivot, wallHeight } = buildHollowShell(def, {
    wallHeight: 3.3,
    wallMat: stoneMat,
    floorMat: woodMat,
    frameMat: trimMat,
    doorMat,
    plinthMat: stoneMat,
    doorSide: 'east',
  });
  const fY = def.floorElevation;

  // Interior: Tall Bookcases
  [-1.65, 1.65].forEach((bz) => {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.0, 1.3), woodMat);
    rack.position.set(-2.0, fY + 1.0, bz);
    const books = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.4, 1.15), roofMat);
    books.position.set(-2.0, fY + 1.35, bz);
    group.add(rack, books);
  });

  // Interior: Reading Tables
  [-0.95, 1.15].forEach((tz) => {
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.76, 0.8), woodMat);
    desk.position.set(0.25, fY + 0.38, tz);
    group.add(desk);
  });

  // Roof Group
  const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 1.45, 4), roofMat);
  lowerRoof.rotation.y = Math.PI / 4;
  lowerRoof.position.y = fY + wallHeight + 0.7;
  lowerRoof.castShadow = true;
  const skylight = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 2.4), trimMat);
  skylight.position.y = fY + wallHeight + 1.35;
  roofGroup.add(lowerRoof, skylight);

  group.add(makeContactShadow(textures.contactShadow, 4.6));
  return {
    id: def.id,
    group,
    roofGroup,
    doorPivot,
    doorId: def.door.id,
    openAngle: def.door.openAngle,
  };
}

// =====================================================================
// 6. EXPLORABLE SHOPPING MALL
// =====================================================================
export function createExplorableMall(
  def: BuildingInteriorDef,
  textures: ProceduralTextureSet,
): ExplorableBuildingHandle {
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.74 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.64 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.55 });
  const goldTrim = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.35,
    metalness: 0.55,
  });
  const doorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    roughness: 0.14,
    metalness: 0.25,
    transparent: true,
    opacity: 0.65,
    envMapIntensity: 0.65,
  });

  const { group, roofGroup, doorPivot, wallHeight } = buildHollowShell(def, {
    wallHeight: 3.5,
    wallMat: bodyMat,
    floorMat,
    frameMat: goldTrim,
    doorMat,
    plinthMat: floorMat,
    doorSide: 'east',
  });
  const fY = def.floorElevation;

  // Interior: Boutique Kiosks & Central Atrium Fountain/Bench
  [-2.2, 2.2].forEach((kz) => {
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.35, 1.2), trimMat);
    kiosk.position.set(-2.4, fY + 0.68, kz);
    group.add(kiosk);
  });

  const atriumRim = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.92, 0.45, 14), goldTrim);
  atriumRim.position.set(0.3, fY + 0.22, 0);
  const waterPool = new THREE.Mesh(
    new THREE.CircleGeometry(0.75, 14),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.18 }),
  );
  waterPool.rotation.x = -Math.PI / 2;
  waterPool.position.set(0.3, fY + 0.46, 0);
  group.add(atriumRim, waterPool);

  // Entrance Canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.22, 4.4), goldTrim);
  canopy.position.set(def.door.localX + 0.9, fY + 2.45, 0);
  group.add(canopy);

  // Roof Group: Upper Floor + Glass Atrium Dome
  const upper = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.2, 6.4), trimMat);
  upper.position.y = fY + wallHeight + 1.1;
  upper.castShadow = true;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.3, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    doorMat,
  );
  dome.position.y = fY + wallHeight + 2.2;
  roofGroup.add(upper, dome);

  group.add(makeContactShadow(textures.contactShadow, 5.8));
  return {
    id: def.id,
    group,
    roofGroup,
    doorPivot,
    doorId: def.door.id,
    openAngle: def.door.openAngle,
  };
}

// =====================================================================
// 7. EXPLORABLE CONDOMINIUM LOBBY & TOWERS
// =====================================================================
export function createExplorableCondominium(
  def: BuildingInteriorDef,
  textures: ProceduralTextureSet,
): ExplorableBuildingHandle {
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xd6dce4,
    bumpMap: textures.plasterBump,
    bumpScale: 0.025,
    roughness: 0.78,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.62 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.62 });
  const winMat = new THREE.MeshPhysicalMaterial({
    color: 0x0369a1,
    roughness: 0.14,
    metalness: 0.35,
    envMapIntensity: 0.68,
    emissive: 0xfef08a,
    emissiveIntensity: 0,
  });
  winMat.userData.nightWindow = true;
  const doorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    roughness: 0.14,
    transparent: true,
    opacity: 0.66,
  });

  const { group, roofGroup, doorPivot, wallHeight } = buildHollowShell(def, {
    wallHeight: 3.1,
    wallMat: accentMat,
    floorMat,
    frameMat: concreteMat,
    doorMat,
    plinthMat: floorMat,
    doorSide: 'south',
  });
  const fY = def.floorElevation;

  // Interior Lobby: Reception Desk & Lounge Sofas
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 0.78), concreteMat);
  desk.position.set(0, fY + 0.48, -1.85);
  group.add(desk);

  [-2.2, 2.2].forEach((sx) => {
    const sofa = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.55, 0.85), accentMat);
    sofa.position.set(sx, fY + 0.28, 0.8);
    group.add(sofa);
  });

  // Roof Group: Upper Residential Towers (cut away cleanly when inside lobby in Isometric)
  const towerA = new THREE.Mesh(new THREE.BoxGeometry(4.4, 10.5, 4.4), concreteMat);
  towerA.position.set(-1.3, fY + wallHeight + 5.25, 0);
  towerA.castShadow = true;
  const towerB = new THREE.Mesh(new THREE.BoxGeometry(3.4, 8.2, 4.0), concreteMat);
  towerB.position.set(2.0, fY + wallHeight + 4.1, 0.2);
  towerB.castShadow = true;
  roofGroup.add(towerA, towerB);

  for (let floor = 0; floor < 4; floor++) {
    const fy = fY + wallHeight + 1.2 + floor * 2.1;
    const win = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.0, 4.52), winMat);
    win.position.set(-1.3, fy, 0);
    roofGroup.add(win);
  }

  group.add(makeContactShadow(textures.contactShadow, 5.4));
  return {
    id: def.id,
    group,
    roofGroup,
    doorPivot,
    doorId: def.door.id,
    openAngle: def.door.openAngle,
  };
}

// =====================================================================
// 8. EXPLORABLE MENARA TM LOBBY & TOWER
// =====================================================================
export function createExplorableMenaraTM(
  def: BuildingInteriorDef,
  textures: ProceduralTextureSet,
): ExplorableBuildingHandle {
  const darkBaseMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    bumpMap: textures.stoneBump,
    bumpScale: 0.025,
    roughness: 0.65,
  });
  const steelMat = new THREE.MeshPhysicalMaterial({
    color: 0xcfd8e3,
    roughness: 0.32,
    metalness: 0.68,
    envMapIntensity: 0.72,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0369a1,
    roughness: 0.14,
    metalness: 0.4,
    envMapIntensity: 0.75,
    emissive: 0x7dd3fc,
    emissiveIntensity: 0,
  });
  glassMat.userData.nightWindow = true;
  const doorMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.14,
    transparent: true,
    opacity: 0.66,
  });

  const { group, roofGroup, doorPivot, wallHeight } = buildHollowShell(def, {
    wallHeight: 3.1,
    wallMat: darkBaseMat,
    floorMat: steelMat,
    frameMat: steelMat,
    doorMat,
    plinthMat: darkBaseMat,
    doorSide: 'south',
  });
  const fY = def.floorElevation;

  // Interior Lobby: Circular Reception Desk & Lounge Seat
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.95, 0.85), steelMat);
  desk.position.set(0, fY + 0.48, -1.45);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.5, 0.95), darkBaseMat);
  seat.position.set(-1.9, fY + 0.25, 0.9);
  group.add(desk, seat);

  // Roof Group: Iconic Tapering Twin-Blade Tower & Sky-Pod
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.75, 14.5, 12), glassMat);
  shaft.scale.set(1.25, 1, 0.72);
  shaft.position.y = fY + wallHeight + 7.2;
  shaft.castShadow = true;
  const finGeo = new THREE.BoxGeometry(0.55, 13.0, 1.8);
  const finL = new THREE.Mesh(finGeo, steelMat);
  finL.position.set(-2.35, fY + wallHeight + 6.4, 0);
  finL.rotation.z = -0.05;
  const finR = new THREE.Mesh(finGeo, steelMat);
  finR.position.set(2.35, fY + wallHeight + 6.4, 0);
  finR.rotation.z = 0.05;
  const skyPod = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.05, 0.85, 18), steelMat);
  skyPod.position.set(0, fY + wallHeight + 14.4, 0.2);
  skyPod.rotation.x = 0.34;
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, 4.0, 8), steelMat);
  spire.position.set(0, fY + wallHeight + 16.6, -0.35);
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xef4444, emissiveIntensity: 0.4 }),
  );
  beacon.position.set(0, fY + wallHeight + 18.7, -0.35);
  beacon.userData.nightLamp = true;
  roofGroup.add(shaft, finL, finR, skyPod, spire, beacon);

  group.add(makeContactShadow(textures.contactShadow, 4.8));
  return {
    id: def.id,
    group,
    roofGroup,
    doorPivot,
    doorId: def.door.id,
    openAngle: def.door.openAngle,
  };
}
