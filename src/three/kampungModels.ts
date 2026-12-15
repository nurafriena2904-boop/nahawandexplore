import * as THREE from 'three';
import type { ProceduralTextureSet } from './proceduralTextures';
import type { CollectibleItem, GenderId, OutfitId } from '../game/nahawandData';
import { buildSculptedHuman } from './humanCharacterBuilder';

export interface PlayerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  shadowDisc: THREE.Mesh;
}

function makeContactShadow(tex: THREE.Texture, radius: number): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 24);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.78,
  });
  const disc = new THREE.Mesh(geo, mat);
  disc.position.y = 0.02;
  return disc;
}

export function createPlayerCharacter(
  textures: ProceduralTextureSet,
  gender: GenderId = 'lelaki',
  outfitId: OutfitId = 'melayu_tradisi',
): PlayerRig {
  const parts = buildSculptedHuman({
    gender,
    outfitId,
    faceDirection: 'negZ',
  });

  const shadowDisc = makeContactShadow(textures.contactShadow, 0.72);
  parts.root.add(shadowDisc);

  return {
    root: parts.root,
    bodyGroup: parts.bodyGroup,
    headGroup: parts.headGroup,
    leftArm: parts.leftArm,
    rightArm: parts.rightArm,
    leftLeg: parts.leftLeg,
    rightLeg: parts.rightLeg,
    shadowDisc,
  };
}


// Stesen 1: Surau Kampung (9-part Nusantara timber surau)
export function createSurauKampung(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.78,
    metalness: 0.05,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.thatchAlbedo,
    bumpMap: textures.thatchBump,
    bumpScale: 0.06,
    roughness: 0.88,
    metalness: 0.02,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe1,
    bumpMap: textures.plasterBump,
    bumpScale: 0.025,
    roughness: 0.82,
    metalness: 0.02,
  });
  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe5b94c,
    roughness: 0.18,
    metalness: 0.9,
    clearcoat: 0.7,
    clearcoatRoughness: 0.15,
    envMapIntensity: 1.4,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.04,
    roughness: 0.86,
  });
  const innerDoorMat = new THREE.MeshStandardMaterial({ color: 0x3b2313, roughness: 0.66 });

  // 1. Raised stone plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.55, 5.6), stoneMat);
  plinth.position.y = 0.275;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Timber wall hall
  const hall = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.5, 4.6), plasterMat);
  hall.position.y = 1.8;
  hall.castShadow = true;
  hall.receiveShadow = true;
  group.add(hall);

  // 3. Corner carved timber columns (4)
  const colGeo = new THREE.CylinderGeometry(0.14, 0.16, 2.65, 10);
  const corners = [
    [-2.35, -2.35],
    [2.35, -2.35],
    [-2.35, 2.35],
    [2.35, 2.35],
  ];
  corners.forEach(([cx, cz]) => {
    const col = new THREE.Mesh(colGeo, woodMat);
    col.position.set(cx, 1.85, cz);
    col.castShadow = true;
    group.add(col);
  });

  // 4. Front verandah stairs & recessed timber jambs + dark walnut door
  const steps = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.55, 1.1), woodMat);
  steps.position.set(0, 0.275, 3.0);
  steps.castShadow = true;
  group.add(steps);

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.0, 0.2), woodMat);
  doorFrame.position.set(0, 1.55, 2.31);
  group.add(doorFrame);

  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.82, 0.24), innerDoorMat);
  doorPanel.position.set(0, 1.48, 2.32);
  group.add(doorPanel);

  // Warm porch lantern
  const porchLantern = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.0 }),
  );
  porchLantern.position.set(0, 2.68, 2.62);
  group.add(porchLantern);

  // 5. Nusantara 2-tier pyramid roof (bumbung meru)
  const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(4.3, 1.8, 4), roofMat);
  lowerRoof.rotation.y = Math.PI / 4;
  lowerRoof.position.y = 3.85;
  lowerRoof.castShadow = true;
  group.add(lowerRoof);

  const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(2.5, 1.5, 4), roofMat);
  upperRoof.rotation.y = Math.PI / 4;
  upperRoof.position.y = 5.1;
  upperRoof.castShadow = true;
  group.add(upperRoof);

  // 6. Brass Kubah Finial
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), brassMat);
  finial.position.y = 6.0;
  group.add(finial);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 10), brassMat);
  spire.position.y = 6.42;
  group.add(spire);

  // 7. Beduk Drum beside the Surau porch
  const bedukStand = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.75, 0.65), woodMat);
  bedukStand.position.set(2.9, 0.375, 1.6);
  group.add(bedukStand);
  const bedukDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 1.1, 14), woodMat);
  bedukDrum.rotation.z = Math.PI / 2;
  bedukDrum.position.set(2.9, 0.92, 1.6);
  bedukDrum.castShadow = true;
  group.add(bedukDrum);

  group.add(makeContactShadow(textures.contactShadow, 4.3));
  return group;
}

// Stesen 2: Wakaf Ilmu (6-part riverside wooden gazebo)
export function createWakafIlmu(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.76,
    metalness: 0.06,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.thatchAlbedo,
    bumpMap: textures.thatchBump,
    bumpScale: 0.06,
    roughness: 0.9,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  // Raised timber deck on stilts
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.3, 4.2), woodMat);
  deck.position.y = 0.65;
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 3.0, 10);
  [
    [-1.75, -1.75],
    [1.75, -1.75],
    [-1.75, 1.75],
    [1.75, 1.75],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(postGeo, woodMat);
    post.position.set(px, 1.5, pz);
    post.castShadow = true;
    group.add(post);
  });

  // Railings
  const rail = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.14, 0.12), woodMat);
  rail.position.set(0, 1.25, -1.75);
  group.add(rail);

  // Low reading table
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 0.9), woodMat);
  table.position.set(0, 0.97, 0);
  group.add(table);

  // Hipped pitched roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.7, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 3.75;
  roof.castShadow = true;
  group.add(roof);

  // Hanging brass lantern
  const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), lanternMat);
  lantern.position.set(0, 2.55, 0);
  group.add(lantern);

  group.add(makeContactShadow(textures.contactShadow, 3.3));
  return group;
}

// Stesen 3: Rumah Kutai Tok Guru (Traditional stilt house)
export function createRumahKutai(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.78,
  });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.82 });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.thatchAlbedo,
    bumpMap: textures.thatchBump,
    bumpScale: 0.06,
    roughness: 0.9,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe6c88a, roughness: 0.5, metalness: 0.12 });

  // 6 stilts (Tiang Seri)
  const stiltGeo = new THREE.CylinderGeometry(0.13, 0.15, 1.1, 10);
  [
    [-2.4, -1.6],
    [0, -1.6],
    [2.4, -1.6],
    [-2.4, 1.6],
    [0, 1.6],
    [2.4, 1.6],
  ].forEach(([sx, sz]) => {
    const stilt = new THREE.Mesh(stiltGeo, woodMat);
    stilt.position.set(sx, 0.55, sz);
    stilt.castShadow = true;
    group.add(stilt);
  });

  // Main wooden floor & walls
  const floor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.25, 3.8), woodMat);
  floor.position.y = 1.1;
  floor.castShadow = true;
  group.add(floor);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(5.0, 2.2, 3.3), wallMat);
  cabin.position.y = 2.3;
  cabin.castShadow = true;
  group.add(cabin);

  // Decorative carved trim & window shutters
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.18, 3.45), trimMat);
  fascia.position.y = 3.35;
  group.add(fascia);

  const shutterGeo = new THREE.BoxGeometry(0.9, 0.85, 0.1);
  [-1.3, 1.3].forEach((wx) => {
    const win = new THREE.Mesh(shutterGeo, trimMat);
    win.position.set(wx, 2.35, 1.68);
    group.add(win);
  });

  // Front Tangga Kayu (stairs)
  const stair = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.05, 1.1), woodMat);
  stair.position.set(0, 0.525, 2.35);
  stair.castShadow = true;
  group.add(stair);

  // Pitched Bumbung Panjang (extruded gable prism)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.3, 0);
  gableShape.lineTo(2.3, 0);
  gableShape.lineTo(0, 2.1);
  gableShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: 6.2,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  roofGeo.center();
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.rotation.y = Math.PI / 2;
  roof.position.y = 4.35;
  roof.castShadow = true;
  group.add(roof);

  group.add(makeContactShadow(textures.contactShadow, 4.4));
  return group;
}

