import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDING_INTERIORS,
  COASTAL_BOATS,
  ROUNDABOUT,
  buildSortedLeaderboard,
  calculateMasteryGrade,
  clampAndResolvePlayerPosition,
  clampBoatPosition,
  coastlineX,
  computeSafeCameraDistance,
  findNearbyCollectible,
  findNearbyDoor,
  findNearbyStation,
  findNearbyVillager,
  findNearestAvailableBoat,
  findSafeDisembarkSpot,
  generateRandomCollectiblePositions,
  getActiveMissionSummary,
  getContainingBuildingId,
  getInteriorFloorHeight,
  getOceanWaveHeight,
  getStationUnlockStatus,
  getTimeOfDayInfo,
  getTrafficLightState,
  groundHeightAt,
  isOnCoastalJetty,
  isOnKampungPath,
  isOnTownRoad,
  processLifeRestore,
  stepBoatMotion,
  validateCp1JawiQuiz,
  validateCp2TabaqatOrder,
  validateCp3AudioListened,
  validateCp4HarakatQuiz,
} from './gameLogic';
import {
  COLLECTIBLE_ITEMS,
  CP2_TABAQAT_CORRECT,
  CP2_TABAQAT_INITIAL,
  GENDER_AVATAR_OPTIONS,
  LIFE_RESTORE_MS,
  MAX_LIVES,
  OUTFIT_OPTIONS,
  PLAYER_SPAWN,
  STATIONS,
  VILLAGER_INTERACTION_LINES,
  VILLAGER_NPCS,
  WORLD_RADIUS,
  getOutfitOption,
  type StationId,
} from './nahawandData';

test('player spawn sits on flat path with no obstacle overlap and two gender avatar options exist', () => {
  assert.equal(GENDER_AVATAR_OPTIONS.length, 2);
  const spawnY = groundHeightAt(PLAYER_SPAWN.x, PLAYER_SPAWN.z);
  assert.ok(Math.abs(spawnY) < 0.05);
  assert.equal(isOnKampungPath(PLAYER_SPAWN.x, PLAYER_SPAWN.z), true);

  const clamped = clampAndResolvePlayerPosition(PLAYER_SPAWN.x, PLAYER_SPAWN.z);
  assert.equal(clamped.x, PLAYER_SPAWN.x);
  assert.equal(clamped.z, PLAYER_SPAWN.z);
});

test('hollow building collision blocks closed doors and walls, while open doors let players enter furnished interiors', () => {
  const surauDoor = findNearbyDoor(-5, 1.0);
  assert.equal(surauDoor?.id, 'surau_door');

  // Walking directly into closed Surau door pushes player outside threshold
  const blockedAtDoor = clampAndResolvePlayerPosition(-5, 0.85, 0.45, WORLD_RADIUS - 4, new Set());
  assert.ok(blockedAtDoor.z >= 1.25);

  // Opening the door lets the player walk smoothly inside Surau Osman
  const openSet = new Set(['surau_door']);
  const insideSurau = clampAndResolvePlayerPosition(-5, -0.4, 0.45, WORLD_RADIUS - 4, openSet);
  assert.equal(getContainingBuildingId(insideSurau.x, insideSurau.z), 'surau');
  assert.ok(getInteriorFloorHeight(insideSurau.x, insideSurau.z) > 0.4);

  // Solid side wall still prevents walking sideways through Surau walls
  const hitWall = clampAndResolvePlayerPosition(-2.2, -1.5, 0.45, WORLD_RADIUS - 4, openSet);
  assert.ok(hitWall.x <= -2.6);

  // Interior furniture (Mimbar at local cz=-2.1 -> world z=-4.1) blocks walking into it
  const hitMimbar = clampAndResolvePlayerPosition(-5, -4.05, 0.45, WORLD_RADIUS - 4, openSet);
  assert.ok(hitMimbar.z >= -3.35);

  // East-facing Library door works when rotated/east-side
  const libOpen = new Set(['library_door']);
  const insideLib = clampAndResolvePlayerPosition(-43.0, -8.0, 0.45, WORLD_RADIUS - 4, libOpen);
  assert.equal(getContainingBuildingId(insideLib.x, insideLib.z), 'library');

  // Expanded seamless open world allows exploration up to WORLD_RADIUS - 4
  const openExploration = clampAndResolvePlayerPosition(-95, -12);
  assert.equal(openExploration.x, -95);
  const farBound = clampAndResolvePlayerPosition(-220, 0);
  assert.ok(Math.hypot(farBound.x, farBound.z) <= WORLD_RADIUS - 3.9);
});

