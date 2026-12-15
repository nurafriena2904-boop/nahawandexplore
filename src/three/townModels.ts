import * as THREE from 'three';
import {
  ROUNDABOUT,
  WINDING_ROAD_PATHS,
  type TrafficSignalColor,
} from '../game/gameLogic';
import type { Vec2 } from '../game/nahawandData';
import type { ProceduralTextureSet } from './proceduralTextures';

export interface TrafficLightRig {
  axis: 'ew' | 'ns';
  redMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
}

export function updateTrafficLightRig(
  rig: TrafficLightRig,
  color: TrafficSignalColor,
): void {
  rig.redMat.emissiveIntensity = color === 'red' ? 1.8 : 0.05;
  rig.redMat.color.setHex(color === 'red' ? 0xef4444 : 0x450a0a);
  rig.amberMat.emissiveIntensity = color === 'amber' ? 1.7 : 0.05;
  rig.amberMat.color.setHex(color === 'amber' ? 0xf59e0b : 0x451a03);
  rig.greenMat.emissiveIntensity = color === 'green' ? 1.8 : 0.05;
  rig.greenMat.color.setHex(color === 'green' ? 0x22c55e : 0x052e16);
}

// Build a smooth flat ribbon mesh along a CatmullRomCurve3 on XZ ground
function buildCurvedRibbonGeometry(
  points: Vec2[],
  width: number,
  yOffset: number,
  samples = 52,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(p.x, yOffset, p.z)),
    false,
    'catmullrom',
    0.45,
  );
  const pts = curve.getSpacedPoints(samples);
  const halfW = width * 0.5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let accumDist = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (i > 0) accumDist += p.distanceTo(pts[i - 1]);
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;

    positions.push(p.x - nx * halfW, yOffset, p.z - nz * halfW);
    positions.push(p.x + nx * halfW, yOffset, p.z + nz * halfW);
    uvs.push(0, accumDist * 0.14, 1, accumDist * 0.14);

    if (i < pts.length - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeTrafficLightPole(
  axis: 'ew' | 'ns',
  poleMat: THREE.Material,
): { group: THREE.Group; rig: TrafficLightRig } {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.1, 8), poleMat);
  pole.position.y = 2.05;
  pole.castShadow = true;

  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.08), poleMat);
  arm.position.set(0.52, 3.95, 0);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.92, 0.28), poleMat);
  housing.position.set(0.95, 3.55, 0);

  const redMat = new THREE.MeshStandardMaterial({
    color: 0x450a0a,
    emissive: 0xef4444,
    emissiveIntensity: 0.05,
    roughness: 0.25,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.05,
    roughness: 0.25,
  });
  const greenMat = new THREE.MeshStandardMaterial({
    color: 0x052e16,
    emissive: 0x22c55e,
    emissiveIntensity: 0.05,
    roughness: 0.25,
  });

  const lensGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const redLens = new THREE.Mesh(lensGeo, redMat);
  redLens.position.set(0.95, 3.82, 0.12);
  const redBack = redLens.clone();
  redBack.position.z = -0.12;

  const amberLens = new THREE.Mesh(lensGeo, amberMat);
  amberLens.position.set(0.95, 3.55, 0.12);
  const amberBack = amberLens.clone();
  amberBack.position.z = -0.12;

  const greenLens = new THREE.Mesh(lensGeo, greenMat);
  greenLens.position.set(0.95, 3.28, 0.12);
  const greenBack = greenLens.clone();
  greenBack.position.z = -0.12;

  group.add(
    pole,
    arm,
    housing,
    redLens,
    redBack,
    amberLens,
    amberBack,
    greenLens,
    greenBack,
  );
  return { group, rig: { axis, redMat, amberMat, greenMat } };
}