// Stesen 4: Pentas Budaya Kampung (Grand Pavilion Stage)
export function createPentasBudaya(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.72,
  });
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.22, metalness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.thatchAlbedo,
    roughness: 0.86,
  });

  // Wide stage deck
  const stage = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.65, 4.8), woodMat);
  stage.position.y = 0.325;
  stage.castShadow = true;
  stage.receiveShadow = true;
  group.add(stage);

  // Emerald ceremonial carpet
  const carpet = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.05, 3.2), carpetMat);
  carpet.position.y = 0.675;
  group.add(carpet);

  // Front steps
  const steps = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.9), woodMat);
  steps.position.set(0, 0.225, 2.75);
  group.add(steps);

  // Carved backdrop arch & 4 pillars
  const postGeo = new THREE.CylinderGeometry(0.14, 0.16, 3.4, 12);
  [
    [-2.9, -2.0],
    [2.9, -2.0],
    [-2.9, 2.0],
    [2.9, 2.0],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(postGeo, woodMat);
    post.position.set(px, 2.35, pz);
    post.castShadow = true;
    group.add(post);
  });

  // Gold arch crest on backdrop
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.12, 10, 24, Math.PI), goldMat);
  arch.position.set(0, 2.2, -1.9);
  group.add(arch);

  // Main pavilion roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.9, 2.0, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 4.85;
  roof.castShadow = true;
  group.add(roof);

  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), goldMat);
  crest.position.y = 6.05;
  group.add(crest);

  group.add(makeContactShadow(textures.contactShadow, 4.9));
  return group;
}

// Coconut Palm (Curved TubeGeometry trunk + 6 arched fronds + coconuts)
export function createCoconutPalm(textures: ProceduralTextureSet, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xcbb092,
    map: textures.barkAlbedo,
    bumpMap: textures.barkBump,
    bumpScale: 0.045,
    roughness: 0.88,
    metalness: 0.02,
  });
  const frondMat = new THREE.MeshPhysicalMaterial({
    color: 0x2f8540,
    roughness: 0.56,
    sheen: 0.25,
    sheenColor: new THREE.Color(0x86efac),
    side: THREE.DoubleSide,
  });
  const nutMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.68 });

  const leanX = (Math.random() - 0.5) * 0.9;
  const leanZ = (Math.random() - 0.5) * 0.9;
  const h = 6.4 * scale;

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.4, h * 0.4, leanZ * 0.4),
    new THREE.Vector3(leanX, h, leanZ),
  ]);
  const trunkGeo = new THREE.TubeGeometry(curve, 10, 0.22 * scale, 7, false);
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.castShadow = true;
  group.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(leanX, h, leanZ);
  group.add(crown);

  const frondShape = new THREE.Shape();
  frondShape.moveTo(0, 0);
  frondShape.quadraticCurveTo(1.2, 0.45, 2.8, -0.35);
  frondShape.quadraticCurveTo(1.2, -0.15, 0, 0);
  const frondGeo = new THREE.ShapeGeometry(frondShape, 6);

  for (let i = 0; i < 6; i++) {
    const fPivot = new THREE.Group();
    fPivot.rotation.y = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(frondGeo, frondMat);
    frond.rotation.x = 0.28;
    frond.rotation.z = -0.18;
    frond.scale.setScalar(scale);
    fPivot.add(frond);
    crown.add(fPivot);
  }

  for (let c = 0; c < 3; c++) {
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.18 * scale, 8, 8), nutMat);
    const a = (c / 3) * Math.PI * 2;
    nut.position.set(Math.cos(a) * 0.26, -0.22, Math.sin(a) * 0.26);
    crown.add(nut);
  }

  group.add(makeContactShadow(textures.contactShadow, 1.5 * scale));
  return group;
}

export function createKampungTree(textures: ProceduralTextureSet, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xb08a6a,
    map: textures.barkAlbedo,
    bumpMap: textures.barkBump,
    bumpScale: 0.05,
    roughness: 0.88,
  });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d7a3c, roughness: 0.68 });
  const leafMatLight = new THREE.MeshStandardMaterial({ color: 0x3b9448, roughness: 0.64 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.34 * scale, 2.2 * scale, 8), trunkMat);
  trunk.position.y = 1.1 * scale;
  trunk.castShadow = true;
  group.add(trunk);

  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35 * scale, 1), leafMat);
  c1.position.set(0, 2.8 * scale, 0);
  c1.castShadow = true;
  group.add(c1);

  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0 * scale, 1), leafMatLight);
  c2.position.set(0.75 * scale, 2.5 * scale, 0.45 * scale);
  group.add(c2);

  const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95 * scale, 1), leafMat);
  c3.position.set(-0.7 * scale, 2.4 * scale, -0.4 * scale);
  group.add(c3);

  group.add(makeContactShadow(textures.contactShadow, 1.8 * scale));
  return group;
}

export function createPerigi(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.045,
    roughness: 0.84,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.035,
    roughness: 0.74,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0369a1,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 0.75,
    clearcoatRoughness: 0.1,
    envMapIntensity: 0.7,
  });

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.92, 0.85, 16, 1, true), stoneMat);
  rim.position.y = 0.425;
  rim.castShadow = true;
  group.add(rim);

  const water = new THREE.Mesh(new THREE.CircleGeometry(0.8, 16), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.65;
  group.add(water);

  const postGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.5, 8);
  const p1 = new THREE.Mesh(postGeo, woodMat);
  p1.position.set(-0.85, 1.15, 0);
  group.add(p1);
  const p2 = new THREE.Mesh(postGeo, woodMat);
  p2.position.set(0.85, 1.15, 0);
  group.add(p2);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.75, 4), woodMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 2.15;
  group.add(roof);

  group.add(makeContactShadow(textures.contactShadow, 1.25));
  return group;
}

export function createPelita(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0x6b7c32, roughness: 0.75 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.8 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xea580c,
    emissiveIntensity: 0.25,
    roughness: 0.28,
  });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.45, 8), bambooMat);
  pole.position.y = 0.725;
  group.add(pole);

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.16, 10), brassMat);
  cup.position.y = 1.5;
  group.add(cup);

  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 8), flameMat);
  flame.position.y = 1.68;
  group.add(flame);

  group.add(makeContactShadow(textures.contactShadow, 0.38));
  return group;
}

export function createWoodenBridge(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.75,
  });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 2.4), woodMat);
  deck.position.y = 0.25;
  deck.receiveShadow = true;
  group.add(deck);

  const postGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.95, 8);
  [-2.5, 0, 2.5].forEach((px) => {
    [-1.08, 1.08].forEach((pz) => {
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(px, 0.72, pz);
      group.add(post);
    });
  });

  const rail1 = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.09, 0.09), woodMat);
  rail1.position.set(0, 1.12, -1.08);
  group.add(rail1);
  const rail2 = rail1.clone();
  rail2.position.z = 1.08;
  group.add(rail2);

  return group;
}

