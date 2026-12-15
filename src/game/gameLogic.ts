import {
  COLLECTIBLE_ITEMS,
  CP1_JAWI_QUESTIONS,
  CP2_TABAQAT_CORRECT,
  CP4_AUDIO_CLIPS,
  CP4_HIDDEN_ANSWER_KEY,
  LIFE_RESTORE_MS,
  MAX_LIVES,
  PLAYER_SPAWN,
  STATIONS,
  VILLAGER_NPCS,
  WORLD_RADIUS,
  type CollectibleItem,
  type StationId,
  type Vec2,
} from './nahawandData';

export interface WorldObstacle {
  x: number;
  z: number;
  radius: number;
  label?: string;
}

export interface LocalBox {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
}

export interface DoorDefinition {
  id: string;
  buildingId: string;
  label: string;
  // Local coordinates in building frame (before rotation + translation)
  localX: number;
  localZ: number;
  halfW: number;
  halfD: number;
  // Precomputed world center for proximity check
  worldX: number;
  worldZ: number;
  // Hinge swing direction (radians when open)
  openAngle: number;
}

export interface BuildingInteriorDef {
  id: string;
  name: string;
  x: number;
  z: number;
  rotY: number;
  floorElevation: number;
  interiorHalfW: number;
  interiorHalfD: number;
  walls: LocalBox[];
  furniture: LocalBox[];
  door: DoorDefinition;
}

function localToWorld(
  bx: number,
  bz: number,
  rotY: number,
  lx: number,
  lz: number,
): Vec2 {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return {
    x: Number((bx + lx * c + lz * s).toFixed(3)),
    z: Number((bz - lx * s + lz * c).toFixed(3)),
  };
}

function makeBuildingDef(params: {
  id: string;
  name: string;
  x: number;
  z: number;
  rotY: number;
  floorElevation: number;
  halfW: number;
  halfD: number;
  doorSide: 'south' | 'east'; // 'south' = +Z, 'east' = +X
  doorHalfWidth?: number;
  furniture: LocalBox[];
}): BuildingInteriorDef {
  const { id, name, x, z, rotY, floorElevation, halfW, halfD, doorSide, furniture } = params;
  const wallT = 0.22; // half-thickness -> 0.44m walls
  const dHalf = params.doorHalfWidth ?? 0.95;

  const walls: LocalBox[] = [];
  let doorLocalX = 0;
  let doorLocalZ = 0;
  let doorHalfW = dHalf;
  let doorHalfD = 0.16;

  if (doorSide === 'south') {
    // North (-Z), West (-X), East (+X) solid walls
    walls.push({ cx: 0, cz: -halfD, halfW: halfW + wallT, halfD: wallT });
    walls.push({ cx: -halfW, cz: 0, halfW: wallT, halfD: halfD + wallT });
    walls.push({ cx: halfW, cz: 0, halfW: wallT, halfD: halfD + wallT });
    // South (+Z) split around central doorway
    const sideSpan = Math.max(0.4, (halfW - dHalf) / 2);
    const sideCenter = dHalf + sideSpan;
    walls.push({ cx: -sideCenter, cz: halfD, halfW: sideSpan + wallT * 0.5, halfD: wallT });
    walls.push({ cx: sideCenter, cz: halfD, halfW: sideSpan + wallT * 0.5, halfD: wallT });
    doorLocalX = 0;
    doorLocalZ = halfD;
  } else {
    // North (-Z), South (+Z), West (-X) solid walls
    walls.push({ cx: 0, cz: -halfD, halfW: halfW + wallT, halfD: wallT });
    walls.push({ cx: 0, cz: halfD, halfW: halfW + wallT, halfD: wallT });
    walls.push({ cx: -halfW, cz: 0, halfW: wallT, halfD: halfD + wallT });
    // East (+X) split around central doorway
    const sideSpan = Math.max(0.4, (halfD - dHalf) / 2);
    const sideCenter = dHalf + sideSpan;
    walls.push({ cx: halfW, cz: -sideCenter, halfW: wallT, halfD: sideSpan + wallT * 0.5 });
    walls.push({ cx: halfW, cz: sideCenter, halfW: wallT, halfD: sideSpan + wallT * 0.5 });
    doorLocalX = halfW;
    doorLocalZ = 0;
    doorHalfW = 0.16;
    doorHalfD = dHalf;
  }

  const worldDoor = localToWorld(x, z, rotY, doorLocalX, doorLocalZ);

  return {
    id,
    name,
    x,
    z,
    rotY,
    floorElevation,
    interiorHalfW: halfW - 0.1,
    interiorHalfD: halfD - 0.1,
    walls,
    furniture,
    door: {
      id: `${id}_door`,
      buildingId: id,
      label: `Pintu ${name}`,
      localX: doorLocalX,
      localZ: doorLocalZ,
      halfW: doorHalfW,
      halfD: doorHalfD,
      worldX: worldDoor.x,
      worldZ: worldDoor.z,
      openAngle: Math.PI * 0.52,
    },
  };
}

