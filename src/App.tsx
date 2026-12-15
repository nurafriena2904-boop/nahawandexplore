import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  COLLECTIBLE_ITEMS,
  LIFE_RESTORE_MS,
  MAX_LIVES,
  PLAYER_SPAWN,
  STATIONS,
  type CollectibleItem,
  type GenderId,
  type StationId,
  type Vec2,
} from './game/nahawandData';
import {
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
  createRoomWithFallback,
  joinRoomWithFallback,
  loadLocalRoomState,
  saveLocalRoomState,
} from './game/roomFallback';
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
  const initialRoomParam = (urlParams.get('room') || '').trim().toUpperCase();

  const [phase, setPhase] = useState<GamePhase>(initialAutoStart ? 'playing' : 'title');
  const [introStep, setIntroStep] = useState<IntroStep>(initialRoomParam ? 2 : 1);
  // IMPORTANT: Player name MUST start completely empty so players write their own name
  const [playerName, setPlayerName] = useState<string>(initialAutoStart ? 'Peneroka' : '');
  const [playerGender, setPlayerGender] = useState<GenderId>('lelaki');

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
  const localChannelRef = useRef<BroadcastChannel | null>(null);

  const [hudPos, setHudPos] = useState<WorldHudSnapshot>({
    playerX: PLAYER_SPAWN.x,
    playerY: 0,
    playerZ: PLAYER_SPAWN.z,
    playerYaw: Math.PI,
    moving: false,
    nearbyStationId: null,
    nearbyVillager: null,
    nearbyDoor: null,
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
  const lastMoveSentRef = useRef<number>(0);

  phaseRef.current = phase;
  collectedRef.current = collectedIds;
  completedRef.current = completedStations;
  greetedRef.current = greetedVillagers;
  livesRef.current = lives;
  scoreRef.current = score;
  joinedRoomRef.current = joinedRoomCode;

  const activeRoomCode = hostRoomCode || joinedRoomCode;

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
    worldRef.current?.setGender(playerGender);
  }, [playerGender]);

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
          setRoomRoster(playersList);

          const remotes: RemotePlayerState[] = playersList
            .filter((p) => p.id !== myPlayerIdRef.current)
            .map((p) => ({
              id: p.id,
              name: p.name,
              gender: p.gender,
              x: p.x ?? PLAYER_SPAWN.x,
              y: p.y ?? 0,
              z: p.z ?? PLAYER_SPAWN.z,
              yaw: p.yaw ?? Math.PI,
              moving: Boolean(p.moving),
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
              x: p.x,
              y: p.y,
              z: p.z,
              yaw: p.yaw,
              moving: p.moving,
            };
            if (idx === -1) return [...prev, nextItem];
            const copy = [...prev];
            copy[idx] = nextItem;
            return copy;
          });

          setRoomRoster((prev) => {
            const idx = prev.findIndex((item) => item.id === p.id);
            if (idx === -1) return prev;
            const copy = [...prev];
            copy[idx] = { ...copy[idx], ...p };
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

  const closeLocalChannel = useCallback(() => {
    if (localChannelRef.current) {
      try {
        localChannelRef.current.close();
      } catch {
        // ignore
      }
      localChannelRef.current = null;
    }
  }, []);

  const attachLocalChannel = useCallback(
    (code: string) => {
      closeLocalChannel();
      if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
      try {
        const ch = new BroadcastChannel(`nahawand_local_room_${code.toUpperCase()}`);
        localChannelRef.current = ch;
        ch.onmessage = (evt) => {
          const msg = (evt.data || {}) as Record<string, unknown>;
          const type = String(msg.type || '');
          if (type === 'room:started') {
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
            setRoomRoster((prev) => prev.map((p) => ({ ...p, ready: false, score: 0, cpDone: 0, lives: MAX_LIVES })));
            if (joinedRoomRef.current) {
              setRoomWaitingForHost(false);
              resetProgressForNewRun('title', 4);
              showToast('Guru telah menetapkan semula bilik permainan.');
            }
          } else if (type === 'room:audio_updated' && msg.audioMeta) {
            setRoomAudioMeta(msg.audioMeta as Record<string, RoomAudioMeta>);
          } else if (type === 'player:join' && msg.player) {
            const p = msg.player as HostRosterPlayer & RemotePlayerState;
            if (p.id === myPlayerIdRef.current) return;
            setRoomRoster((prev) => {
              const idx = prev.findIndex((item) => item.id === p.id);
              if (idx === -1) return [...prev, p];
              const copy = [...prev];
              copy[idx] = { ...copy[idx], ...p };
              return copy;
            });
            setRemotePlayers((prev) => {
              const idx = prev.findIndex((item) => item.id === p.id);
              if (idx === -1) return [...prev, p];
              const copy = [...prev];
              copy[idx] = p;
              return copy;
            });
          } else if (type === 'player:move' && msg.player) {
            const p = msg.player as HostRosterPlayer & RemotePlayerState;
            if (p.id === myPlayerIdRef.current) return;
            setRemotePlayers((prev) => {
              const idx = prev.findIndex((item) => item.id === p.id);
              if (idx === -1) return [...prev, p];
              const copy = [...prev];
              copy[idx] = p;
              return copy;
            });
          }
        };
      } catch {
        // ignore unsupported BroadcastChannel
      }
    },
    [closeLocalChannel, resetProgressForNewRun, showToast],
  );

  // Send local movement updates (~8 Hz) to WebSocket or BroadcastChannel
  useEffect(() => {
    if (phase !== 'playing' || !joinedRoomCode) return;
    const now = performance.now();
    if (now - lastMoveSentRef.current < 120) return;

    const payload = {
      type: 'player:move',
      code: joinedRoomCode,
      x: hudPos.playerX,
      y: hudPos.playerY,
      z: hudPos.playerZ,
      yaw: hudPos.playerYaw,
      moving: hudPos.moving,
      score: scoreRef.current,
      cpDone: completedRef.current.size,
      lives: livesRef.current,
    };

    const ws = wsRef.current;
    if (!localRoomMode && ws && ws.readyState === WebSocket.OPEN) {
      lastMoveSentRef.current = now;
      ws.send(JSON.stringify(payload));
    } else if (localRoomMode && localChannelRef.current) {
      lastMoveSentRef.current = now;
      try {
        localChannelRef.current.postMessage({
          type: 'player:move',
          player: {
            id: myPlayerIdRef.current,
            name: playerName.trim() || 'Pemain',
            gender: playerGender,
            ready: true,
            x: hudPos.playerX,
            y: hudPos.playerY,
            z: hudPos.playerZ,
            yaw: hudPos.playerYaw,
            moving: hudPos.moving,
            score: scoreRef.current,
            cpDone: completedRef.current.size,
            lives: livesRef.current,
          },
        });
      } catch {
        // ignore
      }
    }
  }, [phase, joinedRoomCode, localRoomMode, playerName, playerGender, hudPos]);

  const handleRoomAudioUpdated = useCallback(
    (meta: Record<string, RoomAudioMeta>) => {
      setRoomAudioMeta(meta);
      if (localRoomMode && activeRoomCode) {
        const existing = loadLocalRoomState(activeRoomCode);
        saveLocalRoomState({
          code: activeRoomCode,
          hostSecret: hostSecret || existing?.hostSecret || '',
          status: roomStatus,
          audioMeta: meta,
          players: roomRoster,
          updatedAt: Date.now(),
        });
        try {
          localChannelRef.current?.postMessage({
            type: 'room:audio_updated',
            audioMeta: meta,
          });
        } catch {
          // ignore
        }
      }
    },
    [localRoomMode, activeRoomCode, hostSecret, roomStatus, roomRoster],
  );

  // Teacher Host actions (automatically falls back locally on 405 / Cloudflare static hosts)
  const handleCreateHostRoom = async () => {
    setBusyCreatingRoom(true);
    try {
      const data = await createRoomWithFallback();
      setHostRoomCode(data.code);
      setHostSecret(data.hostSecret);
      setIsHostUser(true);
      setLocalRoomMode(data.isLocal);
      setRoomStatus(data.status);
      setRoomRoster([]);
      setRoomAudioMeta({});
      if (!playerName.trim()) {
        setPlayerName('Guru (Hos)');
      }

      if (data.isLocal) {
        if (wsRef.current) {
          try {
            wsRef.current.close();
          } catch {
            // ignore
          }
          wsRef.current = null;
        }
        attachLocalChannel(data.code);
      } else {
        connectRoomSocket((ws) => {
          ws.send(
            JSON.stringify({
              type: 'host:attach',
              code: data.code,
              hostSecret: data.hostSecret,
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
    if (!hostRoomCode || !hostSecret) return;
    if (!localRoomMode && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'host:start',
          code: hostRoomCode,
          hostSecret,
        }),
      );
    }
    setIsHostUser(true);
    setRoomStatus('playing');
    if (!playerName.trim()) {
      setPlayerName('Guru (Hos)');
    }
    if (localRoomMode) {
      saveLocalRoomState({
        code: hostRoomCode,
        hostSecret,
        status: 'playing',
        audioMeta: roomAudioMeta,
        players: roomRoster,
        updatedAt: Date.now(),
      });
      try {
        localChannelRef.current?.postMessage({ type: 'room:started' });
      } catch {
        // ignore
      }
    }
    setHostLobbyOpen(false);
    setPhase('playing');
    document.body.dataset.state = 'playing';
  };

  const handleHostResetRoom = () => {
    if (!hostRoomCode || !hostSecret) return;
    if (!localRoomMode && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'host:reset',
          code: hostRoomCode,
          hostSecret,
        }),
      );
      return;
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
    try {
      localChannelRef.current?.postMessage({ type: 'room:reset' });
    } catch {
      // ignore
    }
    showToast('Bilik berjaya ditetapkan semula.');
  };

  // Student Join Room action
  const handleJoinRoom = useCallback(
    async (code: string, name: string, gender: GenderId): Promise<boolean> => {
      const cleanCode = code.trim().toUpperCase();
      setRoomError(null);
      const res = await joinRoomWithFallback(cleanCode);
      if (res.mode === 'not_found') {
        setRoomError(res.message);
        return false;
      }

      setJoinedRoomCode(res.code);
      setIsHostUser(false);
      setLocalRoomMode(res.mode === 'local');
      setRoomStatus(res.status);
      setRoomAudioMeta(res.audioMeta);

      if (res.mode === 'remote') {
        connectRoomSocket((ws) => {
          ws.send(
            JSON.stringify({
              type: 'player:join',
              code: res.code,
              playerId: myPlayerIdRef.current,
              name,
              gender,
              ready: false,
              x: PLAYER_SPAWN.x,
              y: 0,
              z: PLAYER_SPAWN.z,
              yaw: Math.PI,
            }),
          );
        });
      } else {
        attachLocalChannel(res.code);
        try {
          localChannelRef.current?.postMessage({
            type: 'player:join',
            player: {
              id: myPlayerIdRef.current,
              name,
              gender,
              ready: false,
              x: PLAYER_SPAWN.x,
              y: 0,
              z: PLAYER_SPAWN.z,
              yaw: Math.PI,
              moving: false,
              score: 0,
              cpDone: 0,
              lives: MAX_LIVES,
            },
          });
        } catch {
          // ignore
        }
      }
      return true;
    },
    [attachLocalChannel, connectRoomSocket],
  );

  const handleMarkReadyAndPlay = useCallback(() => {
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
  }, [joinedRoomCode, localRoomMode, roomStatus]);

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
      onHudUpdate: (snap) => setHudPos(snap),
      onOverviewChange: (overviewMode) =>
        setHudPos((prev) => ({ ...prev, overviewMode })),
      onCameraModeChange: (cameraMode) =>
        setHudPos((prev) => ({ ...prev, cameraMode })),
    });
    world.setGender(playerGender);
    world.setCollectiblePositions(itemPositions);
    world.setPhase(phaseRef.current);
    worldRef.current = world;

    return () => {
      window.clearTimeout(toastTimerRef.current);
      closeLocalChannel();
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

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#16241b]">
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
          roomCodeInput={roomCodeInput}
          joinedRoomCode={joinedRoomCode}
          roomWaitingForHost={roomWaitingForHost}
          roomError={roomError}
          roomPlayerCount={roomRoster.length}
          onChangeIntroStep={setIntroStep}
          onChangePlayerName={setPlayerName}
          onSelectGender={setPlayerGender}
          onChangeRoomCodeInput={setRoomCodeInput}
          onJoinRoom={handleJoinRoom}
          onMarkReadyAndPlay={handleMarkReadyAndPlay}
          onOpenNota={() => setNotaOpen(true)}
          onOpenTeacherAudio={() => setTeacherAudioOpen(true)}
          onOpenHostLobby={() => setHostLobbyOpen(true)}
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
          insideBuildingName={hudPos.insideBuildingName}
          remotePlayers={remotePlayers}
          roomCode={activeRoomCode}
          isHost={isHostUser}
          overviewMode={hudPos.overviewMode}
          cameraMode={hudPos.cameraMode}
          bubbles={hudPos.bubbles}
          muted={muted}
          toastMessage={toastMessage}
          onToggleMute={handleToggleMute}
          onOpenNota={() => setNotaOpen(true)}
          onOpenTeacherAudio={() => setTeacherAudioOpen(true)}
          onToggleOverview={handleToggleOverview}
          onToggleCameraMode={() => worldRef.current?.toggleCameraMode()}
          onZoomIn={() => worldRef.current?.zoomIn()}
          onZoomOut={() => worldRef.current?.zoomOut()}
          onToggleDoor={(doorId) => {
            worldRef.current?.toggleDoor(doorId);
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

      {/* Standalone Teacher Audio Manager Modal */}
      {teacherAudioOpen && (
        <TeacherAudioModal
          roomCode={activeRoomCode}
          hostSecret={hostSecret}
          roomAudioMeta={roomAudioMeta}
          onRoomAudioUpdated={handleRoomAudioUpdated}
          onClose={() => setTeacherAudioOpen(false)}
        />
      )}

      {/* Teacher Host Room & QR Lobby Modal */}
      {hostLobbyOpen && (
        <HostLobbyModal
          roomCode={hostRoomCode}
          hostSecret={hostSecret}
          roomStatus={roomStatus}
          isLocalRoom={localRoomMode}
          players={roomRoster}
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