export function createCollectibleMesh(
  item: CollectibleItem,
  textures: ProceduralTextureSet,
): THREE.Group {
  const group = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.28,
    metalness: 0.78,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65, metalness: 0.08 });
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xf3e8c8, roughness: 0.82 });
  const tealMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    roughness: 0.4,
    metalness: 0.25,
  });

  const propGroup = new THREE.Group();
  propGroup.position.y = 1.1;
  propGroup.name = 'floatingProp';
  group.add(propGroup);

  if (item.iconType === 'belon') {
    const balloonMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.32,
      metalness: 0.06,
    });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), balloonMat);
    sphere.scale.set(0.92, 1.15, 0.92);
    sphere.position.y = 0.28;
    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.12, 8), balloonMat);
    knot.position.y = -0.22;
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.62, 6), paperMat);
    string.position.y = -0.55;
    propGroup.add(sphere, knot, string);
  } else if (item.iconType === 'payung') {
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.42,
      side: THREE.DoubleSide,
    });
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.34, 8, 1, true), canopyMat);
    canopy.position.y = 0.28;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 8), goldMat);
    tip.position.y = 0.52;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.82, 8), woodMat);
    shaft.position.y = -0.05;
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 8, 12, Math.PI), woodMat);
    hook.rotation.z = Math.PI;
    hook.position.set(0.09, -0.45, 0);
    propGroup.add(canopy, tip, shaft, hook);
    propGroup.rotation.z = 0.2;
  } else if (item.iconType === 'buku') {
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.15, 0.9), tealMat);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.17, 0.82), paperMat);
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.19, 0.26), goldMat);
    clasp.position.x = 0.31;
    propGroup.add(cover, pages, clasp);
    propGroup.rotation.x = 0.35;
  } else {
    // botol
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.82,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.62, 12), glassMat);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.24, 12), glassMat);
    neck.position.y = 0.42;
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.12, 10), woodMat);
    cork.position.y = 0.56;
    const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.44, 8), paperMat);
    scroll.rotation.z = 0.22;
    propGroup.add(body, neck, cork, scroll);
  }

  // Ground glow ring + contact shadow
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.04;
  group.add(halo);
  group.add(makeContactShadow(textures.contactShadow, 0.75));

  return group;
}

export function createStationMarker(accentHex: string): THREE.Group {
  const group = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(accentHex),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.4, 32), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.045;
  group.add(ring);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 0.18,
    roughness: 0.32,
    metalness: 0.45,
  });
  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), beaconMat);
  diamond.position.y = 3.05;
  diamond.name = 'stationDiamond';
  group.add(diamond);

  return group;
}

// =====================================================================
// COASTAL PROPS (Jeti Kayu, Sampan Nelayan, Batu Pantai)
// =====================================================================

export function createCoastalJetty(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xd6c6ae,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.8,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.22,
  });

  // Main long wooden pier extending along +X over the water
  const deck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.24, 2.5), woodMat);
  deck.position.set(5.2, 0.45, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  // Support pilings driven into seabed
  const pilingGeo = new THREE.CylinderGeometry(0.12, 0.14, 2.2, 8);
  [1.0, 4.0, 7.0, 9.8].forEach((px) => {
    [-1.05, 1.05].forEach((pz) => {
      const piling = new THREE.Mesh(pilingGeo, woodMat);
      piling.position.set(px, -0.25, pz);
      group.add(piling);
    });
  });

  // Bollards & warm pier lantern at the end
  const bollardGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.65, 8);
  [0.8, 5.2, 9.8].forEach((bx) => {
    [-1.08, 1.08].forEach((bz) => {
      const b = new THREE.Mesh(bollardGeo, woodMat);
      b.position.set(bx, 0.85, bz);
      group.add(b);
    });
  });

  const lanternPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.7, 8), woodMat);
  lanternPost.position.set(9.9, 1.35, -1.08);
  const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), lanternMat);
  lantern.position.set(9.9, 2.25, -1.08);
  group.add(lanternPost, lantern);

  return group;
}

export function createSampanBoat(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0xc26e27,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.48,
    metalness: 0.04,
    clearcoat: 0.48,
    clearcoatRoughness: 0.28,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    roughness: 0.44,
    metalness: 0.06,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42 });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x5c2d11,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.03,
    roughness: 0.72,
  });

  // Sculpted double-ended Nusantara sampan outer hull (+X = bow, -X = stern)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(2.45, 0);
  hullShape.quadraticCurveTo(1.55, 0.72, 0.0, 0.78);
  hullShape.quadraticCurveTo(-1.45, 0.72, -2.25, 0.08);
  hullShape.lineTo(-2.25, -0.08);
  hullShape.quadraticCurveTo(-1.45, -0.72, 0.0, -0.78);
  hullShape.quadraticCurveTo(1.55, -0.72, 2.45, 0);

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 14,
  });
  hullGeo.rotateX(-Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = -0.1;
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // Recessed dark timber deck floorboards inside cockpit
  const floorShape = new THREE.Shape();
  floorShape.moveTo(1.9, 0);
  floorShape.quadraticCurveTo(1.2, 0.52, 0.0, 0.56);
  floorShape.quadraticCurveTo(-1.15, 0.52, -1.78, 0);
  floorShape.quadraticCurveTo(-1.15, -0.52, 0.0, -0.56);
  floorShape.quadraticCurveTo(1.2, -0.52, 1.9, 0);
  const floorGeo = new THREE.ExtrudeGeometry(floorShape, {
    depth: 0.06,
    bevelEnabled: false,
    curveSegments: 12,
  });
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, darkWoodMat);
  floor.position.y = 0.45;
  floor.receiveShadow = true;
  group.add(floor);

  // Gunwale sheer stripe along left/right & upright bow stempost
  const gunwaleGeo = new THREE.BoxGeometry(2.7, 0.1, 0.1);
  [-0.74, 0.74].forEach((gz) => {
    const rail = new THREE.Mesh(gunwaleGeo, trimMat);
    rail.position.set(0.05, 0.52, gz);
    group.add(rail);
  });

  const bowPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.65, 0.14), accentMat);
  bowPost.position.set(2.38, 0.42, 0);
  bowPost.rotation.z = -0.35;
  group.add(bowPost);

  const sternPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.14), trimMat);
  sternPost.position.set(-2.15, 0.38, 0);
  sternPost.rotation.z = 0.25;
  group.add(sternPost);

  // Wooden thwart benches (front, mid, aft)
  [-0.95, 0.08, 1.1].forEach((sx, idx) => {
    const w = idx === 1 ? 1.38 : 1.06;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, w), darkWoodMat);
    bench.position.set(sx, 0.52, 0);
    bench.castShadow = true;
    group.add(bench);
  });

  // Twin traditional wooden paddles
  [-0.48, 0.48].forEach((pz, idx) => {
    const paddleGroup = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.65, 8), darkWoodMat);
    shaft.rotation.z = Math.PI / 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, 0.15), accentMat);
    blade.position.x = -0.82;
    paddleGroup.add(shaft, blade);
    paddleGroup.position.set(-0.05, 0.59, pz);
    paddleGroup.rotation.y = idx === 0 ? -0.18 : 0.18;
    group.add(paddleGroup);
  });

  return group;
}