export const BUILDING_INTERIORS: BuildingInteriorDef[] = [
  makeBuildingDef({
    id: 'surau',
    name: 'Surau Osman',
    x: -5,
    z: -2.0,
    rotY: 0,
    floorElevation: 0.55,
    halfW: 2.8,
    halfD: 2.8,
    doorSide: 'south',
    doorHalfWidth: 0.95,
    furniture: [
      { cx: 0, cz: -2.1, halfW: 0.65, halfD: 0.35 }, // Mimbar Qibla
      { cx: -1.9, cz: -1.6, halfW: 0.45, halfD: 0.4 }, // Rak Al-Quran
      { cx: 1.9, cz: -1.6, halfW: 0.45, halfD: 0.4 }, // Rehal stand
    ],
  }),
  makeBuildingDef({
    id: 'rumah_imam',
    name: 'Rumah Imam Amin',
    x: 16,
    z: -13.2,
    rotY: -0.25,
    floorElevation: 0.95,
    halfW: 2.9,
    halfD: 2.1,
    doorSide: 'south',
    doorHalfWidth: 0.85,
    furniture: [
      { cx: -1.85, cz: -1.25, halfW: 0.7, halfD: 0.42 }, // Sofa kayu
      { cx: 1.85, cz: -1.25, halfW: 0.55, halfD: 0.45 }, // Rak kitab
      { cx: -1.75, cz: 0.95, halfW: 0.48, halfD: 0.42 }, // Meja kecil
    ],
  }),
  makeBuildingDef({
    id: 'warung',
    name: 'Warung Canai Pak Mat',
    x: -16,
    z: -14.2,
    rotY: 0,
    floorElevation: 0.28,
    halfW: 3.1,
    halfD: 2.3,
    doorSide: 'south',
    doorHalfWidth: 1.15,
    furniture: [
      { cx: -1.2, cz: -1.35, halfW: 1.45, halfD: 0.48 }, // Kaunter roti canai
      { cx: 1.85, cz: -0.35, halfW: 0.65, halfD: 0.5 }, // Meja makan 1
      { cx: -1.9, cz: 0.85, halfW: 0.6, halfD: 0.48 }, // Meja makan 2
    ],
  }),
  makeBuildingDef({
    id: 'rumah_dolah',
    name: 'Rumah Kampung Timur',
    x: 14,
    z: 28,
    rotY: -0.35,
    floorElevation: 0.85,
    halfW: 2.8,
    halfD: 2.1,
    doorSide: 'south',
    doorHalfWidth: 0.85,
    furniture: [
      { cx: -1.75, cz: -1.2, halfW: 0.72, halfD: 0.45 },
      { cx: 1.75, cz: -1.2, halfW: 0.6, halfD: 0.45 },
    ],
  }),
  makeBuildingDef({
    id: 'rumah_nelayan',
    name: 'Rumah Pesisir Pantai',
    x: 16,
    z: 50,
    rotY: -0.5,
    floorElevation: 0.85,
    halfW: 2.8,
    halfD: 2.1,
    doorSide: 'south',
    doorHalfWidth: 0.85,
    furniture: [
      { cx: -1.7, cz: -1.15, halfW: 0.65, halfD: 0.45 },
      { cx: 1.75, cz: -1.1, halfW: 0.55, halfD: 0.42 },
    ],
  }),
  makeBuildingDef({
    id: 'rumah_taman',
    name: 'Rumah Taman Selatan',
    x: -48,
    z: 36,
    rotY: 0.35,
    floorElevation: 0.85,
    halfW: 2.8,
    halfD: 2.1,
    doorSide: 'south',
    doorHalfWidth: 0.85,
    furniture: [
      { cx: -1.7, cz: -1.2, halfW: 0.7, halfD: 0.45 },
      { cx: 1.7, cz: -1.2, halfW: 0.6, halfD: 0.45 },
    ],
  }),
  makeBuildingDef({
    id: 'supermarket',
    name: 'Pasaraya Pekan',
    x: 10,
    z: -36,
    rotY: 0,
    floorElevation: 0.16,
    halfW: 4.1,
    halfD: 3.0,
    doorSide: 'south',
    doorHalfWidth: 1.25,
    furniture: [
      { cx: -2.35, cz: -1.0, halfW: 0.48, halfD: 1.25 }, // Rak barangan A
      { cx: 0.0, cz: -1.0, halfW: 0.48, halfD: 1.25 }, // Rak barangan B
      { cx: 2.35, cz: -1.0, halfW: 0.48, halfD: 1.25 }, // Rak barangan C
      { cx: 2.4, cz: 1.75, halfW: 0.85, halfD: 0.42 }, // Kaunter bayaran
    ],
  }),
  makeBuildingDef({
    id: 'library',
    name: 'Perpustakaan Daerah',
    x: -45,
    z: -8,
    rotY: 0,
    floorElevation: 0.4,
    halfW: 3.2,
    halfD: 2.8,
    doorSide: 'east',
    doorHalfWidth: 1.1,
    furniture: [
      { cx: -2.0, cz: -1.65, halfW: 0.55, halfD: 0.7 }, // Rak buku 1
      { cx: -2.0, cz: 1.65, halfW: 0.55, halfD: 0.7 }, // Rak buku 2
      { cx: 0.25, cz: -0.95, halfW: 0.85, halfD: 0.45 }, // Meja bacaan
      { cx: 0.25, cz: 1.15, halfW: 0.85, halfD: 0.45 }, // Meja bacaan
    ],
  }),
  makeBuildingDef({
    id: 'mall',
    name: 'Kompleks Niaga Nahawand',
    x: -45,
    z: 12,
    rotY: 0,
    floorElevation: 0.16,
    halfW: 4.4,
    halfD: 3.8,
    doorSide: 'east',
    doorHalfWidth: 1.35,
    furniture: [
      { cx: -2.4, cz: -2.2, halfW: 0.95, halfD: 0.65 }, // Kiosk butik 1
      { cx: -2.4, cz: 2.2, halfW: 0.95, halfD: 0.65 }, // Kiosk butik 2
      { cx: 0.3, cz: 0, halfW: 0.75, halfD: 0.75 }, // Kolam/bangku atrium tengah
    ],
  }),
  makeBuildingDef({
    id: 'condo',
    name: 'Lobi Kondominium',
    x: -42,
    z: -39,
    rotY: 0,
    floorElevation: 0.18,
    halfW: 3.8,
    halfD: 3.0,
    doorSide: 'south',
    doorHalfWidth: 1.15,
    furniture: [
      { cx: 0, cz: -1.85, halfW: 1.4, halfD: 0.45 }, // Meja resepsi
      { cx: -2.2, cz: 0.8, halfW: 0.75, halfD: 0.5 }, // Sofa lobi
      { cx: 2.2, cz: 0.8, halfW: 0.75, halfD: 0.5 }, // Sofa lobi
    ],
  }),
  makeBuildingDef({
    id: 'menara',
    name: 'Lobi Menara TM',
    x: -14,
    z: -39,
    rotY: 0,
    floorElevation: 0.2,
    halfW: 3.1,
    halfD: 2.8,
    doorSide: 'south',
    doorHalfWidth: 1.15,
    furniture: [
      { cx: 0, cz: -1.45, halfW: 1.25, halfD: 0.5 }, // Kaunter penerangan menara
      { cx: -1.9, cz: 0.9, halfW: 0.55, halfD: 0.55 }, // Tempat duduk
    ],
  }),
];

