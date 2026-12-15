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

export function cleanRoomCodeInput(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  // Support pasting full invite URL (e.g. https://.../?room=A7K9P) from WhatsApp/Safari
  const match = /[?&]room=([A-Za-z0-9_-]*)/i.exec(trimmed);
  if (match) {
    return match[1].toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return '';
  }
  return trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function isValidRoomCodeFormat(code: string): boolean {
  return /^[A-Z0-9]{4,8}$/.test(code);
}

export interface JoinRoomOptions {
  /**
   * When true (default), valid room codes (4-8 alphanumeric chars) that return 404 from one
   * server instance (e.g., iPhone opening Shared App URL while Guru is on Dev URL, Cloudflare,
   * or after a server restart) automatically join via the cross-device cloud relay instead of blocking.
   */
  allowCrossDeviceFallback?: boolean;
}

export async function createRoomWithFallback(
  fetcher: typeof fetch = fetch,
  rng: () => number = Math.random,
): Promise<CreatedRoomResult> {
  try {
    const res = await fetcher('/api/rooms', {
      method: 'POST',
      cache: 'no-store',
    });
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
          code: cleanRoomCodeInput(data.code),
          hostSecret: data.hostSecret,
          status: data.status === 'playing' ? 'playing' : 'lobby',
          isLocal: false,
        };
      }
    }
  } catch {
    // Fall through to local/cloud-relay room creation (e.g., Cloudflare Workers 405/offline)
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
  options: JoinRoomOptions = {},
): Promise<JoinRoomResult> {
  const cleanCode = cleanRoomCodeInput(code);
  if (!isValidRoomCodeFormat(cleanCode)) {
    return {
      mode: 'not_found',
      message: 'Sila masukkan kod bilik yang sah (4–8 huruf atau angka).',
    };
  }

  const allowCrossDeviceFallback = options.allowCrossDeviceFallback ?? true;

  try {
    const res = await fetcher(`/api/rooms/${encodeURIComponent(cleanCode)}`, {
      cache: 'no-store',
    });
    if (res.ok && isJsonResponse(res)) {
      const info = (await res.json()) as {
        code?: unknown;
        status?: unknown;
        audioMeta?: Record<string, RoomAudioMeta>;
      };
      if (typeof info?.code === 'string' && info.code.trim().length > 0) {
        return {
          mode: 'remote',
          code: cleanRoomCodeInput(info.code),
          status: info.status === 'playing' ? 'playing' : 'lobby',
          audioMeta: info.audioMeta ?? {},
        };
      }
    } else if (res.status === 404 && isJsonResponse(res)) {
      const localExisting = loadLocalRoomState(cleanCode);
      if (localExisting) {
        return {
          mode: 'local',
          code: localExisting.code,
          status: localExisting.status,
          audioMeta: localExisting.audioMeta,
        };
      }
      if (!allowCrossDeviceFallback) {
        return {
          mode: 'not_found',
          message: 'Kod bilik tidak dijumpai. Sila semak semula dengan guru anda.',
        };
      }
      // Cross-device cloud relay fallback: room may exist on another server instance (ais-dev vs ais-pre),
      // Cloudflare fallback, or prior container memory before restart. Connect directly via MQTT relay!
      return {
        mode: 'local',
        code: cleanCode,
        status: 'playing',
        audioMeta: {},
      };
    }
  } catch {
    // Network error or static hosting -> fall through to local/cloud-relay room support
  }

  // Static hosting (e.g. Cloudflare Workers 405/HTML fallback) or cross-device relay room
  const localRecord = loadLocalRoomState(cleanCode);
  return {
    mode: 'local',
    code: cleanCode,
    status: localRecord?.status ?? 'playing',
    audioMeta: localRecord?.audioMeta ?? {},
  };
}
