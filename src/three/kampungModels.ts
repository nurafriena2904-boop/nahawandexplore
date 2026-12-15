import * as THREE from 'three';
import type { ProceduralTextureSet } from './proceduralTextures';
import type { CollectibleItem, GenderId } from '../game/nahawandData';

export interface PlayerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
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
): PlayerRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const isAisyah = gender === 'perempuan';
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd99b6c, roughness: 0.68, metalness: 0.02 });
  const bajuMat = new THREE.MeshPhysicalMaterial({
    color: isAisyah ? 0x0f766e : 0x166534,
    roughness: 0.62,
    metalness: 0.04,
    sheen: 0.55,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(isAisyah ? 0x5eead4 : 0x86efac),
  });
  const sampinMat = new THREE.MeshPhysicalMaterial({
    color: isAisyah ? 0xf59e0b : 0xd4a34a,
    roughness: 0.36,
    metalness: 0.32,
    sheen: 0.65,
    sheenColor: new THREE.Color(0xfef08a),
  });
  const trouserMat = new THREE.MeshStandardMaterial({
    color: isAisyah ? 0x115e59 : 0x1e293b,
    roughness: 0.74,
    metalness: 0.04,
  });
  const songkokMat = new THREE.MeshPhysicalMaterial({
    color: 0x111827,
    roughness: 0.72,
    metalness: 0.04,
    sheen: 0.45,
    sheenColor: new THREE.Color(0x475569),
  });
  const tudungMat = new THREE.MeshPhysicalMaterial({
    color: 0xfef3c7,
    roughness: 0.64,
    metalness: 0.02,
    sheen: 0.6,
    sheenColor: new THREE.Color(0xffffff),
  });
  const satchelMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65, metalness: 0.1 });

  // Torso (Baju Melayu or Baju Kurung)
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, isAisyah ? 0.34 : 0.31, 0.7, 14),
    bajuMat,
  );
  torso.position.y = 1.08;
  torso.scale.set(1.12, 1, 0.72);
  torso.castShadow = true;
  bodyGroup.add(torso);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 8, 16), sampinMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.41;
  bodyGroup.add(collar);

  // Sampin or Baju Kurung lower skirt wrap
  const sampin = new THREE.Mesh(
    new THREE.CylinderGeometry(isAisyah ? 0.33 : 0.32, isAisyah ? 0.4 : 0.35, isAisyah ? 0.56 : 0.34, 14),
    isAisyah ? trouserMat : sampinMat,
  );
  sampin.position.y = isAisyah ? 0.62 : 0.76;
  sampin.scale.set(1.05, 1, 0.78);
  sampin.castShadow = true;
  bodyGroup.add(sampin);

  // Explorer satchel on back
  const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.44, 0.2), satchelMat);
  satchel.position.set(0, 1.08, 0.24);
  satchel.castShadow = true;
  bodyGroup.add(satchel);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), skinMat);
  head.position.y = 1.66;
  head.castShadow = true;
  bodyGroup.add(head);

  if (isAisyah) {
    // Tudung hood + drape + gold brooch
    const hijabTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.265, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.72),
      tudungMat,
    );
    hijabTop.position.y = 1.67;
    hijabTop.castShadow = true;
    bodyGroup.add(hijabTop);

    const hijabDrape = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.52, 14), tudungMat);
    hijabDrape.position.y = 1.42;
    hijabDrape.scale.set(1, 1, 0.76);
    hijabDrape.castShadow = true;
    bodyGroup.add(hijabDrape);

    const brooch = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.055, 0),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.88 }),
    );
    brooch.position.set(0, 1.42, -0.25);
    bodyGroup.add(brooch);
  } else {
    // Songkok + subtle gold pin accent
    const songkok = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.22, 16), songkokMat);
    songkok.position.y = 1.88;
    songkok.castShadow = true;
    bodyGroup.add(songkok);

    const pin = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.045, 0),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 }),
    );
    pin.position.set(0, 1.9, -0.23);
    bodyGroup.add(pin);
  }

  // Articulated Arms
  const armGeo = new THREE.CapsuleGeometry(0.08, 0.38, 6, 10);
  armGeo.translate(0, -0.22, 0);
  const leftArm = new THREE.Mesh(armGeo, bajuMat);
  leftArm.position.set(-0.39, 1.35, 0);
  leftArm.castShadow = true;
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, bajuMat);
  rightArm.position.set(0.39, 1.35, 0);
  rightArm.castShadow = true;
  bodyGroup.add(rightArm);

  // Articulated Legs + Shoes
  const legGeo = new THREE.CylinderGeometry(0.105, 0.085, 0.54, 10);
  legGeo.translate(0, -0.27, 0);
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.15, 0.58, 0);
  const leftLegMesh = new THREE.Mesh(legGeo, trouserMat);
  leftLegMesh.castShadow = true;
  const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.26), songkokMat);
  leftShoe.position.set(0, -0.53, -0.04);
  leftLeg.add(leftLegMesh, leftShoe);
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.15, 0.58, 0);
  const rightLegMesh = new THREE.Mesh(legGeo, trouserMat);
  rightLegMesh.castShadow = true;
  const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.26), songkokMat);
  rightShoe.position.set(0, -0.53, -0.04);
  rightLeg.add(rightLegMesh, rightShoe);
  bodyGroup.add(rightLeg);

  const shadowDisc = makeContactShadow(textures.contactShadow, 0.72);
  root.add(shadowDisc);

  return {
    root,
    bodyGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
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
    color: 0xd97706,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.03,
    roughness: 0.45,
    metalness: 0.06,
    clearcoat: 0.55,
    clearcoatRoughness: 0.25,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.74 });

  // Tapered boat hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.55, 1.25), hullMat);
  hull.position.y = 0.12;
  group.add(hull);

  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.2, 4), trimMat);
  bow.rotation.z = -Math.PI / 2;
  bow.rotation.x = Math.PI / 4;
  bow.position.set(2.2, 0.16, 0);
  group.add(bow);

  const stern = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.95, 4), trimMat);
  stern.rotation.z = Math.PI / 2;
  stern.rotation.x = Math.PI / 4;
  stern.position.set(-2.05, 0.16, 0);
  group.add(stern);

  [-0.7, 0.5].forEach((sx) => {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.1), woodMat);
    bench.position.set(sx, 0.36, 0);
    group.add(bench);
  });

  const paddle = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.14), woodMat);
  paddle.position.set(0.1, 0.44, 0.28);
  paddle.rotation.y = 0.25;
  group.add(paddle);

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
  leftFoot: THREE.Object3D;
  rightFoot: THREE.Object3D;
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
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd49566, roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: config.shirtColor, roughness: 0.64 });
  const sarongMat = new THREE.MeshStandardMaterial({ color: config.sarongColor, roughness: 0.74 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xd9b372, roughness: 0.85 });
  const kopiahMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const tudungMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.85,
  });

  // Feet peeking below sarong for walking step motion
  const footGeo = new THREE.BoxGeometry(0.11, 0.08, 0.18);
  const leftFoot = new THREE.Mesh(footGeo, kopiahMat);
  leftFoot.position.set(-0.11, 0.04, 0.03);
  const rightFoot = new THREE.Mesh(footGeo, kopiahMat);
  rightFoot.position.set(0.11, 0.04, 0.03);
  bodyGroup.add(leftFoot, rightFoot);

  // Lower body / Kain Sarong with waist trim
  const sarong = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.82, 12), sarongMat);
  sarong.position.y = 0.48;
  sarong.castShadow = true;
  bodyGroup.add(sarong);

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.62, 12), shirtMat);
  torso.position.y = 1.15;
  torso.scale.set(1.08, 1, 0.74);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Articulated Left & Right Arms (Group pivots at shoulder)
  const armGeo = new THREE.CapsuleGeometry(0.072, 0.32, 6, 8);
  armGeo.translate(0, -0.17, 0);
  const handGeo = new THREE.SphereGeometry(0.068, 8, 8);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 1.38, 0);
  const leftSleeve = new THREE.Mesh(armGeo, shirtMat);
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.set(0, -0.37, 0);
  leftArm.add(leftSleeve, leftHand);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 1.38, 0);
  const rightSleeve = new THREE.Mesh(armGeo, shirtMat);
  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.set(0, -0.37, 0);
  rightArm.add(rightSleeve, rightHand);

  // Role-specific handheld accessory on left or right hand
  if (config.accessory === 'kitab') {
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.24, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45 }),
    );
    book.position.set(0.05, -0.36, 0.08);
    leftArm.add(book);
  } else if (config.accessory === 'bakul') {
    const basket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.12, 0.16, 10),
      hatMat,
    );
    basket.position.set(0.04, -0.4, 0.08);
    leftArm.add(basket);
  } else if (config.accessory === 'dayung') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.35, 8), woodMat);
    pole.position.set(0.05, -0.1, 0.12);
    pole.rotation.x = 0.22;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.03), woodMat);
    blade.position.set(0.05, -0.78, 0.26);
    blade.rotation.x = 0.22;
    leftArm.add(pole, blade);
  } else if (config.accessory === 'tasbih') {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 10), goldMat);
    loop.position.set(0, -0.43, 0.04);
    leftArm.add(loop);
  }

  bodyGroup.add(leftArm, rightArm);

  // Head + Facial Eyes + Headwear
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.66;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const eyeGeo = new THREE.SphereGeometry(0.026, 8, 6);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.07, 0.02, 0.195);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.07, 0.02, 0.195);
  headGroup.add(eyeL, eyeR);

  if (config.headwear === 'kopiah') {
    const kopiah = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.18, 14), kopiahMat);
    kopiah.position.y = 0.18;
    headGroup.add(kopiah);
  } else if (config.headwear === 'terendak') {
    const brim = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.22, 14), hatMat);
    brim.position.y = 0.22;
    headGroup.add(brim);
  } else if (config.headwear === 'tudung') {
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.245, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.75),
      tudungMat,
    );
    const drape = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.42, 12), tudungMat);
    drape.position.y = -0.2;
    const brooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), goldMat);
    brooch.position.set(0, -0.15, 0.24);
    headGroup.add(hood, drape, brooch);
  } else {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.225, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      kopiahMat,
    );
    hair.position.y = 0.03;
    headGroup.add(hair);
  }

  bodyGroup.add(headGroup);

  // Subtle interactive ground ring when player approaches / greets NPC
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
  root.add(greetRing);

  root.add(makeContactShadow(textures.contactShadow, 0.65));

  return { root, bodyGroup, headGroup, leftArm, rightArm, leftFoot, rightFoot, greetRing };
}