// Exterior circular solid props (Wells, Roundabout monument, Park gazebo pillars, distant structures)
export const WORLD_OBSTACLES: WorldObstacle[] = [
  { x: 10.5, z: 11.5, radius: 1.15, label: 'Perigi Kampung' },
  { x: -28, z: -24, radius: 4.3, label: 'Pulau Bulatan Nahawand' },
  { x: -12, z: 54, radius: 2.4, label: 'Kolam Taman Rekreasi' },
  { x: -72, z: -20, radius: 4.6, label: 'Kompleks Kedai Barat' },
  { x: -72, z: 4, radius: 4.6, label: 'Klinik & Dewan Komuniti' },
  { x: -10, z: -76, radius: 4.5, label: 'Menara Pejabat Utara' },
  { x: 12, z: -72, radius: 4.4, label: 'Pangsapuri Utara' },
];

// =====================================================================
// CURVED WINDING OPEN-WORLD ROAD NETWORK & TRAFFIC SIGNALS
// =====================================================================

export const ROUNDABOUT = {
  cx: -28,
  cz: -24,
  innerRadius: 4.6,
  outerRadius: 10.8,
};

export interface RoadPolyline {
  id: string;
  halfWidth: number;
  points: Vec2[];
}

export const WINDING_ROAD_PATHS: RoadPolyline[] = [
  // 1. East-West Curved Boulevard (Lebuh Pesisir -> curves north-east up the coast)
  {
    id: 'lebuh_pesisir',
    halfWidth: 2.9,
    points: [
      { x: -18.0, z: -24.0 },
      { x: -6.0, z: -24.4 },
      { x: 6.0, z: -24.8 },
      { x: 16.5, z: -27.5 },
      { x: 22.0, z: -36.0 },
      { x: 21.0, z: -50.0 },
      { x: 15.0, z: -66.0 },
      { x: 4.0, z: -84.0 },
      { x: -10.0, z: -104.0 },
    ],
  },
  // 2. Jalan Pekan Selatan (Roundabout south past Library, Mall, Taman Rekreasi & South Village)
  {
    id: 'jalan_pekan_selatan',
    halfWidth: 2.9,
    points: [
      { x: -28.0, z: -14.0 },
      { x: -31.5, z: -3.0 },
      { x: -32.2, z: 10.0 },
      { x: -30.5, z: 24.0 },
      { x: -25.0, z: 38.0 },
      { x: -16.5, z: 52.0 },
      { x: -4.0, z: 68.0 },
      { x: 10.0, z: 86.0 },
      { x: 16.0, z: 108.0 },
    ],
  },
  // 3. Lebuh Barat (Roundabout west into Western Town Neighborhood)
  {
    id: 'lebuh_barat',
    halfWidth: 2.9,
    points: [
      { x: -38.0, z: -24.0 },
      { x: -50.0, z: -25.5 },
      { x: -62.0, z: -24.0 },
      { x: -75.0, z: -17.0 },
      { x: -90.0, z: -10.0 },
      { x: -108.0, z: -12.0 },
    ],
  },
  // 4. Jalan Utara (Roundabout north past Kondominium, Menara & Northern District)
  {
    id: 'jalan_utara',
    halfWidth: 2.9,
    points: [
      { x: -28.0, z: -34.0 },
      { x: -27.5, z: -48.0 },
      { x: -23.0, z: -64.0 },
      { x: -16.0, z: -82.0 },
      { x: -10.0, z: -104.0 },
    ],
  },
  // 5. Branching Coastal Park Loop (South-west branch linking Jalan Pekan to Taman & South Shore)
  {
    id: 'jalan_taman_pesisir',
    halfWidth: 2.4,
    points: [
      { x: -25.0, z: 38.0 },
      { x: -40.0, z: 46.0 },
      { x: -56.0, z: 48.0 },
      { x: -74.0, z: 42.0 },
      { x: -92.0, z: 26.0 },
      { x: -102.0, z: 6.0 },
    ],
  },
];

export type TrafficSignalColor = 'green' | 'amber' | 'red';

export interface TrafficSignalState {
  ewSignal: TrafficSignalColor;
  nsSignal: TrafficSignalColor;
}

// 18-second traffic light cycle: EW green (0..7), EW amber (7..9), NS green (9..16), NS amber (16..18)
export function getTrafficLightState(elapsedSeconds: number): TrafficSignalState {
  const cycle = 18;
  const t = ((elapsedSeconds % cycle) + cycle) % cycle;
  if (t < 7) return { ewSignal: 'green', nsSignal: 'red' };
  if (t < 9) return { ewSignal: 'amber', nsSignal: 'red' };
  if (t < 16) return { ewSignal: 'red', nsSignal: 'green' };
  return { ewSignal: 'red', nsSignal: 'amber' };
}

function distToSegmentSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-6) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  const cx = ax + abx * t;
  const cz = az + abz * t;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