function makeRoadSign(
  poleMat: THREE.Material,
  signColor: number,
  shape: 'circle' | 'diamond' | 'rect',
): THREE.Group {
  const group = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.35, 8), poleMat);
  post.position.y = 1.18;
  group.add(post);

  const faceMat = new THREE.MeshStandardMaterial({ color: signColor, roughness: 0.45 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });

  let plate: THREE.Mesh;
  if (shape === 'circle') {
    plate = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 16), faceMat);
    plate.rotation.x = Math.PI / 2;
  } else if (shape === 'diamond') {
    plate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.05), faceMat);
    plate.rotation.z = Math.PI / 4;
  } else {
    plate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.42, 0.05), faceMat);
  }
  plate.position.y = 2.25;

  const border = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.07), rimMat);
  border.position.y = 2.25;
  group.add(plate, border);
  return group;
}

// =====================================================================
// CURVED ROAD NETWORK, ROUNDABOUT, TRAFFIC LIGHTS, SIGNS & STREETLAMPS
// =====================================================================

export function createTownRoadNetwork(textures?: ProceduralTextureSet): {
  group: THREE.Group;
  lamps: THREE.Mesh[];
  trafficLights: TrafficLightRig[];
  roadCurves: Map<string, THREE.CatmullRomCurve3>;
} {
  const group = new THREE.Group();
  const lamps: THREE.Mesh[] = [];
  const trafficLights: TrafficLightRig[] = [];
  const roadCurves = new Map<string, THREE.CatmullRomCurve3>();

  // Calibrated dark tarmac so asphalt looks sharp & natural (never glowing grey!)
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: textures ? 0x6b7584 : 0x262f3b,
    map: textures?.asphaltAlbedo ?? null,
    bumpMap: textures?.asphaltBump ?? null,
    bumpScale: 0.035,
    roughness: 0.88,
    metalness: 0.04,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    bumpMap: textures?.stoneBump ?? null,
    bumpScale: 0.02,
    roughness: 0.85,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.6 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.0,
    roughness: 0.25,
  });

  // 1. Winding Curved Roads + Sidewalk Curbs + Center Dashed Lines
  for (const road of WINDING_ROAD_PATHS) {
    const curve = new THREE.CatmullRomCurve3(
      road.points.map((p) => new THREE.Vector3(p.x, 0.055, p.z)),
      false,
      'catmullrom',
      0.45,
    );
    roadCurves.set(road.id, curve);

    const sidewalkGeo = buildCurvedRibbonGeometry(road.points, road.halfWidth * 2 + 1.5, 0.028, 60);
    const sidewalk = new THREE.Mesh(sidewalkGeo, curbMat);
    sidewalk.receiveShadow = true;

    const asphaltGeo = buildCurvedRibbonGeometry(road.points, road.halfWidth * 2, 0.045, 60);
    const asphalt = new THREE.Mesh(asphaltGeo, asphaltMat);
    asphalt.receiveShadow = true;

    group.add(sidewalk, asphalt);

    // Center dashed lane dividers aligned along spline tangent
    const len = curve.getLength();
    const dashCount = Math.floor(len / 4.2);
    const dashGeo = new THREE.BoxGeometry(0.18, 0.015, 1.9);
    for (let i = 1; i < dashCount; i++) {
      const t = i / dashCount;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const dash = new THREE.Mesh(dashGeo, stripeMat);
      dash.position.set(pt.x, 0.062, pt.z);
      dash.rotation.y = Math.atan2(tan.x, tan.z);
      group.add(dash);
    }

    // Streetlamps spaced organically along road curves
    const lampCount = Math.max(3, Math.floor(len / 19));
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.08, 3.9, 8);
    const armGeo = new THREE.BoxGeometry(0.75, 0.07, 0.07);
    const bulbGeo = new THREE.SphereGeometry(0.15, 8, 8);
    for (let i = 1; i < lampCount; i++) {
      const t = i / lampCount;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const side = i % 2 === 0 ? 1 : -1;
      const nx = -tan.z * side;
      const nz = tan.x * side;
      const lx = pt.x + nx * (road.halfWidth + 0.65);
      const lz = pt.z + nz * (road.halfWidth + 0.65);

      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(lx, 1.95, lz);
      const arm = new THREE.Mesh(armGeo, poleMat);
      arm.position.set(lx - nx * 0.35, 3.88, lz - nz * 0.35);
      arm.rotation.y = Math.atan2(tan.x, tan.z);
      const bulb = new THREE.Mesh(bulbGeo, bulbMat.clone());
      bulb.position.set(lx - nx * 0.62, 3.74, lz - nz * 0.62);
      bulb.userData.nightLamp = true;
      lamps.push(bulb);
      group.add(pole, arm, bulb);
    }
  }

  // 2. Bulatan Nahawand (Grand Circular Roundabout at (-28, -24))
  const rOuterCurb = new THREE.Mesh(
    new THREE.RingGeometry(ROUNDABOUT.innerRadius - 0.5, ROUNDABOUT.outerRadius + 0.9, 48),
    curbMat,
  );
  rOuterCurb.rotation.x = -Math.PI / 2;
  rOuterCurb.position.set(ROUNDABOUT.cx, 0.032, ROUNDABOUT.cz);
  rOuterCurb.receiveShadow = true;

  const rAsphalt = new THREE.Mesh(
    new THREE.RingGeometry(ROUNDABOUT.innerRadius, ROUNDABOUT.outerRadius, 48),
    asphaltMat,
  );
  rAsphalt.rotation.x = -Math.PI / 2;
  rAsphalt.position.set(ROUNDABOUT.cx, 0.048, ROUNDABOUT.cz);
  rAsphalt.receiveShadow = true;

  // Inner landscaped roundabout island + monument
  const islandGrass = new THREE.Mesh(
    new THREE.CylinderGeometry(ROUNDABOUT.innerRadius - 0.2, ROUNDABOUT.innerRadius, 0.28, 32),
    new THREE.MeshStandardMaterial({ color: 0x2b5e26, roughness: 0.88 }),
  );
  islandGrass.position.set(ROUNDABOUT.cx, 0.14, ROUNDABOUT.cz);
  islandGrass.receiveShadow = true;

  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.85, 0.75, 16),
    curbMat,
  );
  plinth.position.set(ROUNDABOUT.cx, 0.55, ROUNDABOUT.cz);
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(0.75, 3.2, 8),
    new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.35, metalness: 0.65 }),
  );
  spire.position.set(ROUNDABOUT.cx, 2.5, ROUNDABOUT.cz);
  spire.castShadow = true;

  // Circular dashed ring lane divider inside roundabout
  const midR = (ROUNDABOUT.innerRadius + ROUNDABOUT.outerRadius) * 0.5;
  const rDashGeo = new THREE.BoxGeometry(0.18, 0.015, 1.4);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const dash = new THREE.Mesh(rDashGeo, stripeMat);
    dash.position.set(
      ROUNDABOUT.cx + Math.cos(a) * midR,
      0.064,
      ROUNDABOUT.cz + Math.sin(a) * midR,
    );
    dash.rotation.y = -a;
    group.add(dash);
  }
  group.add(rOuterCurb, rAsphalt, islandGrass, plinth, spire);

  // 3. Crisp Zebra Crossings across key town crossings
  const zebraStripe = new THREE.BoxGeometry(0.42, 0.018, 4.8);
  [-5, 10].forEach((zx) => {
    for (let s = -1.6; s <= 1.65; s += 0.8) {
      const bar = new THREE.Mesh(zebraStripe, stripeMat);
      bar.position.set(zx + s, 0.068, -24.7);
      group.add(bar);
    }
  });
  const zebraNS = new THREE.BoxGeometry(4.8, 0.018, 0.42);
  for (let s = -1.6; s <= 1.65; s += 0.8) {
    const bar = new THREE.Mesh(zebraNS, stripeMat);
    bar.position.set(-32.2, 0.068, 4 + s);
    group.add(bar);
  }

  // 4. Working 3D Traffic Lights (Lampu Isyarat) at intersections & crossings
  const tlSpots: { x: number; z: number; yaw: number; axis: 'ew' | 'ns' }[] = [
    { x: -17.5, z: -20.5, yaw: Math.PI, axis: 'ew' },
    { x: -17.5, z: -27.5, yaw: 0, axis: 'ew' },
    { x: -31.8, z: -13.5, yaw: Math.PI / 2, axis: 'ns' },
    { x: -24.5, z: -34.5, yaw: -Math.PI / 2, axis: 'ns' },
    { x: -8.5, z: -20.6, yaw: Math.PI, axis: 'ew' },
    { x: -35.8, z: 7.5, yaw: Math.PI / 2, axis: 'ns' },
  ];
  tlSpots.forEach((s) => {
    const tl = makeTrafficLightPole(s.axis, poleMat);
    tl.group.position.set(s.x, 0, s.z);
    tl.group.rotation.y = s.yaw;
    group.add(tl.group);
    trafficLights.push(tl.rig);
  });

  // 5. Realistic Road Signs (Roundabout Warning, Speed Limit, Pedestrian Crossing, Direction)
  const signDefs: [number, number, number, number, 'circle' | 'diamond' | 'rect'][] = [
    [-19.5, -27.6, -Math.PI / 2, 0x2563eb, 'circle'],
    [-36.5, -20.5, Math.PI / 2, 0x2563eb, 'circle'],
    [-7.5, -21.0, Math.PI, 0xf59e0b, 'diamond'],
    [13.0, -22.2, Math.PI, 0xf59e0b, 'diamond'],
    [-35.4, 1.0, Math.PI / 2, 0x15803d, 'rect'],
    [-21.0, 34.0, 0.3, 0x15803d, 'rect'],
  ];
  signDefs.forEach(([sx, sz, yaw, col, shape]) => {
    const sign = makeRoadSign(poleMat, col, shape);
    sign.position.set(sx, 0, sz);
    sign.rotation.y = yaw;
    group.add(sign);
  });

  return { group, lamps, trafficLights, roadCurves };
}

