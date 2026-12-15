import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  COLLECTIBLE_ITEMS,
  PLAYER_SPAWN,
  STATIONS,
  VILLAGER_INTERACTION_LINES,
  VILLAGER_NPCS,
  type CollectibleItem,
  type GenderId,
  type OutfitId,
  type StationId,
  type Vec2,
  type VillagerNpcConfig,
} from '../game/nahawandData';
import {
  BUILDING_INTERIORS,
  COASTAL_BOATS,
  ROUNDABOUT,
  clampAndResolvePlayerPosition,
  coastlineX,
  computeSafeCameraDistance,
  findNearbyCollectible,
  findNearbyDoor,
  findNearbyStation,
  findNearbyVillager,
  findNearestAvailableBoat,
  findSafeDisembarkSpot,
  getContainingBuildingId,
  getInteriorFloorHeight,
  getOceanWaveHeight,
  getTimeOfDayInfo,
  getTrafficLightState,
  groundHeightAt,
  isOnCoastalJetty,
  isOnKampungPath,
  isOnTownRoad,
  stepBoatMotion,
  type BoatKind,
  type BoatSyncState,
  type DoorDefinition,
  type TimeOfDayPhase,
} from '../game/gameLogic';
import { createProceduralTextures } from './proceduralTextures';
import {
  createArnab,
  createAyam,
  createBotNelayan,
  createBurung,
  createCoastalJetty,
  createCoastalRock,
  createCoconutPalm,
  createCollectibleMesh,
  createItik,
  createKambing,
  createKampungTree,
  createKucing,
  createPelita,
  createPerigi,
  createPlayerCharacter,
  createPokokBuah,
  createPokokKetapang,
  createPokokPisang,
  createPokokRhu,
  createSampanBoat,
  createStationMarker,
  createVillagerCharacter,
  type BirdRig,
  type CatRig,
  type ChickenRig,
  type DuckRig,
  type GoatRig,
  type PlayerRig,
  type RabbitRig,
  type VillagerRig,
} from './kampungModels';
import {
  createExplorableCondominium,
  createExplorableLibrary,
  createExplorableMall,
  createExplorableMenaraTM,
  createExplorableRumah,
  createExplorableSupermarket,
  createExplorableSurau,
  createExplorableWarung,
  type ExplorableBuildingHandle,
} from './interiorModels';
import {
  createCrossingPedestrian,
  createKereta,
  createMotor,
  createParkAndNeighborhoods,
  createTownRoadNetwork,
  updateTrafficLightRig,
  type CrossingPedestrianRig,
  type TrafficLightRig,
  type VehicleRig,
} from './townModels';
import { nahawandAudio } from '../audio/nahawandAudio';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
export type CameraMode = 'isometric' | 'third_person';

export interface ProjectedBubble {
  id: string;
  speaker: string;
  text: string;
  screenX: number;
  screenY: number;
  isGreeting?: boolean;
  isRemotePlayer?: boolean;
  isHost?: boolean;
}

export interface NearbyVillagerInfo {
  id: string;
  name: string;
  role: string;
}

export interface NearbyDoorInfo {
  id: string;
  label: string;
  isOpen: boolean;
}

export interface NearbyBoatInfo {
  id: string;
  label: string;
  kind: BoatKind;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  gender: GenderId;
  outfit: OutfitId;
  isHost?: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  moving: boolean;
  boatState?: BoatSyncState | null;
}

export interface WorldHudSnapshot {
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  moving: boolean;
  nearbyStationId: StationId | null;
  nearbyVillager: NearbyVillagerInfo | null;
  nearbyDoor: NearbyDoorInfo | null;
  nearbyBoat: NearbyBoatInfo | null;
  activeBoat: NearbyBoatInfo | null;
  activeBoatState: BoatSyncState | null;
  insideBuildingName: string | null;
  overviewMode: boolean;
  cameraMode: CameraMode;
  timeOfDay: TimeOfDayPhase;
  bubbles: ProjectedBubble[];
}

export interface KampungWorldCallbacks {
  onCollectItem: (itemId: CollectibleItem['id']) => void;
  onStationInteract: (stationId: StationId) => void;
  onVillagerGreet?: (villager: NearbyVillagerInfo) => void;
  onBoatChange?: (action: 'board' | 'disembark', boatLabel: string) => void;
  onHudUpdate: (snapshot: WorldHudSnapshot) => void;
  onOverviewChange?: (overviewMode: boolean) => void;
  onCameraModeChange?: (cameraMode: CameraMode) => void;
}

// Pre-allocated scratch math objects (Zero-GC render loop)
const _camDesired = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _moveVec = new THREE.Vector3();
const _forwardVec = new THREE.Vector3();
const _rightVec = new THREE.Vector3();
const _dummyObj = new THREE.Object3D();
const _tmpColor = new THREE.Color();
const _projVec = new THREE.Vector3();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _rayHit = new THREE.Vector3();
const _curvePt = new THREE.Vector3();
const _curveTan = new THREE.Vector3();

// Natural calibrated Pagi -> Siang -> Senja (Sunset) -> Malam sky & sun colors
const SKY_MORNING = new THREE.Color(0xb8dcf0);
const SKY_DAY = new THREE.Color(0x96cef2);
const SKY_SUNSET = new THREE.Color(0xd99268);
const SKY_NIGHT = new THREE.Color(0x0b1326);

const SKY_TOP_MORNING = new THREE.Color(0x3b8ec4);
const SKY_TOP_DAY = new THREE.Color(0x1e6ea8);
const SKY_TOP_SUNSET = new THREE.Color(0x474f7a);
const SKY_TOP_NIGHT = new THREE.Color(0x060b19);

const SKY_HORIZON_MORNING = new THREE.Color(0xebd2a9);
const SKY_HORIZON_DAY = new THREE.Color(0xc5e1f5);
const SKY_HORIZON_SUNSET = new THREE.Color(0xe08f5a);
const SKY_HORIZON_NIGHT = new THREE.Color(0x1a263b);

const SUN_MORNING = new THREE.Color(0xf5dfc0);
const SUN_DAY = new THREE.Color(0xfff4e0);
const SUN_SUNSET = new THREE.Color(0xf7a465);
const SUN_NIGHT = new THREE.Color(0x88b3e8);

const HEMI_SKY_DAY = new THREE.Color(0xc7e2f5);
const HEMI_SKY_SUNSET = new THREE.Color(0xd8a88c);
const HEMI_SKY_NIGHT = new THREE.Color(0x1c283d);

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface ActiveBubble {
  npcId: string;
  speaker: string;
  text: string;
  ttl: number;
  isGreeting?: boolean;
}

interface VillagerState {
  config: VillagerNpcConfig;
  rig: VillagerRig;
  curX: number;
  curZ: number;
  curYaw: number;
  walkPhase: number;
  phaseOffset: number;
  waypointIndex: number;
  pauseTimer: number;
  greetTimer: number;
  autoGreetCooldown: number;
  lineCursor: number;
}

interface SplineTrafficAgent {
  rig: VehicleRig;
  mode: 'curve' | 'roundabout';
  curveId?: string;
  t: number;
  dir: 1 | -1;
  laneOffset: number;
  speed: number;
  stopAxis?: 'ew' | 'ns';
  stopT?: number;
}

interface CrossingAgent {
  rig: CrossingPedestrianRig;
  axis: 'ns_across_ew' | 'ew_across_ns';
  fixedCoord: number;
  minCross: number;
  maxCross: number;
  pos: number;
  dir: 1 | -1;
  waitTimer: number;
  walkPhase: number;
  isCrossing: boolean;
}

interface RemoteAvatarEntry {
  rig: PlayerRig;
  name: string;
  gender: GenderId;
  outfit: OutfitId;
  isHost?: boolean;
  curX: number;
  curY: number;
  curZ: number;
  curYaw: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  moving: boolean;
  walkPhase: number;
  boatId: string | null;
}

interface CoastalBoatEntry {
  id: string;
  label: string;
  kind: BoatKind;
  maxSpeed: number;
  turnSpeed: number;
  spawnX: number;
  spawnZ: number;
  spawnYaw: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  roll: number;
  pitch: number;
  phase: number;
  group: THREE.Group;
  propeller?: THREE.Object3D;
  wakeTimer: number;
  remoteDriverId: string | null;
  remoteMoving: boolean;
  remoteTargetX: number;
  remoteTargetZ: number;
  remoteTargetYaw: number;
}

export class KampungWorld {
  private container: HTMLElement;
  private callbacks: KampungWorldCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private isoCamera: THREE.OrthographicCamera;
  private perspCamera: THREE.PerspectiveCamera;
  private cameraMode: CameraMode = 'isometric';