export function distanceToPolyline(px: number, pz: number, points: Vec2[]): number {
  let minSq = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const dSq = distToSegmentSq(
      px,
      pz,
      points[i].x,
      points[i].z,
      points[i + 1].x,
      points[i + 1].z,
    );
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

// Coastal shoreline curve on the eastern side (x > coastlineX(z) is ocean)
export function coastlineX(z: number): number {
  return 28.0 + Math.sin(z * 0.065) * 3.0 + Math.cos(z * 0.032) * 1.6;
}

export function isOnCoastalJetty(x: number, z: number): boolean {
  return z >= 0.7 && z <= 3.3 && x >= 24.0 && x <= 35.0;
}

export function isOnTownRoad(x: number, z: number): boolean {
  const dRound = Math.hypot(x - ROUNDABOUT.cx, z - ROUNDABOUT.cz);
  if (dRound >= ROUNDABOUT.innerRadius && dRound <= ROUNDABOUT.outerRadius) {
    return true;
  }
  for (const road of WINDING_ROAD_PATHS) {
    if (distanceToPolyline(x, z, road.points) <= road.halfWidth) {
      return true;
    }
  }
  return false;
}

export function groundHeightAt(x: number, z: number): number {
  const coast = coastlineX(z);
  const distToSea = coast - x;

  if (distToSea <= 0) {
    return Math.max(-2.6, distToSea * 0.45 - 0.36);
  }

  // Keep roads, village heart & town buildings flat so doors/interiors align smoothly
  if (isOnTownRoad(x, z)) {
    return 0;
  }
  if (x > -58 && x < 24 && z > -50 && z < 32) {
    return 0;
  }
  // Keep extra houses & park plateau level locally
  for (const b of BUILDING_INTERIORS) {
    if (Math.hypot(x - b.x, z - b.z) < 7.5) {
      return 0;
    }
  }

  // Rolling natural terrain in the outer open world + coastal dunes
  const distFromCore = Math.max(0, Math.hypot(x, z) - 42);
  const hillMask = Math.min(1, distFromCore / 32);
  const coastalFlatten = Math.max(0, Math.min(1, (distToSea - 2.0) / 7.0));
  const rollingHills =
    (Math.sin(x * 0.045) * Math.cos(z * 0.042) * 1.65 +
      Math.sin((x - z) * 0.028) * 1.15) *
    hillMask *
    coastalFlatten;

  const distantRise =
    distFromCore > 65
      ? Math.min(6.5, (distFromCore - 65) * 0.08) * coastalFlatten
      : 0;

  const beachSlope = distToSea < 4.5 ? -0.18 * (1 - distToSea / 4.5) : 0;
  return rollingHills + distantRise + beachSlope;
}

export function isOnKampungPath(x: number, z: number): boolean {
  if (isOnTownRoad(x, z)) return false;

  const spineDist = Math.abs(x + Math.sin(z * 0.08) * 1.4);
  if (z >= -20 && z <= 62 && spineDist < 2.25) return true;

  if (x >= -1 && x <= 17) {
    const targetZ = -0.52 * x;
    if (Math.abs(z - targetZ) < 1.75) return true;
  }

  // Coastal boardwalk path leading to the wooden jetty at z = 2
  if (x >= 12 && x <= 26 && Math.abs(z - 2) < 1.55) {
    return true;
  }

  if (x >= -17 && x <= 1) {
    const targetZ = -2 + 0.5 * x;
    if (Math.abs(z - targetZ) < 1.75) return true;
  }

  for (const s of STATIONS) {
    if (Math.hypot(x - s.x, z - s.z) < 3.4) return true;
  }

  return false;
}

// Push circle out of a single axis-aligned box in local frame
function resolveCircleLocalBox(
  lx: number,
  lz: number,
  radius: number,
  box: LocalBox,
): { x: number; z: number } {
  const minX = box.cx - box.halfW;
  const maxX = box.cx + box.halfW;
  const minZ = box.cz - box.halfD;
  const maxZ = box.cz + box.halfD;

  const closestX = Math.max(minX, Math.min(maxX, lx));
  const closestZ = Math.max(minZ, Math.min(maxZ, lz));
  const dx = lx - closestX;
  const dz = lz - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return { x: lx, z: lz };
  }

  // Center of circle is inside box
  if (distSq < 1e-7) {
    const penLeft = lx - minX;
    const penRight = maxX - lx;
    const penTop = lz - minZ;
    const penBottom = maxZ - lz;
    const minPen = Math.min(penLeft, penRight, penTop, penBottom);
    if (minPen === penLeft) return { x: minX - radius, z: lz };
    if (minPen === penRight) return { x: maxX + radius, z: lz };
    if (minPen === penTop) return { x: lx, z: minZ - radius };
    return { x: lx, z: maxZ + radius };
  }

  const dist = Math.sqrt(distSq);
  const push = radius - dist;
  return {
    x: lx + (dx / dist) * push,
    z: lz + (dz / dist) * push,
  };
}

function resolveCircleRotatedBoxes(
  wx: number,
  wz: number,
  radius: number,
  building: BuildingInteriorDef,
  openDoorIds?: ReadonlySet<string>,
): { x: number; z: number } {
  // Quick broadphase reject
  if (Math.hypot(wx - building.x, wz - building.z) > 10.5) {
    return { x: wx, z: wz };
  }

  const c = Math.cos(building.rotY);
  const s = Math.sin(building.rotY);
  const relX = wx - building.x;
  const relZ = wz - building.z;

  // World -> Local (inverse rotation by -rotY)
  let lx = relX * c - relZ * s;
  let lz = relX * s + relZ * c;

  for (const wall of building.walls) {
    const pushed = resolveCircleLocalBox(lx, lz, radius, wall);
    lx = pushed.x;
    lz = pushed.z;
  }

  for (const furn of building.furniture) {
    const pushed = resolveCircleLocalBox(lx, lz, radius, furn);
    lx = pushed.x;
    lz = pushed.z;
  }

  if (!openDoorIds?.has(building.door.id)) {
    const pushed = resolveCircleLocalBox(lx, lz, radius, {
      cx: building.door.localX,
      cz: building.door.localZ,
      halfW: building.door.halfW,
      halfD: building.door.halfD,
    });
    lx = pushed.x;
    lz = pushed.z;
  }

  // Local -> World
  return {
    x: building.x + lx * c + lz * s,
    z: building.z - lx * s + lz * c,
  };
}

export function getContainingBuildingId(
  wx: number,
  wz: number,
): string | null {
  for (const b of BUILDING_INTERIORS) {
    const dx = wx - b.x;
    const dz = wz - b.z;
    if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue;
    const c = Math.cos(b.rotY);
    const s = Math.sin(b.rotY);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (
      Math.abs(lx) <= b.interiorHalfW &&
      Math.abs(lz) <= b.interiorHalfD
    ) {
      return b.id;
    }
  }
  return null;
}

export function getInteriorFloorHeight(wx: number, wz: number): number {
  const bId = getContainingBuildingId(wx, wz);
  if (bId) {
    const b = BUILDING_INTERIORS.find((item) => item.id === bId);
    return b ? b.floorElevation : 0;
  }
  for (const b of BUILDING_INTERIORS) {
    const d = Math.hypot(wx - b.door.worldX, wz - b.door.worldZ);
    if (d <= 1.15) {
      const t = Math.max(0, Math.min(1, 1 - d / 1.15));
      return b.floorElevation * (0.25 + 0.75 * t);
    }
  }
  return 0;
}

export function findNearbyDoor(
  px: number,
  pz: number,
  radius = 4.0,
): DoorDefinition | null {
  let best: DoorDefinition | null = null;
  let bestDist = Infinity;
  for (const b of BUILDING_INTERIORS) {
    const dist = Math.hypot(px - b.door.worldX, pz - b.door.worldZ);
    if (dist <= radius && dist < bestDist) {
      bestDist = dist;
      best = b.door;
    }
  }
  return best;
}

