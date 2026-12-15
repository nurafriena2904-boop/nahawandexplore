import express from 'express';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { WebSocketServer, type WebSocket } from 'ws';

interface RoomBoatState {
  id: string;
  x: number;
  z: number;
  yaw: number;
  moving: boolean;
}

interface RoomPlayer {
  id: string;
  name: string;
  gender: 'lelaki' | 'perempuan';
  outfit: string;
  isHost?: boolean;
  ready: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  moving: boolean;
  score: number;
  cpDone: number;
  lives: number;
  boatState?: RoomBoatState | null;
  connected: boolean;
}

function sanitizeBoatState(raw: unknown): RoomBoatState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || !obj.id.trim()) return null;
  return {
    id: obj.id.trim().slice(0, 24),
    x: typeof obj.x === 'number' && Number.isFinite(obj.x) ? obj.x : 31.4,
    z: typeof obj.z === 'number' && Number.isFinite(obj.z) ? obj.z : 4.9,
    yaw: typeof obj.yaw === 'number' && Number.isFinite(obj.yaw) ? obj.yaw : 0,
    moving: Boolean(obj.moving),
  };
}

interface RoomAudioEntry {
  slotId: string;
  fileName: string;
  mimeType: string;
  dataUrl: string;
  updatedAt: number;
}

interface GameRoom {
  code: string;
  hostSecret: string;
  status: 'lobby' | 'playing';
  startedAt: number | null;
  createdAt: number;
  players: Map<string, RoomPlayer>;
  audioMap: Map<string, RoomAudioEntry>;
  sockets: Set<WebSocket>;
}

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rooms = new Map<string, GameRoom>();
const ROOMS_PERSIST_PATH = '/tmp/nahawand_rooms_v1.json';
let persistTimer: NodeJS.Timeout | null = null;

interface PersistedRoomSnapshot {
  code: string;
  hostSecret: string;
  status: 'lobby' | 'playing';
  startedAt: number | null;
  createdAt: number;
  audioEntries: RoomAudioEntry[];
}

function schedulePersistRooms(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      const cutoff = Date.now() - 1000 * 60 * 60 * 12; // keep last 12 hours of rooms
      const list: PersistedRoomSnapshot[] = [];
      rooms.forEach((r) => {
        if (r.createdAt >= cutoff) {
          list.push({
            code: r.code,
            hostSecret: r.hostSecret,
            status: r.status,
            startedAt: r.startedAt,
            createdAt: r.createdAt,
            audioEntries: Array.from(r.audioMap.values()),
          });
        }
      });
      fs.writeFileSync(ROOMS_PERSIST_PATH, JSON.stringify(list), 'utf8');
    } catch {
      // ignore persistence write error in restricted environments
    }
  }, 150);
}

function restorePersistedRooms(): void {
  try {
    if (!fs.existsSync(ROOMS_PERSIST_PATH)) return;
    const raw = fs.readFileSync(ROOMS_PERSIST_PATH, 'utf8');
    const parsed = JSON.parse(raw) as PersistedRoomSnapshot[];
    if (!Array.isArray(parsed)) return;
    const cutoff = Date.now() - 1000 * 60 * 60 * 12;
    for (const item of parsed) {
      if (!item || typeof item.code !== 'string' || item.createdAt < cutoff) continue;
      const audioMap = new Map<string, RoomAudioEntry>();
      if (Array.isArray(item.audioEntries)) {
        for (const a of item.audioEntries) {
          if (a && typeof a.slotId === 'string') audioMap.set(a.slotId, a);
        }
      }
      rooms.set(item.code.toUpperCase(), {
        code: item.code.toUpperCase(),
        hostSecret: String(item.hostSecret || ''),
        status: item.status === 'playing' ? 'playing' : 'lobby',
        startedAt: typeof item.startedAt === 'number' ? item.startedAt : null,
        createdAt: item.createdAt,
        players: new Map(),
        audioMap,
        sockets: new Set(),
      });
    }
  } catch {
    // ignore corrupt/unavailable snapshot
  }
}