export function createBotNelayan(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const fiberglassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    roughness: 0.28,
    metalness: 0.08,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
  });
  const tealHullMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e7490,
    roughness: 0.34,
    metalness: 0.1,
    clearcoat: 0.55,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xb47b47,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.03,
    roughness: 0.72,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.65,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.28,
    metalness: 0.8,
  });

  // Lower keel/chine hull (+X = bow, -X = transom stern)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(2.85, 0);
  hullShape.quadraticCurveTo(1.9, 0.92, 0.35, 1.02);
  hullShape.lineTo(-2.35, 0.94);
  hullShape.lineTo(-2.35, -0.94);
  hullShape.lineTo(0.35, -1.02);
  hullShape.quadraticCurveTo(1.9, -0.92, 2.85, 0);

  const lowerGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 14,
  });
  lowerGeo.rotateX(-Math.PI / 2);
  const lowerHull = new THREE.Mesh(lowerGeo, tealHullMat);
  lowerHull.position.y = -0.14;
  lowerHull.castShadow = true;
  lowerHull.receiveShadow = true;
  group.add(lowerHull);

  // Upper white gunwale rim
  const upperHull = new THREE.Mesh(lowerGeo, fiberglassMat);
  upperHull.position.y = 0.26;
  upperHull.scale.set(1.01, 0.58, 1.02);
  upperHull.castShadow = true;
  group.add(upperHull);

  // Teak deck floorboards
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 1.56), woodMat);
  deck.position.set(-0.2, 0.52, 0);
  deck.receiveShadow = true;
  group.add(deck);

  // Helm bench & steering console
  const helmSeat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.38, 1.3), woodMat);
  helmSeat.position.set(-0.35, 0.7, 0);
  const helmConsole = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.52), fiberglassMat);
  helmConsole.position.set(0.45, 0.84, 0);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 8, 16), darkMetalMat);
  wheel.rotation.y = Math.PI / 2;
  wheel.rotation.z = -0.35;
  wheel.position.set(0.24, 1.06, 0);
  group.add(helmSeat, helmConsole, wheel);

  // Bow deck & warm front marine lantern
  const bowDeck = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.92, 0.14, 10, 1, false, -Math.PI / 2, Math.PI), fiberglassMat);
  bowDeck.rotation.z = Math.PI / 2;
  bowDeck.position.set(1.95, 0.58, 0);
  const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 8), darkMetalMat);
  lampPost.position.set(2.35, 0.78, 0);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), brassMat);
  lamp.position.set(2.35, 1.02, 0);
  group.add(bowDeck, lampPost, lamp);

  // Outboard engine at transom stern
  const motorMount = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.36), darkMetalMat);
  motorMount.position.set(-2.45, 0.68, 0);
  const motorCowling = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.38), tealHullMat);
  motorCowling.position.set(-2.54, 0.96, 0);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.72, 8), darkMetalMat);
  shaft.position.set(-2.55, 0.32, 0);
  const prop = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.08), brassMat);
  prop.position.set(-2.66, 0.02, 0);
  prop.name = 'boatPropeller';
  group.add(motorMount, motorCowling, shaft, prop);

  return group;
}

export function createCoastalRock(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.92, metalness: 0.04 });
  const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75 * scale, 0), rockMat);
  r1.scale.set(1.25, 0.72, 1.05);
  r1.position.y = 0.32 * scale;
  const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 * scale, 0), rockMat);
  r2.position.set(0.58 * scale, 0.22 * scale, 0.3 * scale);
  group.add(r1, r2);
  return group;
}

// =====================================================================
// DIVERSE TREE ARCHETYPES (Pokok Pelbagai Jenis)
// =====================================================================

// 1. Pokok Rhu Pantai (Coastal Casuarina tiered evergreen)
export function createPokokRhu(textures: ProceduralTextureSet, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x9b7a5a,
    map: textures.barkAlbedo,
    bumpMap: textures.barkBump,
    bumpScale: 0.045,
    roughness: 0.88,
  });
  const needleMatA = new THREE.MeshStandardMaterial({ color: 0x1b6b43, roughness: 0.74 });
  const needleMatB = new THREE.MeshStandardMaterial({ color: 0x268253, roughness: 0.7 });

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12 * scale, 0.24 * scale, 4.4 * scale, 8),
    trunkMat,
  );
  trunk.position.y = 2.2 * scale;
  trunk.castShadow = true;
  group.add(trunk);

  const tiers = [
    { y: 2.4, r: 1.45, h: 1.8, mat: needleMatA },
    { y: 3.5, r: 1.15, h: 1.6, mat: needleMatB },
    { y: 4.5, r: 0.85, h: 1.45, mat: needleMatA },
    { y: 5.4, r: 0.55, h: 1.2, mat: needleMatB },
  ];
  tiers.forEach((t) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r * scale, t.h * scale, 9), t.mat);
    cone.position.y = t.y * scale;
    cone.castShadow = true;
    group.add(cone);
  });

  group.add(makeContactShadow(textures.contactShadow, 1.55 * scale));
  return group;
}

// 2. Pokok Pisang (Tropical Banana Tree Cluster)
export function createPokokPisang(textures: ProceduralTextureSet, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.68 });
  const leafMat = new THREE.MeshPhysicalMaterial({
    color: 0x3f8f29,
    roughness: 0.48,
    sheen: 0.3,
    sheenColor: new THREE.Color(0xbef264),
    side: THREE.DoubleSide,
  });
  const budMat = new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.45 });

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14 * scale, 0.21 * scale, 2.3 * scale, 8),
    stemMat,
  );
  stem.position.y = 1.15 * scale;
  stem.castShadow = true;
  group.add(stem);

  const pupStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1 * scale, 0.14 * scale, 1.5 * scale, 8),
    stemMat,
  );
  pupStem.position.set(0.45 * scale, 0.75 * scale, 0.25 * scale);
  pupStem.rotation.z = -0.15;
  group.add(pupStem);

  const leafGeo = new THREE.PlaneGeometry(0.65 * scale, 2.1 * scale, 1, 3);
  leafGeo.translate(0, 1.05 * scale, 0);
  for (let i = 0; i < 6; i++) {
    const pivot = new THREE.Group();
    pivot.position.y = 2.2 * scale;
    pivot.rotation.y = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.rotation.x = 0.85 + (i % 2) * 0.22;
    pivot.add(leaf);
    group.add(pivot);
  }

  const jantung = new THREE.Mesh(new THREE.ConeGeometry(0.14 * scale, 0.38 * scale, 8), budMat);
  jantung.rotation.x = Math.PI;
  jantung.position.set(0.32 * scale, 1.78 * scale, 0);
  group.add(jantung);

  group.add(makeContactShadow(textures.contactShadow, 1.35 * scale));
  return group;
}

// 3. Pokok Ketapang (Wide-tiered coastal almond shade tree)
export function createPokokKetapang(textures: ProceduralTextureSet, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0xa68364,
    map: textures.barkAlbedo,
    bumpMap: textures.barkBump,
    bumpScale: 0.05,
    roughness: 0.88,
  });
  const canopyDark = new THREE.MeshStandardMaterial({ color: 0x246b35, roughness: 0.68 });
  const canopyWarm = new THREE.MeshStandardMaterial({ color: 0x4b8f38, roughness: 0.64 });

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24 * scale, 0.36 * scale, 3.6 * scale, 9),
    barkMat,
  );
  trunk.position.y = 1.8 * scale;
  trunk.castShadow = true;
  group.add(trunk);

  const disc1 = new THREE.Mesh(new THREE.CylinderGeometry(2.3 * scale, 1.9 * scale, 0.55 * scale, 12), canopyDark);
  disc1.position.y = 2.9 * scale;
  disc1.castShadow = true;

  const disc2 = new THREE.Mesh(new THREE.CylinderGeometry(1.75 * scale, 1.45 * scale, 0.5 * scale, 12), canopyWarm);
  disc2.position.y = 3.8 * scale;
  disc2.castShadow = true;

  const disc3 = new THREE.Mesh(new THREE.CylinderGeometry(1.05 * scale, 0.85 * scale, 0.42 * scale, 10), canopyDark);
  disc3.position.y = 4.55 * scale;
  group.add(disc1, disc2, disc3);

  group.add(makeContactShadow(textures.contactShadow, 2.2 * scale));
  return group;
}