// =====================================================================
// PARKS, NEIGHBORHOOD BUILDINGS & DISTANT SKYLINE
// =====================================================================

export function createParkAndNeighborhoods(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xc2c8d0,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.03,
    roughness: 0.85,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xb89a74,
    map: textures.woodAlbedo,
    roughness: 0.78,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0369a1,
    roughness: 0.14,
    metalness: 0.12,
    envMapIntensity: 0.65,
  });
  const benchGreen = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.72 });

  // 1. Taman Rekreasi Selatan (Park at (-12, 54))
  const pondRim = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.5, 0.32, 20), stoneMat);
  pondRim.position.set(-12, 0.16, 54);
  const pondWater = new THREE.Mesh(new THREE.CircleGeometry(2.15, 20), waterMat);
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.position.set(-12, 0.33, 54);
  const fountain = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.25, 10), stoneMat);
  fountain.position.set(-12, 0.72, 54);
  group.add(pondRim, pondWater, fountain);

  // Park Benches surrounding the pond
  [
    [-16.2, 54, Math.PI / 2],
    [-7.8, 54, -Math.PI / 2],
    [-12, 49.5, 0],
    [-12, 58.5, Math.PI],
  ].forEach(([bx, bz, yaw]) => {
    const bench = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.5), woodMat);
    seat.position.y = 0.45;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.08), benchGreen);
    back.position.set(0, 0.68, -0.22);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.45), stoneMat);
    legL.position.set(-0.62, 0.225, 0);
    const legR = legL.clone();
    legR.position.x = 0.62;
    bench.add(seat, back, legL, legR);
    bench.position.set(bx, 0, bz);
    bench.rotation.y = yaw;
    group.add(bench);
  });

  // 2. Surrounding Urban & Suburban Neighborhood Blocks (West & North Districts)
  const blockDefs: [number, number, number, number, number, number, number][] = [
    [-72, -20, 8.2, 7.2, 6.2, 0xd4dce6, 0x0f766e], // Kompleks Kedai Barat
    [-72, 4, 8.2, 5.4, 6.2, 0xe2d9c8, 0x1d4ed8], // Klinik & Dewan Komuniti
    [-10, -76, 8.0, 14.5, 6.8, 0xcbd5e1, 0x334155], // Menara Pejabat Utara
    [12, -72, 7.8, 10.5, 6.4, 0xd8dee9, 0xb45309], // Pangsapuri Utara
    [-64, -44, 7.2, 6.2, 5.4, 0xdbe3ec, 0x047857],
    [-92, -24, 7.5, 8.2, 6.0, 0xd6d3d1, 0x7c3aed],
    [-88, 12, 7.2, 5.6, 5.8, 0xe2e8f0, 0xbe123c],
    [-46, -68, 7.8, 11.2, 6.2, 0xcfd8e3, 0x0369a1],
    [-34, -88, 8.4, 15.0, 6.8, 0xdbe2ea, 0x1e3a8a],
    [8, -96, 7.6, 9.2, 6.2, 0xe4ddd0, 0x0f766e],
    [-74, 48, 6.2, 4.4, 4.8, 0x7c512d, 0x365314],
    [-26, 76, 6.2, 4.4, 4.8, 0x6b4423, 0x92400e],
  ];

  blockDefs.forEach(([bx, bz, bw, bh, bd, bodyHex, accentHex]) => {
    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.78 });
    const trimMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.62 });
    const winMat = new THREE.MeshStandardMaterial({
      color: 0x0f3b57,
      roughness: 0.2,
      metalness: 0.35,
      emissive: 0xfef08a,
      emissiveIntensity: 0,
    });
    winMat.userData.nightWindow = true;

    const bldg = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bodyMat);
    base.position.y = bh * 0.5;
    base.castShadow = true;
    base.receiveShadow = true;

    const cap = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, 0.65, bd + 0.4), trimMat);
    cap.position.y = bh + 0.32;

    const band = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.12, bh * 0.55, bd + 0.12), winMat);
    band.position.y = bh * 0.56;

    bldg.add(base, cap, band);
    bldg.position.set(bx, 0, bz);
    group.add(bldg);
  });

  // 3. Distant Curved Horizon Skyline & Coastal Mountain Ridges (no abrupt edges!)
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x2a4f38, roughness: 0.94 });
  const hillFarMat = new THREE.MeshStandardMaterial({ color: 0x3b5c4d, roughness: 0.95 });
  for (let i = 0; i < 24; i++) {
    const angle = Math.PI * 0.45 + (i / 23) * Math.PI * 1.25; // West/North/South horizon arc (leave East ocean open)
    const dist = 165 + (i % 3) * 28;
    const hx = Math.cos(angle) * dist;
    const hz = Math.sin(angle) * dist;
    const hRad = 26 + (i % 4) * 9;
    const hHeight = 14 + (i % 5) * 6.5;
    const hill = new THREE.Mesh(
      new THREE.ConeGeometry(hRad, hHeight, 9),
      i % 2 === 0 ? hillMat : hillFarMat,
    );
    hill.position.set(hx, hHeight * 0.32 - 3.5, hz);
    hill.scale.set(1.4, 1, 1.15);
    group.add(hill);
  }

  // Distant coastal islands far across the eastern ocean
  const island1 = new THREE.Mesh(new THREE.ConeGeometry(18, 9, 10), hillFarMat);
  island1.position.set(145, 2.0, -72);
  island1.scale.set(1.2, 0.8, 1.8);
  const island2 = new THREE.Mesh(new THREE.ConeGeometry(22, 11, 10), hillFarMat);
  island2.position.set(168, 2.5, 65);
  island2.scale.set(1.1, 0.85, 2.1);
  group.add(island1, island2);

  return group;
}

