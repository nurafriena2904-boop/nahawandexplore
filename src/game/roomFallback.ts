import type { RoomAudioMeta } from '../audio/teacherAudioStore';
import type { HostRosterPlayer } from '../components/HostLobbyModal';

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LOCAL_ROOM_STORAGE_PREFIX = 'nahawand_local_room_v1_';

export interface LocalRoomRecord {
  code: string;
  hostSecret: string;
  status: 'lobby' | 'playing';
  audioMeta: Record<string, RoomAudioMeta>;
  players: HostRosterPlayer[];
  updatedAt: number;
}

export interface CreatedRoomResult {
  code: string;
  hostSecret: string;
  status: 'lobby' | 'playing';
  isLocal: boolean;
}

export type JoinRoomResult =
  | {
      mode: 'remote';
      code: string;
      status: 'lobby' | 'playing';
      audioMeta: Record<string, RoomAudioMeta>;
    }
  | {
      mode: 'local';
      code: string;
      status: 'lobby' | 'playing';
      audioMeta: Record<string, RoomAudioMeta>;
    }
  | {
      mode: 'not_found';
      message: string;
    };

export function generateLocalRoomCode(rng: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    const idx = Math.floor(rng() * ROOM_CHARS.length) % ROOM_CHARS.length;
    code += ROOM_CHARS[idx];
  }
  return code;
}

export function generateLocalHostSecret(rng: () => number = Math.random): string {
  const partA = Math.floor(rng() * 0xffffffff)
    .toString(16)
    .padStart(8, '0');
  const partB = Math.floor(rng() * 0xffffffff)
    .toString(16)
    .padStart(8, '0');
  return `local_${partA}${partB}`;
}

export function createLocalHostRoom(rng: () => number = Math.random): CreatedRoomResult {
  return {
    code: generateLocalRoomCode(rng),
    hostSecret: generateLocalHostSecret(rng),
    status: 'lobby',
    isLocal: true,
  };
}

function isJsonResponse(res: Response): boolean {
  const ct = res.headers?.get?.('content-type') || '';
  return ct.toLowerCase().includes('application/json');
}

export function saveLocalRoomState(record: LocalRoomRecord): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      `${LOCAL_ROOM_STORAGE_PREFIX}${record.code.toUpperCase()}`,
      JSON.stringify(record),
    );
  } catch {
    // ignore storage quota/privacy errors
  }
}

export function loadLocalRoomState(code: string): LocalRoomRecord | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  const clean = code.trim().toUpperCase();
  if (!clean) return null;
  try {
    const raw = window.localStorage.getItem(`${LOCAL_ROOM_STORAGE_PREFIX}${clean}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalRoomRecord>;
    if (!parsed || typeof parsed.code !== 'string') return null;
    return {
      code: parsed.code,
      hostSecret: typeof parsed.hostSecret === 'string' ? parsed.hostSecret : '',
      status: parsed.status === 'playing' ? 'playing' : 'lobby',
      audioMeta: parsed.audioMeta ?? {},
      players: Array.isArray(parsed.players) ? parsed.players : [],
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export async function createRoomWithFallback(
  fetcher: typeof fetch = fetch,
  rng: () => number = Math.random,
): Promise<CreatedRoomResult> {
  try {
    const res = await fetcher('/api/rooms', { method: 'POST' });
    if (res.ok && isJsonResponse(res)) {
      const data = (await res.json()) as {
        code?: unknown;
        hostSecret?: unknown;
        status?: unknown;
      };
      if (
        typeof data?.code === 'string' &&
        data.code.trim().length > 0 &&
        typeof data?.hostSecret === 'string' &&
        data.hostSecret.trim().length > 0
      ) {
        return {
          code: data.code.trim().toUpperCase(),
          hostSecret: data.hostSecret,
          status: data.status === 'playing' ? 'playing' : 'lobby',
          isLocal: false,
        };
      }
    }
  } catch {
    // Fall through to local room creation (e.g., Cloudflare Workers 405/offline)
  }

  const localRoom = createLocalHostRoom(rng);
  saveLocalRoomState({
    code: localRoom.code,
    hostSecret: localRoom.hostSecret,
    status: localRoom.status,
    audioMeta: {},
    players: [],
    updatedAt: Date.now(),
  });
  return localRoom;
}

export async function joinRoomWithFallback(
  code: string,
  fetcher: typeof fetch = fetch,
): Promise<JoinRoomResult> {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) {
    return {
      mode: 'not_found',
      message: 'Sila masukkan kod bilik yang sah.',
    };
  }

  try {
    const res = await fetcher(`/api/rooms/${encodeURIComponent(cleanCode)}`);
    if (res.ok && isJsonResponse(res)) {
      const info = (await res.json()) as {
        code?: unknown;
        status?: unknown;
        audioMeta?: Record<string, RoomAudioMeta>;
      };
      if (typeof info?.code === 'string' && info.code.trim().length > 0) {
        return {
          mode: 'remote',
          code: info.code.trim().toUpperCase(),
          status: info.status === 'playing' ? 'playing' : 'lobby',
          audioMeta: info.audioMeta ?? {},
        };
      }
    } else if (res.status === 404 && isJsonResponse(res)) {
      // Genuine backend 404 JSON response -> room does not exist on server
      const localExisting = loadLocalRoomState(cleanCode);
      if (localExisting) {
        return {
          mode: 'local',
          code: localExisting.code,
          status: localExisting.status,
          audioMeta: localExisting.audioMeta,
        };
      }
      return {
        mode: 'not_found',
        message: 'Kod bilik tidak dijumpai. Sila semak semula dengan guru anda.',
      };
    }
  } catch {
    // Network error or static hosting -> fall through to local room support
  }

  // Static hosting (e.g. Cloudflare Workers 405/HTML fallback) or offline local room
  const localRecord = loadLocalRoomState(cleanCode);
  return {
    mode: 'local',
    code: cleanCode,
    status: localRecord?.status ?? 'playing',
    audioMeta: localRecord?.audioMeta ?? {},
  };
}