// 4. Pokok Buah Kampung (Mango / Rambutan tree with fruit accents)
export function createPokokBuah(textures: ProceduralTextureSet, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x9b7454,
    map: textures.barkAlbedo,
    bumpMap: textures.barkBump,
    bumpScale: 0.045,
    roughness: 0.88,
  });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d7a3c, roughness: 0.66 });
  const fruitMat = new THREE.MeshPhysicalMaterial({
    color: 0xea580c,
    roughness: 0.32,
    clearcoat: 0.5,
  });

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2 * scale, 0.32 * scale, 2.1 * scale, 8),
    trunkMat,
  );
  trunk.position.y = 1.05 * scale;
  trunk.castShadow = true;
  group.add(trunk);

  const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35 * scale, 1), leafMat);
  crown.position.y = 2.75 * scale;
  crown.castShadow = true;
  group.add(crown);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.13 * scale, 8, 8), fruitMat);
    fruit.position.set(
      Math.cos(a) * 1.15 * scale,
      (2.35 + (i % 2) * 0.45) * scale,
      Math.sin(a) * 1.15 * scale,
    );
    group.add(fruit);
  }

  group.add(makeContactShadow(textures.contactShadow, 1.7 * scale));
  return group;
}

// =====================================================================
// LOCAL COASTAL VILLAGERS (Penduduk Setempat)
// =====================================================================

export interface VillagerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  greetRing: THREE.Mesh;
}

export function createVillagerCharacter(
  textures: ProceduralTextureSet,
  config: {
    shirtColor: number;
    sarongColor: number;
    headwear: 'kopiah' | 'tudung' | 'terendak' | 'none';
    accessory?: 'kitab' | 'bakul' | 'dayung' | 'tasbih' | 'none';
  },
): VillagerRig {
  const isFemale = config.headwear === 'tudung';
  const parts = buildSculptedHuman({
    gender: isFemale ? 'perempuan' : 'lelaki',
    faceDirection: 'posZ',
    customColors: {
      topColor: config.shirtColor,
      bottomColor: config.sarongColor,
      accentColor: 0xd4a34a,
      headwear: config.headwear,
      accessory: config.accessory,
    },
  });

  if (config.headwear === 'none') {
    // Youthful proportion for Adik Danial
    parts.bodyGroup.scale.setScalar(0.86);
  }

  const greetRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.74, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  greetRing.rotation.x = -Math.PI / 2;
  greetRing.position.y = 0.04;
  parts.root.add(greetRing);

  parts.root.add(makeContactShadow(textures.contactShadow, 0.65));

  return {
    root: parts.root,
    bodyGroup: parts.bodyGroup,
    headGroup: parts.headGroup,
    leftArm: parts.leftArm,
    rightArm: parts.rightArm,
    leftLeg: parts.leftLeg,
    rightLeg: parts.rightLeg,
    greetRing,
  };
}

// =====================================================================
// REALISTIC 3D ANIMAL ANATOMY (Burung, Kucing, Arnab, Kambing, Ayam, Itik)
// =====================================================================

function addRealisticEyePair(
  parent: THREE.Object3D,
  xOffset: number,
  yOffset: number,
  zOffset: number,
  eyeRadius: number,
  irisHex: number,
  slitPupil = false,
): void {
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xfefefe, roughness: 0.15 });
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: irisHex,
    roughness: 0.12,
    clearcoat: 0.9,
    clearcoatRoughness: 0.06,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  [-1, 1].forEach((side) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * xOffset, yOffset, zOffset);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius, 10, 8), scleraMat);
    sclera.scale.set(0.9, 1.0, 0.72);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius * 0.78, 10, 8), irisMat);
    iris.position.z = eyeRadius * 0.36;
    iris.scale.set(0.85, 0.92, 0.55);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(eyeRadius * 0.44, 8, 8),
      pupilMat,
    );
    pupil.position.z = eyeRadius * 0.58;
    if (slitPupil) {
      pupil.scale.set(0.45, 1.25, 0.45);
    } else {
      pupil.scale.set(0.85, 0.85, 0.45);
    }
    eyeGroup.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius * 0.18, 6, 6), glintMat);
    glint.position.set(side * eyeRadius * 0.18, eyeRadius * 0.22, eyeRadius * 0.72);
    eyeGroup.add(glint);

    parent.add(eyeGroup);
  });
}

function addWhiskers(
  parent: THREE.Object3D,
  xStart: number,
  yCenter: number,
  zCenter: number,
  length: number,
): void {
  const whiskerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const whiskerGeo = new THREE.CylinderGeometry(0.0032, 0.0012, length, 5);
  whiskerGeo.rotateZ(Math.PI / 2);

  [-1, 1].forEach((side) => {
    [-0.18, 0, 0.18].forEach((tilt, idx) => {
      const w = new THREE.Mesh(whiskerGeo, whiskerMat);
      w.position.set(
        side * (xStart + length * 0.45),
        yCenter + (1 - idx) * 0.012,
        zCenter - idx * 0.008,
      );
      w.rotation.y = side * (-0.18 - idx * 0.08);
      w.rotation.z = side * tilt;
      parent.add(w);
    });
  });
}

export interface BirdRig {
  root: THREE.Group;
  leftWing: THREE.Object3D;
  rightWing: THREE.Object3D;
}

export function createBurung(colorHex = 0xf8fafc): BirdRig {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.6 });
  const wingTipMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 });

  // Streamlined Lathe body
  const birdProfile = [
    new THREE.Vector2(0.0, -0.24),
    new THREE.Vector2(0.08, -0.15),
    new THREE.Vector2(0.145, -0.02),
    new THREE.Vector2(0.135, 0.12),
    new THREE.Vector2(0.085, 0.22),
    new THREE.Vector2(0.0, 0.26),
  ];
  const bodyGeo = new THREE.LatheGeometry(birdProfile, 14);
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, bodyMat);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), bodyMat);
  head.position.set(0, 0.11, 0.23);
  addRealisticEyePair(head, 0.068, 0.02, 0.055, 0.022, 0x1e293b);

  const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.12, 8), beakMat);
  upperBeak.rotation.x = Math.PI / 2 + 0.08;
  upperBeak.position.set(0, 0.095, 0.35);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.22), wingTipMat);
  tail.rotation.x = 0.2;
  tail.position.set(0, 0.04, -0.28);

  const makeWing = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.09, 0.05, 0.04);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.026, 0.15), bodyMat);
    inner.position.set(side * 0.12, 0, -0.01);
    const outer = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.11), wingTipMat);
    outer.position.set(side * 0.31, -0.005, -0.03);
    outer.rotation.y = side * -0.22;
    pivot.add(inner, outer);
    return pivot;
  };

  const leftWing = makeWing(1);
  const rightWing = makeWing(-1);

  [-0.045, 0.045].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.009, 0.1, 6), legMat);
    leg.position.set(lx, -0.13, -0.02);
    root.add(leg);
  });

  root.add(body, head, upperBeak, tail, leftWing, rightWing);
  return { root, leftWing, rightWing };
}