  private textures: ReturnType<typeof createProceduralTextures>;
  private envMap: THREE.Texture;

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private skyBgColor = new THREE.Color(0xb8dcf0);
  private skyUniforms = {
    uTopColor: { value: new THREE.Color(0x3b8ec4) },
    uHorizonColor: { value: new THREE.Color(0xebd2a9) },
    uSunDir: { value: new THREE.Vector3(0.55, 0.58, 0.45).normalize() },
    uNight: { value: 0 },
  };
  private skyDome!: THREE.Mesh;
  private moteUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0.25 },
  };
  private nightWindowMaterials: THREE.MeshStandardMaterial[] = [];
  private nightLampMeshes: THREE.Mesh[] = [];

  private playerGender: GenderId = 'lelaki';
  private playerOutfit: OutfitId = 'melayu_tradisi';
  private playerRig: PlayerRig;
  private playerX = PLAYER_SPAWN.x;
  private playerY = 0;
  private playerZ = PLAYER_SPAWN.z;
  private playerVy = 0;
  private playerYaw = Math.PI;
  private onGround = true;
  private isPlayerMoving = false;
  private walkPhase = 0;
  private squashY = 1;
  private stepSfxTimer = 0;

  // Tap / Touch-to-walk destination
  private walkTarget: Vec2 | null = null;
  private pendingStationInteract: StationId | null = null;
  private targetRingMesh: THREE.Mesh;

  // Camera rigs (Isometric + Third-Person + Pinch/Wheel Zoom)
  private camYaw = Math.PI / 4;
  private camPitch = 0.62;
  private isoFrustum = 24;
  private targetIsoFrustum = 24;
  private thirdPersonDist = 5.6;
  private targetThirdPersonDist = 5.6;
  private tpPitch = 0.32;
  private overviewMode = false;

  // Pointer & Multi-Touch Pinch State
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;
  private isDraggingCamera = false;
  private cameraPointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerDownX = 0;
  private pointerDownY = 0;

  private phase: GamePhase = 'title';
  private modalOpen = false;
  private collectedIds = new Set<string>();
  private completedStations = new Set<StationId>();
  private openDoorIds = new Set<string>();
  private buildings: ExplorableBuildingHandle[] = [];
  private collectiblePositions: Record<CollectibleItem['id'], Vec2> = {
    belon: { x: COLLECTIBLE_ITEMS[0].x, z: COLLECTIBLE_ITEMS[0].z },
    payung: { x: COLLECTIBLE_ITEMS[1].x, z: COLLECTIBLE_ITEMS[1].z },
    buku: { x: COLLECTIBLE_ITEMS[2].x, z: COLLECTIBLE_ITEMS[2].z },
    botol: { x: COLLECTIBLE_ITEMS[3].x, z: COLLECTIBLE_ITEMS[3].z },
  };

  private collectibleMeshes = new Map<CollectibleItem['id'], THREE.Group>();
  private stationMarkers = new Map<StationId, THREE.Group>();
  private clickTargets: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  private waterUniforms = { uTime: { value: 0 } };
  private boats: CoastalBoatEntry[] = [];
  private activeBoatId: string | null = null;
  private pendingBoatBoardId: string | null = null;
  private butterflies: THREE.Group[] = [];

  // Curved Open-World Roads, Traffic Lights & Vehicles
  private roadCurves = new Map<string, THREE.CatmullRomCurve3>();
  private trafficLights: TrafficLightRig[] = [];
  private trafficAgents: SplineTrafficAgent[] = [];
  private crossingAgents: CrossingAgent[] = [];

  // Remote multiplayer players
  private remotePlayers = new Map<string, RemoteAvatarEntry>();

  // Villagers & 6 Realistic Animal Species
  private villagers: VillagerState[] = [];
  private activeBubbles: ActiveBubble[] = [];
  private bubbleRotateTimer = 0;

  private flyingBirds: {
    rig: BirdRig;
    cx: number;
    cz: number;
    radius: number;
    altitude: number;
    speed: number;
    phase: number;
  }[] = [];
  private perchedBirds: { rig: BirdRig; phase: number }[] = [];
  private cats: {
    rig: CatRig;
    baseX: number;
    baseZ: number;
    baseYaw: number;
    phase: number;
  }[] = [];
  private rabbits: {
    rig: RabbitRig;
    baseX: number;
    baseZ: number;
    phase: number;
  }[] = [];
  private goats: {
    rig: GoatRig;
    baseX: number;
    baseZ: number;
    baseYaw: number;
    phase: number;
  }[] = [];
  private chickens: {
    rig: ChickenRig;
    baseX: number;
    baseZ: number;
    phase: number;
  }[] = [];
  private ducks: {
    rig: DuckRig;
    baseX: number;
    baseZ: number;
    inWater: boolean;
    phase: number;
  }[] = [];

  private particleMesh: THREE.InstancedMesh;
  private particlePool: ParticleSlot[] = [];

  private keysHeld = new Set<string>();
  private touchMove = { x: 0, z: 0 };
  private sprintHeld = false;
  private jumpQueued = false;

  private frameId = 0;
  private disposed = false;
  private lastTimeMs = performance.now();
  private elapsedTotal = 0;
  private dayNightSeconds = 12; // Start in balanced coastal morning (Pagi)
  private currentTimeOfDay: TimeOfDayPhase = 'Pagi';
  private hudThrottleTimer = 0;

  constructor(container: HTMLElement, callbacks: KampungWorldCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.9;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = this.skyBgColor;
    // Atmospheric haze matching curved horizon so distant scenery extends endlessly without hard edges
    this.scene.fog = new THREE.FogExp2(0xb8dcf0, 0.0036);

    const aspect = width / height;
    const halfH = this.isoFrustum / 2;
    this.isoCamera = new THREE.OrthographicCamera(
      -halfH * aspect,
      halfH * aspect,
      halfH,
      -halfH,
      0.5,
      480,
    );
    this.perspCamera = new THREE.PerspectiveCamera(56, aspect, 0.25, 620);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMap;
    this.scene.environmentIntensity = 0.35;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // Calibrated Natural Daylight Rig (No Overexposure)
    this.hemiLight = new THREE.HemisphereLight(0xc7e2f5, 0x4f432e, 0.48);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4e0, 1.58);
    this.sunLight.position.set(42, 56, 30);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(this.isSoftwareGl ? 1024 : 2048, this.isSoftwareGl ? 1024 : 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 190;
    const d = 68;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x88b3e8, 0.28);
    this.rimLight.position.set(-28, 20, -34);
    this.scene.add(this.rimLight);

    // Build Sky, Horizon, Explorable Buildings, Winding Roads & Open World
    this.buildSkyAndAtmosphere();
    this.buildTerrainAndOcean();
    this.buildExplorableBuildingsAndProps();
    this.buildTownAndTraffic();
    this.buildNatureAndPerimeter();
    this.buildVillagersAndAnimals();
    this.buildCollectibles();

    // Index night window materials & night lamps across scene (daytime emissive stays 0!)
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.userData?.nightLamp) {
          this.nightLampMeshes.push(obj);
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m instanceof THREE.MeshStandardMaterial && m.userData?.nightWindow) {
            if (!this.nightWindowMaterials.includes(m)) {
              this.nightWindowMaterials.push(m);
            }
          }
        });
      }
    });

    this.seedInitialBubbles();

    // Tap-to-walk destination indicator ring
    this.targetRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.65, 24),
      new THREE.MeshBasicMaterial({
        color: 0xd97706,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    this.targetRingMesh.rotation.x = -Math.PI / 2;
    this.targetRingMesh.visible = false;
    this.scene.add(this.targetRingMesh);

    // Player
    this.playerRig = createPlayerCharacter(this.textures, this.playerGender, this.playerOutfit);
    this.playerY = groundHeightAt(this.playerX, this.playerZ);
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.scene.add(this.playerRig.root);

    // Pooled Zero-GC Particle InstancedMesh
    const pGeo = new THREE.OctahedronGeometry(0.12, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, 32);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < 32; i++) {
      this.particlePool.push({
        active: false,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
      });
      _dummyObj.position.set(0, -50, 0);
      _dummyObj.scale.setScalar(0.001);
      _dummyObj.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummyObj.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.activeCamera);
    }

    this.bindEvents();
    this.updateTitleCamera(0);
    this.startLoop();
  }

  private get activeCamera(): THREE.Camera {
    if (this.cameraMode === 'third_person' && !this.overviewMode && this.phase === 'playing') {
      return this.perspCamera;
    }
    return this.isoCamera;
  }

  private buildSkyAndAtmosphere(): void {
    // Expansive Sky Dome enclosing seamless open world
    const skyGeo = new THREE.SphereGeometry(420, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform float uNight;
        varying vec3 vWorldDir;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        void main() {
          float h = clamp(vWorldDir.y * 1.55 + 0.12, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.72));
          float sunAmt = max(dot(normalize(vWorldDir), normalize(uSunDir)), 0.0);
          vec3 sunTint = mix(vec3(1.0, 0.88, 0.7), vec3(0.75, 0.85, 1.0), uNight);
          col += sunTint * pow(sunAmt, 18.0) * 0.22;
          col += sunTint * pow(sunAmt, 160.0) * 0.45;

          if (uNight > 0.25 && vWorldDir.y > 0.05) {
            float star = step(0.9965, hash(floor(vWorldDir * 160.0)));
            col += vec3(0.85, 0.92, 1.0) * star * (uNight - 0.25);
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);

    // Subtle atmospheric breeze motes
    const moteCount = 110;
    const positions = new Float32Array(moteCount * 3);
    const phases = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      positions[i * 3] = (Math.sin(i * 17.3) * 0.5 + 0.1) * 95;
      positions[i * 3 + 1] = 1.4 + ((i * 23) % 40) * 0.14;
      positions[i * 3 + 2] = Math.cos(i * 29.7) * 0.5 * 95;
      phases[i] = i * 0.73;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    const moteMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.moteUniforms,
      vertexShader: `
        attribute float aPhase;
        uniform float uTime;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.35 + aPhase) * 1.4;
          p.y += cos(uTime * 0.52 + aPhase * 1.3) * 0.45;
          p.z += sin(uTime * 0.28 + aPhase * 0.7) * 1.1;
          vAlpha = 0.35 + 0.4 * sin(uTime * 1.6 + aPhase);
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 3.5;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying float vAlpha;
        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv);
          if (d > 0.5) discard;
          float soft = smoothstep(0.5, 0.05, d);
          gl_FragColor = vec4(1.0, 0.94, 0.82, soft * vAlpha * uOpacity);
        }
      `,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    motes.frustumCulled = false;
    this.scene.add(motes);
  }

  private buildTerrainAndOcean(): void {
    // Vast seamless terrain (420x420) with gentle curved-earth horizon drop beyond r > 125
    const size = 420;
    const segs = 148;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    // Rich natural tropical colors (never pastel-bright or glowing)
    const grassA = new THREE.Color(0x2f6629);
    const grassB = new THREE.Color(0x235220);
    const pathCol = new THREE.Color(0x826341);
    const sandDry = new THREE.Color(0xc2a878);
    const sandWet = new THREE.Color(0x8f744c);
    const seabed = new THREE.Color(0x5c4f3a);
    const townPlaza = new THREE.Color(0x576475);

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      let vy = groundHeightAt(vx, vz);

      // Subtle horizon curvature drop beyond playable edge so distant ground curves naturally into sky haze
      const radial = Math.hypot(vx, vz);
      if (radial > 125) {
        const over = radial - 125;
        vy -= over * over * 0.0014;
      }
      pos.setY(i, vy);

      const coast = coastlineX(vz);
      const distToSea = coast - vx;

      if (distToSea <= 0.15) {
        const depthT = Math.min(1, Math.abs(distToSea) / 4.5);
        _tmpColor.copy(sandWet).lerp(seabed, depthT);
      } else if (distToSea < 4.8) {
        const shoreT = Math.max(0, Math.min(1, (distToSea - 0.15) / 1.4));
        const grassBlend = Math.max(0, Math.min(1, (distToSea - 3.0) / 1.8));
        _tmpColor.copy(sandWet).lerp(sandDry, shoreT);
        if (grassBlend > 0 && !isOnKampungPath(vx, vz)) {
          _tmpColor.lerp(grassA, grassBlend);
        } else if (grassBlend > 0 && isOnKampungPath(vx, vz)) {
          _tmpColor.lerp(pathCol, grassBlend);
        }
      } else if (isOnTownRoad(vx, vz)) {
        _tmpColor.copy(townPlaza);
      } else if (isOnKampungPath(vx, vz)) {
        _tmpColor.copy(pathCol);
      } else if (vx < -38 && vz > -45 && vz < 24) {
        _tmpColor.copy(grassA).lerp(townPlaza, 0.24);
      } else {
        const noise = (Math.sin(vx * 0.16) + Math.cos(vz * 0.14)) * 0.25 + 0.5;
        _tmpColor.copy(grassA).lerp(grassB, noise);
      }

      colors[i * 3] = _tmpColor.r;
      colors[i * 3 + 1] = _tmpColor.g;
      colors[i * 3 + 2] = _tmpColor.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const groundMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      bumpMap: this.textures.grassBump,
      bumpScale: 0.035,
      roughness: 0.94,
      metalness: 0.0,
    });
    const terrain = new THREE.Mesh(geo, groundMat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // Expansive Coastal Ocean extending far out to the eastern horizon
    const oceanGeo = new THREE.PlaneGeometry(340, 460, 56, 68);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshPhysicalMaterial({
      color: 0x05547a,
      roughness: 0.14,
      metalness: 0.1,
      clearcoat: 0.72,
      clearcoatRoughness: 0.12,
      envMapIntensity: 0.65,
      transparent: true,
      opacity: 0.9,
    });
    oceanMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.waterUniforms.uTime;
      shader.vertexShader =
        `uniform float uTime;\nvarying float vWaveCrest;\n` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float w1 = sin(transformed.x * 0.38 + uTime * 1.45) * 0.07;
         float w2 = cos(transformed.z * 0.29 + uTime * 1.12) * 0.055;
         transformed.y += w1 + w2;
         float distFar = max(0.0, length(transformed.xz) - 110.0);
         transformed.y -= distFar * distFar * 0.00075;
         vWaveCrest = clamp((w1 + w2) * 4.0 + 0.4, 0.0, 1.0);`,
      );
      shader.fragmentShader = `varying float vWaveCrest;\n` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.44, 0.62), vWaveCrest * 0.3);`,
      );
    };
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.position.set(190, -0.22, 0);
    ocean.receiveShadow = true;
    this.scene.add(ocean);

    // Soft Animated Seafoam along extended curved shoreline
    const foamGeo = new THREE.PlaneGeometry(1.9, 320, 2, 96);
    foamGeo.rotateX(-Math.PI / 2);
    const foamPos = foamGeo.attributes.position;
    for (let i = 0; i < foamPos.count; i++) {
      const fz = foamPos.getZ(i);
      const localX = foamPos.getX(i);
      foamPos.setX(i, coastlineX(fz) + 0.35 + localX);
    }
    foamGeo.computeVertexNormals();
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    foamMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.waterUniforms.uTime;
      shader.vertexShader = `uniform float uTime;\n` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         transformed.x += sin(uTime * 1.4 + position.z * 0.22) * 0.42;
         transformed.y += sin(uTime * 2.1 + position.z * 0.35) * 0.02;`,
      );
    };
    const foam = new THREE.Mesh(foamGeo, foamMat);
    foam.position.y = -0.16;
    this.scene.add(foam);

    // Coastal Wooden Jetty (CP 4 station ring sits at the shore entrance; planks stay freely walkable)
    const jetty = createCoastalJetty(this.textures);
    jetty.position.set(24.2, 0, 2.0);
    jetty.userData.walkableJetty = true;
    this.scene.add(jetty);
    this.clickTargets.push(jetty);

    // Interactive Coastal Sampans & Bot Nelayan (Boardable + Steerable + Multiplayer Synced)
    COASTAL_BOATS.forEach((def, idx) => {
      const group =
        def.kind === 'bot'
          ? createBotNelayan(this.textures)
          : createSampanBoat(this.textures);
      const y = getOceanWaveHeight(def.x, def.z, 0) + 0.06;
      group.position.set(def.x, y, def.z);
      group.rotation.y = def.yaw;
      group.userData.boatId = def.id;
      this.scene.add(group);
      this.clickTargets.push(group);
      this.boats.push({
        id: def.id,
        label: def.label,
        kind: def.kind,
        maxSpeed: def.maxSpeed,
        turnSpeed: def.turnSpeed,
        spawnX: def.x,
        spawnZ: def.z,
        spawnYaw: def.yaw,
        x: def.x,
        z: def.z,
        yaw: def.yaw,
        speed: 0,
        roll: 0,
        pitch: 0,
        phase: idx * 1.9,
        group,
        propeller: group.getObjectByName('boatPropeller'),
        wakeTimer: 0,
        remoteDriverId: null,
        remoteMoving: false,
        remoteTargetX: def.x,
        remoteTargetZ: def.z,
        remoteTargetYaw: def.yaw,
      });
    });

    // Coastal Rocks
    const rockSpots = [
      [25.3, -20.5, 1.1],
      [26.2, -19.2, 0.78],
      [28.6, 15.2, 1.2],
      [27.4, 16.8, 0.8],
      [26.4, -30.5, 1.15],
      [27.8, 25.0, 1.05],
      [25.5, 52.0, 1.25],
      [26.8, -56.0, 1.1],
    ];
    rockSpots.forEach(([rx, rz, rsc], idx) => {
      const rock = createCoastalRock(rsc);
      rock.position.set(rx, groundHeightAt(rx, rz), rz);
      rock.rotation.y = idx * 1.1;
      this.scene.add(rock);
    });
  }

  private buildExplorableBuildingsAndProps(): void {
    // Build ALL 11 Hollow Explorable 3D Buildings with Openable Doors & Furnished Interiors
    for (const def of BUILDING_INTERIORS) {
      let handle: ExplorableBuildingHandle;
      if (def.id === 'surau') {
        handle = createExplorableSurau(def, this.textures);
        handle.group.userData.stationId = 'surau';
      } else if (def.id === 'rumah_imam') {
        handle = createExplorableRumah(def, this.textures, 0x6b4423);
        handle.group.userData.stationId = 'rumah_imam';
      } else if (def.id === 'warung') {
        handle = createExplorableWarung(def, this.textures);
        handle.group.userData.stationId = 'warung';
      } else if (def.id === 'rumah_dolah') {
        handle = createExplorableRumah(def, this.textures, 0x5c4028);
      } else if (def.id === 'rumah_nelayan') {
        handle = createExplorableRumah(def, this.textures, 0x1e4d5c);
      } else if (def.id === 'rumah_taman') {
        handle = createExplorableRumah(def, this.textures, 0x7c4f2b);
      } else if (def.id === 'supermarket') {
        handle = createExplorableSupermarket(def, this.textures);
      } else if (def.id === 'library') {
        handle = createExplorableLibrary(def, this.textures);
      } else if (def.id === 'mall') {
        handle = createExplorableMall(def, this.textures);
      } else if (def.id === 'condo') {
        handle = createExplorableCondominium(def, this.textures);
      } else {
        handle = createExplorableMenaraTM(def, this.textures);
      }

      this.scene.add(handle.group);
      this.buildings.push(handle);
      // Make doors & checkpoint buildings clickable/tappable
      this.clickTargets.push(handle.doorPivot);
      if (handle.group.userData.stationId) {
        this.clickTargets.push(handle.group);
      }
    }

    // Station Interactive Beacon Markers (CP 1..CP 4)
    STATIONS.forEach((st) => {
      const marker = createStationMarker(st.accentHex);
      marker.position.set(st.x, groundHeightAt(st.x, st.z), st.z);
      marker.userData.stationId = st.id;
      this.scene.add(marker);
      this.stationMarkers.set(st.id, marker);
      this.clickTargets.push(marker);
    });

    // Perigi Kampung
    const perigi = createPerigi(this.textures);
    perigi.position.set(10.5, groundHeightAt(10.5, 11.5), 11.5);
    this.scene.add(perigi);

    // Bamboo Pelita along main kampung paths
    const pelitaCoords = [
      [-3.5, 19],
      [3.5, 19],
      [-4.0, 9],
      [4.0, 9],
      [14.0, 4.0],
      [21.5, 4.0],
      [-10.5, -10.5],
      [9.5, -9.5],
      [10.0, 29.0],
      [12.0, 49.0],
    ];
    pelitaCoords.forEach(([px, pz]) => {
      const pelita = createPelita(this.textures);
      pelita.position.set(px, groundHeightAt(px, pz), pz);
      this.scene.add(pelita);
    });

    // Wooden Kampung Fences flanking spawn entrance
    const fenceMat = new THREE.MeshStandardMaterial({
      color: 0xd6c6ae,
      map: this.textures.woodAlbedo,
      roughness: 0.82,
    });
    const railGeo = new THREE.BoxGeometry(0.14, 0.14, 4.2);
    const postGeo = new THREE.CylinderGeometry(0.08, 0.09, 1.05, 8);
    [-6.5, 6.5].forEach((fx) => {
      [16, 20.5].forEach((fz) => {
        const rail = new THREE.Mesh(railGeo, fenceMat);
        rail.position.set(fx, groundHeightAt(fx, fz) + 0.72, fz);
        this.scene.add(rail);
        const post = new THREE.Mesh(postGeo, fenceMat);
        post.position.set(fx, groundHeightAt(fx, fz) + 0.52, fz - 2);
        this.scene.add(post);
      });
    });
  }

  private buildTownAndTraffic(): void {
    // Winding Curved Roads, Roundabout, Traffic Lights, Road Signs & Streetlamps
    const roadSystem = createTownRoadNetwork(this.textures);
    this.scene.add(roadSystem.group);
    roadSystem.lamps.forEach((l) => this.nightLampMeshes.push(l));
    this.trafficLights = roadSystem.trafficLights;
    this.roadCurves = roadSystem.roadCurves;

    // Parks, Surrounding Neighborhoods & Distant Horizon Hills
    const neighborhood = createParkAndNeighborhoods(this.textures);
    this.scene.add(neighborhood);

    // Moving Cars & Motorbikes along Curved Roads & Roundabout
    const curveSpecs: Array<{
      rig: VehicleRig;
      curveId: string;
      t: number;
      dir: 1 | -1;
      laneOffset: number;
      speed: number;
      stopAxis?: 'ew' | 'ns';
      stopT?: number;
    }> = [
      {
        rig: createKereta(0xc81e1e),
        curveId: 'lebuh_pesisir',
        t: 0.15,
        dir: 1,
        laneOffset: 1.35,
        speed: 0.055,
        stopAxis: 'ew',
        stopT: 0.09,
      },
      {
        rig: createKereta(0x0369a1),
        curveId: 'lebuh_pesisir',
        t: 0.65,
        dir: -1,
        laneOffset: -1.35,
        speed: 0.05,
        stopAxis: 'ew',
        stopT: 0.25,
      },
      {
        rig: createMotor(0xd97706),
        curveId: 'lebuh_pesisir',
        t: 0.42,
        dir: 1,
        laneOffset: 1.25,
        speed: 0.068,
      },
      {
        rig: createKereta(0x15803d),
        curveId: 'jalan_pekan_selatan',
        t: 0.2,
        dir: 1,
        laneOffset: 1.35,
        speed: 0.046,
        stopAxis: 'ns',
        stopT: 0.06,
      },
      {
        rig: createMotor(0x1d4ed8),
        curveId: 'jalan_pekan_selatan',
        t: 0.72,
        dir: -1,
        laneOffset: -1.25,
        speed: 0.06,
      },
      {
        rig: createKereta(0x6d28d9),
        curveId: 'lebuh_barat',
        t: 0.35,
        dir: 1,
        laneOffset: 1.35,
        speed: 0.062,
      },
      {
        rig: createMotor(0xbe123c),
        curveId: 'jalan_utara',
        t: 0.5,
        dir: -1,
        laneOffset: -1.25,
        speed: 0.065,
      },
    ];

    for (const s of curveSpecs) {
      this.scene.add(s.rig.root);
      const agent: SplineTrafficAgent = {
        rig: s.rig,
        mode: 'curve',
        curveId: s.curveId,
        t: s.t,
        dir: s.dir,
        laneOffset: s.laneOffset,
        speed: s.speed,
        stopAxis: s.stopAxis,
        stopT: s.stopT,
      };
      this.positionTrafficAgent(agent);
      this.trafficAgents.push(agent);
    }

    // 2 Vehicles circling Bulatan Nahawand Roundabout smoothly
    const rCar = createKereta(0x0f766e);
    this.scene.add(rCar.root);
    const rCarAgent: SplineTrafficAgent = {
      rig: rCar,
      mode: 'roundabout',
      t: 0.2,
      dir: 1,
      laneOffset: 7.8,
      speed: 0.14,
    };
    this.positionTrafficAgent(rCarAgent);
    this.trafficAgents.push(rCarAgent);

    const rMotor = createMotor(0xea580c);
    this.scene.add(rMotor.root);
    const rMotorAgent: SplineTrafficAgent = {
      rig: rMotor,
      mode: 'roundabout',
      t: 0.72,
      dir: 1,
      laneOffset: 6.5,
      speed: 0.19,
    };
    this.positionTrafficAgent(rMotorAgent);
    this.trafficAgents.push(rMotorAgent);

    // Zebra Crossing Pedestrians (Orang Lintas Jalan)
    const p1 = createCrossingPedestrian(0x0284c7, 0x1e293b, false);
    p1.root.position.set(-5, 0.05, -28.0);
    this.scene.add(p1.root);
    this.crossingAgents.push({
      rig: p1,
      axis: 'ns_across_ew',
      fixedCoord: -5,
      minCross: -28.5,
      maxCross: -20.5,
      pos: -28.0,
      dir: 1,
      waitTimer: 0.8,
      walkPhase: 0,
      isCrossing: false,
    });

    const p2 = createCrossingPedestrian(0xa21caf, 0x334155, true);
    p2.root.position.set(10, 0.05, -20.5);
    this.scene.add(p2.root);
    this.crossingAgents.push({
      rig: p2,
      axis: 'ns_across_ew',
      fixedCoord: 10,
      minCross: -28.5,
      maxCross: -20.5,
      pos: -20.5,
      dir: -1,
      waitTimer: 1.8,
      walkPhase: 0,
      isCrossing: false,
    });

    const p3 = createCrossingPedestrian(0x047857, 0x1e293b, true);
    p3.root.position.set(-36.2, 0.05, 4);
    this.scene.add(p3.root);
    this.crossingAgents.push({
      rig: p3,
      axis: 'ew_across_ns',
      fixedCoord: 4,
      minCross: -36.2,
      maxCross: -28.2,
      pos: -36.2,
      dir: 1,
      waitTimer: 1.2,
      walkPhase: 0,
      isCrossing: false,
    });
  }

  private buildNatureAndPerimeter(): void {
    const palmSpots = [
      [24.2, -22, 1.15],
      [25.6, -13, 1.05],
      [25.2, -3.5, 1.12],
      [24.8, 7.5, 1.08],
      [24.0, 15.5, 1.15],
      [22.2, 24.0, 1.05],
      [24.5, 36.0, 1.12],
      [25.2, 52.0, 1.18],
      [26.2, -46.0, 1.1],
      [-11, 18, 1.05],
      [11, 20, 0.95],
      [-14, 5, 1.1],
      [-25, -4, 1.08],
      [3, -19, 1.05],
    ];
    palmSpots.forEach(([px, pz, sc], idx) => {
      const palm = createCoconutPalm(this.textures, sc);
      palm.position.set(px, groundHeightAt(px, pz), pz);
      palm.rotation.y = idx * 0.9;
      this.scene.add(palm);
    });

    const rhuSpots = [
      [23.2, -33.0, 1.1],
      [24.2, -27.5, 0.98],
      [23.2, 20.5, 1.06],
      [22.8, 42.5, 1.15],
      [23.5, -58.0, 1.08],
      [-26.5, -34.0, 1.02],
      [-56.0, 42.0, 1.12],
    ];
    rhuSpots.forEach(([rx, rz, sc]) => {
      const rhu = createPokokRhu(this.textures, sc);
      rhu.position.set(rx, groundHeightAt(rx, rz), rz);
      this.scene.add(rhu);
    });

    const pisangSpots = [
      [-21.5, -16.5, 1.05],
      [-24.5, -8.5, 0.95],
      [12.2, -16.5, 1.0],
      [-8.5, 14.5, 1.08],
      [7.8, 17.5, 0.95],
      [14.2, 8.2, 0.92],
      [19.0, 29.0, 1.04],
    ];
    pisangSpots.forEach(([bx, bz, sc], idx) => {
      const pisang = createPokokPisang(this.textures, sc);
      pisang.position.set(bx, groundHeightAt(bx, bz), bz);
      pisang.rotation.y = idx * 1.1;
      this.scene.add(pisang);
    });

    const ketapangSpots = [
      [-11.5, 8.0, 1.05],
      [12.5, 6.2, 0.98],
      [-24.0, 14.5, 1.05],
      [19.5, 12.5, 1.02],
      [-18.0, 50.0, 1.1],
      [-6.0, 58.0, 1.06],
    ];
    ketapangSpots.forEach(([kx, kz, sc]) => {
      const ketapang = createPokokKetapang(this.textures, sc);
      ketapang.position.set(kx, groundHeightAt(kx, kz), kz);
      this.scene.add(ketapang);
    });

    const buahSpots = [
      [-25.5, 2.0, 1.08],
      [-22.5, 22.5, 1.02],
      [-23.5, -42.0, 1.05],
      [0.5, -43.0, 1.0],
      [-10.5, 27.5, 0.96],
      [-38.0, 32.0, 1.05],
    ];
    buahSpots.forEach(([fx, fz, sc], idx) => {
      const buah = createPokokBuah(this.textures, sc);
      buah.position.set(fx, groundHeightAt(fx, fz), fz);
      buah.rotation.y = idx * 0.85;
      this.scene.add(buah);
    });

    // Vast Outer Open-World Tree Groves (rings at 58m..125m across landscape)
    let treeSeed = 77;
    for (let i = 0; i < 84; i++) {
      treeSeed = (treeSeed * 16807) % 2147483647;
      const angle = (i / 84) * Math.PI * 2 + (treeSeed % 10) * 0.03;
      treeSeed = (treeSeed * 16807) % 2147483647;
      const radius = 58 + (treeSeed % 66);
      const tx = Math.cos(angle) * radius;
      const tz = Math.sin(angle) * radius;
      if (tx > coastlineX(tz) - 2.6) continue;
      if (isOnTownRoad(tx, tz)) continue;
      let nearBuilding = false;
      for (const b of BUILDING_INTERIORS) {
        if (Math.hypot(tx - b.x, tz - b.z) < 8.5) {
          nearBuilding = true;
          break;
        }
      }
      if (nearBuilding) continue;

      let tree: THREE.Group;
      const kind = i % 5;
      const sc = 0.95 + (i % 4) * 0.16;
      if (kind === 0) tree = createKampungTree(this.textures, sc);
      else if (kind === 1) tree = createPokokKetapang(this.textures, sc);
      else if (kind === 2) tree = createPokokBuah(this.textures, sc);
      else if (kind === 3) tree = createCoconutPalm(this.textures, sc);
      else tree = createPokokRhu(this.textures, sc);

      tree.position.set(tx, groundHeightAt(tx, tz), tz);
      this.scene.add(tree);
    }

    // InstancedMesh grass tufts across open meadow
    const tuftCount = 200;
    const tuftGeo = new THREE.DodecahedronGeometry(0.24, 0);
    tuftGeo.scale(1.15, 0.72, 1.15);
    tuftGeo.translate(0, 0.14, 0);
    const tuftMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.0 });
    const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);

    let placed = 0;
    let seed = 17;
    let guard = 0;
    while (placed < tuftCount && guard < 2400) {
      guard++;
      seed = (seed * 16807) % 2147483647;
      const angle = ((seed % 360) * Math.PI) / 180;
      seed = (seed * 16807) % 2147483647;
      const rad = 5 + (seed % 105);
      const gx = Math.cos(angle) * rad;
      const gz = Math.sin(angle) * rad;
      if (gx > coastlineX(gz) - 3.6) continue;
      if (isOnKampungPath(gx, gz) || isOnTownRoad(gx, gz)) continue;
      if (getContainingBuildingId(gx, gz)) continue;
      const gy = groundHeightAt(gx, gz);
      if (gy < -0.05) continue;

      _dummyObj.position.set(gx, gy, gz);
      _dummyObj.rotation.y = (placed * 0.7) % Math.PI;
      const scaleVar = 0.85 + ((placed % 7) / 6) * 0.3;
      _dummyObj.scale.set(scaleVar, scaleVar, scaleVar);
      _dummyObj.updateMatrix();
      tufts.setMatrixAt(placed, _dummyObj.matrix);

      _tmpColor.setHex(placed % 9 === 0 ? 0x7a5116 : placed % 2 === 0 ? 0x1b4f24 : 0x24612d);
      tufts.setColorAt(placed, _tmpColor);
      placed++;
    }
    tufts.count = placed;
    tufts.instanceMatrix.needsUpdate = true;
    if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
    tufts.computeBoundingSphere();
    this.scene.add(tufts);

    // Coastal Butterflies
    const wingGeo = new THREE.PlaneGeometry(0.22, 0.16);
    const wingMat = new THREE.MeshBasicMaterial({ color: 0xeab308, side: THREE.DoubleSide });
    const bSpots = [
      [18, -2],
      [21, -8],
      [-7, 8],
      [5, 6],
      [-12, 52],
    ];
    bSpots.forEach(([bx, bz], idx) => {
      const b = new THREE.Group();
      const left = new THREE.Mesh(wingGeo, wingMat);
      left.position.x = -0.11;
      const right = new THREE.Mesh(wingGeo, wingMat);
      right.position.x = 0.11;
      b.add(left, right);
      b.position.set(bx, 1.4, bz);
      b.userData = { baseX: bx, baseZ: bz, phase: idx * 1.7 };
      this.scene.add(b);
      this.butterflies.push(b);
    });
  }

  private buildVillagersAndAnimals(): void {
    VILLAGER_NPCS.forEach((npc, idx) => {
      const rig = createVillagerCharacter(this.textures, {
        shirtColor: npc.shirtColor,
        sarongColor: npc.sarongColor,
        headwear: npc.headwear,
        accessory: npc.accessory,
      });
      const y = isOnCoastalJetty(npc.x, npc.z)
        ? Math.max(groundHeightAt(npc.x, npc.z), 0.57)
        : groundHeightAt(npc.x, npc.z);
      rig.root.position.set(npc.x, y, npc.z);
      rig.root.rotation.y = npc.yaw;
      rig.root.userData.npcId = npc.id;
      this.scene.add(rig.root);
      this.clickTargets.push(rig.root);
      this.villagers.push({
        config: npc,
        rig,
        curX: npc.x,
        curZ: npc.z,
        curYaw: npc.yaw,
        walkPhase: 0,
        phaseOffset: idx * 1.37,
        waypointIndex: 0,
        pauseTimer: 1.5 + (idx % 3) * 1.1,
        greetTimer: 0,
        autoGreetCooldown: 0,
        lineCursor: 0,
      });
    });

    // Burung
    const skyBirdCenters = [
      [29, -4, 7.5, 7.8, 0.45],
      [34, 8, 9.0, 9.2, 0.36],
      [10, -14, 11.5, 8.6, 0.32],
      [24, -20, 6.8, 7.4, 0.48],
      [-6, 4, 12.0, 9.0, 0.28],
    ];
    skyBirdCenters.forEach(([cx, cz, radius, alt, speed], idx) => {
      const rig = createBurung(idx % 2 === 0 ? 0xe2e8f0 : 0xcbd5e1);
      rig.root.scale.setScalar(1.25);
      rig.root.position.set(cx, alt, cz);
      this.scene.add(rig.root);
      this.flyingBirds.push({ rig, cx, cz, radius, altitude: alt, speed, phase: idx * 1.4 });
    });

    const perchedSpots: [number, number, number, number][] = [
      [34.0, 1.25, 0.92, 0x38bdf8],
      [18.8, 2.35, -9.2, 0xe2e8f0],
    ];
    perchedSpots.forEach(([bx, by, bz, col], idx) => {
      const rig = createBurung(col);
      rig.root.position.set(bx, by, bz);
      rig.root.rotation.y = idx === 0 ? -2.2 : 0.8;
      this.scene.add(rig.root);
      this.perchedBirds.push({ rig, phase: idx * 2.1 });
    });

    // Kucing (Kampung Ginger & Tabby Grey)
    const catSpots: [number, number, number, number][] = [
      [2.2, 1.5, -0.7, 0xd98a42],
      [-12.2, -13.0, 0.9, 0x8792a1],
      [-2.8, 17.5, 0.3, 0xc27836],
    ];
    catSpots.forEach(([cx, cz, yaw, fur], idx) => {
      const rig = createKucing(this.textures, fur);
      rig.root.position.set(cx, groundHeightAt(cx, cz), cz);
      rig.root.rotation.y = yaw;
      this.scene.add(rig.root);
      this.cats.push({ rig, baseX: cx, baseZ: cz, baseYaw: yaw, phase: idx * 1.8 });
    });

    // Arnab
    const rabbitSpots: [number, number, number][] = [
      [-9.2, 11.2, 0xe5e7eb],
      [8.8, -17.2, 0xd6d3d1],
      [-13.5, -4.5, 0xe9dcb8],
    ];
    rabbitSpots.forEach(([rx, rz, fur], idx) => {
      const rig = createArnab(this.textures, fur);
      rig.root.position.set(rx, groundHeightAt(rx, rz), rz);
      this.scene.add(rig.root);
      this.rabbits.push({ rig, baseX: rx, baseZ: rz, phase: idx * 2.2 });
    });

    // Kambing
    const goatSpots: [number, number, number, number][] = [
      [-21.2, 4.2, 0.7, 0xe2ddd4],
      [-23.0, 6.2, -0.9, 0x78553a],
      [-15.2, 20.2, 1.4, 0xe7e5e4],
    ];
    goatSpots.forEach(([gx, gz, yaw, fur], idx) => {
      const rig = createKambing(this.textures, fur);
      rig.root.position.set(gx, groundHeightAt(gx, gz), gz);
      rig.root.rotation.y = yaw;
      this.scene.add(rig.root);
      this.goats.push({ rig, baseX: gx, baseZ: gz, baseYaw: yaw, phase: idx * 1.9 });
    });

    // Ayam Jantan & Ayam Betina Kampung
    const chickenSpots: [number, number, boolean, number][] = [
      [-6.5, 16.5, true, 0xb45309],
      [-5.2, 17.8, false, 0xd6b078],
      [9.4, 7.6, true, 0x9a3412],
      [10.8, 6.2, false, 0xf3e8c8],
      [-16.2, -13.6, false, 0xc29b61],
    ];
    chickenSpots.forEach(([ax, az, isRooster, col], idx) => {
      const rig = createAyam(this.textures, isRooster, col);
      rig.root.position.set(ax, groundHeightAt(ax, az), az);
      this.scene.add(rig.root);
      this.chickens.push({ rig, baseX: ax, baseZ: az, phase: idx * 1.75 });
    });

    // Itik
    const duckSpots: [number, number, boolean, boolean][] = [
      [25.6, 5.2, false, true],
      [26.2, 6.1, false, false],
      [29.8, -4.2, true, true],
      [31.0, -5.4, true, false],
    ];
    duckSpots.forEach(([dx, dz, inWater, isWhite], idx) => {
      const rig = createItik(this.textures, isWhite);
      const y = inWater ? -0.18 : groundHeightAt(dx, dz);
      rig.root.position.set(dx, y, dz);
      this.scene.add(rig.root);
      this.ducks.push({ rig, baseX: dx, baseZ: dz, inWater, phase: idx * 1.55 });
    });
  }

  private buildCollectibles(): void {
    COLLECTIBLE_ITEMS.forEach((item) => {
      const mesh = createCollectibleMesh(item, this.textures);
      const pos = this.collectiblePositions[item.id] ?? item;
      mesh.position.set(pos.x, groundHeightAt(pos.x, pos.z), pos.z);
      mesh.userData.itemId = item.id;
      this.scene.add(mesh);
      this.collectibleMeshes.set(item.id, mesh);
      this.clickTargets.push(mesh);
    });
  }

  public setCollectiblePositions(positions: Record<CollectibleItem['id'], Vec2>): void {
    this.collectiblePositions = { ...positions };
    this.collectibleMeshes.forEach((mesh, id) => {
      const pos = this.collectiblePositions[id];
      if (pos) {
        mesh.position.set(pos.x, groundHeightAt(pos.x, pos.z), pos.z);
      }
    });
  }

  public syncRemotePlayers(players: RemotePlayerState[]): void {
    const incomingIds = new Set(players.map((p) => p.id));

    this.remotePlayers.forEach((entry, id) => {
      if (!incomingIds.has(id)) {
        this.scene.remove(entry.rig.root);
        this.remotePlayers.delete(id);
      }
    });

    // Clear stale remote boat drivers before applying latest synced boat states
    for (const boat of this.boats) {
      if (boat.remoteDriverId && !incomingIds.has(boat.remoteDriverId)) {
        boat.remoteDriverId = null;
        boat.remoteMoving = false;
      }
    }

    const activeRemoteDrivers = new Map<string, RemotePlayerState>();

    for (const p of players) {
      const outfit: OutfitId = p.outfit ?? 'melayu_tradisi';
      const boatId = p.boatState?.id ?? null;
      if (p.boatState && p.boatState.id) {
        activeRemoteDrivers.set(p.boatState.id, p);
      }

      const existing = this.remotePlayers.get(p.id);
      if (existing && existing.gender === p.gender && existing.outfit === outfit) {
        existing.name = p.name;
        existing.isHost = p.isHost;
        existing.targetX = p.x;
        existing.targetY = p.y;
        existing.targetZ = p.z;
        existing.targetYaw = p.yaw;
        existing.moving = p.moving;
        existing.boatId = boatId;
      } else {
        if (existing) {
          this.scene.remove(existing.rig.root);
        }
        const rig = createPlayerCharacter(this.textures, p.gender, outfit);
        rig.root.position.set(p.x, p.y, p.z);
        rig.root.rotation.y = p.yaw;
        this.scene.add(rig.root);
        this.remotePlayers.set(p.id, {
          rig,
          name: p.name,
          gender: p.gender,
          outfit,
          isHost: p.isHost,
          curX: p.x,
          curY: p.y,
          curZ: p.z,
          curYaw: p.yaw,
          targetX: p.x,
          targetY: p.y,
          targetZ: p.z,
          targetYaw: p.yaw,
          moving: p.moving,
          walkPhase: 0,
          boatId,
        });
      }
    }

    // Apply synced remote boat coordinates
    for (const boat of this.boats) {
      if (boat.id === this.activeBoatId) {
        boat.remoteDriverId = null;
        continue;
      }
      const driver = activeRemoteDrivers.get(boat.id);
      if (driver && driver.boatState) {
        boat.remoteDriverId = driver.id;
        boat.remoteTargetX = driver.boatState.x;
        boat.remoteTargetZ = driver.boatState.z;
        boat.remoteTargetYaw = driver.boatState.yaw;
        boat.remoteMoving = driver.boatState.moving;
      } else {
        boat.remoteDriverId = null;
        boat.remoteMoving = false;
      }
    }
  }

  private seedInitialBubbles(): void {
    this.activeBubbles = [];
    this.pickRandomBubble(undefined);
    this.pickRandomBubble(this.activeBubbles[0]?.npcId);
  }

  private pickRandomBubble(excludeNpcId?: string): void {
    const activeIds = new Set(this.activeBubbles.map((b) => b.npcId));
    if (excludeNpcId) activeIds.add(excludeNpcId);
    for (const id of Array.from(activeIds)) {
      const npc = VILLAGER_NPCS.find((n) => n.id === id);
      if (npc?.partnerId) activeIds.add(npc.partnerId);
    }

    const candidates = VILLAGER_INTERACTION_LINES.filter((line) => !activeIds.has(line.npcId));
    const pool = candidates.length > 0 ? candidates : VILLAGER_INTERACTION_LINES;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const npc = VILLAGER_NPCS.find((n) => n.id === chosen.npcId);
    if (!npc) return;

    this.activeBubbles.push({
      npcId: chosen.npcId,
      speaker: npc.name,
      text: chosen.text,
      ttl: 5.5 + Math.random() * 2.5,
      isGreeting: false,
    });
  }

  private showVillagerBubble(npcId: string, isGreeting: boolean): void {
    const v = this.villagers.find((item) => item.config.id === npcId);
    if (!v) return;
    const lines = VILLAGER_INTERACTION_LINES.filter((l) => l.npcId === npcId);
    if (lines.length === 0) return;

    const chosen = lines[v.lineCursor % lines.length];
    v.lineCursor = (v.lineCursor + 1) % lines.length;

    const existingIdx = this.activeBubbles.findIndex((b) => b.npcId === npcId);
    const bubble: ActiveBubble = {
      npcId,
      speaker: v.config.name,
      text: chosen.text,
      ttl: isGreeting ? 6.2 : 5.2,
      isGreeting,
    };

    if (existingIdx >= 0) {
      this.activeBubbles[existingIdx] = bubble;
    } else {
      if (this.activeBubbles.length >= 2) {
        this.activeBubbles.shift();
      }
      this.activeBubbles.push(bubble);
    }
  }

  public greetVillager(npcId: string): void {
    const v = this.villagers.find((item) => item.config.id === npcId);
    if (!v) return;

    v.greetTimer = 3.2;
    v.pauseTimer = 3.8;
    v.autoGreetCooldown = 12;

    const y = isOnCoastalJetty(v.curX, v.curZ)
      ? Math.max(groundHeightAt(v.curX, v.curZ), 0.57)
      : groundHeightAt(v.curX, v.curZ);
    this.emitBurst(v.curX, y + 1.75, v.curZ);
    nahawandAudio.playSfx('greet');
    this.showVillagerBubble(npcId, true);

    this.callbacks.onVillagerGreet?.({
      id: v.config.id,
      name: v.config.name,
      role: v.config.role,
    });
  }

  private getNearbyVillagerInfo(): NearbyVillagerInfo | null {
    return findNearbyVillager(
      this.playerX,
      this.playerZ,
      this.villagers.map((v) => ({
        id: v.config.id,
        name: v.config.name,
        role: v.config.role,
        x: v.curX,
        z: v.curZ,
      })),
      3.8,
    );
  }

  private getNearbyDoorInfo(): NearbyDoorInfo | null {
    if (this.activeBoatId) return null;
    const d: DoorDefinition | null = findNearbyDoor(this.playerX, this.playerZ, 3.9);
    if (!d) return null;
    return {
      id: d.id,
      label: d.label,
      isOpen: this.openDoorIds.has(d.id),
    };
  }

  private getOccupiedBoatIds(): Set<string> {
    const occupied = new Set<string>();
    for (const boat of this.boats) {
      if (boat.remoteDriverId) occupied.add(boat.id);
    }
    return occupied;
  }

  private getNearbyBoatInfo(): NearbyBoatInfo | null {
    if (this.activeBoatId) return null;
    const found = findNearestAvailableBoat(
      this.playerX,
      this.playerZ,
      this.boats,
      this.getOccupiedBoatIds(),
      6.2,
    );
    if (!found) return null;
    return { id: found.id, label: found.label, kind: found.kind };
  }

  public boardBoat(boatId?: string): boolean {
    if (this.activeBoatId) return false;
    const occupied = this.getOccupiedBoatIds();
    const boat = boatId
      ? this.boats.find((b) => b.id === boatId && !occupied.has(b.id))
      : findNearestAvailableBoat(this.playerX, this.playerZ, this.boats, occupied, 6.2);
    if (!boat) return false;

    const targetBoat = this.boats.find((b) => b.id === boat.id);
    if (!targetBoat) return false;

    this.activeBoatId = targetBoat.id;
    this.walkTarget = null;
    this.pendingStationInteract = null;
    this.pendingBoatBoardId = null;
    this.targetRingMesh.visible = false;
    this.playerVy = 0;
    this.onGround = true;

    this.playerX = targetBoat.x;
    this.playerZ = targetBoat.z;
    this.playerY = getOceanWaveHeight(targetBoat.x, targetBoat.z, this.elapsedTotal) + 0.34;
    this.playerYaw = targetBoat.yaw + Math.PI / 2;

    nahawandAudio.playSfx('pickup');
    this.emitBurst(targetBoat.x, this.playerY + 0.6, targetBoat.z);
    this.callbacks.onBoatChange?.('board', targetBoat.label);
    this.emitHudImmediate();
    return true;
  }

  public disembarkBoat(): boolean {
    if (!this.activeBoatId) return false;
    const boat = this.boats.find((b) => b.id === this.activeBoatId);
    const label = boat?.label ?? 'Bot';
    const landing = findSafeDisembarkSpot(
      boat ? boat.x : this.playerX,
      boat ? boat.z : this.playerZ,
      this.openDoorIds,
    );

    if (boat) {
      boat.speed = 0;
      boat.roll = 0;
      boat.pitch = 0;
    }

    this.activeBoatId = null;
    this.playerX = landing.x;
    this.playerZ = landing.z;
    this.playerY = this.computeFloorY(landing.x, landing.z);
    this.playerVy = 0;
    this.onGround = true;
    this.playerRig.leftLeg.rotation.x = 0;
    this.playerRig.rightLeg.rotation.x = 0;
    this.playerRig.leftArm.rotation.x = 0;
    this.playerRig.rightArm.rotation.x = 0;

    nahawandAudio.playSfx('step');
    this.emitBurst(this.playerX, this.playerY + 0.9, this.playerZ);
    this.callbacks.onBoatChange?.('disembark', label);
    this.emitHudImmediate();
    return true;
  }

  public toggleBoat(boatId?: string): boolean {
    if (this.activeBoatId) {
      return this.disembarkBoat();
    }
    return this.boardBoat(boatId);
  }

  public toggleDoor(doorId?: string): boolean {
    const targetId = doorId ?? findNearbyDoor(this.playerX, this.playerZ, 3.9)?.id;
    if (!targetId) return false;
    if (this.openDoorIds.has(targetId)) {
      this.openDoorIds.delete(targetId);
    } else {
      this.openDoorIds.add(targetId);
    }
    nahawandAudio.playSfx('step');
    this.emitHudImmediate();
    return true;
  }

  public setCameraMode(mode: CameraMode): void {
    if (this.cameraMode === mode) return;
    this.cameraMode = mode;
    if (mode === 'third_person') {
      this.overviewMode = false;
      this.callbacks.onOverviewChange?.(false);
      // Align behind player facing direction so W/Up walks straight ahead naturally
      this.camYaw = this.playerYaw - Math.PI;
      const horiz = this.thirdPersonDist * Math.cos(this.tpPitch);
      const vert = this.thirdPersonDist * Math.sin(this.tpPitch);
      this.perspCamera.position.set(
        this.playerX + Math.sin(this.camYaw) * horiz,
        this.playerY + 1.55 + vert,
        this.playerZ + Math.cos(this.camYaw) * horiz,
      );
      this.perspCamera.lookAt(this.playerX, this.playerY + 1.55, this.playerZ);
    }
    this.callbacks.onCameraModeChange?.(mode);
    this.emitHudImmediate();
  }

  public toggleCameraMode(): CameraMode {
    const next: CameraMode = this.cameraMode === 'isometric' ? 'third_person' : 'isometric';
    this.setCameraMode(next);
    return next;
  }

  public zoomIn(): void {
    if (this.overviewMode) {
      this.setOverviewMode(false);
    }
    if (this.cameraMode === 'third_person') {
      this.targetThirdPersonDist = THREE.MathUtils.clamp(
        this.targetThirdPersonDist - 1.2,
        2.8,
        12.5,
      );
    } else {
      this.targetIsoFrustum = THREE.MathUtils.clamp(this.targetIsoFrustum - 3.5, 10, 48);
    }
  }

  public zoomOut(): void {
    if (this.cameraMode === 'third_person') {
      this.targetThirdPersonDist = THREE.MathUtils.clamp(
        this.targetThirdPersonDist + 1.2,
        2.8,
        12.5,
      );
    } else {
      this.targetIsoFrustum = THREE.MathUtils.clamp(this.targetIsoFrustum + 3.5, 10, 48);
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.visualViewport?.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('gesturestart', this.onGesturePrevent);
    dom.addEventListener('gesturechange', this.onGesturePrevent);
    dom.addEventListener('webglcontextlost', this.onContextLost);
  }

  private onGesturePrevent = (e: Event): void => {
    e.preventDefault();
  };

  private updateCameraProjections(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / h;
    const halfH = this.isoFrustum / 2;
    this.isoCamera.left = -halfH * aspect;
    this.isoCamera.right = halfH * aspect;
    this.isoCamera.top = halfH;
    this.isoCamera.bottom = -halfH;
    this.isoCamera.updateProjectionMatrix();

    this.perspCamera.aspect = aspect;
    this.perspCamera.updateProjectionMatrix();
  }

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.updateCameraProjections();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.phase !== 'playing' || this.modalOpen) return;
    this.keysHeld.add(e.code);

    if (e.code === 'Space' && !e.repeat) {
      this.jumpQueued = true;
    }
    if (e.code === 'KeyV' && !e.repeat) {
      this.toggleCameraMode();
    }
    if (e.code === 'KeyG' && !e.repeat) {
      this.toggleDoor();
    }
    if (e.code === 'Equal' || e.code === 'NumpadAdd') {
      this.zoomIn();
    }
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
      this.zoomOut();
    }
    if (e.code === 'KeyE' && !e.repeat) {
      if (this.activeBoatId) {
        this.disembarkBoat();
        return;
      }
      const near = findNearbyStation(this.playerX, this.playerZ);
      const nearBoat = this.getNearbyBoatInfo();
      if (nearBoat && (!near || near === 'jeti')) {
        // If standing right beside a boat at the shore/jetty, board if closer to boat than CP4 signpost
        const st = near ? STATIONS.find((s) => s.id === near) : null;
        const boat = this.boats.find((b) => b.id === nearBoat.id);
        const distBoat = boat ? Math.hypot(this.playerX - boat.x, this.playerZ - boat.z) : 99;
        const distSt = st ? Math.hypot(this.playerX - st.x, this.playerZ - st.z) : 99;
        if (!st || distBoat < distSt) {
          this.boardBoat(nearBoat.id);
          return;
        }
      }
      if (near) {
        this.callbacks.onStationInteract(near);
      } else if (nearBoat) {
        this.boardBoat(nearBoat.id);
      } else {
        this.toggleDoor();
      }
    }
    if (e.code === 'KeyF' && !e.repeat) {
      const nearNpc = this.getNearbyVillagerInfo();
      if (nearNpc) {
        this.greetVillager(nearNpc.id);
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onWindowBlur = (): void => {
    this.keysHeld.clear();
    this.sprintHeld = false;
    this.isDraggingCamera = false;
    this.cameraPointerId = null;
    this.activePointers.clear();
    this.lastPinchDist = null;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keysHeld.clear();
      this.sprintHeld = false;
      this.isDraggingCamera = false;
      this.cameraPointerId = null;
      this.activePointers.clear();
      this.lastPinchDist = null;
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing' || this.modalOpen) return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size >= 2) {
      this.isDraggingCamera = false;
      this.cameraPointerId = null;
      const pts = Array.from(this.activePointers.values());
      this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      return;
    }

    if (this.cameraPointerId !== null && this.cameraPointerId !== e.pointerId) return;
    this.isDraggingCamera = true;
    this.cameraPointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger Pinch-to-Zoom on mobile & smartboard
    if (this.activePointers.size >= 2 && this.phase === 'playing' && !this.modalOpen) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (this.lastPinchDist !== null) {
        const delta = this.lastPinchDist - dist;
        if (this.cameraMode === 'third_person') {
          this.targetThirdPersonDist = THREE.MathUtils.clamp(
            this.targetThirdPersonDist + delta * 0.025,
            2.8,
            12.5,
          );
        } else {
          this.targetIsoFrustum = THREE.MathUtils.clamp(
            this.targetIsoFrustum + delta * 0.06,
            10,
            48,
          );
        }
      }
      this.lastPinchDist = dist;
      return;
    }

    if (
      !this.isDraggingCamera ||
      e.pointerId !== this.cameraPointerId ||
      this.phase !== 'playing' ||
      this.modalOpen
    ) {
      return;
    }
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY) > 9) {
      this.camYaw -= dx * 0.0062;
      if (this.cameraMode === 'third_person') {
        this.tpPitch = THREE.MathUtils.clamp(this.tpPitch + dy * 0.0045, 0.08, 0.88);
      } else {
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, 0.35, 1.05);
      }
    }
  };

  private setWalkTarget(
    x: number,
    z: number,
    stationOnArrive: StationId | null = null,
    boatOnArrive: string | null = null,
  ): void {
    if (this.activeBoatId) return;
    const resolved = clampAndResolvePlayerPosition(x, z, 0.45, undefined, this.openDoorIds);
    this.walkTarget = { x: resolved.x, z: resolved.z };
    this.pendingStationInteract = stationOnArrive;
    this.pendingBoatBoardId = boatOnArrive;
    const ty = this.computeFloorY(resolved.x, resolved.z);
    this.targetRingMesh.position.set(resolved.x, ty + 0.05, resolved.z);
    this.targetRingMesh.visible = true;
  }

  private onPointerUp = (e: PointerEvent): void => {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) {
      this.lastPinchDist = null;
    }

    if (!this.isDraggingCamera || e.pointerId !== this.cameraPointerId) return;
    this.isDraggingCamera = false;
    this.cameraPointerId = null;

    const dragDist = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
    if (dragDist < 12 && this.phase === 'playing' && !this.modalOpen) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNdc, this.activeCamera);

      // 1. Check interactive objects (Boat, Door, NPC, Station, Collectible)
      const hits = this.raycaster.intersectObjects(this.clickTargets, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj) {
          if (obj.userData?.walkableJetty) {
            const hitPt = hits[0].point;
            if (this.overviewMode) this.setOverviewMode(false);
            this.setWalkTarget(
              THREE.MathUtils.clamp(hitPt.x, 24.4, 34.5),
              THREE.MathUtils.clamp(hitPt.z, 1.0, 3.0),
              null,
            );
            return;
          }
          if (obj.userData?.boatId) {
            const boatId = obj.userData.boatId as string;
            const boat = this.boats.find((b) => b.id === boatId);
            if (boat && !this.activeBoatId) {
              if (Math.hypot(this.playerX - boat.x, this.playerZ - boat.z) <= 6.2) {
                this.boardBoat(boat.id);
              } else if (Math.abs(boat.z - 2.0) <= 4.2 && boat.x <= 42) {
                // Approach jetty-moored boats along the wooden pier so player never stalls on sand
                this.setWalkTarget(34.4, 2.0, null, boat.id);
              } else {
                const shoreApproachX = Math.min(boat.x, coastlineX(boat.z) - 0.5);
                this.setWalkTarget(shoreApproachX, boat.z, null, boat.id);
              }
            }
            return;
          }
          if (obj.userData?.doorId) {
            const dId = obj.userData.doorId as string;
            const b = BUILDING_INTERIORS.find((item) => item.door.id === dId);
            if (b && Math.hypot(this.playerX - b.door.worldX, this.playerZ - b.door.worldZ) <= 4.5) {
              this.toggleDoor(dId);
            } else if (b) {
              this.setWalkTarget(b.door.worldX, b.door.worldZ);
            }
            return;
          }
          if (obj.userData?.npcId) {
            const npcId = obj.userData.npcId as string;
            const v = this.villagers.find((item) => item.config.id === npcId);
            if (v && Math.hypot(this.playerX - v.curX, this.playerZ - v.curZ) > 4.5) {
              this.setWalkTarget(v.curX, v.curZ);
            } else {
              this.greetVillager(npcId);
            }
            return;
          }
          if (obj.userData?.itemId) {
            const itemId = obj.userData.itemId as CollectibleItem['id'];
            const pos = this.collectiblePositions[itemId];
            if (pos) {
              if (this.overviewMode) this.setOverviewMode(false);
              this.setWalkTarget(pos.x, pos.z);
            }
            return;
          }
          if (obj.userData?.stationId) {
            const stId = obj.userData.stationId as StationId;
            const st = STATIONS.find((s) => s.id === stId);
            if (st) {
              if (this.overviewMode) {
                this.setOverviewMode(false);
              }
              if (Math.hypot(this.playerX - st.x, this.playerZ - st.z) <= st.interactRadius + 1.2) {
                this.callbacks.onStationInteract(stId);
              } else {
                this.setWalkTarget(st.x, st.z, stId);
              }
            }
            return;
          }
          obj = obj.parent;
        }
      }

      // 2. Tap / Click anywhere on ground -> walk directly to tapped coordinate!
      if (!this.activeBoatId && this.raycaster.ray.intersectPlane(_groundPlane, _rayHit)) {
        if (this.overviewMode) {
          this.setOverviewMode(false);
        }
        this.setWalkTarget(_rayHit.x, _rayHit.z, null);
      }
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing' || this.modalOpen) return;
    if (this.overviewMode) {
      this.setOverviewMode(false);
    }
    if (this.cameraMode === 'third_person') {
      this.targetThirdPersonDist = THREE.MathUtils.clamp(
        this.targetThirdPersonDist + e.deltaY * 0.008,
        2.8,
        12.5,
      );
    } else {
      this.targetIsoFrustum = THREE.MathUtils.clamp(
        this.targetIsoFrustum + e.deltaY * 0.018,
        10,
        48,
      );
    }
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private rebuildPlayerRig(): void {
    this.scene.remove(this.playerRig.root);
    this.playerRig = createPlayerCharacter(this.textures, this.playerGender, this.playerOutfit);
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.scene.add(this.playerRig.root);
  }

  public setGender(gender: GenderId): void {
    if (this.playerGender === gender) return;
    this.playerGender = gender;
    this.rebuildPlayerRig();
  }

  public setOutfit(outfit: OutfitId): void {
    if (this.playerOutfit === outfit) return;
    this.playerOutfit = outfit;
    this.rebuildPlayerRig();
  }

  public setAvatarAppearance(gender: GenderId, outfit: OutfitId): void {
    if (this.playerGender === gender && this.playerOutfit === outfit) return;
    this.playerGender = gender;
    this.playerOutfit = outfit;
    this.rebuildPlayerRig();
  }

  public setOverviewMode(enabled: boolean): void {
    if (this.overviewMode === enabled) return;
    this.overviewMode = enabled;
    this.targetIsoFrustum = enabled ? 56 : 24;
    this.callbacks.onOverviewChange?.(enabled);
  }

  public isOverviewMode(): boolean {
    return this.overviewMode;
  }

  public setPhase(phase: GamePhase): void {
    const prev = this.phase;
    this.phase = phase;
    if (phase !== 'playing') {
      this.keysHeld.clear();
      this.touchMove.x = 0;
      this.touchMove.z = 0;
      this.sprintHeld = false;
      this.walkTarget = null;
      this.pendingStationInteract = null;
      this.targetRingMesh.visible = false;
      this.setOverviewMode(false);
    }
    if (prev === 'title' && phase === 'playing') {
      this.camYaw = Math.PI / 4;
      this.camPitch = 0.62;
      this.overviewMode = false;
      this.isoFrustum = 24;
      this.targetIsoFrustum = 24;
      this.updateCameraProjections();
      const camRadius = 52;
      const horiz = camRadius * Math.cos(this.camPitch);
      const vert = camRadius * Math.sin(this.camPitch);
      this.isoCamera.position.set(
        this.playerX + Math.sin(this.camYaw) * horiz,
        this.playerY + vert,
        this.playerZ + Math.cos(this.camYaw) * horiz,
      );
      this.isoCamera.lookAt(this.playerX, this.playerY + 1.2, this.playerZ);
    }
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    if (open) {
      this.keysHeld.clear();
      this.touchMove.x = 0;
      this.touchMove.z = 0;
      this.sprintHeld = false;
      this.walkTarget = null;
      this.targetRingMesh.visible = false;
    }
  }

  public setTouchMove(x: number, z: number): void {
    this.touchMove.x = x;
    this.touchMove.z = z;
    if (Math.hypot(x, z) > 0.05) {
      this.walkTarget = null;
      this.pendingStationInteract = null;
      this.targetRingMesh.visible = false;
    }
  }

  public setSprint(active: boolean): void {
    this.sprintHeld = active;
  }

  public triggerJump(): void {
    if (this.phase === 'playing' && !this.modalOpen) {
      this.jumpQueued = true;
    }
  }

  public syncProgress(
    collected: ReadonlySet<string>,
    completed: ReadonlySet<StationId>,
  ): void {
    this.collectedIds = new Set(collected);
    this.completedStations = new Set(completed);

    this.collectibleMeshes.forEach((mesh, id) => {
      mesh.visible = !this.collectedIds.has(id);
    });

    this.stationMarkers.forEach((marker, id) => {
      const diamond = marker.getObjectByName('stationDiamond') as THREE.Mesh | undefined;
      if (diamond && diamond.material instanceof THREE.MeshStandardMaterial) {
        if (this.completedStations.has(id)) {
          diamond.material.color.setHex(0x22c55e);
          diamond.material.emissive.setHex(0x16a34a);
        } else {
          const st = STATIONS.find((s) => s.id === id);
          if (st) {
            diamond.material.color.set(st.accentHex);
            diamond.material.emissive.set(st.accentHex);
          }
        }
      }
    });
  }

  public resetPlayer(): void {
    this.activeBoatId = null;
    this.pendingBoatBoardId = null;
    for (const b of this.boats) {
      b.x = b.spawnX;
      b.z = b.spawnZ;
      b.yaw = b.spawnYaw;
      b.speed = 0;
      b.roll = 0;
      b.pitch = 0;
      b.remoteDriverId = null;
      b.group.position.set(b.x, getOceanWaveHeight(b.x, b.z, this.elapsedTotal) + 0.06, b.z);
      b.group.rotation.set(0, b.yaw, 0);
    }

    this.playerX = PLAYER_SPAWN.x;
    this.playerZ = PLAYER_SPAWN.z;
    this.playerY = this.computeFloorY(this.playerX, this.playerZ);
    this.playerVy = 0;
    this.playerYaw = Math.PI;
    this.onGround = true;
    this.walkTarget = null;
    this.pendingStationInteract = null;
    this.targetRingMesh.visible = false;
    this.dayNightSeconds = 12;
    this.openDoorIds.clear();
    this.camYaw = Math.PI / 4;
    this.camPitch = 0.62;
    this.tpPitch = 0.32;
    this.overviewMode = false;
    this.isoFrustum = 24;
    this.targetIsoFrustum = 24;
    this.thirdPersonDist = 5.6;
    this.targetThirdPersonDist = 5.6;
    this.updateCameraProjections();
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
  }

  private computeFloorY(x: number, z: number): number {
    const terrainY = groundHeightAt(x, z);
    const interiorY = getInteriorFloorHeight(x, z);
    const jettyY = isOnCoastalJetty(x, z) ? 0.57 : 0;
    return Math.max(terrainY, interiorY, jettyY);
  }

  private emitHudImmediate(): void {
    const containingId = getContainingBuildingId(this.playerX, this.playerZ);
    const containingName = containingId
      ? BUILDING_INTERIORS.find((b) => b.id === containingId)?.name ?? null
      : null;

    const activeBoatEntry = this.activeBoatId
      ? this.boats.find((b) => b.id === this.activeBoatId) ?? null
      : null;

    this.hudThrottleTimer = 0;
    this.callbacks.onHudUpdate({
      playerX: this.playerX,
      playerY: this.playerY,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      moving: this.isPlayerMoving,
      nearbyStationId: this.activeBoatId ? null : findNearbyStation(this.playerX, this.playerZ),
      nearbyVillager: this.activeBoatId ? null : this.getNearbyVillagerInfo(),
      nearbyDoor: this.getNearbyDoorInfo(),
      nearbyBoat: this.getNearbyBoatInfo(),
      activeBoat: activeBoatEntry
        ? { id: activeBoatEntry.id, label: activeBoatEntry.label, kind: activeBoatEntry.kind }
        : null,
      activeBoatState: activeBoatEntry
        ? {
            id: activeBoatEntry.id,
            x: Number(activeBoatEntry.x.toFixed(2)),
            z: Number(activeBoatEntry.z.toFixed(2)),
            yaw: Number(activeBoatEntry.yaw.toFixed(3)),
            moving: Math.abs(activeBoatEntry.speed) > 0.25,
          }
        : null,
      insideBuildingName: containingName,
      overviewMode: this.overviewMode,
      cameraMode: this.cameraMode,
      timeOfDay: this.currentTimeOfDay,
      bubbles: this.modalOpen ? [] : this.collectProjectedBubbles(),
    });
  }

  public teleportNear(x: number, z: number): void {
    const resolved = clampAndResolvePlayerPosition(x, z, 0.45, undefined, this.openDoorIds);
    this.playerX = resolved.x;
    this.playerZ = resolved.z;
    this.playerY = this.computeFloorY(this.playerX, this.playerZ);
    this.playerVy = 0;
    this.onGround = true;
    this.walkTarget = null;
    this.pendingStationInteract = null;
    this.targetRingMesh.visible = false;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.emitBurst(this.playerX, this.playerY + 1.1, this.playerZ);

    const pickupId = findNearbyCollectible(
      this.playerX,
      this.playerZ,
      this.collectedIds,
      this.collectiblePositions,
    );
    if (pickupId) {
      this.collectedIds.add(pickupId);
      const mesh = this.collectibleMeshes.get(pickupId);
      if (mesh) {
        mesh.visible = false;
      }
      nahawandAudio.playSfx('pickup');
      this.callbacks.onCollectItem(pickupId);
    }

    this.emitHudImmediate();
  }

  public emitBurst(bx: number, by: number, bz: number): void {
    let spawned = 0;
    for (let i = 0; i < this.particlePool.length && spawned < 16; i++) {
      const p = this.particlePool[i];
      if (!p.active) {
        const a = (spawned / 16) * Math.PI * 2;
        p.active = true;
        p.x = bx;
        p.y = by;
        p.z = bz;
        p.vx = Math.cos(a) * (1.8 + Math.random() * 1.4);
        p.vy = 2.6 + Math.random() * 2.4;
        p.vz = Math.sin(a) * (1.8 + Math.random() * 1.4);
        p.life = 0;
        p.maxLife = 0.65 + Math.random() * 0.25;
        spawned++;
      }
    }
  }

  private updateDayNightCycle(dt: number): void {
    if (this.phase === 'playing') {
      this.dayNightSeconds += dt;
    }
    const info = getTimeOfDayInfo(this.dayNightSeconds);
    this.currentTimeOfDay = info.phase;
    const p = info.cycleProgress; // 0..0.33 Pagi, 0.33..0.67 Siang (with Golden Senja Sunset at 0.56..0.67), 0.67..1.0 Malam

    let nightFactor = 0;
    let exposure = 0.9;

    if (p < 0.33) {
      const t = p / 0.33;
      this.skyBgColor.copy(SKY_MORNING).lerp(SKY_DAY, t);
      this.skyUniforms.uTopColor.value.copy(SKY_TOP_MORNING).lerp(SKY_TOP_DAY, t);
      this.skyUniforms.uHorizonColor.value.copy(SKY_HORIZON_MORNING).lerp(SKY_HORIZON_DAY, t);
      this.sunLight.color.copy(SUN_MORNING).lerp(SUN_DAY, t);
      this.hemiLight.color.copy(HEMI_SKY_DAY);
      this.sunLight.intensity = THREE.MathUtils.lerp(1.42, 1.68, t);
      this.hemiLight.intensity = THREE.MathUtils.lerp(0.45, 0.52, t);
      exposure = THREE.MathUtils.lerp(0.88, 0.92, t);
      nightFactor = 0;
    } else if (p < 0.56) {
      // Crisp balanced tropical midday
      this.skyBgColor.copy(SKY_DAY);
      this.skyUniforms.uTopColor.value.copy(SKY_TOP_DAY);
      this.skyUniforms.uHorizonColor.value.copy(SKY_HORIZON_DAY);
      this.sunLight.color.copy(SUN_DAY);
      this.hemiLight.color.copy(HEMI_SKY_DAY);
      this.sunLight.intensity = 1.68;
      this.hemiLight.intensity = 0.52;
      exposure = 0.92;
      nightFactor = 0;
    } else if (p < 0.67) {
      // Golden Sunset / Senja transition
      const sunsetT = (p - 0.56) / 0.11;
      this.skyBgColor.copy(SKY_DAY).lerp(SKY_SUNSET, sunsetT);
      this.skyUniforms.uTopColor.value.copy(SKY_TOP_DAY).lerp(SKY_TOP_SUNSET, sunsetT);
      this.skyUniforms.uHorizonColor.value.copy(SKY_HORIZON_DAY).lerp(SKY_HORIZON_SUNSET, sunsetT);
      this.sunLight.color.copy(SUN_DAY).lerp(SUN_SUNSET, sunsetT);
      this.hemiLight.color.copy(HEMI_SKY_DAY).lerp(HEMI_SKY_SUNSET, sunsetT);
      this.sunLight.intensity = THREE.MathUtils.lerp(1.68, 1.05, sunsetT);
      this.hemiLight.intensity = THREE.MathUtils.lerp(0.52, 0.36, sunsetT);
      exposure = THREE.MathUtils.lerp(0.92, 0.86, sunsetT);
      nightFactor = sunsetT * 0.35;
    } else {
      const t = (p - 0.67) / 0.33;
      const intoNight = Math.min(1, t / 0.25);
      const dawnBack = Math.max(0, (t - 0.72) / 0.28);
      if (dawnBack > 0) {
        nightFactor = 1 - dawnBack * 0.85;
        this.skyBgColor.copy(SKY_NIGHT).lerp(SKY_MORNING, dawnBack);
        this.skyUniforms.uTopColor.value.copy(SKY_TOP_NIGHT).lerp(SKY_TOP_MORNING, dawnBack);
        this.skyUniforms.uHorizonColor.value.copy(SKY_HORIZON_NIGHT).lerp(SKY_HORIZON_MORNING, dawnBack);
        this.sunLight.color.copy(SUN_NIGHT).lerp(SUN_MORNING, dawnBack);
        this.hemiLight.color.copy(HEMI_SKY_NIGHT).lerp(HEMI_SKY_DAY, dawnBack);
        this.sunLight.intensity = THREE.MathUtils.lerp(0.45, 1.42, dawnBack);
        this.hemiLight.intensity = THREE.MathUtils.lerp(0.22, 0.45, dawnBack);
        exposure = THREE.MathUtils.lerp(0.82, 0.88, dawnBack);
      } else {
        nightFactor = THREE.MathUtils.lerp(0.35, 1.0, intoNight);
        this.skyBgColor.copy(SKY_SUNSET).lerp(SKY_NIGHT, intoNight);
        this.skyUniforms.uTopColor.value.copy(SKY_TOP_SUNSET).lerp(SKY_TOP_NIGHT, intoNight);
        this.skyUniforms.uHorizonColor.value.copy(SKY_HORIZON_SUNSET).lerp(SKY_HORIZON_NIGHT, intoNight);
        this.sunLight.color.copy(SUN_SUNSET).lerp(SUN_NIGHT, intoNight);
        this.hemiLight.color.copy(HEMI_SKY_SUNSET).lerp(HEMI_SKY_NIGHT, intoNight);
        this.sunLight.intensity = THREE.MathUtils.lerp(1.05, 0.45, intoNight);
        this.hemiLight.intensity = THREE.MathUtils.lerp(0.36, 0.22, intoNight);
        exposure = THREE.MathUtils.lerp(0.86, 0.82, intoNight);
      }
    }

    this.skyUniforms.uNight.value = nightFactor;
    this.moteUniforms.uOpacity.value = THREE.MathUtils.lerp(0.28, 0.14, nightFactor);
    this.renderer.toneMappingExposure = exposure;
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.35, 0.22, nightFactor);

    this.scene.background = this.skyBgColor;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.skyBgColor);
      this.scene.fog.density = THREE.MathUtils.lerp(0.0034, 0.0048, nightFactor);
    }
    this.rimLight.intensity = THREE.MathUtils.lerp(0.28, 0.42, nightFactor);

    // Zero artificial daytime emissive glow; illuminate warmly only at dusk & night
    const duskGlow = Math.max(0, (nightFactor - 0.15) / 0.85);
    const winEmissive = duskGlow * 0.78;
    for (const wm of this.nightWindowMaterials) {
      wm.emissiveIntensity = winEmissive;
    }
    const lampEmissive = duskGlow * 1.15;
    for (const lm of this.nightLampMeshes) {
      if (lm.material instanceof THREE.MeshStandardMaterial) {
        lm.material.emissiveIntensity = lampEmissive;
      }
    }
    for (const ta of this.trafficAgents) {
      ta.rig.headlightMat.emissiveIntensity = duskGlow * 1.1;
    }
  }

  private updateTitleCamera(elapsed: number): void {
    const angle = Math.PI * 0.27 + Math.sin(elapsed * 0.14) * 0.32;
    const radius = 58;
    const targetX = -2 + Math.sin(elapsed * 0.1) * 4.5;
    const targetZ = -8 + Math.cos(elapsed * 0.09) * 4.5;
    this.isoCamera.position.set(
      targetX + Math.sin(angle) * radius,
      30 + Math.sin(elapsed * 0.12) * 2.2,
      targetZ + Math.cos(angle) * radius,
    );
    this.isoCamera.lookAt(targetX, 1.9, targetZ);
    this.skyDome.position.set(targetX, 0, targetZ);
  }

  private updateDoorsAndRoofs(dt: number): void {
    const insideId = getContainingBuildingId(this.playerX, this.playerZ);
    const isoCutaway = this.cameraMode === 'isometric' || this.overviewMode;

    for (const b of this.buildings) {
      // Smoothly swing hinged door between closed (0) and open (openAngle)
      const targetRot = this.openDoorIds.has(b.doorId) ? b.openAngle : 0;
      b.doorPivot.rotation.y = THREE.MathUtils.damp(b.doorPivot.rotation.y, targetRot, 10, dt);

      // Cutaway roof in Isometric when player steps indoors; keep ceiling intact in Third-Person!
      b.roofGroup.visible = !(isoCutaway && insideId === b.id);
    }
  }

  private updatePlayer(dt: number): void {
    let moveRight = this.touchMove.x;
    let moveForward = this.touchMove.z;

    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveForward += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveForward -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveRight += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveRight -= 1;

    const isSprinting =
      this.sprintHeld || this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight');

    // =====================================================================
    // ACTIVE BOAT / SAMPAN PILOTING MODE
    // =====================================================================
    if (this.activeBoatId) {
      const boat = this.boats.find((b) => b.id === this.activeBoatId);
      if (boat) {
        const throttle = this.modalOpen ? 0 : THREE.MathUtils.clamp(moveForward, -1, 1);
        const steer = this.modalOpen ? 0 : THREE.MathUtils.clamp(moveRight, -1, 1);
        const nextMotion = stepBoatMotion(
          {
            x: boat.x,
            z: boat.z,
            yaw: boat.yaw,
            speed: boat.speed,
            roll: boat.roll,
            pitch: boat.pitch,
          },
          {
            throttle,
            steer,
            boost: isSprinting,
            maxSpeed: boat.maxSpeed,
            turnSpeed: boat.turnSpeed,
          },
          dt,
        );

        boat.x = nextMotion.x;
        boat.z = nextMotion.z;
        boat.yaw = nextMotion.yaw;
        boat.speed = nextMotion.speed;
        boat.roll = nextMotion.roll;
        boat.pitch = nextMotion.pitch;

        const waveY = getOceanWaveHeight(boat.x, boat.z, this.elapsedTotal) + 0.06;
        const bobRoll = Math.sin(this.elapsedTotal * 1.65 + boat.phase) * 0.032;
        const bobPitch = Math.cos(this.elapsedTotal * 1.25 + boat.phase) * 0.024;
        boat.group.position.set(boat.x, waveY, boat.z);
        boat.group.rotation.set(boat.roll + bobRoll, boat.yaw, boat.pitch + bobPitch);

        if (boat.propeller && Math.abs(boat.speed) > 0.15) {
          boat.propeller.rotation.x += boat.speed * dt * 3.8;
        }

        // Gentle water splash wake behind stern while moving
        boat.wakeTimer -= dt;
        if (Math.abs(boat.speed) > 1.2 && boat.wakeTimer <= 0) {
          boat.wakeTimer = 0.18;
          const sternX = boat.x - Math.cos(boat.yaw) * 2.1;
          const sternZ = boat.z + Math.sin(boat.yaw) * 2.1;
          this.emitBurst(sternX, waveY + 0.06, sternZ);
        }

        // Seat player securely inside the boat bench facing the bow (+X local = boat.yaw + PI/2)
        const seatLocalX = boat.kind === 'bot' ? -0.35 : 0.05;
        this.playerX = boat.x + Math.cos(boat.yaw) * seatLocalX;
        this.playerZ = boat.z - Math.sin(boat.yaw) * seatLocalX;
        this.playerY = waveY + (boat.kind === 'bot' ? 0.56 : 0.36);
        this.playerYaw = boat.yaw + Math.PI / 2;
        this.isPlayerMoving = Math.abs(boat.speed) > 0.25;
        this.jumpQueued = false;

        this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
        this.playerRig.root.rotation.set(0, this.playerYaw, 0);
        this.playerRig.bodyGroup.scale.set(1, 1, 1);

        // Seated rowing / steering pose
        const rowCycle = Math.sin(this.elapsedTotal * 4.5) * (Math.abs(boat.speed) > 0.3 ? 0.22 : 0.03);
        this.playerRig.leftLeg.rotation.x = -0.95;
        this.playerRig.rightLeg.rotation.x = -0.95;
        this.playerRig.leftArm.rotation.x = -0.55 + rowCycle;
        this.playerRig.rightArm.rotation.x = -0.55 + rowCycle;
        this.playerRig.headGroup.rotation.y = THREE.MathUtils.clamp(-steer * 0.28, -0.35, 0.35);
        this.playerRig.shadowDisc.visible = false;

        // Keep lighting & camera smoothly tracking the boat across the ocean!
        this.sunLight.position.set(this.playerX + 42, this.playerY + 56, this.playerZ + 30);
        this.sunLight.target.position.set(this.playerX, this.playerY, this.playerZ);
        this.updateActiveCamera(dt);
        return;
      } else {
        this.activeBoatId = null;
      }
    }

    this.playerRig.shadowDisc.visible = true;

    const manualLen = Math.hypot(moveRight, moveForward);
    if (manualLen > 0.05) {
      this.walkTarget = null;
      this.pendingStationInteract = null;
      this.pendingBoatBoardId = null;
      this.targetRingMesh.visible = false;
    }

    let moving = false;
    const baseSpeed = isSprinting ? 8.8 * 1.55 : 8.8;
    let speed = baseSpeed;

    if (manualLen > 0.05 && !this.modalOpen) {
      moving = true;
      if (this.overviewMode) {
        this.setOverviewMode(false);
      }
      const analogMagnitude = Math.min(1, manualLen);
      speed = baseSpeed * analogMagnitude;
      const nx = moveRight / manualLen;
      const nz = moveForward / manualLen;

      _forwardVec.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      _rightVec.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));

      _moveVec
        .set(0, 0, 0)
        .addScaledVector(_forwardVec, nz)
        .addScaledVector(_rightVec, nx);
      if (_moveVec.lengthSq() > 0.001) _moveVec.normalize();
    } else if (this.walkTarget && !this.modalOpen) {
      const dx = this.walkTarget.x - this.playerX;
      const dz = this.walkTarget.z - this.playerZ;
      const dist = Math.hypot(dx, dz);

      if (this.pendingBoatBoardId) {
        const targetBoat = this.boats.find((b) => b.id === this.pendingBoatBoardId);
        if (targetBoat && Math.hypot(this.playerX - targetBoat.x, this.playerZ - targetBoat.z) <= 6.2) {
          const bId = targetBoat.id;
          this.walkTarget = null;
          this.pendingBoatBoardId = null;
          this.targetRingMesh.visible = false;
          this.boardBoat(bId);
          return;
        }
      }

      if (this.pendingStationInteract) {
        const st = STATIONS.find((s) => s.id === this.pendingStationInteract);
        if (st && Math.hypot(this.playerX - st.x, this.playerZ - st.z) <= st.interactRadius) {
          const stId = st.id;
          this.walkTarget = null;
          this.pendingStationInteract = null;
          this.targetRingMesh.visible = false;
          this.callbacks.onStationInteract(stId);
        }
      }

      if (this.walkTarget && dist <= 0.42) {
        this.walkTarget = null;
        this.pendingStationInteract = null;
        this.pendingBoatBoardId = null;
        this.targetRingMesh.visible = false;
      } else if (this.walkTarget) {
        moving = true;
        _moveVec.set(dx / dist, 0, dz / dist);
      }
    }

    if (moving) {
      const nextPos = clampAndResolvePlayerPosition(
        this.playerX + _moveVec.x * speed * dt,
        this.playerZ + _moveVec.z * speed * dt,
        0.45,
        undefined,
        this.openDoorIds,
      );
      const movedDist = Math.hypot(nextPos.x - this.playerX, nextPos.z - this.playerZ);
      this.playerX = nextPos.x;
      this.playerZ = nextPos.z;

      if (this.walkTarget && movedDist < speed * dt * 0.15) {
        this.walkTarget = null;
        this.pendingStationInteract = null;
        this.pendingBoatBoardId = null;
        this.targetRingMesh.visible = false;
      }

      const targetYaw = Math.atan2(_moveVec.x, _moveVec.z) + Math.PI;
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-12 * dt));

      this.walkPhase += speed * dt * 1.4;
      this.stepSfxTimer -= dt;
      if (this.onGround && this.stepSfxTimer <= 0) {
        this.stepSfxTimer = isSprinting ? 0.24 : 0.34;
        nahawandAudio.playSfx('step');
      }
    } else {
      this.walkPhase +=
        (Math.round(this.walkPhase / Math.PI) * Math.PI - this.walkPhase) *
        (1 - Math.exp(-10 * dt));
    }

    this.isPlayerMoving = moving;

    if (this.targetRingMesh.visible) {
      const pulse = 1 + Math.sin(this.elapsedTotal * 6) * 0.12;
      this.targetRingMesh.scale.setScalar(pulse);
    }

    if (this.jumpQueued && this.onGround) {
      this.playerVy = 7.4;
      this.onGround = false;
      this.squashY = 1.2;
      nahawandAudio.playSfx('jump');
    }
    this.jumpQueued = false;

    const floorY = this.computeFloorY(this.playerX, this.playerZ);
    this.playerVy -= 21 * dt;
    this.playerY += this.playerVy * dt;
    if (this.playerY <= floorY) {
      if (!this.onGround && this.playerVy < -3) {
        this.squashY = 0.8;
      }
      this.playerY = floorY;
      this.playerVy = 0;
      this.onGround = true;
    }

    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);
    const invSquash = 1 / Math.sqrt(this.squashY);

    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.bodyGroup.scale.set(invSquash, this.squashY, invSquash);

    const swing = moving ? Math.sin(this.walkPhase) * 0.65 : 0;
    this.playerRig.leftLeg.rotation.x = swing;
    this.playerRig.rightLeg.rotation.x = -swing;
    this.playerRig.leftArm.rotation.x = -swing * 0.8;
    this.playerRig.rightArm.rotation.x = swing * 0.8;
    this.playerRig.headGroup.rotation.y = moving
      ? Math.sin(this.walkPhase * 0.5) * 0.05
      : Math.sin(this.elapsedTotal * 1.1) * 0.08;

    this.playerRig.shadowDisc.position.y = floorY - this.playerY + 0.025;
    const heightScale = Math.max(0.55, 1 - (this.playerY - floorY) * 0.12);
    this.playerRig.shadowDisc.scale.setScalar(heightScale);

    // Pickup Check against randomized positions
    const pickupId = findNearbyCollectible(
      this.playerX,
      this.playerZ,
      this.collectedIds,
      this.collectiblePositions,
    );
    if (pickupId) {
      this.collectedIds.add(pickupId);
      const mesh = this.collectibleMeshes.get(pickupId);
      if (mesh) {
        mesh.visible = false;
        this.emitBurst(mesh.position.x, mesh.position.y + 1.0, mesh.position.z);
      }
      nahawandAudio.playSfx('pickup');
      this.callbacks.onCollectItem(pickupId);
    }

    // Keep Directional Shadow Frustum centered cleanly on player
    this.sunLight.position.set(this.playerX + 42, this.playerY + 56, this.playerZ + 30);
    this.sunLight.target.position.set(this.playerX, this.playerY, this.playerZ);

    this.updateActiveCamera(dt);
  }

  private updateActiveCamera(dt: number): void {

    // Camera Updates (Isometric vs Third-Person)
    if (this.cameraMode === 'third_person' && !this.overviewMode) {
      this.thirdPersonDist = THREE.MathUtils.damp(
        this.thirdPersonDist,
        this.targetThirdPersonDist,
        9,
        dt,
      );
      const dirX = Math.sin(this.camYaw);
      const dirZ = Math.cos(this.camYaw);
      const safeDist = computeSafeCameraDistance(
        this.playerX,
        this.playerZ,
        dirX,
        dirZ,
        this.thirdPersonDist,
      );
      const horiz = safeDist * Math.cos(this.tpPitch);
      const vert = safeDist * Math.sin(this.tpPitch);
      const anchorY = this.playerY + 1.55;
      _camDesired.set(
        this.playerX + dirX * horiz,
        Math.max(this.playerY + 0.65, anchorY + vert),
        this.playerZ + dirZ * horiz,
      );
      const dampFactor = 1 - Math.exp(-11 * dt);
      this.perspCamera.position.lerp(_camDesired, dampFactor);
      _camTarget.set(this.playerX, anchorY, this.playerZ);
      this.perspCamera.lookAt(_camTarget);
      this.skyDome.position.set(this.playerX, 0, this.playerZ);
    } else {
      if (Math.abs(this.isoFrustum - this.targetIsoFrustum) > 0.05) {
        this.isoFrustum = THREE.MathUtils.damp(this.isoFrustum, this.targetIsoFrustum, 7, dt);
        this.updateCameraProjections();
      }
      const focusX = this.overviewMode ? -8.0 : this.playerX;
      const focusY = this.overviewMode ? 0.8 : this.playerY + 1.2;
      const focusZ = this.overviewMode ? -12.0 : this.playerZ;
      const camRadius = this.overviewMode ? 88 : 52;
      const horizDist = camRadius * Math.cos(this.camPitch);
      const vertDist = camRadius * Math.sin(this.camPitch);
      _camDesired.set(
        focusX + Math.sin(this.camYaw) * horizDist,
        focusY + vertDist,
        focusZ + Math.cos(this.camYaw) * horizDist,
      );
      const dampFactor = 1 - Math.exp(-8.5 * dt);
      this.isoCamera.position.lerp(_camDesired, dampFactor);
      _camTarget.set(focusX, focusY, focusZ);
      this.isoCamera.lookAt(_camTarget);
      this.skyDome.position.set(focusX, 0, focusZ);
    }
  }

  private updateTrafficAndCrossings(dt: number): void {
    // 1. Update Traffic Light Pole Lenses
    const sig = getTrafficLightState(this.elapsedTotal);
    for (const tl of this.trafficLights) {
      updateTrafficLightRig(tl, tl.axis === 'ew' ? sig.ewSignal : sig.nsSignal);
    }

    // 2. Update Zebra Crossing Pedestrians
    for (const c of this.crossingAgents) {
      if (c.waitTimer > 0) {
        c.waitTimer -= dt;
        c.isCrossing = false;
        c.rig.leftLeg.rotation.x = 0;
        c.rig.rightLeg.rotation.x = 0;
        c.rig.leftArm.rotation.x = 0;
        c.rig.rightArm.rotation.x = 0;
      } else {
        c.isCrossing = true;
        const speed = 1.65;
        c.pos += c.dir * speed * dt;
        c.walkPhase += speed * dt * 2.8;
        if (c.pos >= c.maxCross && c.dir === 1) {
          c.pos = c.maxCross;
          c.dir = -1;
          c.waitTimer = 2.4;
        } else if (c.pos <= c.minCross && c.dir === -1) {
          c.pos = c.minCross;
          c.dir = 1;
          c.waitTimer = 2.4;
        }

        const sw = Math.sin(c.walkPhase) * 0.55;
        c.rig.leftLeg.rotation.x = sw;
        c.rig.rightLeg.rotation.x = -sw;
        c.rig.leftArm.rotation.x = -sw * 0.7;
        c.rig.rightArm.rotation.x = sw * 0.7;
      }

      if (c.axis === 'ns_across_ew') {
        c.rig.root.position.set(c.fixedCoord, 0.05, c.pos);
        c.rig.root.rotation.y = c.dir === 1 ? 0 : Math.PI;
      } else {
        c.rig.root.position.set(c.pos, 0.05, c.fixedCoord);
        c.rig.root.rotation.y = c.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      }
    }

    // 3. Update Cars & Motorbikes on Curved Splines + Roundabout
    for (const t of this.trafficAgents) {
      let shouldStop = false;

      if (t.stopAxis && t.stopT !== undefined) {
        const lightColor = t.stopAxis === 'ew' ? sig.ewSignal : sig.nsSignal;
        if (lightColor !== 'green') {
          const distT = (t.stopT - t.t) * t.dir;
          if (distT > 0.002 && distT < 0.055) {
            shouldStop = true;
          }
        }
      }

      if (t.mode === 'roundabout') {
        if (!shouldStop) {
          t.t = (t.t + t.speed * dt * t.dir + 1) % 1;
          this.positionTrafficAgent(t);
        }
      } else if (t.curveId) {
        const curve = this.roadCurves.get(t.curveId);
        if (!curve) continue;

        let nextT = t.t + t.dir * t.speed * dt;
        if (nextT > 0.99) nextT = 0.01;
        if (nextT < 0.01) nextT = 0.99;

        curve.getPointAt(nextT, _curvePt);
        curve.getTangentAt(nextT, _curveTan);

        const nx = -_curveTan.z;
        const nz = _curveTan.x;
        const vx = _curvePt.x + nx * t.laneOffset;
        const vz = _curvePt.z + nz * t.laneOffset;

        // Check crossing pedestrians ahead before advancing
        for (const c of this.crossingAgents) {
          if (!c.isCrossing) continue;
          const distToPed = Math.hypot(
            (c.axis === 'ns_across_ew' ? c.fixedCoord : c.pos) - vx,
            (c.axis === 'ns_across_ew' ? c.pos : c.fixedCoord) - vz,
          );
          if (distToPed < 4.4) {
            shouldStop = true;
            break;
          }
        }

        if (!shouldStop) {
          t.t = nextT;
          t.rig.root.position.set(vx, 0.06, vz);
          t.rig.root.rotation.y = Math.atan2(_curveTan.x * t.dir, _curveTan.z * t.dir);
        }
      }
    }
  }

  private positionTrafficAgent(t: SplineTrafficAgent): void {
    if (t.mode === 'roundabout') {
      const angle = t.t * Math.PI * 2;
      const r = t.laneOffset;
      const px = ROUNDABOUT.cx + Math.cos(angle) * r;
      const pz = ROUNDABOUT.cz + Math.sin(angle) * r;
      const tx = -Math.sin(angle) * t.dir;
      const tz = Math.cos(angle) * t.dir;
      t.rig.root.position.set(px, 0.06, pz);
      t.rig.root.rotation.y = Math.atan2(tx, tz);
    } else if (t.curveId) {
      const curve = this.roadCurves.get(t.curveId);
      if (!curve) return;
      curve.getPointAt(t.t, _curvePt);
      curve.getTangentAt(t.t, _curveTan);
      const nx = -_curveTan.z;
      const nz = _curveTan.x;
      const vx = _curvePt.x + nx * t.laneOffset;
      const vz = _curvePt.z + nz * t.laneOffset;
      t.rig.root.position.set(vx, 0.06, vz);
      t.rig.root.rotation.y = Math.atan2(_curveTan.x * t.dir, _curveTan.z * t.dir);
    }
  }

  private updateRemotePlayers(dt: number): void {
    const damp = 1 - Math.exp(-10 * dt);
    this.remotePlayers.forEach((rp) => {
      rp.curX = THREE.MathUtils.lerp(rp.curX, rp.targetX, damp);
      rp.curY = THREE.MathUtils.lerp(rp.curY, rp.targetY, damp);
      rp.curZ = THREE.MathUtils.lerp(rp.curZ, rp.targetZ, damp);

      let diff = rp.targetYaw - rp.curYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rp.curYaw += diff * damp;

      rp.rig.root.position.set(rp.curX, rp.curY, rp.curZ);
      rp.rig.root.rotation.y = rp.curYaw;

      if (rp.boatId) {
        const rowCycle = Math.sin(this.elapsedTotal * 4.5) * (rp.moving ? 0.2 : 0.03);
        rp.rig.leftLeg.rotation.x = -0.95;
        rp.rig.rightLeg.rotation.x = -0.95;
        rp.rig.leftArm.rotation.x = -0.55 + rowCycle;
        rp.rig.rightArm.rotation.x = -0.55 + rowCycle;
        rp.rig.shadowDisc.visible = false;
      } else {
        rp.rig.shadowDisc.visible = true;
        const distMoved = Math.hypot(rp.targetX - rp.curX, rp.targetZ - rp.curZ);
        const activeMove = rp.moving || distMoved > 0.12;
        if (activeMove) {
          rp.walkPhase += 11 * dt;
        }
        const swing = activeMove ? Math.sin(rp.walkPhase) * 0.65 : 0;
        rp.rig.leftLeg.rotation.x = swing;
        rp.rig.rightLeg.rotation.x = -swing;
        rp.rig.leftArm.rotation.x = -swing * 0.8;
        rp.rig.rightArm.rotation.x = swing * 0.8;
        rp.rig.headGroup.rotation.y = activeMove
          ? Math.sin(rp.walkPhase * 0.5) * 0.06
          : Math.sin(this.elapsedTotal * 1.2 + rp.curX) * 0.1;
      }
    });
  }

  private updateAmbientWorld(dt: number, elapsed: number): void {
    this.waterUniforms.uTime.value = elapsed;
    this.moteUniforms.uTime.value = elapsed;
    this.updateDayNightCycle(dt);
    this.updateDoorsAndRoofs(dt);
    this.updateTrafficAndCrossings(dt);
    this.updateRemotePlayers(dt);

    // Coastal Boats & Sampans (Remote synced or calm floating wave buoyancy)
    const boatDamp = 1 - Math.exp(-8 * dt);
    this.boats.forEach((b) => {
      if (b.id === this.activeBoatId) return; // Locally piloted boat updated in updatePlayer

      if (b.remoteDriverId) {
        b.x = THREE.MathUtils.lerp(b.x, b.remoteTargetX, boatDamp);
        b.z = THREE.MathUtils.lerp(b.z, b.remoteTargetZ, boatDamp);
        let yDiff = b.remoteTargetYaw - b.yaw;
        while (yDiff > Math.PI) yDiff -= Math.PI * 2;
        while (yDiff < -Math.PI) yDiff += Math.PI * 2;
        b.yaw += yDiff * boatDamp;
        if (b.propeller && b.remoteMoving) {
          b.propeller.rotation.x += 12 * dt;
        }
      }

      const waveY = getOceanWaveHeight(b.x, b.z, elapsed) + 0.06;
      const roll = Math.sin(elapsed * 1.45 + b.phase) * 0.04;
      const pitch = Math.cos(elapsed * 1.05 + b.phase) * 0.03;
      b.group.position.set(b.x, waveY, b.z);
      b.group.rotation.set(roll, b.yaw, pitch);
    });

    // Floating & rotating collectible props
    this.collectibleMeshes.forEach((group, id) => {
      if (!group.visible) return;
      const prop = group.getObjectByName('floatingProp');
      if (prop) {
        prop.rotation.y = elapsed * 1.4 + id.length;
        prop.position.y = 1.1 + Math.sin(elapsed * 2.5 + id.length) * 0.16;
      }
    });

    // Rotating station beacons
    this.stationMarkers.forEach((marker, idx) => {
      const d = marker.getObjectByName('stationDiamond');
      if (d) {
        d.rotation.y = elapsed * 1.6;
        d.position.y = 3.05 + Math.sin(elapsed * 2.2 + idx.length) * 0.14;
      }
    });

    // Villagers patrol & greeting gestures
    this.villagers.forEach((v) => {
      const t = elapsed + v.phaseOffset;
      v.greetTimer = Math.max(0, v.greetTimer - dt);
      v.autoGreetCooldown = Math.max(0, v.autoGreetCooldown - dt);

      const distToPlayer = Math.hypot(this.playerX - v.curX, this.playerZ - v.curZ);
      const playerNear = this.phase === 'playing' && distToPlayer < 4.4;

      if (playerNear && v.autoGreetCooldown <= 0) {
        v.greetTimer = 2.6;
        v.autoGreetCooldown = 14;
        this.showVillagerBubble(v.config.id, false);
      }

      const ringMat = v.rig.greetRing.material;
      if (ringMat instanceof THREE.MeshBasicMaterial) {
        const targetOp = playerNear || v.greetTimer > 0 ? 0.68 : 0;
        ringMat.opacity = THREE.MathUtils.damp(ringMat.opacity, targetOp, 8, dt);
      }

      const waypoints = v.config.waypoints;
      let isWalking = false;
      let desiredYaw = v.config.yaw;

      if (playerNear || v.greetTimer > 0) {
        desiredYaw = Math.atan2(this.playerX - v.curX, this.playerZ - v.curZ);
      } else if (v.pauseTimer > 0 || !waypoints || waypoints.length <= 1) {
        v.pauseTimer = Math.max(0, v.pauseTimer - dt);
        if (v.config.partnerId) {
          const partner = this.villagers.find((p) => p.config.id === v.config.partnerId);
          if (partner) {
            desiredYaw = Math.atan2(partner.curX - v.curX, partner.curZ - v.curZ);
          }
        } else {
          desiredYaw = v.config.yaw + Math.sin(t * 0.45) * 0.25;
        }
      } else {
        const [tx, tz] = waypoints[v.waypointIndex];
        const dx = tx - v.curX;
        const dz = tz - v.curZ;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.22) {
          v.waypointIndex = (v.waypointIndex + 1) % waypoints.length;
          v.pauseTimer = 3.2 + (v.waypointIndex % 3) * 1.4;
        } else {
          isWalking = true;
          const walkSpeed = v.config.id === 'adik_danial' ? 1.85 : 1.28;
          const step = Math.min(dist, walkSpeed * dt);
          v.curX += (dx / dist) * step;
          v.curZ += (dz / dist) * step;
          desiredYaw = Math.atan2(dx, dz);
          v.walkPhase += walkSpeed * dt * 2.6;
        }
      }

      let yawDiff = desiredYaw - v.curYaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      v.curYaw += yawDiff * (1 - Math.exp(-7.5 * dt));

      const groundY = isOnCoastalJetty(v.curX, v.curZ)
        ? Math.max(groundHeightAt(v.curX, v.curZ), 0.57)
        : groundHeightAt(v.curX, v.curZ);
      v.rig.root.position.set(v.curX, groundY, v.curZ);
      v.rig.root.rotation.y = v.curYaw;

      const isSpeaking = this.activeBubbles.some((b) => b.npcId === v.config.id);
      const hasLeftProp = v.config.accessory && v.config.accessory !== 'none';

      if (isWalking) {
        const s = Math.sin(v.walkPhase);
        v.rig.leftLeg.rotation.x = s * 0.48;
        v.rig.rightLeg.rotation.x = -s * 0.48;

        v.rig.bodyGroup.position.y = Math.abs(s) * 0.045;
        v.rig.bodyGroup.rotation.x = THREE.MathUtils.damp(v.rig.bodyGroup.rotation.x, 0.05, 10, dt);
        v.rig.headGroup.rotation.x = THREE.MathUtils.damp(v.rig.headGroup.rotation.x, 0, 10, dt);
        v.rig.headGroup.rotation.y = Math.sin(t * 1.4) * 0.12;
        v.rig.headGroup.rotation.z = 0;

        v.rig.rightArm.rotation.x = -s * 0.46;
        v.rig.rightArm.rotation.z = THREE.MathUtils.damp(v.rig.rightArm.rotation.z, 0, 10, dt);
        v.rig.leftArm.rotation.x = s * (hasLeftProp ? 0.18 : 0.46);
      } else {
        v.rig.leftLeg.rotation.x = THREE.MathUtils.damp(v.rig.leftLeg.rotation.x, 0, 10, dt);
        v.rig.rightLeg.rotation.x = THREE.MathUtils.damp(v.rig.rightLeg.rotation.x, 0, 10, dt);

        v.rig.bodyGroup.position.y = Math.sin(t * 2.1) * 0.02;
        v.rig.bodyGroup.rotation.x = THREE.MathUtils.damp(
          v.rig.bodyGroup.rotation.x,
          v.greetTimer > 0 ? 0.04 : 0,
          8,
          dt,
        );

        if (v.greetTimer > 0) {
          const wave = Math.sin(elapsed * 9.5 + v.phaseOffset) * 0.36;
          v.rig.rightArm.rotation.z = THREE.MathUtils.damp(
            v.rig.rightArm.rotation.z,
            2.25 + wave,
            14,
            dt,
          );
          v.rig.rightArm.rotation.x = THREE.MathUtils.damp(v.rig.rightArm.rotation.x, -0.35, 14, dt);
          v.rig.leftArm.rotation.x = THREE.MathUtils.damp(v.rig.leftArm.rotation.x, -0.1, 8, dt);
          v.rig.headGroup.rotation.z = Math.sin(elapsed * 4.5) * 0.09;
          v.rig.headGroup.rotation.x = Math.sin(elapsed * 5.0) * 0.08;
          v.rig.headGroup.rotation.y = 0;
        } else if (isSpeaking) {
          v.rig.rightArm.rotation.z = THREE.MathUtils.damp(v.rig.rightArm.rotation.z, 0.14, 8, dt);
          v.rig.rightArm.rotation.x = -0.38 + Math.sin(t * 4.2) * 0.28;
          v.rig.leftArm.rotation.x = hasLeftProp ? -0.15 : -0.22 + Math.cos(t * 3.5) * 0.2;
          v.rig.headGroup.rotation.x = Math.sin(t * 3.4) * 0.1;
          v.rig.headGroup.rotation.y = Math.sin(t * 1.4) * 0.24;
          v.rig.headGroup.rotation.z = Math.cos(t * 2.0) * 0.06;
        } else {
          v.rig.rightArm.rotation.z = THREE.MathUtils.damp(v.rig.rightArm.rotation.z, 0.04, 8, dt);
          v.rig.rightArm.rotation.x = Math.sin(t * 1.3) * 0.12;
          v.rig.leftArm.rotation.x = hasLeftProp ? -0.12 : -Math.sin(t * 1.3) * 0.1;
          v.rig.headGroup.rotation.y = Math.sin(t * 0.85) * 0.28;
          v.rig.headGroup.rotation.x = Math.sin(t * 1.6) * 0.06;
          v.rig.headGroup.rotation.z = THREE.MathUtils.damp(v.rig.headGroup.rotation.z, 0, 8, dt);
        }
      }
    });

    for (let i = this.activeBubbles.length - 1; i >= 0; i--) {
      this.activeBubbles[i].ttl -= dt;
      if (this.activeBubbles[i].ttl <= 0) {
        const expiredId = this.activeBubbles[i].npcId;
        this.activeBubbles.splice(i, 1);
        this.pickRandomBubble(expiredId);
      }
    }
    this.bubbleRotateTimer += dt;
    if (this.bubbleRotateTimer > 4.0 && this.activeBubbles.length < 2) {
      this.bubbleRotateTimer = 0;
      this.pickRandomBubble();
    }

    // 5 Animal Species Animations
    this.flyingBirds.forEach((b) => {
      const a = elapsed * b.speed + b.phase;
      const nx = b.cx + Math.cos(a) * b.radius;
      const nz = b.cz + Math.sin(a) * b.radius;
      const ny = b.altitude + Math.sin(elapsed * 1.3 + b.phase) * 0.45;
      b.rig.root.position.set(nx, ny, nz);
      b.rig.root.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
      const flap = Math.sin(elapsed * 9.5 + b.phase) * 0.52;
      b.rig.leftWing.rotation.z = flap;
      b.rig.rightWing.rotation.z = -flap;
    });
    this.perchedBirds.forEach((b) => {
      const flap = Math.max(0, Math.sin(elapsed * 2.2 + b.phase) - 0.85) * 2.2;
      b.rig.leftWing.rotation.z = flap;
      b.rig.rightWing.rotation.z = -flap;
    });

    // Kucing (Natural prowling stride, tail swish, chest breath & alert head turn)
    this.cats.forEach((c) => {
      const cycle = (elapsed * 0.42 + c.phase) % (Math.PI * 2);
      const prowling = Math.sin(cycle) > 0.25;
      if (prowling) {
        const patrolA = elapsed * 0.35 + c.phase;
        const cx = c.baseX + Math.cos(patrolA) * 0.9;
        const cz = c.baseZ + Math.sin(patrolA) * 0.9;
        c.rig.root.position.set(cx, groundHeightAt(cx, cz), cz);
        c.rig.root.rotation.y = Math.atan2(-Math.sin(patrolA), Math.cos(patrolA));
        const stride = Math.sin(elapsed * 5.2 + c.phase) * 0.42;
        c.rig.frontLeftLeg.rotation.x = stride;
        c.rig.backRightLeg.rotation.x = stride;
        c.rig.frontRightLeg.rotation.x = -stride;
        c.rig.backLeftLeg.rotation.x = -stride;
      } else {
        c.rig.frontLeftLeg.rotation.x = 0;
        c.rig.frontRightLeg.rotation.x = 0;
        c.rig.backLeftLeg.rotation.x = 0;
        c.rig.backRightLeg.rotation.x = 0;
      }
      c.rig.headGroup.rotation.y = Math.sin(elapsed * 1.35 + c.phase) * 0.34;
      c.rig.headGroup.rotation.x = Math.sin(elapsed * 0.95 + c.phase) * 0.08;
      c.rig.tail.rotation.z = Math.sin(elapsed * 3.1 + c.phase) * 0.38;
    });

    // Arnab (Bounding hop arc with hind-leg kick & ear inertia)
    this.rabbits.forEach((r) => {
      const hopPhase = (elapsed * 2.4 + r.phase) % (Math.PI * 2);
      const hopArc = Math.max(0, Math.sin(hopPhase));
      const wanderA = elapsed * 0.38 + r.phase;
      const rx = r.baseX + Math.cos(wanderA) * 1.25;
      const rz = r.baseZ + Math.sin(wanderA) * 1.25;
      const gy = groundHeightAt(rx, rz);
      r.rig.root.position.set(rx, gy, rz);
      r.rig.bodyGroup.position.y = hopArc * 0.25;
      r.rig.bodyGroup.rotation.x = -hopArc * 0.22;
      r.rig.backLeftLeg.rotation.x = hopArc * 0.52;
      r.rig.backRightLeg.rotation.x = hopArc * 0.52;
      r.rig.frontLeftLeg.rotation.x = -hopArc * 0.4;
      r.rig.frontRightLeg.rotation.x = -hopArc * 0.4;
      r.rig.earL.rotation.x = -0.14 - hopArc * 0.25;
      r.rig.earR.rotation.x = -0.14 - hopArc * 0.25;
      r.rig.root.rotation.y = Math.atan2(-Math.sin(wanderA), Math.cos(wanderA));
    });

    // Kambing (Slow meadow wander + head lowering to graze + tail wag)
    this.goats.forEach((g) => {
      const wander = Math.sin(elapsed * 0.32 + g.phase);
      const gx = g.baseX + Math.cos(elapsed * 0.18 + g.phase) * 1.1;
      const gz = g.baseZ + Math.sin(elapsed * 0.18 + g.phase) * 1.1;
      g.rig.root.position.set(gx, groundHeightAt(gx, gz), gz);
      const isGrazing = wander < 0.1;
      if (!isGrazing) {
        const stride = Math.sin(elapsed * 3.8 + g.phase) * 0.32;
        g.rig.frontLeftLeg.rotation.x = stride;
        g.rig.backRightLeg.rotation.x = stride;
        g.rig.frontRightLeg.rotation.x = -stride;
        g.rig.backLeftLeg.rotation.x = -stride;
        g.rig.headGroup.rotation.x = 0.08 + Math.sin(elapsed * 1.6) * 0.06;
      } else {
        g.rig.frontLeftLeg.rotation.x = 0;
        g.rig.frontRightLeg.rotation.x = 0;
        g.rig.backLeftLeg.rotation.x = 0;
        g.rig.backRightLeg.rotation.x = 0;
        g.rig.headGroup.rotation.x = 0.52 + Math.sin(elapsed * 4.6 + g.phase) * 0.1;
      }
      g.rig.headGroup.rotation.y = Math.sin(elapsed * 0.9 + g.phase) * 0.22;
      g.rig.tail.rotation.z = Math.sin(elapsed * 5.2 + g.phase) * 0.28;
    });

    // Ayam Kampung (Strutting, pecking ground & occasional wing flutter)
    this.chickens.forEach((ch) => {
      const t = elapsed * 0.58 + ch.phase;
      const ax = ch.baseX + Math.cos(t) * 1.05;
      const az = ch.baseZ + Math.sin(t * 1.15) * 0.95;
      ch.rig.root.position.set(ax, groundHeightAt(ax, az), az);
      ch.rig.root.rotation.y = Math.atan2(-Math.sin(t), Math.cos(t) * 1.15);

      const stride = Math.sin(elapsed * 6.5 + ch.phase) * 0.42;
      ch.rig.leftLeg.rotation.x = stride;
      ch.rig.rightLeg.rotation.x = -stride;

      const peckPulse = Math.max(0, Math.sin(elapsed * 2.4 + ch.phase) - 0.55) * 2.1;
      ch.rig.headGroup.rotation.x = peckPulse * 0.65 + Math.sin(elapsed * 6.5 + ch.phase) * 0.08;

      const wingBeat = Math.max(0, Math.sin(elapsed * 1.8 + ch.phase) - 0.82) * 3.2;
      ch.rig.leftWing.rotation.z = wingBeat * 0.45;
      ch.rig.rightWing.rotation.z = -wingBeat * 0.45;
    });

    // Itik
    this.ducks.forEach((d) => {
      const t = elapsed * 0.65 + d.phase;
      const dx = d.baseX + Math.cos(t) * (d.inWater ? 1.25 : 0.85);
      const dz = d.baseZ + Math.sin(t * 1.2) * (d.inWater ? 1.1 : 0.75);
      const baseY = d.inWater
        ? getOceanWaveHeight(dx, dz, elapsed) + 0.04
        : groundHeightAt(dx, dz);
      d.rig.root.position.set(dx, baseY, dz);
      d.rig.root.rotation.y = Math.atan2(-Math.sin(t), Math.cos(t) * 1.2);
      d.rig.root.rotation.z = d.inWater ? 0 : Math.sin(elapsed * 7.5 + d.phase) * 0.09;
      d.rig.headGroup.rotation.x = Math.max(0, Math.sin(elapsed * 1.8 + d.phase)) * 0.28;
      const wingShift = Math.max(0, Math.sin(elapsed * 2.3 + d.phase) - 0.85) * 2.0;
      d.rig.leftWing.rotation.z = wingShift * 0.35;
      d.rig.rightWing.rotation.z = -wingShift * 0.35;
    });

    this.butterflies.forEach((b) => {
      const { baseX, baseZ, phase } = b.userData as { baseX: number; baseZ: number; phase: number };
      const t = elapsed * 1.2 + phase;
      b.position.x = baseX + Math.cos(t) * 1.6;
      b.position.z = baseZ + Math.sin(t * 1.3) * 1.6;
      b.position.y = 1.25 + Math.sin(t * 2.4) * 0.35;
      b.rotation.y = -t;
      const flap = Math.sin(elapsed * 14 + phase) * 0.65;
      if (b.children[0]) b.children[0].rotation.z = flap;
      if (b.children[1]) b.children[1].rotation.z = -flap;
    });

    // Particles
    let particlesDirty = false;
    for (let i = 0; i < this.particlePool.length; i++) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      particlesDirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummyObj.position.set(0, -50, 0);
        _dummyObj.scale.setScalar(0.001);
      } else {
        p.vy -= 8.5 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const s = Math.max(0.01, 1 - p.life / p.maxLife);
        _dummyObj.position.set(p.x, p.y, p.z);
        _dummyObj.rotation.set(p.life * 6, p.life * 4, 0);
        _dummyObj.scale.setScalar(s);
      }
      _dummyObj.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummyObj.matrix);
    }
    if (particlesDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private collectProjectedBubbles(): ProjectedBubble[] {
    const out: ProjectedBubble[] = [];
    const cam = this.activeCamera;

    for (const b of this.activeBubbles) {
      const v = this.villagers.find((item) => item.config.id === b.npcId);
      if (!v) continue;
      const baseY = isOnCoastalJetty(v.curX, v.curZ)
        ? Math.max(groundHeightAt(v.curX, v.curZ), 0.57)
        : groundHeightAt(v.curX, v.curZ);
      _projVec.set(v.curX, baseY + 2.38, v.curZ).project(cam);
      if (_projVec.z < -1 || _projVec.z > 1) continue;
      const sx = (_projVec.x * 0.5 + 0.5) * 100;
      let sy = (-_projVec.y * 0.5 + 0.5) * 100;
      if (sx < 8 || sx > 92 || sy < 14 || sy > 82) continue;

      for (const prev of out) {
        if (Math.abs(sx - prev.screenX) < 18 && Math.abs(sy - prev.screenY) < 12) {
          sy = Math.max(14, prev.screenY - 12);
        }
      }

      out.push({
        id: b.npcId,
        speaker: b.speaker,
        text: b.text,
        screenX: sx,
        screenY: sy,
        isGreeting: b.isGreeting,
      });
    }

    this.remotePlayers.forEach((rp, id) => {
      _projVec.set(rp.curX, rp.curY + 2.04, rp.curZ).project(cam);
      if (_projVec.z < -1 || _projVec.z > 1) return;
      const rawX = (_projVec.x * 0.5 + 0.5) * 100;
      let sy = (-_projVec.y * 0.5 + 0.5) * 100;
      if (rawX < 1 || rawX > 99 || sy < 4 || sy > 95) return;
      const sx = THREE.MathUtils.clamp(rawX, 8, 92);

      for (const prev of out) {
        if (Math.abs(sx - prev.screenX) < 14 && Math.abs(sy - prev.screenY) < 8) {
          sy = Math.max(6, prev.screenY - 8);
        }
      }

      out.push({
        id: `rp_${id}`,
        speaker: rp.name,
        text: '',
        screenX: sx,
        screenY: sy,
        isRemotePlayer: true,
        isHost: rp.isHost,
      });
    });

    return out;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTimeMs) / 1000;
      this.lastTimeMs = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      if (this.phase !== 'paused') {
        this.elapsedTotal += dt;
        this.updateAmbientWorld(dt, this.elapsedTotal);
      }

      if (this.phase === 'title') {
        this.updateTitleCamera(this.elapsedTotal);
      } else if (this.phase === 'playing') {
        this.updatePlayer(dt);
        this.hudThrottleTimer += dt;
        if (this.hudThrottleTimer >= 0.1) {
          this.emitHudImmediate();
        }
      }

      this.renderer.render(this.scene, this.activeCamera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.activeCamera);
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResize);
    window.visualViewport?.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('gesturestart', this.onGesturePrevent);
    dom.removeEventListener('gesturechange', this.onGesturePrevent);
    dom.removeEventListener('webglcontextlost', this.onContextLost);

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });

    this.envMap.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