export function clampAndResolvePlayerPosition(
  nextX: number,
  nextZ: number,
  playerRadius = 0.45,
  maxRadius = WORLD_RADIUS - 4,
  openDoorIds?: ReadonlySet<string>,
): { x: number; z: number } {
  let x = nextX;
  let z = nextZ;

  // 1. Hollow building walls, furniture & closed doors
  for (let pass = 0; pass < 2; pass++) {
    for (const b of BUILDING_INTERIORS) {
      const res = resolveCircleRotatedBoxes(x, z, playerRadius, b, openDoorIds);
      x = res.x;
      z = res.z;
    }
  }

  // 2. Solid exterior props (Perigi, roundabout island, park pond, distant buildings)
  for (const obs of WORLD_OBSTACLES) {
    const dx = x - obs.x;
    const dz = z - obs.z;
    const minDist = obs.radius + playerRadius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      if (distSq < 1e-6) {
        z = obs.z + minDist;
      } else {
        const dist = Math.sqrt(distSq);
        x = obs.x + (dx / dist) * minDist;
        z = obs.z + (dz / dist) * minDist;
      }
    }
  }

  // 3. Coastal ocean shoreline (except wooden jetty)
  const coast = coastlineX(z);
  if (isOnCoastalJetty(x, z)) {
    x = Math.min(x, 34.6);
  } else if (x > coast - 0.55) {
    x = coast - 0.55;
  }

  // 4. Seamless open-world outer boundary
  const r = Math.hypot(x, z);
  if (r > maxRadius) {
    x = (x / r) * maxRadius;
    z = (z / r) * maxRadius;
  }

  return { x, z };
}

// Third-Person Camera Wall-Occlusion Pull-In: prevents camera clipping behind exterior walls
export function computeSafeCameraDistance(
  anchorX: number,
  anchorZ: number,
  dirX: number,
  dirZ: number,
  desiredDist: number,
): number {
  let maxDist = desiredDist;
  const steps = 10;
  const anchorBuilding = getContainingBuildingId(anchorX, anchorZ);

  for (let i = 1; i <= steps; i++) {
    const d = (i / steps) * desiredDist;
    const px = anchorX + dirX * d;
    const pz = anchorZ + dirZ * d;
    for (const b of BUILDING_INTERIORS) {
      // If camera exits the building we're standing inside, pull camera inside the wall
      const dx = px - b.x;
      const dz = pz - b.z;
      if (Math.abs(dx) > 9 || Math.abs(dz) > 9) continue;
      const c = Math.cos(b.rotY);
      const s = Math.sin(b.rotY);
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;

      for (const wall of b.walls) {
        if (
          Math.abs(lx - wall.cx) <= wall.halfW + 0.25 &&
          Math.abs(lz - wall.cz) <= wall.halfD + 0.25
        ) {
          maxDist = Math.min(maxDist, Math.max(1.6, d - 0.35));
          return maxDist;
        }
      }
      if (anchorBuilding && anchorBuilding === b.id) {
        if (
          Math.abs(lx) > b.interiorHalfW - 0.15 ||
          Math.abs(lz) > b.interiorHalfD - 0.15
        ) {
          maxDist = Math.min(maxDist, Math.max(1.6, d - 0.25));
          return maxDist;
        }
      }
    }
  }
  return maxDist;
}

export function generateRandomCollectiblePositions(
  rng: () => number = Math.random,
): Record<CollectibleItem['id'], Vec2> {
  const placed: Vec2[] = [];
  const result = {} as Record<CollectibleItem['id'], Vec2>;

  const isValidSpot = (x: number, z: number): boolean => {
    if (x > coastlineX(z) - 2.8) return false;
    if (isOnTownRoad(x, z)) return false;
    if (Math.hypot(x - PLAYER_SPAWN.x, z - PLAYER_SPAWN.z) < 6.0) return false;
    for (const b of BUILDING_INTERIORS) {
      if (Math.hypot(x - b.x, z - b.z) < Math.max(b.interiorHalfW, b.interiorHalfD) + 2.6) {
        return false;
      }
    }
    for (const obs of WORLD_OBSTACLES) {
      if (Math.hypot(x - obs.x, z - obs.z) < obs.radius + 2.2) return false;
    }
    for (const st of STATIONS) {
      if (Math.hypot(x - st.x, z - st.z) < 3.5) return false;
    }
    for (const prev of placed) {
      if (Math.hypot(x - prev.x, z - prev.z) < 7.5) return false;
    }
    return true;
  };

  for (const item of COLLECTIBLE_ITEMS) {
    let chosen: Vec2 | null = null;
    for (let attempt = 0; attempt < 250; attempt++) {
      const rx = -38 + rng() * 62;
      const rz = -28 + rng() * 52;
      if (isValidSpot(rx, rz)) {
        chosen = { x: Number(rx.toFixed(2)), z: Number(rz.toFixed(2)) };
        break;
      }
    }
    if (!chosen) {
      chosen = { x: item.x, z: item.z };
    }
    placed.push(chosen);
    result[item.id] = chosen;
  }

  return result;
}

export function findNearbyCollectible(
  px: number,
  pz: number,
  collectedIds: ReadonlySet<string>,
  itemPositions?: Partial<Record<CollectibleItem['id'], Vec2>>,
  pickupRadius = 2.1,
): CollectibleItem['id'] | null {
  for (const item of COLLECTIBLE_ITEMS) {
    if (collectedIds.has(item.id)) continue;
    const pos = itemPositions?.[item.id] ?? item;
    const dist = Math.hypot(px - pos.x, pz - pos.z);
    if (dist <= pickupRadius) {
      return item.id;
    }
  }
  return null;
}

export function findNearbyStation(px: number, pz: number): StationId | null {
  let bestId: StationId | null = null;
  let bestDist = Infinity;
  for (const station of STATIONS) {
    const dist = Math.hypot(px - station.x, pz - station.z);
    if (dist <= station.interactRadius && dist < bestDist) {
      bestDist = dist;
      bestId = station.id;
    }
  }
  return bestId;
}