test('winding curved roads, roundabout, and traffic light cycle behave deterministically', () => {
  // Roundabout lane ring at r ~ 7.5 from (-28, -24) is road, inner island is obstacle
  assert.equal(isOnTownRoad(ROUNDABOUT.cx + 7.5, ROUNDABOUT.cz), true);
  assert.equal(isOnTownRoad(ROUNDABOUT.cx, ROUNDABOUT.cz), false);
  // Curved Lebuh Pesisir northeast bend
  assert.equal(isOnTownRoad(16.5, -27.5), true);
  // Curved Jalan Pekan Selatan bend
  assert.equal(isOnTownRoad(-16.5, 52.0), true);

  assert.deepEqual(getTrafficLightState(2), { ewSignal: 'green', nsSignal: 'red' });
  assert.deepEqual(getTrafficLightState(8), { ewSignal: 'amber', nsSignal: 'red' });
  assert.deepEqual(getTrafficLightState(12), { ewSignal: 'red', nsSignal: 'green' });
  assert.deepEqual(getTrafficLightState(17), { ewSignal: 'red', nsSignal: 'amber' });

  // Third-person camera pull-in clamps when a wall lies behind an indoor player
  const safeDist = computeSafeCameraDistance(-5, -2.0, 0, -1, 7.0);
  assert.ok(safeDist < 3.2);
  assert.ok(BUILDING_INTERIORS.length >= 10);
});

test('sequential checkpoints CP 1 -> CP 2 -> CP 3 -> CP 4 require matching collectibles and previous CP', () => {
  const collected = new Set<string>();
  const completed = new Set<StationId>();

  assert.equal(getStationUnlockStatus('surau', collected, completed).unlocked, false);
  collected.add('belon');
  assert.equal(getStationUnlockStatus('surau', collected, completed).unlocked, true);

  completed.add('surau');
  assert.equal(getStationUnlockStatus('rumah_imam', collected, completed).unlocked, false);
  collected.add('payung');
  assert.equal(getStationUnlockStatus('rumah_imam', collected, completed).unlocked, true);

  completed.add('rumah_imam');
  assert.equal(getStationUnlockStatus('warung', collected, completed).unlocked, false);
  collected.add('buku');
  assert.equal(getStationUnlockStatus('warung', collected, completed).unlocked, true);

  completed.add('warung');
  assert.equal(getStationUnlockStatus('jeti', collected, completed).unlocked, false);
  collected.add('botol');
  assert.equal(getStationUnlockStatus('jeti', collected, completed).unlocked, true);

  const summary = getActiveMissionSummary(collected, completed);
  assert.equal(summary.stepNumber, 4);
});

test('randomized collectible positions stay on dry non-road walkable ground away from obstacles', () => {
  let seed = 42;
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const spots = generateRandomCollectiblePositions(rng);
  for (const item of COLLECTIBLE_ITEMS) {
    const pos = spots[item.id];
    assert.ok(pos.x <= coastlineX(pos.z) - 2.5);
    assert.equal(isOnTownRoad(pos.x, pos.z), false);
    assert.ok(Math.hypot(pos.x - PLAYER_SPAWN.x, pos.z - PLAYER_SPAWN.z) >= 5.5);
  }
});

test('object pickup and station proximity detection work deterministically', () => {
  const collected = new Set<string>();
  const customPos = {
    belon: { x: 4, z: 4 },
    payung: { x: 10, z: 10 },
    buku: { x: -10, z: 10 },
    botol: { x: 20, z: 0 },
  };
  assert.equal(findNearbyCollectible(4.5, 4, collected, customPos), 'belon');
  collected.add('belon');
  assert.equal(findNearbyCollectible(4, 4, collected, customPos), null);

  const cp1 = STATIONS[0];
  assert.equal(findNearbyStation(cp1.x, cp1.z + 1), 'surau');
});

