import * as THREE from 'three';
import { getOutfitOption, type GenderId, type OutfitId } from '../game/nahawandData';

export interface SculptedHumanOptions {
  gender: GenderId;
  outfitId?: OutfitId;
  faceDirection: 'negZ' | 'posZ';
  customColors?: {
    topColor: number;
    bottomColor: number;
    accentColor: number;
    headwear: 'kopiah' | 'tudung' | 'terendak' | 'none';
    accessory?: 'kitab' | 'bakul' | 'dayung' | 'tasbih' | 'none';
    skinColor?: number;
    hairColor?: number;
  };
}

export interface SculptedHumanParts {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShoe: THREE.Object3D;
  rightShoe: THREE.Object3D;
}

function makeShoeGroup(shoeMat: THREE.MeshStandardMaterial, soleMat: THREE.MeshStandardMaterial, dirZ: number): THREE.Group {
  const shoe = new THREE.Group();

  // Curved sneaker/shoe rubber sole
  const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.12, 4, 10), soleMat);
  sole.rotation.x = Math.PI / 2;
  sole.scale.set(1.0, 1.0, 0.48);
  sole.position.set(0, 0.026, dirZ * 0.032);
  sole.castShadow = true;

  // Sculpted upper shoe vamp + rounded toe
  const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.105, 5, 10), shoeMat);
  upper.rotation.x = Math.PI / 2;
  upper.scale.set(0.95, 1.0, 0.85);
  upper.position.set(0, 0.054, dirZ * 0.03);
  upper.castShadow = true;

  // Heel collar cuff
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.06, 10), shoeMat);
  collar.position.set(0, 0.075, -dirZ * 0.018);

  shoe.add(sole, upper, collar);
  return shoe;
}

function makeHandGroup(
  skinMat: THREE.MeshStandardMaterial,
  sideSign: -1 | 1,
  dirZ: number,
): THREE.Group {
  const hand = new THREE.Group();

  // Palm (flattened oval)
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), skinMat);
  palm.scale.set(0.62, 1.08, 0.85);
  palm.position.set(0, -0.02, 0);
  palm.castShadow = true;

  // Grouped four-finger curve
  const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.045, 4, 8), skinMat);
  fingers.scale.set(0.56, 1.0, 0.82);
  fingers.position.set(0, -0.068, dirZ * 0.008);
  fingers.rotation.x = dirZ * 0.12;

  // Sculpted thumb angling forward/inward
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.032, 4, 6), skinMat);
  thumb.position.set(-sideSign * 0.018, -0.032, dirZ * 0.035);
  thumb.rotation.x = dirZ * 0.45;
  thumb.rotation.z = -sideSign * 0.35;

  hand.add(palm, fingers, thumb);
  return hand;
}