export function findNearbyVillager(
  px: number,
  pz: number,
  villagerPositions: { id: string; name: string; role: string; x: number; z: number }[] = VILLAGER_NPCS,
  radius = 3.6,
): { id: string; name: string; role: string } | null {
  let best: { id: string; name: string; role: string } | null = null;
  let bestDist = Infinity;
  for (const v of villagerPositions) {
    const dist = Math.hypot(px - v.x, pz - v.z);
    if (dist <= radius && dist < bestDist) {
      bestDist = dist;
      best = { id: v.id, name: v.name, role: v.role };
    }
  }
  return best;
}

export interface StationUnlockStatus {
  unlocked: boolean;
  missingItem: boolean;
  missingPreviousStation: boolean;
  reason: string | null;
}

export function getStationUnlockStatus(
  stationId: StationId,
  collectedIds: ReadonlySet<string>,
  completedStations: ReadonlySet<StationId>,
): StationUnlockStatus {
  const station = STATIONS.find((s) => s.id === stationId);
  if (!station) {
    return {
      unlocked: false,
      missingItem: false,
      missingPreviousStation: false,
      reason: 'Checkpoint tidak dijumpai.',
    };
  }

  if (station.order === 2 && !completedStations.has('surau')) {
    return {
      unlocked: false,
      missingItem: false,
      missingPreviousStation: true,
      reason: 'Selesaikan CP 1 (Surau Osman) terlebih dahulu.',
    };
  }
  if (station.order === 3 && !completedStations.has('rumah_imam')) {
    return {
      unlocked: false,
      missingItem: false,
      missingPreviousStation: true,
      reason: 'Selesaikan CP 2 (Rumah Imam Amin) terlebih dahulu.',
    };
  }
  if (station.order === 4 && !completedStations.has('warung')) {
    return {
      unlocked: false,
      missingItem: false,
      missingPreviousStation: true,
      reason: 'Selesaikan CP 3 (Warung Canai Pak Mat) terlebih dahulu.',
    };
  }

  if (!collectedIds.has(station.requiredItemId)) {
    const item = COLLECTIBLE_ITEMS.find((i) => i.id === station.requiredItemId);
    const itemName = item?.name ?? station.requiredItemId;
    return {
      unlocked: false,
      missingItem: true,
      missingPreviousStation: false,
      reason: `Kutip ${itemName} dahulu untuk aktifkan ${station.cpLabel}.`,
    };
  }

  return {
    unlocked: true,
    missingItem: false,
    missingPreviousStation: false,
    reason: null,
  };
}

export function getActiveMissionSummary(
  collectedIds: ReadonlySet<string>,
  completedStations: ReadonlySet<StationId>,
  itemPositions?: Partial<Record<CollectibleItem['id'], Vec2>>,
): {
  stepNumber: number;
  totalSteps: number;
  title: string;
  detail: string;
  targetX: number;
  targetZ: number;
} {
  for (const station of STATIONS) {
    if (completedStations.has(station.id)) continue;
    const item = COLLECTIBLE_ITEMS.find((i) => i.id === station.requiredItemId);
    if (item && !collectedIds.has(item.id)) {
      const pos = itemPositions?.[item.id] ?? item;
      return {
        stepNumber: station.order,
        totalSteps: STATIONS.length,
        title: `${station.cpLabel}: Cari ${item.name}`,
        detail: `Kutip ${item.name} dahulu untuk mengaktifkan ${station.locationName}.`,
        targetX: pos.x,
        targetZ: pos.z,
      };
    }
    return {
      stepNumber: station.order,
      totalSteps: STATIONS.length,
      title: `${station.cpLabel}: ${station.subtitle}`,
      detail: `Menuju ke ${station.locationName} (${station.npcName}).`,
      targetX: station.x,
      targetZ: station.z,
    };
  }

  return {
    stepNumber: 4,
    totalSteps: 4,
    title: 'Explorace Tamat!',
    detail: 'Semua 4 Checkpoint Tarannum Nahawand berjaya disempurnakan.',
    targetX: 24.5,
    targetZ: 2.0,
  };
}

// CP 1 Validator: 3 Jawi Questions
export function validateCp1JawiQuiz(
  answers: Record<string, number | undefined>,
): { passed: boolean; correctCount: number; total: number } {
  let correctCount = 0;
  for (const q of CP1_JAWI_QUESTIONS) {
    if (answers[q.id] === q.correctIndex) {
      correctCount++;
    }
  }
  return {
    passed: correctCount === CP1_JAWI_QUESTIONS.length,
    correctCount,
    total: CP1_JAWI_QUESTIONS.length,
  };
}

// CP 2 Validator: Susunan Tabaqat Suara ["نوى", "جواب", "جواب الجواب", "قرار"]
export function validateCp2TabaqatOrder(
  orderedItems: string[],
): { passed: boolean; correctPositions: number; total: number } {
  let correctPositions = 0;
  for (let i = 0; i < CP2_TABAQAT_CORRECT.length; i++) {
    if (orderedItems[i] === CP2_TABAQAT_CORRECT[i]) {
      correctPositions++;
    }
  }
  return {
    passed: correctPositions === CP2_TABAQAT_CORRECT.length,
    correctPositions,
    total: CP2_TABAQAT_CORRECT.length,
  };
}

// CP 3 Validator: All 4 Surah Al-Waqi'ah audio clips listened
export function validateCp3AudioListened(
  listenedIds: ReadonlySet<string>,
): { passed: boolean; listenedCount: number; total: number } {
  const slots = ['cp3_audio_1', 'cp3_audio_2', 'cp3_audio_3', 'cp3_audio_4'];
  let listenedCount = 0;
  for (const s of slots) {
    if (listenedIds.has(s)) listenedCount++;
  }
  return {
    passed: listenedCount === slots.length,
    listenedCount,
    total: slots.length,
  };
}

// CP 4 Validator: 4 clips listened + answers match hidden key (2, 4, 3, 1)
export function validateCp4HarakatQuiz(
  answers: Record<string, number | undefined>,
): { passed: boolean; correctCount: number; total: number } {
  let correctCount = 0;
  for (const clip of CP4_AUDIO_CLIPS) {
    if (answers[clip.id] === CP4_HIDDEN_ANSWER_KEY[clip.id]) {
      correctCount++;
    }
  }
  return {
    passed: correctCount === CP4_AUDIO_CLIPS.length,
    correctCount,
    total: CP4_AUDIO_CLIPS.length,
  };
}