restorePersistedRooms();

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `NH${Date.now().toString().slice(-3)}`;
}

function serializePlayers(room: GameRoom): RoomPlayer[] {
  return Array.from(room.players.values()).filter((p) => p.connected);
}

function serializeAudioMeta(room: GameRoom) {
  const out: Record<string, { slotId: string; fileName: string; updatedAt: number }> = {};
  room.audioMap.forEach((v, k) => {
    out[k] = { slotId: v.slotId, fileName: v.fileName, updatedAt: v.updatedAt };
  });
  return out;
}

function broadcastRoom(room: GameRoom, payload: unknown, excludeSocket?: WebSocket): void {
  const raw = JSON.stringify(payload);
  for (const sock of room.sockets) {
    if (sock === excludeSocket) continue;
    if (sock.readyState === 1) {
      sock.send(raw);
    }
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '16mb' }));

  // Create teacher host room
  app.post('/api/rooms', (_req, res) => {
    const code = generateRoomCode();
    const hostSecret = crypto.randomBytes(12).toString('hex');
    const room: GameRoom = {
      code,
      hostSecret,
      status: 'lobby',
      startedAt: null,
      createdAt: Date.now(),
      players: new Map(),
      audioMap: new Map(),
      sockets: new Set(),
    };
    rooms.set(code, room);
    schedulePersistRooms();
    res.setHeader('Cache-Control', 'no-store');
    res.json({ code, hostSecret, status: room.status });
  });

  // Check room info
  app.get('/api/rooms/:code', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Kod bilik tidak dijumpai.' });
      return;
    }
    res.json({
      code: room.code,
      status: room.status,
      startedAt: room.startedAt,
      players: serializePlayers(room),
      audioMeta: serializeAudioMeta(room),
    });
  });

  // Upload teacher audio for a room slot (CP 3 / CP 4)
  app.post('/api/rooms/:code/audio/:slotId', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const slotId = String(req.params.slotId || '').trim();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Bilik tidak ditemui.' });
      return;
    }
    const body = req.body as {
      hostSecret?: string;
      fileName?: string;
      mimeType?: string;
      dataUrl?: string;
    };
    if (!body?.hostSecret || body.hostSecret !== room.hostSecret) {
      res.status(403).json({ error: 'Hanya hos guru dibenarkan memuat naik audio bilik.' });
      return;
    }
    if (!body.dataUrl || !body.fileName) {
      res.status(400).json({ error: 'Data audio tidak lengkap.' });
      return;
    }
    const entry: RoomAudioEntry = {
      slotId,
      fileName: String(body.fileName).slice(0, 120),
      mimeType: String(body.mimeType || 'audio/mpeg'),
      dataUrl: String(body.dataUrl),
      updatedAt: Date.now(),
    };
    room.audioMap.set(slotId, entry);
    schedulePersistRooms();
    broadcastRoom(room, {
      type: 'room:audio_updated',
      audioMeta: serializeAudioMeta(room),
    });
    res.json({ ok: true, audioMeta: serializeAudioMeta(room) });
  });

  // Delete teacher audio for a room slot
  app.delete('/api/rooms/:code/audio/:slotId', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const slotId = String(req.params.slotId || '').trim();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Bilik tidak ditemui.' });
      return;
    }
    const hostSecret = String(req.headers['x-host-secret'] || '');
    if (hostSecret !== room.hostSecret) {
      res.status(403).json({ error: 'Tidak dibenarkan.' });
      return;
    }
    room.audioMap.delete(slotId);
    schedulePersistRooms();
    broadcastRoom(room, {
      type: 'room:audio_updated',
      audioMeta: serializeAudioMeta(room),
    });
    res.json({ ok: true, audioMeta: serializeAudioMeta(room) });
  });

  // Fetch uploaded room audio clip
  app.get('/api/rooms/:code/audio/:slotId', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const slotId = String(req.params.slotId || '').trim();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Bilik tidak ditemui.' });
      return;
    }
    const entry = room.audioMap.get(slotId);
    if (!entry) {
      res.status(404).json({ error: 'Tiada audio dimuat naik untuk slot ini.' });
      return;
    }
    res.json(entry);
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build dist/index.html not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    let attachedRoom: GameRoom | null = null;
    let attachedPlayerId: string | null = null;
    let isHost = false;

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');
      const code = String(msg.code || '').trim().toUpperCase();

      if (type === 'host:attach') {
        const room = rooms.get(code);
        if (!room || msg.hostSecret !== room.hostSecret) {
          ws.send(JSON.stringify({ type: 'room:error', message: 'Sesi hos tidak sah.' }));
          return;
        }
        attachedRoom = room;
        isHost = true;
        room.sockets.add(ws);
        ws.send(
          JSON.stringify({
            type: 'room:state',
            code: room.code,
            status: room.status,
            startedAt: room.startedAt,
            players: serializePlayers(room),
            audioMeta: serializeAudioMeta(room),
          }),
        );
        return;
      }

      if (type === 'host:start') {
        const room = attachedRoom || rooms.get(code);
        if (!room || msg.hostSecret !== room.hostSecret) return;
        room.status = 'playing';
        room.startedAt = Date.now();
        schedulePersistRooms();
        broadcastRoom(room, {
          type: 'room:started',
          startedAt: room.startedAt,
          players: serializePlayers(room),
          audioMeta: serializeAudioMeta(room),
        });
        return;
      }

      if (type === 'host:reset') {
        const room = attachedRoom || rooms.get(code);
        if (!room || msg.hostSecret !== room.hostSecret) return;
        room.status = 'lobby';
        room.startedAt = null;
        schedulePersistRooms();
        room.players.forEach((p) => {
          p.ready = false;
          p.score = 0;
          p.cpDone = 0;
          p.lives = 3;
        });
        broadcastRoom(room, {
          type: 'room:reset',
          players: serializePlayers(room),
        });
        return;
      }

      if (type === 'player:join') {
        const room = rooms.get(code);
        if (!room) {
          ws.send(JSON.stringify({ type: 'room:error', message: 'Kod bilik tidak dijumpai.' }));
          return;
        }
        const playerId = String(msg.playerId || crypto.randomUUID());
        const name = String(msg.name || '').trim().slice(0, 28);
        const gender = msg.gender === 'perempuan' ? 'perempuan' : 'lelaki';
        const outfit =
          typeof msg.outfit === 'string' && msg.outfit.trim().length > 0
            ? msg.outfit.trim().slice(0, 32)
            : 'melayu_tradisi';
        if (!name) {
          ws.send(JSON.stringify({ type: 'room:error', message: 'Sila masukkan nama anda.' }));
          return;
        }

        if (attachedRoom && attachedRoom !== room) {
          attachedRoom.sockets.delete(ws);
        }
        attachedRoom = room;
        attachedPlayerId = playerId;
        room.sockets.add(ws);

        const verifiedHost =
          isHost || (typeof msg.hostSecret === 'string' && msg.hostSecret === room.hostSecret);
        if (verifiedHost) {
          isHost = true;
        }

        const existing = room.players.get(playerId);
        const player: RoomPlayer = {
          id: playerId,
          name,
          gender,
          outfit,
          isHost: verifiedHost ? true : false,
          ready: Boolean(msg.ready ?? existing?.ready ?? false),
          x: typeof msg.x === 'number' ? msg.x : existing?.x ?? 0,
          y: typeof msg.y === 'number' ? msg.y : existing?.y ?? 0,
          z: typeof msg.z === 'number' ? msg.z : existing?.z ?? 22,
          yaw: typeof msg.yaw === 'number' ? msg.yaw : existing?.yaw ?? Math.PI,
          moving: false,
          score: typeof msg.score === 'number' ? msg.score : existing?.score ?? 0,
          cpDone: typeof msg.cpDone === 'number' ? msg.cpDone : existing?.cpDone ?? 0,
          lives: typeof msg.lives === 'number' ? msg.lives : existing?.lives ?? 3,
          boatState:
            msg.boatState !== undefined
              ? sanitizeBoatState(msg.boatState)
              : existing?.boatState ?? null,
          connected: true,
        };
        room.players.set(playerId, player);

        ws.send(
          JSON.stringify({
            type: 'room:state',
            code: room.code,
            status: room.status,
            startedAt: room.startedAt,
            players: serializePlayers(room),
            audioMeta: serializeAudioMeta(room),
          }),
        );

        broadcastRoom(
          room,
          {
            type: 'room:roster',
            players: serializePlayers(room),
          },
          ws,
        );
        return;
      }

      if (!attachedRoom || !attachedPlayerId) return;
      const player = attachedRoom.players.get(attachedPlayerId);
      if (!player) return;

      if (type === 'player:ready') {
        player.ready = Boolean(msg.ready);
        broadcastRoom(attachedRoom, {
          type: 'room:roster',
          players: serializePlayers(attachedRoom),
        });
        return;
      }

      if (type === 'player:score') {
        if (typeof msg.outfit === 'string' && msg.outfit.trim().length > 0) {
          player.outfit = msg.outfit.trim().slice(0, 32);
        }
        if (msg.gender === 'lelaki' || msg.gender === 'perempuan') {
          player.gender = msg.gender;
        }
        if (typeof msg.name === 'string' && msg.name.trim().length > 0) {
          player.name = msg.name.trim().slice(0, 28);
        }
        if (typeof msg.score === 'number') player.score = msg.score;
        if (typeof msg.cpDone === 'number') player.cpDone = msg.cpDone;
        if (typeof msg.lives === 'number') player.lives = msg.lives;
        if (msg.boatState !== undefined) {
          player.boatState = sanitizeBoatState(msg.boatState);
        }
        broadcastRoom(attachedRoom, {
          type: 'room:roster',
          players: serializePlayers(attachedRoom),
        });
        return;
      }

      if (type === 'player:move') {
        if (typeof msg.x === 'number') player.x = msg.x;
        if (typeof msg.y === 'number') player.y = msg.y;
        if (typeof msg.z === 'number') player.z = msg.z;
        if (typeof msg.yaw === 'number') player.yaw = msg.yaw;
        if (typeof msg.outfit === 'string' && msg.outfit.trim().length > 0) {
          player.outfit = msg.outfit.trim().slice(0, 32);
        }
        if (msg.gender === 'lelaki' || msg.gender === 'perempuan') {
          player.gender = msg.gender;
        }
        if (typeof msg.name === 'string' && msg.name.trim().length > 0) {
          player.name = msg.name.trim().slice(0, 28);
        }
        player.moving = Boolean(msg.moving);
        if (typeof msg.score === 'number') player.score = msg.score;
        if (typeof msg.cpDone === 'number') player.cpDone = msg.cpDone;
        if (typeof msg.lives === 'number') player.lives = msg.lives;
        if (msg.boatState !== undefined) {
          player.boatState = sanitizeBoatState(msg.boatState);
        }

        broadcastRoom(
          attachedRoom,
          {
            type: 'player:moved',
            player,
          },
          ws,
        );
      }
    });

    ws.on('close', () => {
      if (!attachedRoom) return;
      attachedRoom.sockets.delete(ws);
      if (attachedPlayerId) {
        const p = attachedRoom.players.get(attachedPlayerId);
        if (p) {
          p.connected = false;
        }
        broadcastRoom(attachedRoom, {
          type: 'room:roster',
          players: serializePlayers(attachedRoom),
        });
      }
    });
  });

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Nahawand Explorace server listening on http://localhost:${PORT}`);
  });
}

void startServer();