// =====================================================================
// VEHICLES & CROSSING PEDESTRIANS (Natural Non-Glowing Materials)
// =====================================================================

export interface VehicleRig {
  root: THREE.Group;
  headlightMat: THREE.MeshStandardMaterial;
}

export function createKereta(bodyColor = 0xc81e1e): VehicleRig {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    roughness: 0.28,
    metalness: 0.35,
    clearcoat: 0.65,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.72,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f3b57,
    roughness: 0.14,
    metalness: 0.3,
    envMapIntensity: 0.72,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xe5e0b8,
    emissive: 0xfef08a,
    emissiveIntensity: 0,
    roughness: 0.3,
  });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.56, 3.1), bodyMat);
  chassis.position.y = 0.52;
  chassis.castShadow = true;
  root.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.5, 1.55), glassMat);
  cabin.position.set(0, 0.98, -0.1);
  cabin.castShadow = true;
  root.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 1.45), bodyMat);
  roof.position.set(0, 1.24, -0.1);
  root.add(roof);

  const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  [
    [-0.72, 0.95],
    [0.72, 0.95],
    [-0.72, -0.95],
    [0.72, -0.95],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.28, wz);
    root.add(w);
  });

  [-0.45, 0.45].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.08), headlightMat);
    hl.position.set(hx, 0.52, 1.56);
    root.add(hl);
  });

  return { root, headlightMat };
}