// Lives & 3-Minute Restore Pure Calculator
export function processLifeRestore(
  lives: number,
  nextRestoreAt: number | null,
  nowMs: number,
): { lives: number; nextRestoreAt: number | null; restoredCount: number } {
  if (lives <= 0 || lives >= MAX_LIVES) {
    return { lives, nextRestoreAt: null, restoredCount: 0 };
  }
  if (nextRestoreAt === null) {
    return { lives, nextRestoreAt: nowMs + LIFE_RESTORE_MS, restoredCount: 0 };
  }
  if (nowMs < nextRestoreAt) {
    return { lives, nextRestoreAt, restoredCount: 0 };
  }
  const elapsedPastDue = nowMs - nextRestoreAt;
  const restoredCount = Math.min(
    MAX_LIVES - lives,
    1 + Math.floor(elapsedPastDue / LIFE_RESTORE_MS),
  );
  const newLives = Math.min(MAX_LIVES, lives + restoredCount);
  const newNextRestore =
    newLives >= MAX_LIVES ? null : nextRestoreAt + restoredCount * LIFE_RESTORE_MS;
  return { lives: newLives, nextRestoreAt: newNextRestore, restoredCount };
}

// Time of Day Cycle: 120 seconds per full Pagi -> Siang -> Senja/Malam cycle
export type TimeOfDayPhase = 'Pagi' | 'Siang' | 'Malam';

export function getTimeOfDayInfo(elapsedSeconds: number): {
  phase: TimeOfDayPhase;
  cycleProgress: number;
} {
  const cycleLen = 120;
  const t = ((elapsedSeconds % cycleLen) + cycleLen) % cycleLen;
  const cycleProgress = t / cycleLen;
  if (t < 40) {
    return { phase: 'Pagi', cycleProgress };
  }
  if (t < 80) {
    return { phase: 'Siang', cycleProgress };
  }
  return { phase: 'Malam', cycleProgress };
}

export function calculateMasteryGrade(
  score: number,
  elapsedSeconds: number,
): { title: string; grade: 'A+' | 'A' | 'B+' } {
  if (score >= 1250 && elapsedSeconds <= 360) {
    return { title: 'Pendeta Tarannum Nahawand', grade: 'A+' };
  }
  if (score >= 950) {
    return { title: 'Qari Muda Nahawand', grade: 'A' };
  }
  return { title: 'Peneroka Nahawand Tekun', grade: 'B+' };
}

// =====================================================================
// MULTIPLAYER LEADERBOARD & IDENTITY ISOLATION HELPERS
// =====================================================================

export interface LeaderboardPlayerInput {
  id: string;
  name: string;
  gender: 'lelaki' | 'perempuan';
  outfit: string;
  isHost?: boolean;
  ready?: boolean;
  score: number;
  cpDone: number;
  lives: number;
  boatId?: string | null;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  gender: 'lelaki' | 'perempuan';
  outfit: string;
  isHost: boolean;
  isSelf: boolean;
  ready: boolean;
  score: number;
  cpDone: number;
  lives: number;
  boatId: string | null;
}

export function buildSortedLeaderboard(
  localPlayer: LeaderboardPlayerInput,
  remoteRoster: readonly LeaderboardPlayerInput[],
): LeaderboardEntry[] {
  const byId = new Map<string, LeaderboardEntry>();

  for (const r of remoteRoster) {
    if (!r || !r.id || r.id === localPlayer.id) continue;
    const cleanName = r.name.trim() || (r.isHost ? 'Guru (Hos)' : 'Pemain');
    byId.set(r.id, {
      id: r.id,
      name: cleanName,
      gender: r.gender === 'perempuan' ? 'perempuan' : 'lelaki',
      outfit: r.outfit || 'melayu_tradisi',
      isHost: Boolean(r.isHost),
      isSelf: false,
      ready: Boolean(r.ready),
      score: Math.max(0, Math.round(Number(r.score) || 0)),
      cpDone: Math.max(0, Math.min(4, Math.round(Number(r.cpDone) || 0))),
      lives: Math.max(0, Math.min(MAX_LIVES, Math.round(Number(r.lives) || MAX_LIVES))),
      boatId: r.boatId ?? null,
    });
  }

  // Always preserve exact owner identity & live score of the current device
  const localCleanName =
    localPlayer.name.trim() || (localPlayer.isHost ? 'Guru (Hos)' : 'Pemain');
  byId.set(localPlayer.id, {
    id: localPlayer.id,
    name: localCleanName,
    gender: localPlayer.gender === 'perempuan' ? 'perempuan' : 'lelaki',
    outfit: localPlayer.outfit || 'melayu_tradisi',
    isHost: Boolean(localPlayer.isHost),
    isSelf: true,
    ready: Boolean(localPlayer.ready ?? true),
    score: Math.max(0, Math.round(Number(localPlayer.score) || 0)),
    cpDone: Math.max(0, Math.min(4, Math.round(Number(localPlayer.cpDone) || 0))),
    lives: Math.max(0, Math.min(MAX_LIVES, Math.round(Number(localPlayer.lives) || MAX_LIVES))),
    boatId: localPlayer.boatId ?? null,
  });

  return Array.from(byId.values()).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.cpDone !== a.cpDone) return b.cpDone - a.cpDone;
    if (a.isHost !== b.isHost) return a.isHost ? -1 : 1;
    const nameCmp = a.name.localeCompare(b.name, 'ms');
    if (nameCmp !== 0) return nameCmp;
    return a.id.localeCompare(b.id);
  });
}

// =====================================================================
// COASTAL BOAT & SAMPAN NAVIGATION PHYSICS
// =====================================================================

export type BoatKind = 'sampan' | 'bot';

export interface CoastalBoatDef {
  id: string;
  label: string;
  kind: BoatKind;
  x: number;
  z: number;
  yaw: number;
  maxSpeed: number;
  turnSpeed: number;
}

export const COASTAL_BOATS: CoastalBoatDef[] = [
  {
    id: 'sampan_1',
    label: 'Sampan Jeti',
    kind: 'sampan',
    x: 35.6,
    z: 4.9,
    yaw: 0.45,
    maxSpeed: 8.6,
    turnSpeed: 2.35,
  },
  {
    id: 'sampan_2',
    label: 'Sampan Pantai',
    kind: 'sampan',
    x: 34.5,
    z: -9.5,
    yaw: -0.45,
    maxSpeed: 8.6,
    turnSpeed: 2.35,
  },
  {
    id: 'bot_1',
    label: 'Bot Nelayan',
    kind: 'bot',
    x: 37.5,
    z: -0.6,
    yaw: 0.15,
    maxSpeed: 12.2,
    turnSpeed: 2.05,
  },
];