export interface CatRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  tail: THREE.Object3D;
  frontLeftLeg: THREE.Group;
  frontRightLeg: THREE.Group;
  backLeftLeg: THREE.Group;
  backRightLeg: THREE.Group;
}

export function createKucing(textures: ProceduralTextureSet, furHex = 0xea9a48): CatRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const furMat = new THREE.MeshStandardMaterial({
    color: furHex,
    map: textures.furAlbedo,
    bumpMap: textures.furBump,
    bumpScale: 0.018,
    roughness: 0.85,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    map: textures.furAlbedo,
    bumpMap: textures.furBump,
    bumpScale: 0.015,
    roughness: 0.86,
  });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 });
  const earInnerMat = new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.7 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const bellMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 });

  // Sculpted feline torso via Lathe profile (chest, slim waist, haunches)
  const catProfile = [
    new THREE.Vector2(0.0, -0.27),
    new THREE.Vector2(0.11, -0.23),
    new THREE.Vector2(0.145, -0.12),
    new THREE.Vector2(0.125, 0.0),
    new THREE.Vector2(0.145, 0.14),
    new THREE.Vector2(0.12, 0.24),
    new THREE.Vector2(0.0, 0.28),
  ];
  const torsoGeo = new THREE.LatheGeometry(catProfile, 16);
  torsoGeo.rotateX(Math.PI / 2);
  const torso = new THREE.Mesh(torsoGeo, furMat);
  torso.position.set(0, 0.29, 0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Soft cream chest ruff & belly
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), creamMat);
  chest.scale.set(0.85, 1.05, 0.9);
  chest.position.set(0, 0.28, 0.19);
  bodyGroup.add(chest);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.13, 12), furMat);
  neck.position.set(0, 0.37, 0.2);
  neck.rotation.x = 0.45;
  bodyGroup.add(neck);

  // Detailed Feline Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.45, 0.25);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.132, 16, 14), furMat);
  cranium.scale.set(1.06, 0.96, 1.02);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Sculpted cheeks & whisker pads
  [-0.04, 0.04].forEach((mx) => {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), creamMat);
    pad.position.set(mx, -0.032, 0.108);
    pad.scale.set(1.0, 0.85, 0.92);
    headGroup.add(pad);
  });
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), creamMat);
  chin.position.set(0, -0.068, 0.092);
  headGroup.add(chin);

  // Pink nose leather
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.026, 3), noseMat);
  nose.rotation.x = Math.PI / 2;
  nose.rotation.z = Math.PI;
  nose.position.set(0, -0.01, 0.145);
  headGroup.add(nose);

  // Expressive green-amber cat eyes with vertical slit pupils
  addRealisticEyePair(headGroup, 0.056, 0.024, 0.095, 0.029, 0x65a30d, true);

  // 6 fine whiskers (misai)
  addWhiskers(headGroup, 0.052, -0.028, 0.128, 0.13);

  // Pointed ears with pink inner pinna
  [-1, 1].forEach((side) => {
    const earOuter = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.115, 4), furMat);
    earOuter.position.set(side * 0.078, 0.132, 0.01);
    earOuter.rotation.z = side * -0.22;
    earOuter.rotation.y = side * 0.25;

    const earInner = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.085, 4), earInnerMat);
    earInner.position.set(side * 0.078, 0.125, 0.025);
    earInner.rotation.z = side * -0.22;
    earInner.rotation.y = side * 0.25;
    headGroup.add(earOuter, earInner);
  });

  // Red collar with gold bell
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 8, 16), collarMat);
  collar.rotation.x = Math.PI / 2 + 0.3;
  collar.position.set(0, -0.09, -0.02);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), bellMat);
  bell.position.set(0, -0.105, 0.08);
  headGroup.add(collar, bell);
  bodyGroup.add(headGroup);

  // 4 Articulated Legs + Paws
  const makeCatLeg = (lx: number, lz: number, isBack: boolean) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, 0.23, lz);
    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(isBack ? 0.044 : 0.038, 0.08, 4, 8),
      furMat,
    );
    thigh.position.y = -0.055;
    thigh.rotation.x = isBack ? -0.22 : 0.08;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.12, 8), creamMat);
    shin.position.set(0, -0.145, isBack ? -0.02 : 0.01);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), creamMat);
    paw.scale.set(1.0, 0.65, 1.32);
    paw.position.set(0, -0.205, isBack ? 0.005 : 0.022);
    pivot.add(thigh, shin, paw);
    bodyGroup.add(pivot);
    return pivot;
  };

  const frontLeftLeg = makeCatLeg(-0.082, 0.16, false);
  const frontRightLeg = makeCatLeg(0.082, 0.16, false);
  const backLeftLeg = makeCatLeg(-0.088, -0.17, true);
  const backRightLeg = makeCatLeg(0.088, -0.17, true);

  // Curved S-shape articulated tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.31, -0.24);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.12, -0.12),
    new THREE.Vector3(0.03, 0.28, -0.17),
    new THREE.Vector3(0.05, 0.38, -0.11),
  ]);
  const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.024, 8, false), furMat);
  tail.add(tailMesh);
  bodyGroup.add(tail);

  root.add(makeContactShadow(textures.contactShadow, 0.42));
  return {
    root,
    bodyGroup,
    headGroup,
    tail,
    frontLeftLeg,
    frontRightLeg,
    backLeftLeg,
    backRightLeg,
  };
}

export interface RabbitRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  earL: THREE.Object3D;
  earR: THREE.Object3D;
  frontLeftLeg: THREE.Group;
  frontRightLeg: THREE.Group;
  backLeftLeg: THREE.Group;
  backRightLeg: THREE.Group;
}

export function createArnab(textures: ProceduralTextureSet, furHex = 0xf8fafc): RabbitRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const furMat = new THREE.MeshStandardMaterial({
    color: furHex,
    map: textures.furAlbedo,
    bumpMap: textures.furBump,
    bumpScale: 0.022,
    roughness: 0.88,
  });
  const earInnerMat = new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.72 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.42 });

  // Plump pear-shaped rabbit body
  const rabbitProfile = [
    new THREE.Vector2(0.0, -0.22),
    new THREE.Vector2(0.145, -0.17),
    new THREE.Vector2(0.18, -0.05),
    new THREE.Vector2(0.155, 0.08),
    new THREE.Vector2(0.115, 0.18),
    new THREE.Vector2(0.0, 0.22),
  ];
  const bodyGeo = new THREE.LatheGeometry(rabbitProfile, 16);
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, furMat);
  body.position.set(0, 0.19, 0);
  body.castShadow = true;
  bodyGroup.add(body);

  // Soft rabbit head with puffed cheeks, eyes, twitching pink nose & whiskers
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.31, 0.18);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), furMat);
  head.scale.set(0.96, 0.92, 1.08);
  headGroup.add(head);

  const noseBump = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), furMat);
  noseBump.position.set(0, -0.02, 0.11);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), noseMat);
  noseTip.position.set(0, -0.01, 0.152);
  headGroup.add(noseBump, noseTip);

  addRealisticEyePair(headGroup, 0.068, 0.025, 0.075, 0.024, 0x3f2412);
  addWhiskers(headGroup, 0.042, -0.022, 0.125, 0.1);

  // Long sculpted outer + pink inner ears
  const makeEar = (side: -1 | 1) => {
    const earPivot = new THREE.Group();
    earPivot.position.set(side * 0.052, 0.1, -0.02);
    earPivot.rotation.z = side * -0.16;
    earPivot.rotation.x = -0.14;

    const outer = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.17, 6, 10), furMat);
    outer.scale.set(0.95, 1.0, 0.48);
    outer.position.y = 0.095;
    const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.13, 4, 8), earInnerMat);
    inner.scale.set(0.9, 1.0, 0.35);
    inner.position.set(0, 0.095, 0.012);
    earPivot.add(outer, inner);
    headGroup.add(earPivot);
    return earPivot;
  };
  const earL = makeEar(-1);
  const earR = makeEar(1);
  bodyGroup.add(headGroup);

  // 4 Articulated Legs (bent hind haunches + long feet, slender forelegs)
  const makeFrontLeg = (lx: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, 0.14, 0.13);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.12, 8), furMat);
    arm.position.y = -0.06;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), furMat);
    paw.scale.set(1, 0.6, 1.35);
    paw.position.set(0, -0.12, 0.02);
    pivot.add(arm, paw);
    bodyGroup.add(pivot);
    return pivot;
  };
  const makeHindLeg = (lx: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, 0.15, -0.1);
    const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), furMat);
    haunch.scale.set(0.75, 1.05, 1.15);
    haunch.position.set(0, -0.03, -0.01);
    const hindFoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.12, 4, 8), furMat);
    hindFoot.rotation.x = Math.PI / 2;
    hindFoot.position.set(0, -0.125, 0.045);
    pivot.add(haunch, hindFoot);
    bodyGroup.add(pivot);
    return pivot;
  };

  const frontLeftLeg = makeFrontLeg(-0.075);
  const frontRightLeg = makeFrontLeg(0.075);
  const backLeftLeg = makeHindLeg(-0.105);
  const backRightLeg = makeHindLeg(0.105);

  // Fluffy cottontail
  const cottontail = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), furMat);
  cottontail.position.set(0, 0.19, -0.24);
  bodyGroup.add(cottontail);

  root.add(makeContactShadow(textures.contactShadow, 0.38));
  return {
    root,
    bodyGroup,
    headGroup,
    earL,
    earR,
    frontLeftLeg,
    frontRightLeg,
    backLeftLeg,
    backRightLeg,
  };
}