test('CP 1 Jawi quiz, CP 2 Tabaqat ordering, CP 3 audio listen check, and CP 4 hidden key (2,4,3,1) validate accurately', () => {
  assert.equal(validateCp1JawiQuiz({ q1: 1, q2: 0, q3: 2 }).passed, true);
  assert.equal(validateCp1JawiQuiz({ q1: 0, q2: 0, q3: 2 }).passed, false);

  assert.equal(validateCp2TabaqatOrder(CP2_TABAQAT_INITIAL).passed, false);
  assert.equal(validateCp2TabaqatOrder(CP2_TABAQAT_CORRECT).passed, true);

  assert.equal(
    validateCp3AudioListened(new Set(['cp3_audio_1', 'cp3_audio_2', 'cp3_audio_3'])).passed,
    false,
  );
  assert.equal(
    validateCp3AudioListened(
      new Set(['cp3_audio_1', 'cp3_audio_2', 'cp3_audio_3', 'cp3_audio_4']),
    ).passed,
    true,
  );

  assert.equal(
    validateCp4HarakatQuiz({
      cp4_audio_1: 2,
      cp4_audio_2: 4,
      cp4_audio_3: 3,
      cp4_audio_4: 1,
    }).passed,
    true,
  );
  assert.equal(
    validateCp4HarakatQuiz({
      cp4_audio_1: 1,
      cp4_audio_2: 4,
      cp4_audio_3: 3,
      cp4_audio_4: 2,
    }).passed,
    false,
  );
});

test('lives restore after 3 minutes and zero lives does not auto-restore', () => {
  const start = 1_000_000;
  const pending = processLifeRestore(2, start + LIFE_RESTORE_MS, start + 60_000);
  assert.equal(pending.lives, 2);

  const restored = processLifeRestore(2, start + LIFE_RESTORE_MS, start + LIFE_RESTORE_MS + 10);
  assert.equal(restored.lives, MAX_LIVES);
  assert.equal(restored.nextRestoreAt, null);

  const dead = processLifeRestore(0, start + LIFE_RESTORE_MS, start + LIFE_RESTORE_MS * 2);
  assert.equal(dead.lives, 0);
});

test('time of day cycles cleanly across Pagi, Siang, and Malam', () => {
  assert.equal(getTimeOfDayInfo(10).phase, 'Pagi');
  assert.equal(getTimeOfDayInfo(55).phase, 'Siang');
  assert.equal(getTimeOfDayInfo(95).phase, 'Malam');
  assert.equal(getTimeOfDayInfo(130).phase, 'Pagi');
});

test('coastal shoreline prevents walking into sea except along the wooden jetty', () => {
  const coastAt10 = coastlineX(10);
  const clampedShore = clampAndResolvePlayerPosition(coastAt10 + 5, 10);
  assert.ok(clampedShore.x <= coastAt10);

  assert.equal(isOnCoastalJetty(30, 2), true);
  const onJetty = clampAndResolvePlayerPosition(30, 2);
  assert.equal(onJetty.x, 30);
});

test('local coastal villagers and random interaction lines exist for all speakers', () => {
  assert.ok(VILLAGER_NPCS.length >= 5);
  assert.ok(VILLAGER_INTERACTION_LINES.length >= 6);
  const npcIds = new Set(VILLAGER_NPCS.map((n) => n.id));
  for (const line of VILLAGER_INTERACTION_LINES) {
    assert.equal(npcIds.has(line.npcId), true);
  }
  const pakMat = VILLAGER_NPCS[0];
  assert.equal(findNearbyVillager(pakMat.x + 1.0, pakMat.z - 0.5)?.id, pakMat.id);
  assert.equal(calculateMasteryGrade(1300, 200).grade, 'A+');
  assert.ok(OUTFIT_OPTIONS.length >= 5);
  assert.equal(getOutfitOption('sut_nilam').id, 'sut_nilam');
  assert.equal(getOutfitOption('unknown_outfit').id, 'melayu_tradisi');
});

