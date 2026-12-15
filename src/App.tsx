import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  COLLECTIBLE_ITEMS,
  LIFE_RESTORE_MS,
  MAX_LIVES,
  OUTFIT_OPTIONS,
  PLAYER_SPAWN,
  STATIONS,
  type CollectibleItem,
  type GenderId,
  type OutfitId,
  type StationId,
  type Vec2,
} from './game/nahawandData';
import {
  buildSortedLeaderboard,
  generateRandomCollectiblePositions,
  getStationUnlockStatus,
  processLifeRestore,
} from './game/gameLogic';
import {
  KampungWorld,
  type GamePhase,
  type NearbyVillagerInfo,
  type RemotePlayerState,
  type WorldHudSnapshot,
} from './three/KampungWorld';
import { nahawandAudio } from './audio/nahawandAudio';
import type { RoomAudioMeta } from './audio/teacherAudioStore';
import {
  cleanRoomCodeInput,
  createRoomWithFallback,
  joinRoomWithFallback,
  loadLocalRoomState,
  saveLocalRoomState,
} from './game/roomFallback';
import {
  PublicRoomRelay,
  type RelayPlayerPayload,
  type RoomRelayMessage,
} from './game/publicRoomRelay';
import { TitleOverlay, type IntroStep } from './components/TitleOverlay';
import { GameHud } from './components/GameHud';
import { StationPuzzleModal } from './components/StationPuzzleModal';
import { NotaModal } from './components/NotaModal';
import { TeacherAudioModal } from './components/TeacherAudioSection';
import { HostLobbyModal, type HostRosterPlayer } from './components/HostLobbyModal';
import {
  GameOverRestartModal,
  PauseModal,
  VictoryModal,
} from './components/StatusModals';

function createClientPlayerId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `p_${Math.random().toString(36).slice(2, 11)}`;
}

function normalizeOutfitId(raw: unknown): OutfitId {
  if (typeof raw === 'string') {
    const match = OUTFIT_OPTIONS.find((o) => o.id === raw);
    if (match) return match.id;
  }
  return 'melayu_tradisi';
}