export interface GoatRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  tail: THREE.Object3D;
  frontLeftLeg: THREE.Group;
  frontRightLeg: THREE.Group;
  backLeftLeg: THREE.Group;
  backRightLeg: THREE.Group;
}

export function createKambing(textures: ProceduralTextureSet, furHex = 0xe5e0d5): GoatRig {
  const root = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({
    color: furHex,
    map: textures.furAlbedo,
    bumpMap: textures.furBump,
    bumpScale: 0.028,
    roughness: 0.88,
  });
  const muzzleMat = new THREE.MeshStandardMaterial({ color: 0xc2b5a3, roughness: 0.78 });
  const hornMat = new THREE.MeshStandardMaterial({
    color: 0x44403c,
    bumpMap: textures.barkBump,
    bumpScale: 0.02,
    roughness: 0.55,
  });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.7 });

  // Sculpted barrel torso via Lathe profile
  const goatProfile = [
    new THREE.Vector2(0.0, -0.44),
    new THREE.Vector2(0.19, -0.36),
    new THREE.Vector2(0.255, -0.14),
    new THREE.Vector2(0.265, 0.06),
    new THREE.Vector2(0.23, 0.28),
    new THREE.Vector2(0.16, 0.4),
    new THREE.Vector2(0.0, 0.44),
  ];
  const bodyGeo = new THREE.LatheGeometry(goatProfile, 16);
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, furMat);
  body.scale.set(0.92, 1.05, 1.0);
  body.position.y = 0.56;
  body.castShadow = true;
  root.add(body);

  // Muscular neck joining chest to head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.165, 0.34, 12), furMat);
  neck.position.set(0, 0.71, 0.34);
  neck.rotation.x = 0.55;
  neck.castShadow = true;
  root.add(neck);

  // 4 Articulated Legs + Cloven Hooves
  const makeGoatLeg = (lx: number, lz: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, 0.43, lz);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.045, 0.22, 8), furMat);
    upper.position.y = -0.1;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.17, 8), muzzleMat);
    lower.position.y = -0.27;
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.07, 8), hoofMat);
    hoof.position.y = -0.38;
    pivot.add(upper, lower, hoof);
    root.add(pivot);
    return pivot;
  };

  const frontLeftLeg = makeGoatLeg(-0.135, 0.25);
  const frontRightLeg = makeGoatLeg(0.135, 0.25);
  const backLeftLeg = makeGoatLeg(-0.145, -0.26);
  const backRightLeg = makeGoatLeg(0.145, -0.26);

  // Detailed Goat Head: tapered snout, nostrils, realistic eyes, drooping ears, beard, curved ribbed horns
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.85, 0.44);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), furMat);
  cranium.scale.set(0.92, 0.96, 1.15);
  headGroup.add(cranium);

  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.105, 0.22, 12), muzzleMat);
  snout.rotation.x = Math.PI / 2 + 0.25;
  snout.position.set(0, -0.04, 0.15);
  headGroup.add(snout);

  const muzzleTip = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), muzzleMat);
  muzzleTip.scale.set(0.96, 0.78, 0.95);
  muzzleTip.position.set(0, -0.07, 0.25);
  headGroup.add(muzzleTip);

  // Horizontal-pupil amber goat eyes
  addRealisticEyePair(headGroup, 0.095, 0.035, 0.075, 0.028, 0xd97706);

  // Drooping sculpted goat ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.13, 4, 8), furMat);
    ear.scale.set(1.0, 1.0, 0.38);
    ear.position.set(side * 0.145, 0.01, -0.01);
    ear.rotation.z = side * 0.85;
    ear.rotation.y = side * -0.2;
    headGroup.add(ear);
  });

  // Chin Beard (Janggut) built with layered tufts
  const beardMain = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.17, 7), furMat);
  beardMain.rotation.x = Math.PI + 0.18;
  beardMain.position.set(0, -0.165, 0.16);
  const beardTuft = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.13, 6), muzzleMat);
  beardTuft.rotation.x = Math.PI + 0.1;
  beardTuft.position.set(0, -0.185, 0.125);
  headGroup.add(beardMain, beardTuft);

  // Swept-back curved horns via TubeGeometry
  [-1, 1].forEach((side) => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(side * 0.055, 0.1, 0.0),
      new THREE.Vector3(side * 0.1, 0.24, -0.08),
      new THREE.Vector3(side * 0.14, 0.27, -0.22),
    );
    const horn = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.028, 8, false), hornMat);
    horn.castShadow = true;
    headGroup.add(horn);
  });

  root.add(headGroup);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.17, 7), furMat);
  tail.position.set(0, 0.68, -0.45);
  tail.rotation.x = -0.65;
  root.add(tail);

  root.add(makeContactShadow(textures.contactShadow, 0.65));
  return {
    root,
    headGroup,
    tail,
    frontLeftLeg,
    frontRightLeg,
    backLeftLeg,
    backRightLeg,
  };
}

export interface ChickenRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
}

