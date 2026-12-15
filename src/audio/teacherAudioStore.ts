import type { TeacherAudioSlotId } from '../game/nahawandData';

export interface StoredTeacherAudio {
  slotId: TeacherAudioSlotId;
  fileName: string;
  mimeType: string;
  size: number;
  blob: Blob;
  updatedAt: number;
}

export interface TeacherAudioMeta {
  slotId: TeacherAudioSlotId;
  fileName: string;
  size: number;
  updatedAt: number;
}

export interface RoomAudioMeta {
  slotId: string;
  fileName: string;
  updatedAt: number;
}

const DB_NAME = 'nahawand_explorace_db';
const STORE_NAME = 'teacher_audios';
const DB_VERSION = 1;

const memoryFallback = new Map<TeacherAudioSlotId, StoredTeacherAudio>();
const urlCache = new Map<TeacherAudioSlotId, string>();
const roomAudioUrlCache = new Map<string, { updatedAt: number; dataUrl: string }>();

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'slotId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca fail audio.'));
    reader.readAsDataURL(file);
  });
}

export async function saveTeacherAudio(
  slotId: TeacherAudioSlotId,
  file: File,
): Promise<TeacherAudioMeta> {
  const record: StoredTeacherAudio = {
    slotId,
    fileName: file.name,
    mimeType: file.type || 'audio/mpeg',
    size: file.size,
    blob: file,
    updatedAt: Date.now(),
  };

  const oldUrl = urlCache.get(slotId);
  if (oldUrl) {
    URL.revokeObjectURL(oldUrl);
    urlCache.delete(slotId);
  }
  memoryFallback.set(slotId, record);

  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  }

  return {
    slotId: record.slotId,
    fileName: record.fileName,
    size: record.size,
    updatedAt: record.updatedAt,
  };
}

export async function deleteTeacherAudio(slotId: TeacherAudioSlotId): Promise<void> {
  const oldUrl = urlCache.get(slotId);
  if (oldUrl) {
    URL.revokeObjectURL(oldUrl);
    urlCache.delete(slotId);
  }
  memoryFallback.delete(slotId);

  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(slotId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  }
}

export async function getTeacherAudioRecord(
  slotId: TeacherAudioSlotId,
): Promise<StoredTeacherAudio | null> {
  const mem = memoryFallback.get(slotId);
  if (mem) return mem;

  const db = await openDb();
  if (!db) return null;

  const record = await new Promise<StoredTeacherAudio | null>((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(slotId);
    req.onsuccess = () => resolve((req.result as StoredTeacherAudio | undefined) ?? null);
    req.onerror = () => resolve(null);
  });
  db.close();

  if (record) {
    memoryFallback.set(slotId, record);
  }
  return record;
}

export async function getTeacherAudioUrl(
  slotId: TeacherAudioSlotId,
): Promise<string | null> {
  const cached = urlCache.get(slotId);
  if (cached) return cached;

  const rec = await getTeacherAudioRecord(slotId);
  if (!rec) return null;

  const url = URL.createObjectURL(rec.blob);
  urlCache.set(slotId, url);
  return url;
}

export async function listTeacherAudioMeta(): Promise<
  Partial<Record<TeacherAudioSlotId, TeacherAudioMeta>>
> {
  const result: Partial<Record<TeacherAudioSlotId, TeacherAudioMeta>> = {};
  memoryFallback.forEach((rec, key) => {
    result[key] = {
      slotId: rec.slotId,
      fileName: rec.fileName,
      size: rec.size,
      updatedAt: rec.updatedAt,
    };
  });

  const db = await openDb();
  if (!db) return result;

  const all = await new Promise<StoredTeacherAudio[]>((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as StoredTeacherAudio[]) ?? []);
    req.onerror = () => resolve([]);
  });
  db.close();

  for (const rec of all) {
    memoryFallback.set(rec.slotId, rec);
    result[rec.slotId] = {
      slotId: rec.slotId,
      fileName: rec.fileName,
      size: rec.size,
      updatedAt: rec.updatedAt,
    };
  }

  return result;
}

export async function uploadTeacherAudioToRoom(
  roomCode: string,
  hostSecret: string,
  slotId: TeacherAudioSlotId,
  file: File,
): Promise<Record<string, RoomAudioMeta>> {
  const dataUrl = await fileToDataUrl(file);
  const res = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/audio/${encodeURIComponent(slotId)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      hostSecret,
      fileName: file.name,
      mimeType: file.type || 'audio/mpeg',
      dataUrl,
    }),
  });
  if (!res.ok) {
    throw new Error('Gagal memuat naik audio ke bilik guru.');
  }
  const json = (await res.json()) as { audioMeta?: Record<string, RoomAudioMeta> };
  roomAudioUrlCache.set(`${roomCode}:${slotId}`, {
    updatedAt: Date.now(),
    dataUrl,
  });
  return json.audioMeta ?? {};
}

export async function deleteTeacherAudioFromRoom(
  roomCode: string,
  hostSecret: string,
  slotId: TeacherAudioSlotId,
): Promise<Record<string, RoomAudioMeta>> {
  const res = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/audio/${encodeURIComponent(slotId)}`, {
    method: 'DELETE',
    headers: { 'x-host-secret': hostSecret },
  });
  if (!res.ok) {
    throw new Error('Gagal memadam audio bilik guru.');
  }
  roomAudioUrlCache.delete(`${roomCode}:${slotId}`);
  const json = (await res.json()) as { audioMeta?: Record<string, RoomAudioMeta> };
  return json.audioMeta ?? {};
}

export async function getRoomAudioUrl(
  roomCode: string,
  slotId: TeacherAudioSlotId,
): Promise<string | null> {
  const cacheKey = `${roomCode}:${slotId}`;
  try {
    const res = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/audio/${encodeURIComponent(slotId)}`);
    if (!res.ok) return null;
    const entry = (await res.json()) as { dataUrl?: string; updatedAt?: number };
    if (entry?.dataUrl) {
      roomAudioUrlCache.set(cacheKey, {
        updatedAt: entry.updatedAt ?? Date.now(),
        dataUrl: entry.dataUrl,
      });
      return entry.dataUrl;
    }
    return null;
  } catch {
    return roomAudioUrlCache.get(cacheKey)?.dataUrl ?? null;
  }
}
