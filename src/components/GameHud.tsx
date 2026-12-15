import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Anchor,
  ArrowUp as JumpArrowIcon,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  DoorOpen,
  Eye,
  Heart,
  Map as MapIcon,
  Moon,
  Music2,
  Pause,
  Sparkles,
  Sun,
  Sunrise,
  Trophy,
  Video,
  Volume2,
  VolumeX,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { VirtualJoystick } from './VirtualJoystick';
import { LeaderboardPanel } from './LeaderboardPanel';
import {
  COLLECTIBLE_ITEMS,
  MAX_LIVES,
  STATIONS,
  WORLD_RADIUS,
  type CollectibleItem,
  type StationId,
  type Vec2,
} from '../game/nahawandData';
import {
  ROUNDABOUT,
  WINDING_ROAD_PATHS,
  coastlineX,
  getActiveMissionSummary,
  getStationUnlockStatus,
  type LeaderboardEntry,
  type TimeOfDayPhase,
} from '../game/gameLogic';
import type {
  CameraMode,
  NearbyBoatInfo,
  NearbyDoorInfo,
  NearbyVillagerInfo,
  ProjectedBubble,
  RemotePlayerState,
} from '../three/KampungWorld';

interface GameHudProps {
  playerName: string;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  score: number;
  elapsedSeconds: number;
  lives: number;
  restoreRemainingSeconds: number | null;
  timeOfDay: TimeOfDayPhase;
  itemPositions: Record<CollectibleItem['id'], Vec2>;
  collectedIds: ReadonlySet<string>;
  completedStations: ReadonlySet<StationId>;
  nearbyStationId: StationId | null;
  nearbyVillager: NearbyVillagerInfo | null;
  nearbyDoor: NearbyDoorInfo | null;
  nearbyBoat: NearbyBoatInfo | null;
  activeBoat: NearbyBoatInfo | null;
  insideBuildingName: string | null;
  remotePlayers: RemotePlayerState[];
  leaderboardEntries: LeaderboardEntry[];
  roomCode: string | null;
  isHost?: boolean;
  overviewMode: boolean;
  cameraMode: CameraMode;
  bubbles: ProjectedBubble[];
  muted: boolean;
  toastMessage: string | null;
  onToggleMute: () => void;
  onOpenNota: () => void;
  onOpenTeacherAudio: () => void;
  onToggleOverview: () => void;
  onToggleCameraMode: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleDoor: (doorId: string) => void;
  onToggleBoat: (boatId?: string) => void;
  onPause: () => void;
  onInteractStation: (stationId: StationId) => void;
  onGreetVillager: (npcId: string) => void;
  onTouchMove: (x: number, z: number) => void;
  onSprintChange: (active: boolean) => void;
  onJump: () => void;
  onQuickTravel: (x: number, z: number) => void;
}