// =====================================================================
// 5 ANIMAL SPECIES (Burung, Kucing, Arnab, Kambing, Itik)
// =====================================================================

export interface BirdRig {
  root: THREE.Group;
  leftWing: THREE.Object3D;
  rightWing: THREE.Object3D;
}

export function createBurung(colorHex = 0xf8fafc): BirdRig {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.62 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bodyMat);
  body.scale.set(0.85, 0.75, 1.45);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bodyMat);
  head.position.set(0, 0.1, 0.22);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 6), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.08, 0.34);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 4), tipMat);
  tail.rotation.x = -Math.PI / 2.4;
  tail.position.set(0, 0.04, -0.25);

  const wingGeo = new THREE.BoxGeometry(0.38, 0.03, 0.16);
  wingGeo.translate(0.19, 0, 0);
  const leftWing = new THREE.Mesh(wingGeo, bodyMat);
  leftWing.position.set(0.08, 0.05, 0.02);

  const rightWingGeo = new THREE.BoxGeometry(0.38, 0.03, 0.16);
  rightWingGeo.translate(-0.19, 0, 0);
  const rightWing = new THREE.Mesh(rightWingGeo, bodyMat);
  rightWing.position.set(-0.08, 0.05, 0.02);

  root.add(body, head, beak, tail, leftWing, rightWing);
  return { root, leftWing, rightWing };
}