export function createAyam(
  textures: ProceduralTextureSet,
  isRooster = true,
  plumageHex = isRooster ? 0xb45309 : 0xd6b078,
): ChickenRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: plumageHex,
    map: textures.featherAlbedo,
    bumpMap: textures.featherBump,
    bumpScale: 0.025,
    roughness: 0.72,
  });
  const breastMat = new THREE.MeshStandardMaterial({
    color: isRooster ? 0x292524 : plumageHex,
    map: textures.featherAlbedo,
    bumpMap: textures.featherBump,
    bumpScale: 0.02,
    roughness: 0.74,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: isRooster ? 0x115e59 : 0x57412b,
    map: textures.featherAlbedo,
    roughness: 0.45,
    metalness: isRooster ? 0.18 : 0.02,
  });
  const combMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55 });

  // Plump sculpted chicken torso
  const chickenProfile = [
    new THREE.Vector2(0.0, -0.2),
    new THREE.Vector2(0.11, -0.15),
    new THREE.Vector2(0.165, -0.03),
    new THREE.Vector2(0.17, 0.08),
    new THREE.Vector2(0.125, 0.17),
    new THREE.Vector2(0.0, 0.21),
  ];
  const torsoGeo = new THREE.LatheGeometry(chickenProfile, 16);
  torsoGeo.rotateX(Math.PI / 2);
  const torso = new THREE.Mesh(torsoGeo, bodyMat);
  torso.scale.set(0.92, 0.96, 1.0);
  torso.position.set(0, 0.3, 0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  const breast = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), breastMat);
  breast.scale.set(0.95, 1.05, 0.92);
  breast.position.set(0, 0.29, 0.11);
  bodyGroup.add(breast);

  // Layered Feather Wings
  const makeChickenWing = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.145, 0.33, 0.02);
    const primary = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), bodyMat);
    primary.scale.set(0.35, 0.72, 1.38);
    primary.position.set(side * 0.01, -0.02, -0.04);
    const tips = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.15), tailMat);
    tips.position.set(side * 0.015, -0.04, -0.13);
    tips.rotation.x = 0.22;
    pivot.add(primary, tips);
    bodyGroup.add(pivot);
    return pivot;
  };
  const leftWing = makeChickenWing(-1);
  const rightWing = makeChickenWing(1);

  // Fanned arched tail plumes
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.36, -0.18);
  const plumeCount = isRooster ? 5 : 3;
  for (let i = 0; i < plumeCount; i++) {
    const offset = (i - (plumeCount - 1) / 2) * 0.16;
    const plume = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.028, isRooster ? 0.22 : 0.13, 4, 8),
      tailMat,
    );
    plume.scale.set(0.45, 1.0, 1.15);
    plume.position.set(offset * 0.18, isRooster ? 0.1 : 0.06, -0.07);
    plume.rotation.x = isRooster ? -0.75 : -0.52;
    plume.rotation.z = -offset * 0.9;
    tailGroup.add(plume);
  }
  bodyGroup.add(tailGroup);

  // Articulated Neck & Head (Beak, Red Scalloped Comb / Balung, Wattles, Clear Eyes)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.42, 0.16);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.088, 0.17, 10), bodyMat);
  neck.position.set(0, 0.06, 0.01);
  neck.rotation.x = 0.18;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), bodyMat);
  head.position.set(0, 0.16, 0.04);
  headGroup.add(neck, head);

  addRealisticEyePair(headGroup, 0.056, 0.175, 0.068, 0.018, 0xd97706);

  // 2-part curved beak (Paruh)
  const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.085, 8), beakMat);
  upperBeak.rotation.x = Math.PI / 2 + 0.15;
  upperBeak.position.set(0, 0.158, 0.138);
  const lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.065, 6), beakMat);
  lowerBeak.rotation.x = Math.PI / 2;
  lowerBeak.position.set(0, 0.142, 0.126);
  headGroup.add(upperBeak, lowerBeak);

  // Scalloped Multi-Lobe Red Comb (Balung)
  const combLobes = isRooster ? [0.028, 0.034, 0.032, 0.026] : [0.018, 0.02, 0.016];
  combLobes.forEach((rad, idx) => {
    const lobe = new THREE.Mesh(new THREE.SphereGeometry(rad, 8, 6), combMat);
    lobe.scale.set(0.55, 1.35, 0.9);
    lobe.position.set(0, 0.238 + (idx === 1 ? 0.012 : 0), 0.085 - idx * 0.028);
    headGroup.add(lobe);
  });

  // Twin Red Wattles under beak
  [-0.02, 0.02].forEach((wx) => {
    const wattle = new THREE.Mesh(new THREE.SphereGeometry(isRooster ? 0.024 : 0.014, 8, 6), combMat);
    wattle.scale.set(0.6, 1.4, 0.85);
    wattle.position.set(wx, 0.115, 0.105);
    headGroup.add(wattle);
  });
  bodyGroup.add(headGroup);

  // Scaled Yellow Legs + 3 Forward Toes + Rear Claw
  const makeChickenLeg = (lx: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, 0.22, 0.0);
    const drumstick = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), bodyMat);
    drumstick.scale.set(0.85, 1.25, 0.95);
    drumstick.position.y = -0.04;
    const tarsus = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.013, 0.14, 7), legMat);
    tarsus.position.y = -0.14;
    pivot.add(drumstick, tarsus);

    [-0.32, 0, 0.32].forEach((ang) => {
      const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.075, 5), legMat);
      toe.rotation.x = Math.PI / 2;
      toe.rotation.z = -ang;
      toe.position.set(Math.sin(ang) * 0.032, -0.21, 0.035);
      pivot.add(toe);
    });
    const rearToe = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.005, 0.04, 5), legMat);
    rearToe.rotation.x = Math.PI / 2;
    rearToe.position.set(0, -0.205, -0.02);
    pivot.add(rearToe);

    bodyGroup.add(pivot);
    return pivot;
  };

  const leftLeg = makeChickenLeg(-0.072);
  const rightLeg = makeChickenLeg(0.072);

  root.add(makeContactShadow(textures.contactShadow, 0.32));
  return { root, bodyGroup, headGroup, leftWing, rightWing, leftLeg, rightLeg };
}

export interface DuckRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  leftWing: THREE.Object3D;
  rightWing: THREE.Object3D;
}

export function createItik(textures: ProceduralTextureSet, isWhite = true): DuckRig {
  const root = new THREE.Group();
  const featherMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xfefce8 : 0x78350f,
    map: textures.featherAlbedo,
    bumpMap: textures.featherBump,
    bumpScale: 0.018,
    roughness: 0.7,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xfefce8 : 0x065f46,
    roughness: 0.52,
  });
  const billMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.38 });

  const duckProfile = [
    new THREE.Vector2(0.0, -0.26),
    new THREE.Vector2(0.13, -0.18),
    new THREE.Vector2(0.18, -0.02),
    new THREE.Vector2(0.165, 0.14),
    new THREE.Vector2(0.1, 0.24),
    new THREE.Vector2(0.0, 0.27),
  ];
  const bodyGeo = new THREE.LatheGeometry(duckProfile, 16);
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, featherMat);
  body.scale.set(0.95, 0.85, 1.0);
  body.position.y = 0.22;
  body.castShadow = true;
  root.add(body);

  const makeDuckWing = (side: -1 | 1) => {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), featherMat);
    wing.scale.set(0.32, 0.65, 1.45);
    wing.position.set(side * 0.16, 0.24, -0.02);
    root.add(wing);
    return wing;
  };
  const leftWing = makeDuckWing(-1);
  const rightWing = makeDuckWing(1);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.34, 0.2);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.08, 0.19, 10), headMat);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), headMat);
  head.position.y = 0.12;
  addRealisticEyePair(headGroup, 0.068, 0.14, 0.048, 0.019, 0x1e293b);

  const bill = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.08, 4, 8), billMat);
  bill.rotation.x = Math.PI / 2;
  bill.scale.set(1.3, 1.0, 0.45);
  bill.position.set(0, 0.1, 0.12);
  headGroup.add(neck, head, bill);
  root.add(headGroup);

  [-0.08, 0.08].forEach((fx) => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.022, 0.12), billMat);
    foot.position.set(fx, 0.018, 0.04);
    root.add(foot);
  });

  root.add(makeContactShadow(textures.contactShadow, 0.34));
  return { root, headGroup, leftWing, rightWing };
}