export function buildSculptedHuman(opts: SculptedHumanOptions): SculptedHumanParts {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const dirZ = opts.faceDirection === 'negZ' ? -1 : 1;
  const isFemale = opts.gender === 'perempuan';
  const outfit = getOutfitOption(opts.outfitId);

  const topHex = opts.customColors?.topColor ?? outfit.topColor;
  const bottomHex = opts.customColors?.bottomColor ?? outfit.bottomColor;
  const accentHex = opts.customColors?.accentColor ?? outfit.accentColor;
  const skinHex = opts.customColors?.skinColor ?? 0xd89b72;
  const hairHex = opts.customColors?.hairColor ?? 0x1b1614;

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: skinHex,
    roughness: 0.56,
    metalness: 0.02,
    sheen: 0.16,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0xf6c5a3),
  });

  const topMat = new THREE.MeshPhysicalMaterial({
    color: topHex,
    roughness: 0.62,
    metalness: 0.04,
    sheen: 0.45,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(topHex).lerp(new THREE.Color(0xffffff), 0.42),
  });

  const bottomMat = new THREE.MeshStandardMaterial({
    color: bottomHex,
    roughness: 0.74,
    metalness: 0.04,
  });

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: accentHex,
    roughness: 0.34,
    metalness: 0.28,
    sheen: 0.55,
    sheenColor: new THREE.Color(0xfef3c7),
  });

  const hairMat = new THREE.MeshPhysicalMaterial({
    color: hairHex,
    roughness: 0.62,
    metalness: 0.04,
    sheen: 0.28,
    sheenColor: new THREE.Color(0x475569),
  });

  const headwearMat = new THREE.MeshPhysicalMaterial({
    color: opts.customColors ? 0xfef3c7 : outfit.headwearColor,
    roughness: 0.6,
    metalness: 0.02,
    sheen: 0.5,
    sheenColor: new THREE.Color(0xffffff),
  });

  const shoeMat = new THREE.MeshStandardMaterial({
    color: opts.outfitId === 'sukan_cergas' ? 0x1e293b : 0x261c17,
    roughness: 0.58,
    metalness: 0.08,
  });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 });

  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.22 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.15 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xb56456, roughness: 0.52 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.22,
    metalness: 0.86,
  });

  // -------------------------------------------------------------------
  // 1. ANATOMICAL TORSO (LatheGeometry: hips -> waist -> chest -> collar)
  // -------------------------------------------------------------------
  const hipR = isFemale ? 0.18 : 0.172;
  const waistR = isFemale ? 0.142 : 0.162;
  const chestR = isFemale ? 0.184 : 0.202;
  const torsoPts = [
    new THREE.Vector2(0.01, 0.78),
    new THREE.Vector2(hipR, 0.81),
    new THREE.Vector2(hipR * 0.96, 0.91),
    new THREE.Vector2(waistR, 1.04),
    new THREE.Vector2(chestR * 0.96, 1.2),
    new THREE.Vector2(chestR * 1.02, 1.33),
    new THREE.Vector2(chestR * 0.84, 1.4),
    new THREE.Vector2(0.075, 1.43),
    new THREE.Vector2(0.0, 1.435),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 20);
  const torso = new THREE.Mesh(torsoGeo, topMat);
  torso.scale.set(1.12, 1.0, 0.72);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Shirt Collar / Cekak Musang Rim
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.018, 8, 18), accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.425, 0);
  bodyGroup.add(collar);

  // Front Placket / Button Line (flush to chest profile)
  const placket = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.013, 0.14, 4, 6),
    accentMat,
  );
  placket.scale.set(0.78, 1.0, 0.4);
  placket.position.set(0, 1.3, dirZ * (chestR * 0.72));
  bodyGroup.add(placket);

  // Sculpted Neck
  const neckGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.068, 1.41),
      new THREE.Vector2(0.056, 1.47),
      new THREE.Vector2(0.054, 1.54),
    ],
    14,
  );
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.castShadow = true;
  bodyGroup.add(neck);

  // Lower Garment: Kain Sarong / Baju Kurung Skirt / Sampin / Belt (clearly proud of torso hipR to prevent Z-fighting)
  const usesLongSkirt =
    opts.customColors !== undefined ||
    (isFemale && (outfit.id === 'melayu_tradisi' || outfit.id === 'sut_nilam' || outfit.id === 'marjan_klasik'));

  if (usesLongSkirt) {
    // Draped flowing Kain / Skirt down to ankles (y=0.14..0.88)
    const skirtPts = [
      new THREE.Vector2(0.184, 0.88),
      new THREE.Vector2(0.198, 0.78),
      new THREE.Vector2(0.218, 0.56),
      new THREE.Vector2(0.238, 0.34),
      new THREE.Vector2(0.255, 0.16),
      new THREE.Vector2(0.22, 0.15),
    ];
    const skirtGeo = new THREE.LatheGeometry(skirtPts, 20);
    const skirt = new THREE.Mesh(skirtGeo, bottomMat);
    skirt.scale.set(1.08, 1.0, 0.78);
    skirt.castShadow = true;
    bodyGroup.add(skirt);

    // Waist sash / belt trim (clear outside torso & skirt)
    const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.196, 0.2, 0.085, 18), accentMat);
    sash.scale.set(1.12, 1.0, 0.77);
    sash.position.y = 0.88;
    bodyGroup.add(sash);
  } else if (outfit.hasSampin && !isFemale) {
    // Traditional Baju Melayu Sampin Songket wrap around waist & thighs
    const sampinPts = [
      new THREE.Vector2(0.194, 0.9),
      new THREE.Vector2(0.21, 0.78),
      new THREE.Vector2(0.22, 0.62),
      new THREE.Vector2(0.224, 0.52),
    ];
    const sampin = new THREE.Mesh(new THREE.LatheGeometry(sampinPts, 20), accentMat);
    sampin.scale.set(1.13, 1.0, 0.78);
    sampin.castShadow = true;
    bodyGroup.add(sampin);

    // Gold waist buckle (Kepala Sampin)
    const buckle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.024, 12), goldMat);
    buckle.rotation.x = Math.PI / 2;
    buckle.position.set(0, 0.84, dirZ * 0.165);
    bodyGroup.add(buckle);
  } else {
    // Tailored Waistbelt / Tunic Hem (cleanly outside hipR * 1.12 without Z-fighting)
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.198, 0.06, 18), accentMat);
    belt.scale.set(1.12, 1.0, 0.77);
    belt.position.y = 0.825;
    bodyGroup.add(belt);
  }

  // Explorer Daypack (sleek rounded multi-part pack, ONLY when outfit.hasBackpack is true)
  if (!opts.customColors && outfit.hasBackpack) {
    const packMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.68 });
    const packBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.18, 6, 12), packMat);
    packBody.scale.set(1.2, 1.0, 0.65);
    packBody.position.set(0, 1.14, -dirZ * 0.19);
    packBody.castShadow = true;
    const flap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), accentMat);
    flap.scale.set(1.18, 0.55, 0.65);
    flap.position.set(0, 1.25, -dirZ * 0.2);
    bodyGroup.add(packBody, flap);
  }

  // -------------------------------------------------------------------
  // 2. SCULPTED HEAD, EARS, REALISTIC FACE (EYES/BROWS/NOSE/SMILE) & HAIR
  // -------------------------------------------------------------------
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.54;
  bodyGroup.add(headGroup);

  // Cranium + Cheek/Jaw blend (oval human head rather than plain ball)
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 16), skinMat);
  cranium.position.y = 0.145;
  cranium.scale.set(0.92, 1.08, 0.98);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 12), skinMat);
  jaw.position.set(0, 0.075, dirZ * 0.032);
  jaw.scale.set(0.86, 0.92, 0.92);
  headGroup.add(jaw);

  // Ears (Left & Right)
  const earGeo = new THREE.SphereGeometry(0.032, 10, 8);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.scale.set(0.45, 1.15, 0.72);
  leftEar.position.set(-0.15, 0.135, 0);
  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.scale.set(0.45, 1.15, 0.72);
  rightEar.position.set(0.15, 0.135, 0);
  headGroup.add(leftEar, rightEar);

  // Realistic Eyes (Sclera + Iris + Pupil + Specular Catchlight)
  const eyeZ = dirZ * 0.146;
  const eyeY = 0.152;
  [-0.052, 0.052].forEach((ex, idx) => {
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(ex, eyeY, eyeZ);
    eyeSocket.rotation.y = dirZ * (idx === 0 ? -0.14 : 0.14);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), scleraMat);
    sclera.scale.set(1.15, 0.78, 0.55);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 10, 8), irisMat);
    iris.scale.set(1.0, 1.0, 0.5);
    iris.position.set(0, 0, dirZ * 0.008);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 6), pupilMat);
    pupil.scale.set(1.0, 1.0, 0.5);
    pupil.position.set(0, 0, dirZ * 0.012);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 6, 6), glintMat);
    glint.position.set(0.0045, 0.0045, dirZ * 0.015);

    eyeSocket.add(sclera, iris, pupil, glint);
    headGroup.add(eyeSocket);

    // Eyebrow arch
    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0055, 6, 10, Math.PI * 0.72), hairMat);
    brow.position.set(ex, eyeY + 0.024, eyeZ + dirZ * 0.004);
    brow.rotation.z = Math.PI * 0.14 + (idx === 0 ? 0.08 : -0.08);
    headGroup.add(brow);
  });

  // Sculpted Nose (bridge + subtle tip)
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.028, 4, 6), skinMat);
  noseBridge.position.set(0, 0.125, dirZ * 0.158);
  noseBridge.rotation.x = dirZ * 0.28;
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), skinMat);
  noseTip.position.set(0, 0.108, dirZ * 0.166);
  headGroup.add(noseBridge, noseTip);

  // Warm Natural Smiling Mouth
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0055, 6, 12, Math.PI * 0.78), lipMat);
  smile.position.set(0, 0.072, dirZ * 0.142);
  smile.rotation.z = Math.PI * 1.11;
  smile.rotation.x = dirZ * 0.18;
  headGroup.add(smile);

  // Hair & Headwear Layering
  const customHeadwear = opts.customColors?.headwear;
  const showTudung =
    customHeadwear === 'tudung' || (!customHeadwear && isFemale);
  const showSongkok =
    customHeadwear === 'kopiah' ||
    (!customHeadwear && !isFemale && (outfit.headwearStyle === 'tradisi' || outfit.headwearStyle === 'kopiah'));
  const showCap = !customHeadwear && !isFemale && outfit.id === 'kembara_alam';
  const showTerendak = customHeadwear === 'terendak';

  if (showTudung) {
    // Frame face gracefully with sleek head contour + shawl drape
    leftEar.visible = false;
    rightEar.visible = false;

    const hijabShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.74),
      headwearMat,
    );
    hijabShell.position.set(0, 0.146, -dirZ * 0.018);
    hijabShell.scale.set(0.95, 1.06, 1.01);
    hijabShell.rotation.x = -dirZ * 0.08;
    hijabShell.castShadow = true;
    headGroup.add(hijabShell);

    // Fitted inner face-framing band
    const wrapBand = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.017, 8, 20), headwearMat);
    wrapBand.scale.set(0.96, 1.06, 0.72);
    wrapBand.position.set(0, 0.128, dirZ * 0.036);
    headGroup.add(wrapBand);

    // Smooth front & back shawl drape over neck/collarbone
    const drapePts = [
      new THREE.Vector2(0.125, 0.05),
      new THREE.Vector2(0.15, -0.04),
      new THREE.Vector2(0.18, -0.15),
      new THREE.Vector2(0.192, -0.23),
    ];
    const drape = new THREE.Mesh(new THREE.LatheGeometry(drapePts, 18), headwearMat);
    drape.scale.set(1.04, 1.0, 0.76);
    drape.castShadow = true;
    headGroup.add(drape);

    if (usesLongSkirt) {
      const brooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), goldMat);
      brooch.position.set(0, -0.045, dirZ * 0.122);
      headGroup.add(brooch);
    }
  } else {
    // Full sculpted human hair (crown, back volume, side locks & fringe)
    const wearsFittedHeadwear = showSongkok || showCap || showTerendak;
    const hairCrown = new THREE.Mesh(
      new THREE.SphereGeometry(wearsFittedHeadwear ? 0.162 : 0.172, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    hairCrown.position.set(0, wearsFittedHeadwear ? 0.144 : 0.152, -dirZ * 0.01);
    hairCrown.scale.set(
      wearsFittedHeadwear ? 0.92 : 0.95,
      wearsFittedHeadwear ? 0.96 : 1.06,
      wearsFittedHeadwear ? 0.97 : 1.02,
    );
    hairCrown.rotation.x = -dirZ * 0.18;
    hairCrown.castShadow = true;
    headGroup.add(hairCrown);

    // Back nape hair volume
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 10), hairMat);
    hairBack.position.set(0, 0.115, -dirZ * 0.036);
    hairBack.scale.set(0.92, 0.88, 0.88);
    headGroup.add(hairBack);

    // Temple sideburns
    [-0.132, 0.132].forEach((sx) => {
      const sideLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.055, 4, 6), hairMat);
      sideLock.position.set(sx, 0.145, dirZ * 0.045);
      headGroup.add(sideLock);
    });

    if (!showSongkok && !showCap && !showTerendak) {
      // Sculpted styled hair tufts & neat swept fringe
      const tuftMain = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), hairMat);
      tuftMain.scale.set(1.25, 0.55, 1.1);
      tuftMain.position.set(0.01, 0.305, dirZ * 0.025);
      tuftMain.rotation.x = dirZ * 0.15;
      const fringe = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.095, 4, 8), hairMat);
      fringe.rotation.z = Math.PI / 2 - 0.18;
      fringe.position.set(0.02, 0.252, dirZ * 0.115);
      headGroup.add(tuftMain, fringe);
    }

    if (showSongkok) {
      if (outfit.headwearStyle === 'kopiah' || customHeadwear === 'kopiah') {
        const kopiah = new THREE.Mesh(
          new THREE.LatheGeometry(
            [
              new THREE.Vector2(0.16, 0.205),
              new THREE.Vector2(0.158, 0.28),
              new THREE.Vector2(0.144, 0.326),
              new THREE.Vector2(0.092, 0.348),
              new THREE.Vector2(0.0, 0.354),
            ],
            18,
          ),
          outfit.headwearStyle === 'kopiah' && !customHeadwear
            ? headwearMat
            : new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.78 }),
        );
        kopiah.castShadow = true;
        headGroup.add(kopiah);
      } else {
        // Tapered Velvet Songkok sitting neatly on brow
        const songkok = new THREE.Mesh(
          new THREE.CylinderGeometry(0.144, 0.158, 0.115, 20),
          new THREE.MeshPhysicalMaterial({
            color: 0x111827,
            roughness: 0.72,
            sheen: 0.45,
            sheenColor: new THREE.Color(0x475569),
          }),
        );
        songkok.scale.set(0.95, 1.0, 1.06);
        songkok.position.set(0, 0.278, -dirZ * 0.005);
        songkok.castShadow = true;
        const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), goldMat);
        pin.position.set(0.058, 0.285, dirZ * 0.15);
        headGroup.add(songkok, pin);
      }
    } else if (showCap) {
      const crownCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.175, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
        headwearMat,
      );
      crownCap.position.set(0, 0.175, -dirZ * 0.008);
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.155, 0.165, 0.022, 14, 1, false, 0, Math.PI),
        headwearMat,
      );
      visor.rotation.y = dirZ === -1 ? Math.PI / 2 : -Math.PI / 2;
      visor.position.set(0, 0.23, dirZ * 0.125);
      headGroup.add(crownCap, visor);
    } else if (showTerendak) {
      const brim = new THREE.Mesh(
        new THREE.ConeGeometry(0.36, 0.18, 16),
        new THREE.MeshStandardMaterial({ color: 0xd9b372, roughness: 0.84 }),
      );
      brim.position.y = 0.31;
      brim.castShadow = true;
      headGroup.add(brim);
    }
  }

  // -------------------------------------------------------------------
  // 3. SCULPTED ARMS, ELBOWS & HANDS (Shoulder Pivot)
  // -------------------------------------------------------------------
  const upperSleeveGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.054, 0.0),
      new THREE.Vector2(0.056, -0.09),
      new THREE.Vector2(0.049, -0.2),
      new THREE.Vector2(0.045, -0.23),
    ],
    12,
  );
  const forearmGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.044, -0.22),
      new THREE.Vector2(0.042, -0.32),
      new THREE.Vector2(0.032, -0.44),
    ],
    12,
  );
  const shortSleeves = !opts.customColors && outfit.id === 'sukan_cergas' && !isFemale;
  const forearmMat = shortSleeves ? skinMat : topMat;

  const shoulderX = isFemale ? 0.194 : 0.212;
  const shoulderY = 1.355;

  const buildArm = (sideSign: -1 | 1) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(sideSign * shoulderX, shoulderY, 0);

    // Smooth blended deltoid socket tucked cleanly into upper chest
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), topMat);
    shoulderCap.scale.set(0.92, 1.08, 0.85);
    shoulderCap.position.set(-sideSign * 0.008, -0.004, 0);

    const upper = new THREE.Mesh(upperSleeveGeo, topMat);
    upper.castShadow = true;
    const fore = new THREE.Mesh(forearmGeo, forearmMat);
    fore.castShadow = true;

    // Subtle flush sleeve cuff matching arm radius
    const wristCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.035, 0.026, 12), accentMat);
    wristCuff.position.y = shortSleeves ? -0.22 : -0.425;

    const hand = makeHandGroup(skinMat, sideSign, dirZ);
    hand.position.set(0, -0.445, 0);

    armGroup.add(shoulderCap, upper, fore, wristCuff, hand);
    return armGroup;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  bodyGroup.add(leftArm, rightArm);

  // Villager / custom handheld accessories
  if (opts.customColors?.accessory === 'kitab') {
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.2, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45 }),
    );
    book.position.set(0.04, -0.48, dirZ * 0.08);
    leftArm.add(book);
  } else if (opts.customColors?.accessory === 'bakul') {
    const basket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.1, 0.15, 10),
      new THREE.MeshStandardMaterial({ color: 0xd9b372, roughness: 0.85 }),
    );
    basket.position.set(0.03, -0.52, dirZ * 0.07);
    leftArm.add(basket);
  } else if (opts.customColors?.accessory === 'dayung') {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.32, 8), woodMat);
    pole.position.set(0.04, -0.18, dirZ * 0.1);
    pole.rotation.x = dirZ * 0.22;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.32, 0.028), woodMat);
    blade.position.set(0.04, -0.84, dirZ * 0.25);
    blade.rotation.x = dirZ * 0.22;
    leftArm.add(pole, blade);
  } else if (opts.customColors?.accessory === 'tasbih') {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 10), goldMat);
    loop.position.set(0, -0.52, dirZ * 0.03);
    leftArm.add(loop);
  }

  // -------------------------------------------------------------------
  // 4. SCULPTED LEGS, CALVES & SHOES (Hip Pivot y = 0.82)
  // -------------------------------------------------------------------
  const legGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.082, 0.0),
      new THREE.Vector2(0.076, -0.22),
      new THREE.Vector2(0.068, -0.38),
      new THREE.Vector2(0.072, -0.52),
      new THREE.Vector2(0.05, -0.74),
    ],
    12,
  );

  const hipX = 0.105;
  const hipY = 0.82;

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-hipX, hipY, 0);
  const leftLegMesh = new THREE.Mesh(legGeo, bottomMat);
  leftLegMesh.castShadow = true;
  const leftShoe = makeShoeGroup(shoeMat, soleMat, dirZ);
  leftShoe.position.set(0, -hipY, 0);
  leftLeg.add(leftLegMesh, leftShoe);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(hipX, hipY, 0);
  const rightLegMesh = new THREE.Mesh(legGeo, bottomMat);
  rightLegMesh.castShadow = true;
  const rightShoe = makeShoeGroup(shoeMat, soleMat, dirZ);
  rightShoe.position.set(0, -hipY, 0);
  rightLeg.add(rightLegMesh, rightShoe);

  bodyGroup.add(leftLeg, rightLeg);

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftShoe,
    rightShoe,
  };
}