export interface BoatSyncState {
  id: string;
  x: number;
  z: number;
  yaw: number;
  moving: boolean;
}

export interface BoatMotionState {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  roll: number;
  pitch: number;
}

export interface BoatControlInput {
  throttle: number; // -1..+1 (forward positive, reverse negative)
  steer: number; // -1..+1 (+1 = turn right / -yaw, -1 = turn left / +yaw)
  boost: boolean;
  maxSpeed?: number;
  turnSpeed?: number;
}

export function getOceanWaveHeight(x: number, z: number, elapsed: number): number {
  const w1 = Math.sin(x * 0.38 + elapsed * 1.45) * 0.07;
  const w2 = Math.cos(z * 0.29 + elapsed * 1.12) * 0.055;
  return -0.22 + w1 + w2;
}

export function clampBoatPosition(
  nextX: number,
  nextZ: number,
  boatRadius = 1.15,
): { x: number; z: number } {
  let x = Math.min(120, nextX);
  let z = Math.max(-115, Math.min(115, nextZ));

  // Avoid clipping wooden jetty deck & pilings (x: 24.0..35.0, z: 0.5..3.5)
  const pushedJetty = resolveCircleLocalBox(x, z, boatRadius, {
    cx: 29.5,
    cz: 2.0,
    halfW: 5.6,
    halfD: 1.55,
  });
  x = pushedJetty.x;
  z = pushedJetty.z;

  // Keep hull floating visibly in deep blue water offshore
  const minSeaX = coastlineX(z) + 1.85 + boatRadius * 0.55;
  if (x < minSeaX) {
    x = minSeaX;
  }

  return { x, z };
}

export function stepBoatMotion(
  state: BoatMotionState,
  input: BoatControlInput,
  dt: number,
): BoatMotionState {
  const maxFwd = (input.maxSpeed ?? 9.5) * (input.boost ? 1.4 : 1.0);
  const maxRev = maxFwd * 0.52;
  const turnRate = input.turnSpeed ?? 2.2;

  const targetSpeed =
    input.throttle > 0.02
      ? input.throttle * maxFwd
      : input.throttle < -0.02
      ? input.throttle * maxRev
      : 0;

  const accelRate = Math.abs(targetSpeed) > 0.1 ? 3.2 : 1.9;
  const blend = 1 - Math.exp(-accelRate * dt);
  const nextSpeed = state.speed + (targetSpeed - state.speed) * blend;

  // Rudder responsiveness: works gently at low speed and reverses steer sign when backing up
  const speedRatio = Math.min(1, Math.abs(nextSpeed) / 3.2);
  const reverseFactor = nextSpeed < -0.4 ? -1 : 1;
  const effectiveSteer = -input.steer * turnRate * (0.42 + 0.58 * speedRatio) * reverseFactor;
  const nextYaw = state.yaw + effectiveSteer * dt;

  // Boat local forward vector corresponds to +X when yaw = 0? Let's match createSampanBoat (+X is bow -> forward = (cos(yaw), -sin(yaw)))
  const fwdX = Math.cos(nextYaw);
  const fwdZ = -Math.sin(nextYaw);

  const clamped = clampBoatPosition(
    state.x + fwdX * nextSpeed * dt,
    state.z + fwdZ * nextSpeed * dt,
  );

  // Dampen speed if pressed squarely against shore/jetty
  const actualStep = Math.hypot(clamped.x - state.x, clamped.z - state.z);
  const expectedStep = Math.abs(nextSpeed * dt);
  const adjustedSpeed =
    expectedStep > 0.02 && actualStep < expectedStep * 0.25 ? nextSpeed * 0.25 : nextSpeed;

  const targetRoll = THREE_CLAMP(input.steer * (0.04 + 0.08 * speedRatio), -0.14, 0.14);
  const targetPitch = THREE_CLAMP((targetSpeed - state.speed) * 0.012, -0.08, 0.08);
  const tiltBlend = 1 - Math.exp(-6.5 * dt);

  return {
    x: clamped.x,
    z: clamped.z,
    yaw: nextYaw,
    speed: Math.abs(adjustedSpeed) < 0.03 && Math.abs(input.throttle) < 0.02 ? 0 : adjustedSpeed,
    roll: state.roll + (targetRoll - state.roll) * tiltBlend,
    pitch: state.pitch + (targetPitch - state.pitch) * tiltBlend,
  };
}

function THREE_CLAMP(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function findNearestAvailableBoat(
  px: number,
  pz: number,
  boats: readonly { id: string; label: string; kind: BoatKind; x: number; z: number }[],
  occupiedIds: ReadonlySet<string>,
  maxRadius = 6.2,
): { id: string; label: string; kind: BoatKind; x: number; z: number } | null {
  let best: { id: string; label: string; kind: BoatKind; x: number; z: number } | null = null;
  let bestDist = Infinity;
  for (const b of boats) {
    if (occupiedIds.has(b.id)) continue;
    const dist = Math.hypot(px - b.x, pz - b.z);
    if (dist <= maxRadius && dist < bestDist) {
      bestDist = dist;
      best = b;
    }
  }
  return best;
}

export function findSafeDisembarkSpot(
  boatX: number,
  boatZ: number,
  openDoorIds?: ReadonlySet<string>,
): Vec2 {
  // If close to the coastal wooden jetty, step cleanly onto the jetty deck
  if (boatZ >= -3.0 && boatZ <= 7.0 && boatX >= 22.0 && boatX <= 41.5) {
    const jettyX = Math.max(25.0, Math.min(34.0, boatX));
    return clampAndResolvePlayerPosition(jettyX, 2.0, 0.45, undefined, openDoorIds);
  }
  // Otherwise step onto dry sandy shore just west of the shoreline at the boat's z
  const targetZ = Math.max(-95, Math.min(95, boatZ));
  const shoreX = coastlineX(targetZ) - 1.25;
  return clampAndResolvePlayerPosition(shoreX, targetZ, 0.45, undefined, openDoorIds);
}