export function createMotor(bodyColor = 0x1d4ed8): VehicleRig {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    roughness: 0.28,
    metalness: 0.35,
    clearcoat: 0.65,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.7,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.88 });
  const riderMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.68 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.28 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xe5e0b8,
    emissive: 0xfef08a,
    emissiveIntensity: 0,
    roughness: 0.3,
  });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 1.35), bodyMat);
  frame.position.y = 0.52;
  frame.castShadow = true;
  root.add(frame);

  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const frontWheel = new THREE.Mesh(wheelGeo, tireMat);
  frontWheel.position.set(0, 0.24, 0.56);
  const backWheel = new THREE.Mesh(wheelGeo, tireMat);
  backWheel.position.set(0, 0.24, -0.56);
  root.add(frontWheel, backWheel);

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.06, 0.08), tireMat);
  handle.position.set(0, 0.88, 0.42);
  const hl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), headlightMat);
  hl.position.set(0, 0.72, 0.68);
  root.add(handle, hl);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.36, 6, 8), riderMat);
  torso.position.set(0, 1.02, -0.08);
  torso.rotation.x = 0.2;
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), helmetMat);
  helmet.position.set(0, 1.44, 0.02);
  root.add(torso, helmet);

  return { root, headlightMat };
}

export interface CrossingPedestrianRig {
  root: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
}

export function createCrossingPedestrian(
  shirtHex: number,
  pantsHex: number,
  hasTudung: boolean,
): CrossingPedestrianRig {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd49566, roughness: 0.74 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hasTudung ? 0xf3e8c8 : 0x111827,
    roughness: 0.78,
  });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.6, 10), shirtMat);
  torso.position.y = 0.96;
  torso.castShadow = true;
  root.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), skinMat);
  head.position.y = 1.46;
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 10, 8, 0, Math.PI * 2, 0, hasTudung ? Math.PI * 0.75 : Math.PI * 0.55),
    hairMat,
  );
  cap.position.y = 1.48;
  root.add(head, cap);

  const legGeo = new THREE.CylinderGeometry(0.075, 0.065, 0.52, 8);
  legGeo.translate(0, -0.26, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.1, 0.62, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.1, 0.62, 0);

  const armGeo = new THREE.CylinderGeometry(0.055, 0.05, 0.42, 8);
  armGeo.translate(0, -0.2, 0);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.27, 1.18, 0);
  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.27, 1.18, 0);

  root.add(leftLeg, rightLeg, leftArm, rightArm);
  return { root, leftLeg, rightLeg, leftArm, rightArm };
}