export function GameHud({
  playerName,
  playerX,
  playerZ,
  playerYaw,
  score,
  elapsedSeconds,
  lives,
  restoreRemainingSeconds,
  timeOfDay,
  itemPositions,
  collectedIds,
  completedStations,
  nearbyStationId,
  nearbyVillager,
  nearbyDoor,
  nearbyBoat,
  activeBoat,
  insideBuildingName,
  remotePlayers,
  leaderboardEntries,
  roomCode,
  isHost = false,
  overviewMode,
  cameraMode,
  bubbles,
  muted,
  toastMessage,
  onToggleMute,
  onOpenNota,
  onOpenTeacherAudio,
  onToggleOverview,
  onToggleCameraMode,
  onZoomIn,
  onZoomOut,
  onToggleDoor,
  onToggleBoat,
  onPause,
  onInteractStation,
  onGreetVillager,
  onTouchMove,
  onSprintChange,
  onJump,
  onQuickTravel,
}: GameHudProps) {
  const [dockExpanded, setDockExpanded] = useState(true);
  const [leaderboardOpen, setLeaderboardOpen] = useState(
    () => typeof window !== 'undefined' && Boolean(roomCode) && window.innerWidth >= 768,
  );
  const [runPressed, setRunPressed] = useState(false);
  const [jumpPressed, setJumpPressed] = useState(false);
  const runPointerIdRef = useRef<number | null>(null);
  const jumpPointerIdRef = useRef<number | null>(null);
  const lastJumpPointerMsRef = useRef(0);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const resetActions = () => {
      if (runPointerIdRef.current !== null) {
        runPointerIdRef.current = null;
        setRunPressed(false);
        onSprintChange(false);
      }
      if (jumpPointerIdRef.current !== null) {
        jumpPointerIdRef.current = null;
        setJumpPressed(false);
      }
    };
    window.addEventListener('blur', resetActions);
    document.addEventListener('visibilitychange', resetActions);
    return () => {
      window.removeEventListener('blur', resetActions);
      document.removeEventListener('visibilitychange', resetActions);
      onSprintChange(false);
    };
  }, [onSprintChange]);

  const handleRunDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.blur();
    if (runPointerIdRef.current !== null) return;
    runPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setRunPressed(true);
    onSprintChange(true);
  };

  const handleRunEnd = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (runPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    runPointerIdRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    setRunPressed(false);
    onSprintChange(false);
  };

  const handleJumpDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.blur();
    if (jumpPointerIdRef.current !== null) return;
    jumpPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setJumpPressed(true);
    lastJumpPointerMsRef.current = performance.now();
    onJump();
  };

  const handleJumpEnd = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (jumpPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    jumpPointerIdRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    setJumpPressed(false);
  };

  const mission = getActiveMissionSummary(collectedIds, completedStations, itemPositions);
  const nearbyStation = nearbyStationId
    ? STATIONS.find((s) => s.id === nearbyStationId) ?? null
    : null;
  const nearbyUnlock = nearbyStation
    ? getStationUnlockStatus(nearbyStation.id, collectedIds, completedStations)
    : null;

  const mins = Math.floor(elapsedSeconds / 60);
  const secs = Math.floor(elapsedSeconds % 60);
  const timeFormatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const restoreFormatted =
    restoreRemainingSeconds !== null
      ? `${String(Math.floor(restoreRemainingSeconds / 60)).padStart(2, '0')}:${String(
          Math.floor(restoreRemainingSeconds % 60),
        ).padStart(2, '0')}`
      : null;

  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = (w * 0.44) / WORLD_RADIUS;

    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.47, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#15291d';
    ctx.fillRect(0, 0, w, h);

    // Curved Open-World Roads & Bulatan Nahawand on Minimap
    ctx.strokeStyle = '#475569';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const road of WINDING_ROAD_PATHS) {
      if (road.points.length < 2) continue;
      ctx.lineWidth = Math.max(2, road.halfWidth * 1.9 * scale);
      ctx.beginPath();
      ctx.moveTo(cx + road.points[0].x * scale, cy + road.points[0].z * scale);
      for (let i = 1; i < road.points.length; i++) {
        ctx.lineTo(cx + road.points[i].x * scale, cy + road.points[i].z * scale);
      }
      ctx.stroke();
    }

    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(
      cx + ROUNDABOUT.cx * scale,
      cy + ROUNDABOUT.cz * scale,
      ROUNDABOUT.outerRadius * scale,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    ctx.fillStyle = '#1d4d2c';
    ctx.beginPath();
    ctx.arc(
      cx + ROUNDABOUT.cx * scale,
      cy + ROUNDABOUT.cz * scale,
      ROUNDABOUT.innerRadius * scale,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Coastal ocean region on eastern edge
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(w, 0);
    for (let pz = -WORLD_RADIUS; pz <= WORLD_RADIUS; pz += 4) {
      const mx = cx + coastlineX(pz) * scale;
      const my = cy + pz * scale;
      ctx.lineTo(mx, my);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Sandy beach strip
    ctx.strokeStyle = '#e6cf9a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let pz = -WORLD_RADIUS; pz <= WORLD_RADIUS; pz += 4) {
      const mx = cx + coastlineX(pz) * scale;
      const my = cy + pz * scale;
      if (pz === -WORLD_RADIUS) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    ctx.stroke();

    // Wooden jetty marker
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + 24 * scale, cy + 2 * scale);
    ctx.lineTo(cx + 34 * scale, cy + 2 * scale);
    ctx.stroke();

    // Kampung Paths
    ctx.strokeStyle = 'rgba(184, 139, 88, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 25 * scale);
    ctx.lineTo(cx, cy - 20 * scale);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 17 * scale, cy - 9 * scale);
    ctx.moveTo(cx, cy - 2 * scale);
    ctx.lineTo(cx - 17 * scale, cy - 10 * scale);
    ctx.stroke();

    ctx.restore();

    ctx.strokeStyle = 'rgba(212, 163, 74, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.47, 0, Math.PI * 2);
    ctx.stroke();

    // Randomized Collectibles
    for (const item of COLLECTIBLE_ITEMS) {
      if (collectedIds.has(item.id)) continue;
      const pos = itemPositions[item.id] ?? item;
      const ix = cx + pos.x * scale;
      const iy = cy + pos.z * scale;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(ix, iy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4 Checkpoints
    for (const st of STATIONS) {
      const sx = cx + st.x * scale;
      const sy = cy + st.z * scale;
      const done = completedStations.has(st.id);
      ctx.fillStyle = done ? '#22c55e' : st.accentHex;
      ctx.fillRect(sx - 3.5, sy - 3.5, 7, 7);
    }

    // Remote Multiplayer Players (Gold = Guru Host, Sky = Student)
    for (const rp of remotePlayers) {
      const rx = cx + rp.x * scale;
      const ry = cy + rp.z * scale;
      ctx.fillStyle = rp.isHost ? '#facc15' : '#38bdf8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(rx, ry, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Local Player Arrow
    const px = cx + playerX * scale;
    const py = cy + playerZ * scale;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-playerYaw);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 4.5);
    ctx.lineTo(-4.5, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [
    playerX,
    playerZ,
    playerYaw,
    collectedIds,
    completedStations,
    itemPositions,
    remotePlayers,
  ]);

  const villagerBubbles = bubbles.filter((b) => !b.isRemotePlayer);
  const remotePlayerTags = bubbles.filter((b) => b.isRemotePlayer);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5 pt-[max(0.6rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]">
      {/* RANDOM VILLAGER INTERACTION SPEECH BUBBLES */}
      {villagerBubbles.map((b) => (
        <div
          key={b.id}
          data-testid="villager-bubble"
          className="fixed z-0 pointer-events-none -translate-x-1/2 -translate-y-full max-w-[190px] sm:max-w-[220px]"
          style={{ left: `${b.screenX}%`, top: `${b.screenY}%` }}
        >
          <div
            className={`rounded-lg border px-2.5 py-1.5 shadow-lg ${
              b.isGreeting ? 'border-amber-300' : 'border-amber-300/55'
            }`}
            style={{ backgroundColor: 'rgba(17, 31, 22, 0.93)' }}
          >
            <div className="text-[10px] font-bold text-amber-300 leading-tight">
              {b.speaker}
            </div>
            <p className="text-[11px] text-emerald-50 leading-snug mt-0.5">
              &ldquo;{b.text}&rdquo;
            </p>
          </div>
        </div>
      ))}

      {/* REMOTE MULTIPLAYER FLOATING NAMETAGS */}
      {remotePlayerTags.map((rp) => (
        <div
          key={rp.id}
          data-testid="remote-player-tag"
          className="fixed z-0 pointer-events-none -translate-x-1/2 -translate-y-full"
          style={{ left: `${rp.screenX}%`, top: `${rp.screenY}%` }}
        >
          <div
            className={`rounded-md border px-2.5 py-0.5 shadow-lg text-xs font-bold whitespace-nowrap flex items-center gap-1.5 ${
              rp.isHost
                ? 'border-amber-300 text-amber-100'
                : 'border-sky-300/85 text-sky-50'
            }`}
            style={{
              backgroundColor: rp.isHost
                ? 'rgba(42, 26, 8, 0.92)'
                : 'rgba(11, 29, 44, 0.92)',
              textShadow: '0 1px 2px rgba(0, 0, 0, 0.85)',
            }}
          >
            {rp.isHost && (
              <span className="px-1 py-0.2 rounded bg-amber-400/25 text-[10px] text-amber-300 font-extrabold uppercase tracking-wide">
                Guru
              </span>
            )}
            <span>{rp.speaker}</span>
          </div>
        </div>
      ))}

      {/* TOP BAR CORNERS */}
      <div className="relative z-10 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 sm:gap-x-3 gap-y-1.5">
        {/* Top-Left: Mission, Player Name, Lives + 3m Timer, Tempoh Masa & Waktu */}
        <div
          className="col-start-1 row-start-1 sm:row-span-2 pointer-events-auto rounded-lg px-2.5 py-2 sm:px-3.5 sm:py-2.5 border border-amber-400/35 min-w-[160px] max-w-md overflow-hidden"
          style={{ backgroundColor: 'rgba(17, 31, 22, 0.92)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-amber-300 font-semibold min-w-0">
              <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{mission.title}</span>
            </div>

            {/* Pagi / Siang / Malam Badge */}
            <div
              data-testid="hud-time-of-day"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-900/80 border border-amber-400/35 text-[10px] font-bold text-amber-200 shrink-0"
            >
              {timeOfDay === 'Pagi' && <Sunrise className="w-3 h-3 text-amber-300" aria-hidden="true" />}
              {timeOfDay === 'Siang' && <Sun className="w-3 h-3 text-yellow-300" aria-hidden="true" />}
              {timeOfDay === 'Malam' && <Moon className="w-3 h-3 text-sky-300" aria-hidden="true" />}
              <span>{timeOfDay}</span>
            </div>
          </div>

          <p className="text-[11px] sm:text-xs text-emerald-100/85 mt-0.5 line-clamp-1">
            {mission.detail}
          </p>

          {insideBuildingName && (
            <div
              data-testid="hud-inside-building"
              className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-300/45 text-[10px] font-semibold text-amber-200"
            >
              <DoorOpen className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="truncate">Di dalam: {insideBuildingName}</span>
            </div>
          )}

          {activeBoat && (
            <div
              data-testid="hud-active-boat"
              className="mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-sky-500/20 border border-sky-300/50 text-[10px] font-semibold text-sky-100"
            >
              <Anchor className="w-3 h-3 shrink-0 text-sky-300" aria-hidden="true" />
              <span className="truncate">
                Di atas {activeBoat.label} · W/S Maju/Undur · A/D Belok · [E] Turun
              </span>
            </div>
          )}

          {/* Player Metrics Row */}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs text-amber-100 font-mono-num">
            <span className="font-bold text-amber-200 truncate max-w-[110px]" data-testid="hud-player-name">
              {playerName || (isHost ? 'Guru (Hos)' : 'Pemain')}
            </span>
            {isHost && (
              <span className="px-1.5 py-0.2 rounded bg-amber-500/25 border border-amber-400/50 text-[9px] font-extrabold uppercase text-amber-200">
                GURU
              </span>
            )}
            <span aria-hidden="true" className="text-amber-400/45">·</span>

            {/* Nyawa Hearts */}
            <span
              data-testid="hud-lives"
              className="inline-flex items-center gap-0.5"
              aria-label={`Nyawa ${lives} daripada ${MAX_LIVES}`}
            >
              {Array.from({ length: MAX_LIVES }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`w-3.5 h-3.5 ${
                    idx < lives ? 'text-rose-400 fill-rose-500' : 'text-emerald-700'
                  }`}
                  aria-hidden="true"
                />
              ))}
            </span>
            {restoreFormatted && (
              <span
                data-testid="hud-life-restore-timer"
                className="text-[10px] text-rose-200 font-semibold"
              >
                (+1 dlm {restoreFormatted})
              </span>
            )}

            <span aria-hidden="true" className="text-amber-400/45">·</span>
            <span>Objek {collectedIds.size}/4</span>
            <span aria-hidden="true" className="text-amber-400/45">·</span>
            <span>CP {completedStations.size}/4</span>
            <span aria-hidden="true" className="text-amber-400/45">·</span>
            <span>Skor {Math.round(score)}</span>
            <span aria-hidden="true" className="text-amber-400/45">·</span>
            <span
              data-testid="hud-elapsed-time"
              className="inline-flex items-center gap-1 text-emerald-200"
            >
              <Clock className="w-3 h-3" aria-hidden="true" />
              <span>{timeFormatted}</span>
            </span>
            {roomCode && (
              <>
                <span aria-hidden="true" className="text-amber-400/45">·</span>
                <span data-testid="hud-room-badge" className="text-sky-300 font-bold">
                  {isHost
                    ? `Guru (Hos) · Bilik ${roomCode} (${leaderboardEntries.length})`
                    : `Bilik ${roomCode} (${leaderboardEntries.length})`}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Top-Right: Utility Icon Buttons + Camera/Zoom Row + Minimap */}
        <div className="col-start-2 row-start-1 flex flex-col items-end gap-1.5 shrink-0">
          <div className="pointer-events-auto flex flex-wrap justify-end items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="toggle-leaderboard-btn"
              aria-label={leaderboardOpen ? 'Tutup Papan Skor' : 'Buka Papan Skor Langsung'}
              aria-expanded={leaderboardOpen}
              title="Papan Skor Langsung"
              onClick={(e) => {
                e.currentTarget.blur();
                setLeaderboardOpen((prev) => !prev);
              }}
              className={`h-8 sm:h-10 px-2 sm:px-2.5 rounded-lg border flex items-center gap-1 text-[11px] font-bold transition-colors cursor-pointer ${
                leaderboardOpen
                  ? 'border-amber-300 bg-amber-500 text-emerald-950'
                  : 'border-amber-400/45 text-amber-200 hover:text-amber-100'
              }`}
              style={leaderboardOpen ? undefined : { backgroundColor: 'rgba(17, 31, 22, 0.92)' }}
            >
              <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Papan Skor</span>
              <span className="font-mono-num">({leaderboardEntries.length})</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={overviewMode ? 'Kembali Kamera Pemain' : 'Papar Peta 3D Penuh'}
              title="Peta 3D Penuh (Z)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleOverview();
              }}
              className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                overviewMode
                  ? 'border-amber-300 bg-amber-500 text-emerald-950'
                  : 'border-amber-400/55 text-amber-300 hover:text-amber-200'
              }`}
              style={overviewMode ? undefined : { backgroundColor: 'rgba(17, 31, 22, 0.92)' }}
            >
              <MapIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
            </button>

            {(!roomCode || isHost) && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Buka Panel Audio Guru"
                title="Audio Guru"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenTeacherAudio();
                }}
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg border border-amber-400/35 flex items-center justify-center text-amber-100 hover:text-amber-300 transition-colors cursor-pointer"
                style={{ backgroundColor: 'rgba(17, 31, 22, 0.9)' }}
              >
                <Music2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              aria-label="Buka Nota Tarannum Nahawand"
              title="Nota Nahawand (N)"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenNota();
              }}
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg border border-amber-400/35 flex items-center justify-center text-amber-100 hover:text-amber-300 transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(17, 31, 22, 0.9)' }}
            >
              <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Aktifkan Bunyi' : 'Senyapkan Bunyi'}
              title="Bunyi (M)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg border border-amber-400/35 flex items-center justify-center text-amber-100 hover:text-amber-300 transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(17, 31, 22, 0.9)' }}
            >
              {muted ? (
                <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-300" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Jeda Permainan"
              title="Jeda (Esc)"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg border border-amber-400/35 flex items-center justify-center text-amber-100 hover:text-amber-300 transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(17, 31, 22, 0.9)' }}
            >
              <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Camera View Toggle (Isometric <-> Third-Person) + Zoom +/- */}
          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="toggle-camera-btn"
              aria-label={
                cameraMode === 'third_person'
                  ? 'Tukar ke Kamera Isometrik'
                  : 'Tukar ke Kamera Orang Ketiga'
              }
              title="Tukar Kamera: Isometrik / Orang Ketiga (V)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleCameraMode();
              }}
              className={`h-8 sm:h-9 px-2.5 rounded-lg border flex items-center gap-1.5 text-[11px] sm:text-xs font-bold transition-colors cursor-pointer ${
                cameraMode === 'third_person'
                  ? 'border-amber-300 bg-amber-500 text-emerald-950'
                  : 'border-amber-400/45 text-amber-100 hover:text-amber-300'
              }`}
              style={
                cameraMode === 'third_person'
                  ? undefined
                  : { backgroundColor: 'rgba(17, 31, 22, 0.9)' }
              }
            >
              {cameraMode === 'third_person' ? (
                <>
                  <Video className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>3P</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Isometrik</span>
                </>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="zoom-in-btn"
              aria-label="Zum Masuk"
              title="Zum Masuk (+)"
              onClick={(e) => {
                e.currentTarget.blur();
                onZoomIn();
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-amber-400/35 flex items-center justify-center text-amber-100 hover:text-amber-300 transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(17, 31, 22, 0.9)' }}
            >
              <ZoomIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="zoom-out-btn"
              aria-label="Zum Keluar"
              title="Zum Keluar (-)"
              onClick={(e) => {
                e.currentTarget.blur();
                onZoomOut();
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-amber-400/35 flex items-center justify-center text-amber-100 hover:text-amber-300 transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(17, 31, 22, 0.9)' }}
            >
              <ZoomOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="pointer-events-none hidden sm:block">
            <canvas
              ref={minimapRef}
              width={108}
              height={108}
              aria-label="Peta Mini Kampung & Bandar"
              className="block"
            />
          </div>
        </div>

        {/* Live Leaderboard: single instance flowing below top HUD on mobile, below minimap on sm+ */}
        {leaderboardOpen && (
          <div className="col-span-2 sm:col-span-1 sm:col-start-2 row-start-2 flex justify-end pointer-events-none">
            <LeaderboardPanel
              entries={leaderboardEntries}
              roomCode={roomCode}
              onClose={() => setLeaderboardOpen(false)}
            />
          </div>
        )}
      </div>

      {/* Overview helper prompt */}
      {overviewMode && !toastMessage && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div
            className="px-4 py-1.5 rounded-lg border border-amber-400/60 text-amber-200 text-xs font-semibold shadow-lg"
            style={{ backgroundColor: 'rgba(17, 31, 22, 0.94)' }}
          >
            Peta 3D Penuh · Sentuh mana-mana tanah atau Checkpoint untuk terus berjalan ke sana
          </div>
        </div>
      )}

      {/* Transient Pickup / Notification Toast */}
      {toastMessage && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div
            data-testid="hud-toast"
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-amber-400/60 text-amber-100 text-xs sm:text-sm font-semibold shadow-lg"
            style={{ backgroundColor: 'rgba(17, 31, 22, 0.94)' }}
          >
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* BOTTOM BAR: Nearby Station / Boat / Villager / Door Prompt + Smartboard Touch Controls + 4 Checkpoints Dock */}
      <div className="relative z-10 flex flex-col gap-2">
        {(nearbyStation || nearbyVillager || nearbyDoor || nearbyBoat || activeBoat) && (
          <div className="self-center pointer-events-auto flex flex-wrap items-center justify-center gap-2">
            {nearbyStation && nearbyUnlock && (
              nearbyUnlock.unlocked ? (
                <button
                  type="button"
                  data-testid="enter-station-btn"
                  onClick={() => onInteractStation(nearbyStation.id)}
                  className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-emerald-950 font-bold text-sm shadow-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  {completedStations.has(nearbyStation.id)
                    ? `Ulang Kaji ${nearbyStation.locationName} [E]`
                    : `Masuk ${nearbyStation.locationName} [E]`}
                </button>
              ) : (
                <div
                  className="px-4 py-2 rounded-lg border border-amber-400/50 text-amber-100 text-xs sm:text-sm font-medium text-center"
                  style={{ backgroundColor: 'rgba(20, 34, 24, 0.92)' }}
                >
                  {nearbyUnlock.reason}
                </div>
              )
            )}

            {(activeBoat || nearbyBoat) && (
              <button
                type="button"
                data-testid="boat-interact-btn"
                onClick={() => onToggleBoat(activeBoat ? activeBoat.id : nearbyBoat?.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg font-bold text-xs sm:text-sm shadow-lg transition-colors cursor-pointer whitespace-nowrap border ${
                  activeBoat
                    ? 'bg-amber-500 hover:bg-amber-400 text-emerald-950 border-amber-200'
                    : 'bg-sky-600 hover:bg-sky-500 text-white border-sky-300/80'
                }`}
              >
                <Anchor className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {activeBoat
                    ? `Turun ${activeBoat.label} [E]`
                    : `Naik ${nearbyBoat!.label} [E]`}
                </span>
              </button>
            )}

            {nearbyDoor && (
              <button
                type="button"
                data-testid="toggle-door-btn"
                onClick={() => onToggleDoor(nearbyDoor.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-amber-300/80 text-amber-100 hover:text-amber-300 font-semibold text-xs sm:text-sm shadow-lg transition-colors cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: 'rgba(17, 31, 22, 0.94)' }}
              >
                <DoorOpen className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                <span>
                  {nearbyDoor.isOpen ? `Tutup ${nearbyDoor.label} [G]` : `Buka ${nearbyDoor.label} [G]`}
                </span>
              </button>
            )}

            {nearbyVillager && (
              <button
                type="button"
                data-testid="greet-villager-btn"
                onClick={() => onGreetVillager(nearbyVillager.id)}
                className="px-4 py-2 rounded-lg border border-amber-300/75 text-amber-100 hover:text-amber-300 font-semibold text-xs sm:text-sm shadow-lg transition-colors cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: 'rgba(17, 31, 22, 0.93)' }}
              >
                Sapa {nearbyVillager.name} [F]
              </button>
            )}
          </div>
        )}

        <div className="flex items-end justify-between gap-3">
          {/* Bottom-Left: Circular Semi-Transparent Virtual Analog Joystick (360°) */}
          <div className="pointer-events-auto shrink-0">
            <VirtualJoystick onChange={onTouchMove} />
          </div>

          {/* Desktop & Tablet Collapsible 4-Checkpoint Dock (Centered cleanly clear of RUN & JUMP) */}
          <div className="hidden sm:flex flex-1 flex-col items-center pointer-events-none min-w-0">
            <div className="pointer-events-auto flex flex-col items-center">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setDockExpanded((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-t-md border border-b-0 border-amber-400/30 text-[11px] font-medium text-amber-200/90 hover:text-amber-100 cursor-pointer"
                style={{ backgroundColor: 'rgba(17, 31, 22, 0.9)' }}
              >
                {dockExpanded ? (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Sembunyi Checkpoint</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Papar 4 Checkpoint</span>
                  </>
                )}
              </button>

              {dockExpanded && (
                <div
                  className="rounded-lg border border-amber-400/35 px-3 py-2 flex items-center gap-2 text-xs shadow-xl flex-wrap justify-center"
                  style={{ backgroundColor: 'rgba(17, 31, 22, 0.92)' }}
                >
                  <div className="flex items-center gap-1.5 flex-wrap justify-center">
                    {STATIONS.map((st) => {
                      const done = completedStations.has(st.id);
                      const unlocked = getStationUnlockStatus(
                        st.id,
                        collectedIds,
                        completedStations,
                      ).unlocked;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onQuickTravel(st.x, st.z + 2.5);
                          }}
                          title={`Teroka ke ${st.name}`}
                          className={`px-2.5 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            done
                              ? 'bg-emerald-700/80 text-emerald-100 border border-emerald-400/40'
                              : unlocked
                              ? 'bg-amber-500/20 text-amber-200 border border-amber-400/60 hover:bg-amber-500/35'
                              : 'bg-emerald-950/80 text-emerald-200/75 border border-emerald-700/50 hover:text-amber-200'
                          }`}
                        >
                          {st.locationName}
                          {done ? ' ✓' : ''}
                        </button>
                      );
                    })}
                  </div>

                  <div className="h-5 w-px bg-amber-400/25" aria-hidden="true" />

                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleOverview();
                    }}
                    className={`font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      overviewMode ? 'text-amber-300' : 'text-emerald-200 hover:text-amber-200'
                    }`}
                  >
                    {overviewMode ? 'Fokus Watak' : 'Peta 3D'}
                  </button>

                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="desktop-sasaran-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onQuickTravel(mission.targetX, mission.targetZ + 1.2);
                    }}
                    className="text-amber-300 hover:text-amber-200 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Pandu ke Sasaran →
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Bottom-Right: Mobile Quick Travel + Separate Circular RUN & JUMP Buttons */}
          <div className="pointer-events-auto shrink-0 flex flex-col items-end gap-2">
            <div className="flex sm:hidden items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleOverview}
                className={`px-2.5 py-1 rounded-lg border font-semibold text-[11px] ${
                  overviewMode
                    ? 'border-amber-300 bg-amber-500 text-emerald-950'
                    : 'border-amber-400/50 text-amber-300'
                }`}
                style={overviewMode ? undefined : { backgroundColor: 'rgba(17, 31, 22, 0.85)' }}
              >
                {overviewMode ? 'Fokus Watak' : 'Peta 3D'}
              </button>
              <button
                type="button"
                data-testid="mobile-sasaran-btn"
                onClick={() => onQuickTravel(mission.targetX, mission.targetZ + 1.2)}
                className="px-2.5 py-1 rounded-lg border border-amber-400/45 text-amber-200 font-semibold text-[11px] active:bg-amber-500 active:text-emerald-950"
                style={{ backgroundColor: 'rgba(17, 31, 22, 0.85)' }}
              >
                Sasaran →
              </button>
            </div>

            <div className="flex items-end gap-3">
              {/* Circular Semi-Transparent RUN Button */}
              <button
                type="button"
                tabIndex={-1}
                aria-label="Lari Pantas"
                aria-pressed={runPressed}
                data-testid="action-run-btn"
                title="Lari (Shift)"
                onPointerDown={handleRunDown}
                onPointerUp={handleRunEnd}
                onPointerCancel={handleRunEnd}
                onLostPointerCapture={handleRunEnd}
                onContextMenu={(e) => e.preventDefault()}
                className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 flex flex-col items-center justify-center gap-0.5 shadow-xl select-none cursor-pointer transition-all ${
                  runPressed
                    ? 'border-amber-200 bg-amber-400/90 text-emerald-950 scale-95'
                    : 'border-amber-300/50 text-amber-100 hover:border-amber-300/80'
                }`}
                style={{
                  backgroundColor: runPressed ? undefined : 'rgba(17, 31, 22, 0.48)',
                  touchAction: 'none',
                  WebkitUserSelect: 'none',
                  WebkitTouchCallout: 'none',
                }}
              >
                <Zap className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                <span className="text-[10px] sm:text-[11px] font-extrabold tracking-wider leading-none">
                  RUN
                </span>
              </button>

              {/* Circular Semi-Transparent JUMP Button */}
              <button
                type="button"
                tabIndex={-1}
                aria-label="Lompat"
                data-testid="action-jump-btn"
                title="Lompat (Space)"
                onPointerDown={handleJumpDown}
                onPointerUp={handleJumpEnd}
                onPointerCancel={handleJumpEnd}
                onLostPointerCapture={handleJumpEnd}
                onClick={() => {
                  if (performance.now() - lastJumpPointerMsRef.current > 180) {
                    onJump();
                  }
                }}
                onContextMenu={(e) => e.preventDefault()}
                className={`w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-full border-2 flex flex-col items-center justify-center gap-0.5 shadow-xl select-none cursor-pointer transition-all ${
                  jumpPressed
                    ? 'border-amber-100 bg-amber-400/90 text-emerald-950 scale-95'
                    : 'border-amber-300/60 text-amber-50 hover:border-amber-300'
                }`}
                style={{
                  backgroundColor: jumpPressed ? undefined : 'rgba(17, 31, 22, 0.52)',
                  touchAction: 'none',
                  WebkitUserSelect: 'none',
                  WebkitTouchCallout: 'none',
                }}
              >
                <JumpArrowIcon className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
                <span className="text-[10px] sm:text-[11px] font-extrabold tracking-wider leading-none">
                  JUMP
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