export interface CatRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  tail: THREE.Object3D;
}

export function createKucing(textures: ProceduralTextureSet, furHex = 0xea9a48): CatRig {
  const root = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: furHex, roughness: 0.82 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.82 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.26, 6, 10), furMat);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 0.24, 0);
  body.castShadow = true;
  root.add(body);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), creamMat);
  chest.position.set(0, 0.25, 0.16);
  root.add(chest);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.42, 0.22);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), furMat);
  const earGeo = new THREE.ConeGeometry(0.055, 0.11, 4);
  const earL = new THREE.Mesh(earGeo, furMat);
  earL.position.set(-0.08, 0.13, 0);
  const earR = new THREE.Mesh(earGeo, furMat);
  earR.position.set(0.08, 0.13, 0);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 12), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -0.11;
  headGroup.add(head, earL, earR, collar);
  root.add(headGroup);

  const legGeo = new THREE.CylinderGeometry(0.04, 0.035, 0.18, 6);
  [
    [-0.09, 0.13],
    [0.09, 0.13],
    [-0.09, -0.13],
    [0.09, -0.13],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, creamMat);
    leg.position.set(lx, 0.09, lz);
    root.add(leg);
  });

  const tailGeo = new THREE.CylinderGeometry(0.028, 0.02, 0.34, 6);
  tailGeo.translate(0, 0.17, 0);
  const tail = new THREE.Mesh(tailGeo, furMat);
  tail.position.set(0, 0.26, -0.2);
  tail.rotation.x = -0.65;
  root.add(tail);

  root.add(makeContactShadow(textures.contactShadow, 0.38));
  return { root, headGroup, tail };
}

