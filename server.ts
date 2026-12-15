import express from 'express';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { WebSocketServer, type WebSocket } from 'ws';

interface RoomPlayer {
  id: string;
  name: string;
  gender: 'lelaki' | 'perempuan';
  ready: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  moving: boolean;
  score: number;
  cpDone: number;
  lives: number;
  connected: boolean;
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
    res.json({ code, hostSecret, status: room.status });
  });

  // Check room info
  app.get('/api/rooms/:code', (req, res) => {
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

        const existing = room.players.get(playerId);
        const player: RoomPlayer = {
          id: playerId,
          name,
          gender,
          ready: Boolean(msg.ready ?? existing?.ready ?? false),
          x: typeof msg.x === 'number' ? msg.x : existing?.x ?? 0,
          y: typeof msg.y === 'number' ? msg.y : existing?.y ?? 0,
          z: typeof msg.z === 'number' ? msg.z : existing?.z ?? 22,
          yaw: typeof msg.yaw === 'number' ? msg.yaw : existing?.yaw ?? Math.PI,
          moving: false,
          score: typeof msg.score === 'number' ? msg.score : existing?.score ?? 0,
          cpDone: typeof msg.cpDone === 'number' ? msg.cpDone : existing?.cpDone ?? 0,
          lives: typeof msg.lives === 'number' ? msg.lives : existing?.lives ?? 3,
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

      if (!attachedRoom || !attachedPlayerId || isHost) return;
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

      if (type === 'player:move') {
        if (typeof msg.x === 'number') player.x = msg.x;
        if (typeof msg.y === 'number') player.y = msg.y;
        if (typeof msg.z === 'number') player.z = msg.z;
        if (typeof msg.yaw === 'number') player.yaw = msg.yaw;
        player.moving = Boolean(msg.moving);
        if (typeof msg.score === 'number') player.score = msg.score;
        if (typeof msg.cpDone === 'number') player.cpDone = msg.cpDone;
        if (typeof msg.lives === 'number') player.lives = msg.lives;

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