test('buildSortedLeaderboard preserves device owner identity and sorts Guru + Murid deterministically', () => {
  const board = buildSortedLeaderboard(
    {
      id: 'student_aisyah',
      name: 'Aisyah',
      gender: 'perempuan',
      outfit: 'baju_kurung_nilam',
      isHost: false,
      ready: true,
      score: 180,
      cpDone: 1,
      lives: 3,
      boatId: 'sampan_1',
    },
    [
      // Duplicate self ID with stale name should never overwrite local owner
      {
        id: 'student_aisyah',
        name: 'Guru Tersilap',
        gender: 'lelaki',
        outfit: 'melayu_tradisi',
        isHost: true,
        score: 0,
        cpDone: 0,
        lives: 3,
      },
      {
        id: 'guru_1',
        name: 'Ustaz Ali',
        gender: 'lelaki',
        outfit: 'melayu_tradisi',
        isHost: true,
        score: 180,
        cpDone: 1,
        lives: 3,
      },
      {
        id: 'student_danial',
        name: 'Danial',
        gender: 'lelaki',
        outfit: 'sut_nilam',
        isHost: false,
        score: 320,
        cpDone: 2,
        lives: 3,
      },
    ],
  );

  assert.equal(board.length, 3);
  assert.equal(board[0].name, 'Danial');
  assert.equal(board[0].isSelf, false);
  // Same score & cpDone -> Guru sorted ahead of student
  assert.equal(board[1].name, 'Ustaz Ali');
  assert.equal(board[1].isHost, true);
  assert.equal(board[1].isSelf, false);
  // Self row retains exact local student name & isHost=false
  assert.equal(board[2].id, 'student_aisyah');
  assert.equal(board[2].name, 'Aisyah');
  assert.equal(board[2].isHost, false);
  assert.equal(board[2].isSelf, true);
  assert.equal(board[2].boatId, 'sampan_1');
});

test('coastal boats stay afloat off beach/jetty, steer forward/reverse/left/right, and disembark safely', () => {
  assert.ok(COASTAL_BOATS.length >= 3);
  const waveY = getOceanWaveHeight(34, -2, 1.5);
  assert.ok(waveY < 0 && waveY > -0.5);

  // Boat trying to steer onto sandy beach gets pushed east past coastline
  const pushedSea = clampBoatPosition(coastlineX(10) - 3, 10);
  assert.ok(pushedSea.x >= coastlineX(10) + 1.3);

  // Forward acceleration moves along +X when yaw = 0
  let state = { x: 35, z: -6, yaw: 0, speed: 0, roll: 0, pitch: 0 };
  for (let i = 0; i < 10; i++) {
    state = stepBoatMotion(
      state,
      { throttle: 1, steer: 0, boost: false, maxSpeed: 10, turnSpeed: 2 },
      0.1,
    );
  }
  assert.ok(state.x > 37);
  assert.ok(state.speed > 4);

  // Turning right decreases yaw and curves south/east; reversing backs up
  const beforeTurnYaw = state.yaw;
  state = stepBoatMotion(
    state,
    { throttle: 1, steer: 1, boost: true, maxSpeed: 10, turnSpeed: 2.2 },
    0.2,
  );
  assert.ok(state.yaw < beforeTurnYaw);

  let revState = { x: 40, z: -6, yaw: 0, speed: 0, roll: 0, pitch: 0 };
  for (let i = 0; i < 10; i++) {
    revState = stepBoatMotion(
      revState,
      { throttle: -1, steer: 0, boost: false, maxSpeed: 10, turnSpeed: 2 },
      0.1,
    );
  }
  assert.ok(revState.x < 39.5);
  assert.ok(revState.speed < 0);

  // Nearest available boat skips occupied boats
  const nearest = findNearestAvailableBoat(
    31.5,
    4.5,
    COASTAL_BOATS,
    new Set(['sampan_1']),
    12,
  );
  assert.equal(nearest?.id, 'bot_1');

  // Disembark near jetty lands cleanly on jetty deck, away from jetty lands on dry sand
  const onJetty = findSafeDisembarkSpot(31.4, 4.9);
  assert.equal(isOnCoastalJetty(onJetty.x, onJetty.z), true);
  const onBeach = findSafeDisembarkSpot(36, -15);
  assert.ok(onBeach.x < coastlineX(onBeach.z));
});