export interface RabbitRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
}

export function createArnab(textures: ProceduralTextureSet, furHex = 0xf8fafc): RabbitRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const furMat = new THREE.MeshStandardMaterial({ color: furHex, roughness: 0.85 });
  const earInnerMat = new THREE.MeshStandardMaterial({ color: 0xfca5a5, roughness: 0.75 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), furMat);
  body.scale.set(0.9, 0.88, 1.25);
  body.position.y = 0.18;
  body.castShadow = true;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), furMat);
  head.position.set(0, 0.31, 0.16);

  const earGeo = new THREE.CapsuleGeometry(0.032, 0.16, 4, 8);
  const earL = new THREE.Mesh(earGeo, furMat);
  earL.position.set(-0.055, 0.47, 0.14);
  earL.rotation.z = 0.15;
  const earR = new THREE.Mesh(earGeo, earInnerMat);
  earR.position.set(0.055, 0.47, 0.14);
  earR.rotation.z = -0.15;

  const cottontail = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), furMat);
  cottontail.position.set(0, 0.18, -0.22);

  bodyGroup.add(body, head, earL, earR, cottontail);
  root.add(makeContactShadow(textures.contactShadow, 0.34));
  return { root, bodyGroup };
}

export interface GoatRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  tail: THREE.Object3D;
}

export function createKambing(textures: ProceduralTextureSet, furHex = 0xe5e0d5): GoatRig {
  const root = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: furHex, roughness: 0.86 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.55 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.75 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.48, 8, 12), furMat);
  body.rotation.x = Math.PI / 2;
  body.position.y = 0.52;
  body.castShadow = true;
  root.add(body);

  const legGeo = new THREE.CylinderGeometry(0.05, 0.04, 0.42, 8);
  [
    [-0.14, 0.22],
    [0.14, 0.22],
    [-0.14, -0.22],
    [0.14, -0.22],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, hoofMat);
    leg.position.set(lx, 0.21, lz);
    root.add(leg);
  });

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.74, 0.38);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.34), furMat);
  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 6), furMat);
  beard.rotation.x = Math.PI;
  beard.position.set(0, -0.15, 0.1);
  const hornGeo = new THREE.ConeGeometry(0.035, 0.22, 6);
  const hornL = new THREE.Mesh(hornGeo, hornMat);
  hornL.position.set(-0.07, 0.18, -0.05);
  hornL.rotation.x = -0.45;
  const hornR = new THREE.Mesh(hornGeo, hornMat);
  hornR.position.set(0.07, 0.18, -0.05);
  hornR.rotation.x = -0.45;
  headGroup.add(head, beard, hornL, hornR);
  root.add(headGroup);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 6), furMat);
  tail.position.set(0, 0.58, -0.42);
  tail.rotation.x = -0.7;
  root.add(tail);

  root.add(makeContactShadow(textures.contactShadow, 0.62));
  return { root, headGroup, tail };
}

export interface DuckRig {
  root: THREE.Group;
  headGroup: THREE.Group;
}

export function createItik(textures: ProceduralTextureSet, isWhite = true): DuckRig {
  const root = new THREE.Group();
  const featherMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xfefce8 : 0x78350f,
    roughness: 0.72,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xfefce8 : 0x065f46,
    roughness: 0.55,
  });
  const billMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), featherMat);
  body.scale.set(0.85, 0.72, 1.32);
  body.position.y = 0.22;
  body.castShadow = true;
  root.add(body);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.34, 0.19);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.18, 8), headMat);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), headMat);
  head.position.y = 0.11;
  const bill = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.13), billMat);
  bill.position.set(0, 0.09, 0.12);
  headGroup.add(neck, head, bill);
  root.add(headGroup);

  [-0.08, 0.08].forEach((fx) => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.12), billMat);
    foot.position.set(fx, 0.02, 0.04);
    root.add(foot);
  });

  root.add(makeContactShadow(textures.contactShadow, 0.34));
  return { root, headGroup };
}