function computeMultiplayerSpawn(playerId: string, isHost: boolean): Vec2 {
  if (isHost) {
    return { x: PLAYER_SPAWN.x - 1.5, z: PLAYER_SPAWN.z };
  }
  let hash = 0;
  for (let i = 0; i < playerId.length; i++) {
    hash = (hash * 31 + playerId.charCodeAt(i)) | 0;
  }
  const slot = (Math.abs(hash) % 6) + 1;
  const side = slot % 2 === 0 ? 1 : -1;
  const ring = Math.ceil(slot / 2);
  return {
    x: PLAYER_SPAWN.x + side * (1.2 + ring * 0.7),
    z: PLAYER_SPAWN.z + ((slot % 3) - 1) * 0.9,
  };
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<KampungWorld | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const myPlayerIdRef = useRef<string>(createClientPlayerId());

  const urlParams = useMemo(() => {
    if (typeof window === 'undefined') return new URLSearchParams();
    return new URLSearchParams(window.location.search);
  }, []);

  const initialAutoStart = urlParams.get('autostart') === '1';
  const initialRoomParam = cleanRoomCodeInput(urlParams.get('room') || '');

  const [phase, setPhase] = useState<GamePhase>(initialAutoStart ? 'playing' : 'title');
  const [introStep, setIntroStep] = useState<IntroStep>(initialRoomParam ? 2 : 1);
  // IMPORTANT: Player name MUST start completely empty so players write their own name
  const [playerName, setPlayerName] = useState<string>(initialAutoStart ? 'Peneroka' : '');
  const [playerGender, setPlayerGender] = useState<GenderId>('lelaki');
  const [playerOutfit, setPlayerOutfit] = useState<OutfitId>('melayu_tradisi');

  const [activeStationModal, setActiveStationModal] = useState<StationId | null>(null);
  const [notaOpen, setNotaOpen] = useState(false);
  const [teacherAudioOpen, setTeacherAudioOpen] = useState(false);
  const [hostLobbyOpen, setHostLobbyOpen] = useState(false);

  const [itemPositions, setItemPositions] = useState<Record<CollectibleItem['id'], Vec2>>(() =>
    generateRandomCollectiblePositions(),
  );
  const [collectedIds, setCollectedIds] = useState<Set<string>>(() => new Set());
  const [completedStations, setCompletedStations] = useState<Set<StationId>>(() => new Set());
  const [greetedVillagers, setGreetedVillagers] = useState<Set<string>>(() => new Set());
  const [score, setScore] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Lives + 3-minute restore state
  const [lives, setLives] = useState<number>(MAX_LIVES);
  const [nextLifeRestoreAt, setNextLifeRestoreAt] = useState<number | null>(null);
  const [restoreRemainingSeconds, setRestoreRemainingSeconds] = useState<number | null>(null);
  const [lifeZeroModalOpen, setLifeZeroModalOpen] = useState(false);

  // Multiplayer / Teacher Room state
  const [roomCodeInput, setRoomCodeInput] = useState<string>(initialRoomParam);
  const [joinedRoomCode, setJoinedRoomCode] = useState<string | null>(null);
  const [hostRoomCode, setHostRoomCode] = useState<string | null>(null);
  const [hostSecret, setHostSecret] = useState<string | null>(null);
  const [isHostUser, setIsHostUser] = useState(false);
  const [localRoomMode, setLocalRoomMode] = useState(false);
  const [roomStatus, setRoomStatus] = useState<'lobby' | 'playing'>('lobby');
  const [roomWaitingForHost, setRoomWaitingForHost] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [busyCreatingRoom, setBusyCreatingRoom] = useState(false);
  const [roomRoster, setRoomRoster] = useState<HostRosterPlayer[]>([]);
  const [roomAudioMeta, setRoomAudioMeta] = useState<Record<string, RoomAudioMeta>>({});
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayerState[]>([]);
  const roomRelayRef = useRef<PublicRoomRelay | null>(null);
  const remoteSeenAtRef = useRef<Map<string, number>>(new Map());

  const [hudPos, setHudPos] = useState<WorldHudSnapshot>({
    playerX: PLAYER_SPAWN.x,
    playerY: 0,
    playerZ: PLAYER_SPAWN.z,
    playerYaw: Math.PI,
    moving: false,
    nearbyStationId: null,
    nearbyVillager: null,
    nearbyDoor: null,
    nearbyBoat: null,
    activeBoat: null,
    activeBoatState: null,
    insideBuildingName: null,
    overviewMode: false,
    cameraMode: 'isometric',
    timeOfDay: 'Pagi',
    bubbles: [],
  });

  const phaseRef = useRef<GamePhase>(phase);
  const collectedRef = useRef<Set<string>>(collectedIds);
  const completedRef = useRef<Set<StationId>>(completedStations);
  const greetedRef = useRef<Set<string>>(greetedVillagers);
  const toastTimerRef = useRef<number>(0);
  const livesRef = useRef<number>(lives);
  const scoreRef = useRef<number>(score);
  const joinedRoomRef = useRef<string | null>(joinedRoomCode);
  const isHostRef = useRef<boolean>(isHostUser);
  const playerNameRef = useRef<string>(playerName);
  const playerGenderRef = useRef<GenderId>(playerGender);
  const playerOutfitRef = useRef<OutfitId>(playerOutfit);
  const hudPosRef = useRef<WorldHudSnapshot>(hudPos);
  const lastMoveSentRef = useRef<number>(0);
  const roomStatusRef = useRef<'lobby' | 'playing'>(roomStatus);
  const roomAudioMetaRef = useRef<Record<string, RoomAudioMeta>>(roomAudioMeta);
  const localRoomModeRef = useRef<boolean>(localRoomMode);
  const hostSecretRef = useRef<string | null>(hostSecret);

  phaseRef.current = phase;
  collectedRef.current = collectedIds;
  completedRef.current = completedStations;
  greetedRef.current = greetedVillagers;
  livesRef.current = lives;
  scoreRef.current = score;
  joinedRoomRef.current = joinedRoomCode;
  isHostRef.current = isHostUser;
  playerNameRef.current = playerName;
  playerGenderRef.current = playerGender;
  playerOutfitRef.current = playerOutfit;
  hudPosRef.current = hudPos;
  roomStatusRef.current = roomStatus;
  roomAudioMetaRef.current = roomAudioMeta;
  localRoomModeRef.current = localRoomMode;
  hostSecretRef.current = hostSecret;

  const activeRoomCode = hostRoomCode || joinedRoomCode;
  const activeRoomCodeRef = useRef<string | null>(activeRoomCode);
  activeRoomCodeRef.current = activeRoomCode;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3400);
  }, []);

  const resetProgressForNewRun = useCallback((goToPhase: GamePhase, step: IntroStep = 1) => {
    nahawandAudio.stopPhrase();
    const freshPositions = generateRandomCollectiblePositions();
    setItemPositions(freshPositions);
    worldRef.current?.setCollectiblePositions(freshPositions);
    setCollectedIds(new Set());
    setCompletedStations(new Set());
    setGreetedVillagers(new Set());
    setScore(0);
    setElapsedSeconds(0);
    setLives(MAX_LIVES);
    setNextLifeRestoreAt(null);
    setRestoreRemainingSeconds(null);
    setLifeZeroModalOpen(false);
    setActiveStationModal(null);
    setNotaOpen(false);
    setTeacherAudioOpen(false);
    setToastMessage(null);
    worldRef.current?.resetPlayer();
    setHudPos({
      playerX: PLAYER_SPAWN.x,
      playerY: 0,
      playerZ: PLAYER_SPAWN.z,
      playerYaw: Math.PI,
      moving: false,
      nearbyStationId: null,
      nearbyVillager: null,
      nearbyDoor: null,
      nearbyBoat: null,
      activeBoat: null,
      activeBoatState: null,
      insideBuildingName: null,
      overviewMode: false,
      cameraMode: 'isometric',
      timeOfDay: 'Pagi',
      bubbles: [],
    });
    setIntroStep(step);
    setPhase(goToPhase);
    document.body.dataset.state = goToPhase;
  }, []);

  // Sync phase & ambient sound
  useEffect(() => {
    document.body.dataset.state = phase;
    worldRef.current?.setPhase(phase);
    if (phase === 'playing' && !muted) {
      nahawandAudio.startAmbient();
    } else {
      nahawandAudio.stopAmbient();
    }
  }, [phase, muted]);

  useEffect(() => {
    worldRef.current?.setAvatarAppearance(playerGender, playerOutfit);
  }, [playerGender, playerOutfit]);

  useEffect(() => {
    worldRef.current?.setCollectiblePositions(itemPositions);
  }, [itemPositions]);

  useEffect(() => {
    worldRef.current?.setModalOpen(
      activeStationModal !== null || notaOpen || teacherAudioOpen || hostLobbyOpen || lifeZeroModalOpen,
    );
  }, [activeStationModal, notaOpen, teacherAudioOpen, hostLobbyOpen, lifeZeroModalOpen]);

  useEffect(() => {
    worldRef.current?.syncProgress(collectedIds, completedStations);
  }, [collectedIds, completedStations]);

  useEffect(() => {
    worldRef.current?.syncRemotePlayers(remotePlayers);
  }, [remotePlayers]);

  // Elapsed gameplay timer (Tempoh Masa)
  useEffect(() => {
    if (
      phase !== 'playing' ||
      activeStationModal !== null ||
      notaOpen ||
      teacherAudioOpen ||
      hostLobbyOpen ||
      lifeZeroModalOpen
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, activeStationModal, notaOpen, teacherAudioOpen, hostLobbyOpen, lifeZeroModalOpen]);

  // 3-Minute Life Restore Tick
  useEffect(() => {
    if (lives <= 0 || lives >= MAX_LIVES || nextLifeRestoreAt === null) {
      setRestoreRemainingSeconds(null);
      return;
    }

    const updateTimer = () => {
      const now = Date.now();
      const res = processLifeRestore(lives, nextLifeRestoreAt, now);
      if (res.restoredCount > 0) {
        setLives(res.lives);
        setNextLifeRestoreAt(res.nextRestoreAt);
        nahawandAudio.playSfx('pickup');
        showToast(`Nyawa dipulihkan (+${res.restoredCount} ♥)!`);
      } else {
        const rem = Math.max(0, Math.ceil((nextLifeRestoreAt - now) / 1000));
        setRestoreRemainingSeconds(rem);
      }
    };

    updateTimer();
    const id = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(id);
  }, [lives, nextLifeRestoreAt, showToast]);

  // WebSocket handling helper
  const connectRoomSocket = useCallback(
    (onOpenSend: (ws: WebSocket) => void) => {
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        onOpenSend(ws);
      };

      ws.onmessage = (evt) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(evt.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        const type = String(msg.type || '');

        if (type === 'room:error') {
          setRoomError(String(msg.message || 'Ralat bilik.'));
          return;
        }

        if (type === 'room:state' || type === 'room:roster' || type === 'room:started' || type === 'room:reset') {
          const playersList = (msg.players as Array<HostRosterPlayer & RemotePlayerState>) || [];
          setRoomRoster(
            playersList.map((p) => ({
              ...p,
              boatId: p.boatState?.id ?? p.boatId ?? null,
            })),
          );

          const remotes: RemotePlayerState[] = playersList
            .filter((p) => p.id !== myPlayerIdRef.current)
            .map((p) => ({
              id: p.id,
              name: p.name,
              gender: p.gender,
              outfit: normalizeOutfitId(p.outfit),
              isHost: Boolean(p.isHost),
              x: p.x ?? PLAYER_SPAWN.x,
              y: p.y ?? 0,
              z: p.z ?? PLAYER_SPAWN.z,
              yaw: p.yaw ?? Math.PI,
              moving: Boolean(p.moving),
              boatState: p.boatState ?? null,
            }));
          setRemotePlayers(remotes);

          if (msg.audioMeta) {
            setRoomAudioMeta(msg.audioMeta as Record<string, RoomAudioMeta>);
          }
          if (msg.status === 'playing' || type === 'room:started') {
            setRoomStatus('playing');
            if (joinedRoomRef.current) {
              setRoomWaitingForHost(false);
              if (phaseRef.current === 'title') {
                setPhase('playing');
                document.body.dataset.state = 'playing';
              }
            }
          } else if (type === 'room:reset') {
            setRoomStatus('lobby');
            if (joinedRoomRef.current) {
              setRoomWaitingForHost(false);
              resetProgressForNewRun('title', 4);
              showToast('Guru telah menetapkan semula bilik permainan.');
            }
          } else if (msg.status === 'lobby') {
            setRoomStatus('lobby');
          }
          return;
        }

        if (type === 'room:audio_updated' && msg.audioMeta) {
          setRoomAudioMeta(msg.audioMeta as Record<string, RoomAudioMeta>);
          return;
        }

        if (type === 'player:moved' && msg.player) {
          const p = msg.player as HostRosterPlayer & RemotePlayerState;
          if (p.id === myPlayerIdRef.current) return;

          setRemotePlayers((prev) => {
            const idx = prev.findIndex((item) => item.id === p.id);
            const nextItem: RemotePlayerState = {
              id: p.id,
              name: p.name,
              gender: p.gender,
              outfit: normalizeOutfitId(p.outfit),
              isHost: Boolean(p.isHost),
              x: p.x,
              y: p.y,
              z: p.z,
              yaw: p.yaw,
              moving: p.moving,
              boatState: p.boatState ?? null,
            };
            if (idx === -1) return [...prev, nextItem];
            const copy = [...prev];
            copy[idx] = nextItem;
            return copy;
          });

          setRoomRoster((prev) => {
            const nextEntry: HostRosterPlayer = {
              ...p,
              outfit: normalizeOutfitId(p.outfit),
              isHost: Boolean(p.isHost),
              boatId: p.boatState?.id ?? p.boatId ?? null,
            };
            const idx = prev.findIndex((item) => item.id === p.id);
            if (idx === -1) return [...prev, nextEntry];
            const copy = [...prev];
            copy[idx] = {
              ...copy[idx],
              ...nextEntry,
              isHost: copy[idx].isHost ?? nextEntry.isHost,
            };
            return copy;
          });
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
      };
    },
    [resetProgressForNewRun, showToast],
  );

  const buildLocalPlayerPayload = useCallback(
    (ready: boolean): RelayPlayerPayload => {
      const snap = hudPosRef.current;
      return {
        id: myPlayerIdRef.current,
        name:
          playerNameRef.current.trim() ||
          (isHostRef.current ? 'Guru (Hos)' : 'Pemain'),
        gender: playerGenderRef.current,
        outfit: playerOutfitRef.current,
        isHost: isHostRef.current,
        ready,
        x: snap.playerX,
        y: snap.playerY,
        z: snap.playerZ,
        yaw: snap.playerYaw,
        moving: snap.moving,
        score: scoreRef.current,
        cpDone: completedRef.current.size,
        lives: livesRef.current,
        boatState: snap.activeBoatState ?? null,
      };
    },
    [],
  );

  const closeRoomRelay = useCallback(() => {
    if (roomRelayRef.current) {
      try {
        roomRelayRef.current.send({
          type: 'leave',
          senderId: myPlayerIdRef.current,
          sentAt: Date.now(),
          playerId: myPlayerIdRef.current,
        });
      } catch {
        // ignore
      }
      roomRelayRef.current.close();
      roomRelayRef.current = null;
    }
    remoteSeenAtRef.current.clear();
  }, []);

  const attachRoomRelay = useCallback(
    (code: string) => {
      closeRoomRelay();
      if (typeof window === 'undefined') return;

      const relay = new PublicRoomRelay({
        roomCode: code,
        senderId: myPlayerIdRef.current,
        onPeerJoined: () => {
          // Reply with our presence so late-joining peers discover us immediately
          relay.send({
            type: 'presence',
            senderId: myPlayerIdRef.current,
            sentAt: Date.now(),
            player: buildLocalPlayerPayload(phaseRef.current === 'playing'),
          });
          if (isHostRef.current) {
            if (roomStatusRef.current === 'playing') {
              relay.send({
                type: 'room:started',
                senderId: myPlayerIdRef.current,
                sentAt: Date.now(),
                audioMeta: roomAudioMetaRef.current,
              });
            }
            if (Object.keys(roomAudioMetaRef.current).length > 0) {
              relay.send({
                type: 'room:audio_updated',
                senderId: myPlayerIdRef.current,
                sentAt: Date.now(),
                audioMeta: roomAudioMetaRef.current,
              });
            }
          }
        },
        onMessage: (msg: RoomRelayMessage) => {
          if (msg.type === 'room:probe') {
            relay.send({
              type: 'presence',
              senderId: myPlayerIdRef.current,
              sentAt: Date.now(),
              player: buildLocalPlayerPayload(phaseRef.current === 'playing'),
            });
            if (isHostRef.current && roomStatusRef.current === 'playing') {
              relay.send({
                type: 'room:started',
                senderId: myPlayerIdRef.current,
                sentAt: Date.now(),
                audioMeta: roomAudioMetaRef.current,
              });
            }
            return;
          }
          if (msg.type === 'room:started') {
            setRoomStatus('playing');
            if (msg.audioMeta) {
              setRoomAudioMeta(msg.audioMeta);
            }
            if (joinedRoomRef.current) {
              setRoomWaitingForHost(false);
              if (phaseRef.current === 'title') {
                setPhase('playing');
                document.body.dataset.state = 'playing';
              }
            }
            return;
          }
          if (msg.type === 'room:reset') {
            setRoomStatus('lobby');
            setRoomRoster((prev) =>
              prev.map((p) => ({
                ...p,
                ready: false,
                score: 0,
                cpDone: 0,
                lives: MAX_LIVES,
              })),
            );
            if (joinedRoomRef.current) {
              setRoomWaitingForHost(false);
              resetProgressForNewRun('title', 4);
              showToast('Guru telah menetapkan semula bilik permainan.');
            }
            return;
          }
          if (msg.type === 'room:audio_updated' && msg.audioMeta) {
            setRoomAudioMeta(msg.audioMeta);
            return;
          }
          if (msg.type === 'leave') {
            remoteSeenAtRef.current.delete(msg.playerId);
            setRemotePlayers((prev) => prev.filter((item) => item.id !== msg.playerId));
            setRoomRoster((prev) => prev.filter((item) => item.id !== msg.playerId));
            return;
          }
          if ((msg.type === 'presence' || msg.type === 'move' || msg.type === 'score') && msg.player) {
            const p = msg.player;
            if (p.id === myPlayerIdRef.current) return;
            const firstTime = !remoteSeenAtRef.current.has(p.id);
            remoteSeenAtRef.current.set(p.id, Date.now());

            if (firstTime && phaseRef.current === 'playing') {
              showToast(`${p.name} berada dalam dunia Explorace!`);
            }

            setRoomRoster((prev) => {
              const nextRosterEntry: HostRosterPlayer = {
                id: p.id,
                name: p.name,
                gender: p.gender,
                outfit: normalizeOutfitId(p.outfit),
                isHost: Boolean(p.isHost),
                ready: p.ready,
                score: p.score,
                cpDone: p.cpDone,
                lives: p.lives,
                boatId: p.boatState?.id ?? null,
              };
              const idx = prev.findIndex((item) => item.id === p.id);
              if (idx === -1) return [...prev, nextRosterEntry];
              const copy = [...prev];
              copy[idx] = { ...copy[idx], ...nextRosterEntry };
              return copy;
            });

            setRemotePlayers((prev) => {
              const nextRemote: RemotePlayerState = {
                id: p.id,
                name: p.name,
                gender: p.gender,
                outfit: normalizeOutfitId(p.outfit),
                isHost: Boolean(p.isHost),
                x: p.x,
                y: p.y,
                z: p.z,
                yaw: p.yaw,
                moving: p.moving,
                boatState: p.boatState ?? null,
              };
              const idx = prev.findIndex((item) => item.id === p.id);
              if (idx === -1) return [...prev, nextRemote];
              const copy = [...prev];
              copy[idx] = nextRemote;
              return copy;
            });
          }
        },
      });
      roomRelayRef.current = relay;
    },
    [buildLocalPlayerPayload, closeRoomRelay, resetProgressForNewRun, showToast],
  );

  // Send movement updates (~8 Hz while moving or sailing, or 1.8s heartbeat) for BOTH Teacher Host and Students
  useEffect(() => {
    if (phase !== 'playing' || !activeRoomCode) return;
    const now = performance.now();
    const minInterval = hudPos.moving || hudPos.activeBoatState?.moving ? 120 : 1800;
    if (now - lastMoveSentRef.current < minInterval) return;

    const displayName =
      playerName.trim() || (isHostUser ? 'Guru (Hos)' : 'Pemain');

    const ws = wsRef.current;
    if (!localRoomMode && ws && ws.readyState === WebSocket.OPEN) {
      lastMoveSentRef.current = now;
      ws.send(
        JSON.stringify({
          type: 'player:move',
          code: activeRoomCode,
          name: displayName,
          gender: playerGender,
          outfit: playerOutfit,
          x: hudPos.playerX,
          y: hudPos.playerY,
          z: hudPos.playerZ,
          yaw: hudPos.playerYaw,
          moving: hudPos.moving,
          score: scoreRef.current,
          cpDone: completedRef.current.size,
          lives: livesRef.current,
          boatState: hudPos.activeBoatState ?? null,
        }),
      );
    }
    if (roomRelayRef.current) {
      lastMoveSentRef.current = now;
      roomRelayRef.current.send({
        type: 'move',
        senderId: myPlayerIdRef.current,
        sentAt: Date.now(),
        player: {
          id: myPlayerIdRef.current,
          name: displayName,
          gender: playerGender,
          outfit: playerOutfit,
          isHost: isHostUser,
          ready: true,
          x: hudPos.playerX,
          y: hudPos.playerY,
          z: hudPos.playerZ,
          yaw: hudPos.playerYaw,
          moving: hudPos.moving,
          score: scoreRef.current,
          cpDone: completedRef.current.size,
          lives: livesRef.current,
          boatState: hudPos.activeBoatState ?? null,
        },
      });
    }
  }, [
    phase,
    activeRoomCode,
    localRoomMode,
    isHostUser,
    playerName,
    playerGender,
    playerOutfit,
    hudPos,
  ]);

  // Immediate unthrottled broadcast when score, CP progress, lives, identity, or boat boarding changes
  const activeBoatId = hudPos.activeBoatState?.id ?? null;
  useEffect(() => {
    if (phase !== 'playing' || !activeRoomCode) return;
    const displayName =
      playerName.trim() || (isHostUser ? 'Guru (Hos)' : 'Pemain');

    const ws = wsRef.current;
    if (!localRoomMode && ws && ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'player:score',
          code: activeRoomCode,
          name: displayName,
          gender: playerGender,
          outfit: playerOutfit,
          score,
          cpDone: completedStations.size,
          lives,
          boatState: hudPosRef.current.activeBoatState ?? null,
        }),
      );
    }
    if (roomRelayRef.current) {
      roomRelayRef.current.send({
        type: 'score',
        senderId: myPlayerIdRef.current,
        sentAt: Date.now(),
        player: {
          id: myPlayerIdRef.current,
          name: displayName,
          gender: playerGender,
          outfit: playerOutfit,
          isHost: isHostUser,
          ready: true,
          x: hudPosRef.current.playerX,
          y: hudPosRef.current.playerY,
          z: hudPosRef.current.playerZ,
          yaw: hudPosRef.current.playerYaw,
          moving: hudPosRef.current.moving,
          score,
          cpDone: completedStations.size,
          lives,
          boatState: hudPosRef.current.activeBoatState ?? null,
        },
      });
    }
  }, [
    phase,
    activeRoomCode,
    localRoomMode,
    isHostUser,
    playerName,
    playerGender,
    playerOutfit,
    score,
    completedStations.size,
    lives,
    activeBoatId,
  ]);

  // Periodic presence heartbeat + iOS Safari wake-reconnect across BOTH ws and PublicRoomRelay
  useEffect(() => {
    if (!activeRoomCode) return;
    const timer = window.setInterval(() => {
      roomRelayRef.current?.send({
        type: 'presence',
        senderId: myPlayerIdRef.current,
        sentAt: Date.now(),
        player: buildLocalPlayerPayload(phaseRef.current === 'playing'),
      });

      if (localRoomModeRef.current) {
        const cutoff = Date.now() - 18000;
        let removed = false;
        remoteSeenAtRef.current.forEach((seenAt, id) => {
          if (seenAt < cutoff) {
            remoteSeenAtRef.current.delete(id);
            removed = true;
          }
        });
        if (removed) {
          setRemotePlayers((prev) => prev.filter((rp) => remoteSeenAtRef.current.has(rp.id)));
        }
      }
    }, 2400);

    const handleWakeReconnect = () => {
      if (document.hidden) return;
      roomRelayRef.current?.reconnectIfNeeded();
      const code = activeRoomCodeRef.current;
      if (!code || localRoomModeRef.current) return;
      const ws = wsRef.current;
      if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
        connectRoomSocket((sock) => {
          if (isHostRef.current && hostSecretRef.current) {
            sock.send(
              JSON.stringify({
                type: 'host:attach',
                code,
                hostSecret: hostSecretRef.current,
              }),
            );
          }
          const p = buildLocalPlayerPayload(phaseRef.current === 'playing');
          sock.send(
            JSON.stringify({
              type: 'player:join',
              code,
              playerId: p.id,
              hostSecret: isHostRef.current ? hostSecretRef.current : undefined,
              name: p.name,
              gender: p.gender,
              outfit: p.outfit,
              isHost: isHostRef.current,
              ready: p.ready,
              x: p.x,
              y: p.y,
              z: p.z,
              yaw: p.yaw,
              score: p.score,
              cpDone: p.cpDone,
              lives: p.lives,
              boatState: p.boatState,
            }),
          );
        });
      }
    };

    document.addEventListener('visibilitychange', handleWakeReconnect);
    window.addEventListener('pageshow', handleWakeReconnect);
    window.addEventListener('online', handleWakeReconnect);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleWakeReconnect);
      window.removeEventListener('pageshow', handleWakeReconnect);
      window.removeEventListener('online', handleWakeReconnect);
    };
  }, [activeRoomCode, buildLocalPlayerPayload, connectRoomSocket]);

  const handleRoomAudioUpdated = useCallback(
    (meta: Record<string, RoomAudioMeta>) => {
      setRoomAudioMeta(meta);
      if (activeRoomCode) {
        const existing = loadLocalRoomState(activeRoomCode);
        saveLocalRoomState({
          code: activeRoomCode,
          hostSecret: hostSecret || existing?.hostSecret || '',
          status: roomStatus,
          audioMeta: meta,
          players: roomRoster,
          updatedAt: Date.now(),
        });
        roomRelayRef.current?.send({
          type: 'room:audio_updated',
          senderId: myPlayerIdRef.current,
          sentAt: Date.now(),
          audioMeta: meta,
        });
      }
    },
    [activeRoomCode, hostSecret, roomStatus, roomRoster],
  );

  // Teacher Host actions (automatically falls back to serverless PublicRoomRelay on 405 / Cloudflare)
  const handleCreateHostRoom = async () => {
    setBusyCreatingRoom(true);
    try {
      const data = await createRoomWithFallback();
      const hostDisplayName = playerName.trim() || 'Guru (Hos)';
      if (!playerName.trim()) {
        setPlayerName(hostDisplayName);
      }

      const spawn = computeMultiplayerSpawn(myPlayerIdRef.current, true);
      worldRef.current?.teleportNear(spawn.x, spawn.z);

      setHostRoomCode(data.code);
      setHostSecret(data.hostSecret);
      setJoinedRoomCode(null);
      joinedRoomRef.current = null;
      setIsHostUser(true);
      isHostRef.current = true;
      setLocalRoomMode(data.isLocal);
      setRoomStatus(data.status);
      setRoomRoster([
        {
          id: myPlayerIdRef.current,
          name: hostDisplayName,
          gender: playerGender,
          outfit: playerOutfit,
          isHost: true,
          ready: false,
          score: scoreRef.current,
          cpDone: completedRef.current.size,
          lives: livesRef.current,
          boatId: hudPosRef.current.activeBoatState?.id ?? null,
        },
      ]);
      setRoomAudioMeta({});

      // Always attach cross-device PublicRoomRelay alongside ws so iPhones on Shared URL / Cloudflare sync seamlessly
      attachRoomRelay(data.code);
      roomRelayRef.current?.send({
        type: 'presence',
        senderId: myPlayerIdRef.current,
        sentAt: Date.now(),
        player: {
          id: myPlayerIdRef.current,
          name: hostDisplayName,
          gender: playerGender,
          outfit: playerOutfit,
          isHost: true,
          ready: false,
          x: spawn.x,
          y: 0,
          z: spawn.z,
          yaw: Math.PI,
          moving: false,
          score: 0,
          cpDone: 0,
          lives: MAX_LIVES,
          boatState: null,
        },
      });

      if (data.isLocal) {
        if (wsRef.current) {
          try {
            wsRef.current.close();
          } catch {
            // ignore
          }
          wsRef.current = null;
        }
      } else {
        connectRoomSocket((ws) => {
          ws.send(
            JSON.stringify({
              type: 'host:attach',
              code: data.code,
              hostSecret: data.hostSecret,
            }),
          );
          ws.send(
            JSON.stringify({
              type: 'player:join',
              code: data.code,
              playerId: myPlayerIdRef.current,
              hostSecret: data.hostSecret,
              name: hostDisplayName,
              gender: playerGender,
              outfit: playerOutfit,
              isHost: true,
              ready: true,
              x: spawn.x,
              y: 0,
              z: spawn.z,
              yaw: Math.PI,
            }),
          );
        });
      }
      showToast(`Bilik ${data.code} dicipta sebagai Guru (Hos)!`);
    } finally {
      setBusyCreatingRoom(false);
    }
  };

  const handleHostStartGame = () => {
    if (!isHostRef.current || !hostRoomCode || !hostSecret) return;
    const hostDisplayName = playerName.trim() || 'Guru (Hos)';
    if (!playerName.trim()) {
      setPlayerName(hostDisplayName);
    }

    const spawn = computeMultiplayerSpawn(myPlayerIdRef.current, true);
    if (
      Math.hypot(hudPos.playerX - PLAYER_SPAWN.x, hudPos.playerZ - PLAYER_SPAWN.z) < 0.4
    ) {
      worldRef.current?.teleportNear(spawn.x, spawn.z);
    }

    setIsHostUser(true);
    isHostRef.current = true;
    setRoomStatus('playing');

    if (!localRoomMode && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'player:join',
          code: hostRoomCode,
          playerId: myPlayerIdRef.current,
          hostSecret,
          name: hostDisplayName,
          gender: playerGender,
          outfit: playerOutfit,
          isHost: true,
          ready: true,
          x: spawn.x,
          y: 0,
          z: spawn.z,
          yaw: Math.PI,
        }),
      );
      wsRef.current.send(
        JSON.stringify({
          type: 'host:start',
          code: hostRoomCode,
          hostSecret,
        }),
      );
    }

    saveLocalRoomState({
      code: hostRoomCode,
      hostSecret,
      status: 'playing',
      audioMeta: roomAudioMeta,
      players: roomRoster,
      updatedAt: Date.now(),
    });
    roomRelayRef.current?.send({
      type: 'room:started',
      senderId: myPlayerIdRef.current,
      sentAt: Date.now(),
      audioMeta: roomAudioMeta,
    });
    roomRelayRef.current?.send({
      type: 'presence',
      senderId: myPlayerIdRef.current,
      sentAt: Date.now(),
      player: {
        ...buildLocalPlayerPayload(true),
        name: hostDisplayName,
        isHost: true,
      },
    });
    setHostLobbyOpen(false);
    setPhase('playing');
    document.body.dataset.state = 'playing';
  };

  const handleHostResetRoom = () => {
    if (!isHostRef.current || !hostRoomCode || !hostSecret) return;
    if (!localRoomMode && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'host:reset',
          code: hostRoomCode,
          hostSecret,
        }),
      );
    }
    setRoomStatus('lobby');
    const resetRoster = roomRoster.map((p) => ({
      ...p,
      ready: false,
      score: 0,
      cpDone: 0,
      lives: MAX_LIVES,
    }));
    setRoomRoster(resetRoster);
    saveLocalRoomState({
      code: hostRoomCode,
      hostSecret,
      status: 'lobby',
      audioMeta: roomAudioMeta,
      players: resetRoster,
      updatedAt: Date.now(),
    });
    roomRelayRef.current?.send({
      type: 'room:reset',
      senderId: myPlayerIdRef.current,
      sentAt: Date.now(),
    });
    if (localRoomMode) {
      showToast('Bilik berjaya ditetapkan semula.');
    }
  };

  // Student Join Room action (strictly clears any host privileges)
  const handleJoinRoom = useCallback(
    async (
      code: string,
      name: string,
      gender: GenderId,
      outfit: OutfitId,
    ): Promise<boolean> => {
      const cleanCode = cleanRoomCodeInput(code);
      setRoomError(null);
      const res = await joinRoomWithFallback(cleanCode);
      if (res.mode === 'not_found') {
        setRoomError(res.message);
        return false;
      }

      const spawn = computeMultiplayerSpawn(myPlayerIdRef.current, false);
      worldRef.current?.teleportNear(spawn.x, spawn.z);

      setHostRoomCode(null);
      setHostSecret(null);
      setIsHostUser(false);
      isHostRef.current = false;
      setJoinedRoomCode(res.code);
      joinedRoomRef.current = res.code;
      setLocalRoomMode(res.mode === 'local');
      setRoomStatus(res.status);
      setRoomAudioMeta(res.audioMeta);

      // Always attach cross-device PublicRoomRelay & probe active Guru/peers
      attachRoomRelay(res.code);
      roomRelayRef.current?.send({
        type: 'room:probe',
        senderId: myPlayerIdRef.current,
        sentAt: Date.now(),
      });
      roomRelayRef.current?.send({
        type: 'presence',
        senderId: myPlayerIdRef.current,
        sentAt: Date.now(),
        player: {
          id: myPlayerIdRef.current,
          name,
          gender,
          outfit,
          isHost: false,
          ready: false,
          x: spawn.x,
          y: 0,
          z: spawn.z,
          yaw: Math.PI,
          moving: false,
          score: 0,
          cpDone: 0,
          lives: MAX_LIVES,
          boatState: null,
        },
      });

      if (res.mode === 'remote') {
        connectRoomSocket((ws) => {
          ws.send(
            JSON.stringify({
              type: 'player:join',
              code: res.code,
              playerId: myPlayerIdRef.current,
              name,
              gender,
              outfit,
              isHost: false,
              ready: false,
              x: spawn.x,
              y: 0,
              z: spawn.z,
              yaw: Math.PI,
            }),
          );
        });
      }
      return true;
    },
    [attachRoomRelay, connectRoomSocket],
  );

  const handleMarkReadyAndPlay = useCallback(() => {
    nahawandAudio.unlock();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (joinedRoomCode) {
      if (!localRoomMode && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'player:ready',
            code: joinedRoomCode,
            ready: true,
          }),
        );
      }
      roomRelayRef.current?.send({
        type: 'presence',
        senderId: myPlayerIdRef.current,
        sentAt: Date.now(),
        player: buildLocalPlayerPayload(true),
      });
      if (roomStatus === 'playing' || localRoomMode) {
        setRoomWaitingForHost(false);
        setPhase('playing');
        document.body.dataset.state = 'playing';
      } else {
        setRoomWaitingForHost(true);
      }
      return;
    }

    setPhase('playing');
    document.body.dataset.state = 'playing';
  }, [joinedRoomCode, localRoomMode, roomStatus, buildLocalPlayerPayload]);

  const handleCollectItem = useCallback(
    (itemId: string) => {
      const item = COLLECTIBLE_ITEMS.find((i) => i.id === itemId);
      if (!item) return;
      setCollectedIds((prev) => {
        if (prev.has(itemId)) return prev;
        const next = new Set(prev);
        next.add(itemId);
        return next;
      });
      setScore((s) => s + item.points);
      showToast(`Objek Ditemui: ${item.name}! (+${item.points} Skor)`);
    },
    [showToast],
  );

  const handleStationInteract = useCallback(
    (stationId: StationId) => {
      const unlock = getStationUnlockStatus(
        stationId,
        collectedRef.current,
        completedRef.current,
      );
      if (!unlock.unlocked) {
        nahawandAudio.playSfx('error');
        showToast(unlock.reason ?? 'Checkpoint belum dibuka.');
        return;
      }
      setActiveStationModal(stationId);
    },
    [showToast],
  );

  const handleVillagerGreet = useCallback(
    (villager: NearbyVillagerInfo) => {
      if (greetedRef.current.has(villager.id)) return;
      const next = new Set(greetedRef.current);
      next.add(villager.id);
      greetedRef.current = next;
      setGreetedVillagers(next);
      setScore((s) => s + 15);
      showToast(`Sapaan Mesra: ${villager.name} (+15 Skor)`);
    },
    [showToast],
  );

  // Mount Three.js World once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const world = new KampungWorld(mountEl, {
      onCollectItem: handleCollectItem,
      onStationInteract: handleStationInteract,
      onVillagerGreet: handleVillagerGreet,
      onBoatChange: (action, boatLabel) => {
        showToast(
          action === 'board'
            ? `Menaiki ${boatLabel}. Pandu dengan W/S/A/D atau Kayu Bedik.`
            : `Turun dari ${boatLabel} ke darat.`,
        );
      },
      onHudUpdate: (snap) => setHudPos(snap),
      onOverviewChange: (overviewMode) =>
        setHudPos((prev) => ({ ...prev, overviewMode })),
      onCameraModeChange: (cameraMode) =>
        setHudPos((prev) => ({ ...prev, cameraMode })),
    });
    world.setAvatarAppearance(playerGender, playerOutfit);
    world.setCollectiblePositions(itemPositions);
    world.setPhase(phaseRef.current);
    worldRef.current = world;

    return () => {
      window.clearTimeout(toastTimerRef.current);
      closeRoomRelay();
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
      }
      nahawandAudio.stopAmbient();
      nahawandAudio.stopPhrase();
      world.dispose();
      worldRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleCollectItem, handleStationInteract, handleVillagerGreet]);

  const handleWrongAnswer = useCallback(() => {
    setLives((prevLives) => {
      const nextLives = Math.max(0, prevLives - 1);
      if (nextLives === 0) {
        // Lives hit 0 -> immediately close station modal and enforce game restart
        nahawandAudio.stopPhrase();
        setActiveStationModal(null);
        setNextLifeRestoreAt(null);
        setRestoreRemainingSeconds(null);
        setLifeZeroModalOpen(true);
      } else {
        setNextLifeRestoreAt((curr) => curr ?? Date.now() + LIFE_RESTORE_MS);
        showToast(`Jawapan belum tepat (-1 Nyawa). Baki: ${nextLives}/${MAX_LIVES}`);
      }
      return nextLives;
    });
  }, [showToast]);

  const handleToggleMute = useCallback(() => {
    const nowMuted = nahawandAudio.toggleMute();
    setMuted(nowMuted);
    if (nowMuted) {
      nahawandAudio.stopAmbient();
    } else if (phaseRef.current === 'playing') {
      nahawandAudio.startAmbient();
    }
  }, []);

  const handleToggleOverview = useCallback(() => {
    const world = worldRef.current;
    if (!world) return;
    world.setOverviewMode(!world.isOverviewMode());
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;

      const target = e.target as HTMLElement | null;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;
      if (isTyping) return;

      if (phase === 'title') {
        if (e.code === 'Escape') {
          nahawandAudio.stopPhrase();
          setNotaOpen(false);
          setTeacherAudioOpen(false);
          setHostLobbyOpen(false);
        }
        return;
      }

      if (e.code === 'KeyM') {
        handleToggleMute();
        return;
      }

      if (
        e.code === 'KeyN' &&
        phase === 'playing' &&
        !activeStationModal &&
        !teacherAudioOpen &&
        !hostLobbyOpen &&
        !lifeZeroModalOpen
      ) {
        setNotaOpen((prev) => !prev);
        return;
      }

      if (
        e.code === 'KeyZ' &&
        phase === 'playing' &&
        !activeStationModal &&
        !teacherAudioOpen &&
        !hostLobbyOpen &&
        !notaOpen &&
        !lifeZeroModalOpen
      ) {
        handleToggleOverview();
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (lifeZeroModalOpen) return;
        if (activeStationModal) {
          nahawandAudio.stopPhrase();
          setActiveStationModal(null);
          return;
        }
        if (teacherAudioOpen) {
          nahawandAudio.stopPhrase();
          setTeacherAudioOpen(false);
          return;
        }
        if (hostLobbyOpen) {
          nahawandAudio.stopPhrase();
          setHostLobbyOpen(false);
          return;
        }
        if (notaOpen) {
          nahawandAudio.stopPhrase();
          setNotaOpen(false);
          return;
        }
        if (worldRef.current?.isOverviewMode()) {
          worldRef.current.setOverviewMode(false);
          return;
        }
        if (phase === 'playing') {
          nahawandAudio.stopPhrase();
          setPhase('paused');
        } else if (phase === 'paused') {
          setPhase('playing');
        }
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    phase,
    notaOpen,
    teacherAudioOpen,
    hostLobbyOpen,
    activeStationModal,
    lifeZeroModalOpen,
    handleToggleMute,
    handleToggleOverview,
  ]);

  const handleCompleteStation = (stationId: StationId, bonusScore: number) => {
    const nextCompleted = new Set(completedStations);
    nextCompleted.add(stationId);
    setCompletedStations(nextCompleted);
    if (bonusScore > 0) {
      setScore((s) => s + bonusScore);
    }
    setActiveStationModal(null);

    const st = STATIONS.find((s) => s.id === stationId);
    worldRef.current?.emitBurst(hudPos.playerX, 1.5, hudPos.playerZ);

    if (stationId === 'jeti' || nextCompleted.size === STATIONS.length) {
      setPhase('gameover');
      document.body.dataset.state = 'gameover';
    } else if (st) {
      showToast(`${st.locationName} Selesai! (+${bonusScore} Skor)`);
    }
  };

  const leaderboardEntries = useMemo(
    () =>
      buildSortedLeaderboard(
        {
          id: myPlayerIdRef.current,
          name: playerName.trim() || (isHostUser ? 'Guru (Hos)' : 'Pemain'),
          gender: playerGender,
          outfit: playerOutfit,
          isHost: isHostUser,
          ready: phase === 'playing',
          score,
          cpDone: completedStations.size,
          lives,
          boatId: hudPos.activeBoatState?.id ?? null,
        },
        roomRoster.map((r) => ({
          id: r.id,
          name: r.name,
          gender: r.gender,
          outfit: String(r.outfit || 'melayu_tradisi'),
          isHost: Boolean(r.isHost),
          ready: Boolean(r.ready),
          score: r.score,
          cpDone: r.cpDone,
          lives: r.lives,
          boatId: r.boatId ?? null,
        })),
      ),
    [
      playerName,
      playerGender,
      playerOutfit,
      isHostUser,
      phase,
      score,
      completedStations.size,
      lives,
      hudPos.activeBoatState?.id,
      roomRoster,
    ],
  );

  return (
    <div
      onPointerDown={() => nahawandAudio.unlock()}
      className="relative w-full h-[100dvh] overflow-hidden bg-[#16241b]"
    >
      {/* Dedicated isolated WebGL canvas mount */}
      <div
        ref={canvasMountRef}
        data-testid="kampung-canvas-mount"
        className="absolute inset-0 w-full h-full"
      />

      {/* 4-Step Title & Onboarding Flow */}
      {phase === 'title' && (
        <TitleOverlay
          introStep={introStep}
          playerName={playerName}
          playerGender={playerGender}
          playerOutfit={playerOutfit}
          roomCodeInput={roomCodeInput}
          joinedRoomCode={joinedRoomCode}
          isRoomInvite={Boolean(initialRoomParam)}
          roomWaitingForHost={roomWaitingForHost}
          roomError={roomError}
          roomPlayerCount={leaderboardEntries.length}
          onChangeIntroStep={setIntroStep}
          onChangePlayerName={setPlayerName}
          onSelectGender={setPlayerGender}
          onSelectOutfit={setPlayerOutfit}
          onChangeRoomCodeInput={setRoomCodeInput}
          onJoinRoom={handleJoinRoom}
          onMarkReadyAndPlay={handleMarkReadyAndPlay}
          onOpenNota={() => setNotaOpen(true)}
          onOpenTeacherAudio={() => {
            if (!joinedRoomCode) setTeacherAudioOpen(true);
          }}
          onOpenHostLobby={() => {
            if (!joinedRoomCode) setHostLobbyOpen(true);
          }}
        />
      )}

      {/* Playing HUD */}
      {phase === 'playing' && (
        <GameHud
          playerName={playerName}
          playerX={hudPos.playerX}
          playerZ={hudPos.playerZ}
          playerYaw={hudPos.playerYaw}
          score={score}
          elapsedSeconds={elapsedSeconds}
          lives={lives}
          restoreRemainingSeconds={restoreRemainingSeconds}
          timeOfDay={hudPos.timeOfDay}
          itemPositions={itemPositions}
          collectedIds={collectedIds}
          completedStations={completedStations}
          nearbyStationId={hudPos.nearbyStationId}
          nearbyVillager={hudPos.nearbyVillager}
          nearbyDoor={hudPos.nearbyDoor}
          nearbyBoat={hudPos.nearbyBoat}
          activeBoat={hudPos.activeBoat}
          insideBuildingName={hudPos.insideBuildingName}
          remotePlayers={remotePlayers}
          leaderboardEntries={leaderboardEntries}
          roomCode={activeRoomCode}
          isHost={isHostUser}
          overviewMode={hudPos.overviewMode}
          cameraMode={hudPos.cameraMode}
          bubbles={hudPos.bubbles}
          muted={muted}
          toastMessage={toastMessage}
          onToggleMute={handleToggleMute}
          onOpenNota={() => setNotaOpen(true)}
          onOpenTeacherAudio={() => {
            if (!activeRoomCode || isHostUser) setTeacherAudioOpen(true);
          }}
          onToggleOverview={handleToggleOverview}
          onToggleCameraMode={() => worldRef.current?.toggleCameraMode()}
          onZoomIn={() => worldRef.current?.zoomIn()}
          onZoomOut={() => worldRef.current?.zoomOut()}
          onToggleDoor={(doorId) => {
            worldRef.current?.toggleDoor(doorId);
          }}
          onToggleBoat={(boatId) => {
            worldRef.current?.toggleBoat(boatId);
          }}
          onPause={() => {
            nahawandAudio.stopPhrase();
            setPhase('paused');
          }}
          onInteractStation={handleStationInteract}
          onGreetVillager={(npcId) => worldRef.current?.greetVillager(npcId)}
          onTouchMove={(x, z) => worldRef.current?.setTouchMove(x, z)}
          onSprintChange={(active) => worldRef.current?.setSprint(active)}
          onJump={() => worldRef.current?.triggerJump()}
          onQuickTravel={(tx, tz) => {
            worldRef.current?.setOverviewMode(false);
            worldRef.current?.teleportNear(tx, tz);
          }}
        />
      )}

      {/* Active Checkpoint Puzzle Modal */}
      {phase === 'playing' && activeStationModal && (
        <StationPuzzleModal
          stationId={activeStationModal}
          alreadyCompleted={completedStations.has(activeStationModal)}
          roomCode={activeRoomCode}
          hostSecret={hostSecret}
          roomAudioMeta={roomAudioMeta}
          onRoomAudioUpdated={handleRoomAudioUpdated}
          onComplete={handleCompleteStation}
          onWrongAnswer={handleWrongAnswer}
          onClose={() => setActiveStationModal(null)}
        />
      )}

      {/* Nota Tarannum Modal */}
      {notaOpen && (
        <NotaModal
          collectedIds={collectedIds}
          onClose={() => setNotaOpen(false)}
        />
      )}

      {/* Standalone Teacher Audio Manager Modal (Host / Solo only) */}
      {teacherAudioOpen && (!activeRoomCode || isHostUser) && (
        <TeacherAudioModal
          roomCode={activeRoomCode}
          hostSecret={hostSecret}
          roomAudioMeta={roomAudioMeta}
          onRoomAudioUpdated={handleRoomAudioUpdated}
          onClose={() => setTeacherAudioOpen(false)}
        />
      )}

      {/* Teacher Host Room & QR Lobby Modal */}
      {hostLobbyOpen && !joinedRoomCode && (
        <HostLobbyModal
          roomCode={hostRoomCode}
          hostSecret={hostSecret}
          roomStatus={roomStatus}
          isLocalRoom={localRoomMode}
          myPlayerId={myPlayerIdRef.current}
          players={leaderboardEntries}
          roomAudioMeta={roomAudioMeta}
          busyCreating={busyCreatingRoom}
          onCreateRoom={() => void handleCreateHostRoom()}
          onStartRoomGame={handleHostStartGame}
          onResetRoom={handleHostResetRoom}
          onRoomAudioUpdated={handleRoomAudioUpdated}
          onClose={() => setHostLobbyOpen(false)}
        />
      )}

      {/* Immediate Restart Modal when Lives Hit 0 */}
      {lifeZeroModalOpen && (
        <GameOverRestartModal
          playerName={playerName}
          onImmediateRestart={() => resetProgressForNewRun('playing', 4)}
          onReturnTitle={() => resetProgressForNewRun('title', 1)}
        />
      )}

      {/* Pause Modal */}
      {phase === 'paused' && (
        <PauseModal
          onResume={() => setPhase('playing')}
          onRestart={() => resetProgressForNewRun('playing', 4)}
          onReturnTitle={() => resetProgressForNewRun('title', 1)}
        />
      )}

      {/* Victory / Skrin Tamat Misi */}
      {phase === 'gameover' && (
        <VictoryModal
          playerName={playerName}
          score={score}
          elapsedSeconds={elapsedSeconds}
          collectedCount={collectedIds.size}
          completedStationsCount={completedStations.size}
          onPlayAgain={() => resetProgressForNewRun('playing', 4)}
          onReturnTitle={() => resetProgressForNewRun('title', 1)}
        />
      )}
    </div>
  );
}
