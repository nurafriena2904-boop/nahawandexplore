import type { RoomAudioMeta } from '../audio/teacherAudioStore';
import type { GenderId, OutfitId } from '../game/nahawandData';
import type { BoatSyncState } from './gameLogic';

export interface RelayPlayerPayload {
  id: string;
  name: string;
  gender: GenderId;
  outfit: OutfitId;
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
  boatState?: BoatSyncState | null;
}

export type RoomRelayMessage =
  | {
      type: 'presence' | 'move' | 'score';
      senderId: string;
      sentAt: number;
      player: RelayPlayerPayload;
    }
  | {
      type: 'leave';
      senderId: string;
      sentAt: number;
      playerId: string;
    }
  | {
      type: 'room:started';
      senderId: string;
      sentAt: number;
      audioMeta?: Record<string, RoomAudioMeta>;
    }
  | {
      type: 'room:reset';
      senderId: string;
      sentAt: number;
    }
  | {
      type: 'room:audio_updated';
      senderId: string;
      sentAt: number;
      audioMeta: Record<string, RoomAudioMeta>;
    }
  | {
      type: 'room:probe';
      senderId: string;
      sentAt: number;
    };

const utf8Encoder = new TextEncoder();
const utf8Decoder = new TextDecoder();

function encodeRemainingLength(len: number): number[] {
  const out: number[] = [];
  let x = len;
  do {
    let encodedByte = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) encodedByte |= 128;
    out.push(encodedByte);
  } while (x > 0);
  return out;
}

function encodeUtf8String(str: string): Uint8Array<ArrayBuffer> {
  const bytes = utf8Encoder.encode(str);
  const out = new Uint8Array(new ArrayBuffer(2 + bytes.length));
  out[0] = (bytes.length >> 8) & 0xff;
  out[1] = bytes.length & 0xff;
  out.set(bytes, 2);
  return out;
}

function concatBytes(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

export function encodeMqttConnect(clientId: string, keepAliveSec = 30): Uint8Array<ArrayBuffer> {
  const varHeader = new Uint8Array([
    0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, // "MQTT"
    0x04, // Level 4 (MQTT 3.1.1)
    0x02, // CleanSession = 1
    (keepAliveSec >> 8) & 0xff,
    keepAliveSec & 0xff,
  ]);
  const payload = encodeUtf8String(clientId);
  const remLen = encodeRemainingLength(varHeader.length + payload.length);
  const fixed = new Uint8Array([0x10, ...remLen]);
  return concatBytes([fixed, varHeader, payload]);
}

export function encodeMqttSubscribe(packetId: number, topic: string): Uint8Array<ArrayBuffer> {
  const varHeader = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
  const topicBytes = encodeUtf8String(topic);
  const qos = new Uint8Array([0x00]); // QoS 0
  const remLen = encodeRemainingLength(varHeader.length + topicBytes.length + qos.length);
  const fixed = new Uint8Array([0x82, ...remLen]);
  return concatBytes([fixed, varHeader, topicBytes, qos]);
}

export function encodeMqttPublish(topic: string, payloadText: string): Uint8Array<ArrayBuffer> {
  const topicBytes = encodeUtf8String(topic);
  const body = utf8Encoder.encode(payloadText);
  const remLen = encodeRemainingLength(topicBytes.length + body.length);
  const fixed = new Uint8Array([0x30, ...remLen]); // PUBLISH QoS 0
  return concatBytes([fixed, topicBytes, body]);
}

export function encodeMqttPingreq(): Uint8Array<ArrayBuffer> {
  return new Uint8Array(new ArrayBuffer(2)).map((_, i) => (i === 0 ? 0xc0 : 0x00));
}

export function encodeMqttDisconnect(): Uint8Array<ArrayBuffer> {
  return new Uint8Array(new ArrayBuffer(2)).map((_, i) => (i === 0 ? 0xe0 : 0x00));
}

export interface DecodedMqttPacket {
  packetType: number;
  topic?: string;
  payloadText?: string;
  returnCode?: number;
}

export class MqttStreamParser {
  private buffer: Uint8Array = new Uint8Array(0);

  public push(chunk: Uint8Array): DecodedMqttPacket[] {
    this.buffer = concatBytes([this.buffer, chunk]);
    const packets: DecodedMqttPacket[] = [];

    while (this.buffer.length >= 2) {
      const headerByte = this.buffer[0];
      const packetType = headerByte >> 4;

      let multiplier = 1;
      let remLen = 0;
      let idx = 1;
      let malformed = false;
      let incomplete = false;

      while (true) {
        if (idx >= this.buffer.length) {
          incomplete = true;
          break;
        }
        const encoded = this.buffer[idx++];
        remLen += (encoded & 127) * multiplier;
        if ((encoded & 128) === 0) break;
        multiplier *= 128;
        if (multiplier > 128 * 128 * 128) {
          malformed = true;
          break;
        }
      }

      if (malformed) {
        this.buffer = new Uint8Array(0);
        break;
      }
      if (incomplete) break;

      const totalLen = idx + remLen;
      if (this.buffer.length < totalLen) break;

      const body = this.buffer.subarray(idx, totalLen);
      this.buffer = this.buffer.subarray(totalLen);

      if (packetType === 2 && body.length >= 2) {
        // CONNACK
        packets.push({ packetType, returnCode: body[1] });
      } else if (packetType === 3 && body.length >= 2) {
        // PUBLISH
        const flags = headerByte & 0x0f;
        const qos = (flags >> 1) & 0x03;
        const topicLen = (body[0] << 8) | body[1];
        let offset = 2 + topicLen;
        if (offset <= body.length) {
          const topic = utf8Decoder.decode(body.subarray(2, offset));
          if (qos > 0) offset += 2;
          const payloadText =
            offset <= body.length ? utf8Decoder.decode(body.subarray(offset)) : '';
          packets.push({ packetType, topic, payloadText });
        }
      } else {
        packets.push({ packetType });
      }
    }

    return packets;
  }
}

const DEFAULT_MQTT_BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt',
];

export interface PublicRoomRelayOptions {
  roomCode: string;
  senderId: string;
  onMessage: (msg: RoomRelayMessage) => void;
  onPeerJoined?: (peerId: string) => void;
  brokers?: string[];
}

/**
 * Cross-device serverless room relay combining:
 * 1) Local BroadcastChannel (instant sync between tabs in the same browser)
 * 2) Zero-dependency MQTT 3.1.1 over WSS across public brokers (cross-device QR sync on Cloudflare static hosting)
 */
export class PublicRoomRelay {
  private readonly topic: string;
  private readonly senderId: string;
  private readonly onMessage: (msg: RoomRelayMessage) => void;
  private readonly onPeerJoined?: (peerId: string) => void;
  private readonly brokers: string[];

  private bc: BroadcastChannel | null = null;
  private ws: WebSocket | null = null;
  private parser = new MqttStreamParser();
  private connected = false;
  private closed = false;
  private brokerIndex = 0;
  private packetId = 1;
  private pendingQueue: string[] = [];
  private knownPeers = new Set<string>();
  private pingTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private onLifecycleWake: (() => void) | null = null;

  constructor(opts: PublicRoomRelayOptions) {
    const cleanCode = opts.roomCode.trim().toUpperCase();
    this.topic = `nahawand_explorace/v1/rooms/${cleanCode}`;
    this.senderId = opts.senderId;
    this.onMessage = opts.onMessage;
    this.onPeerJoined = opts.onPeerJoined;
    this.brokers = opts.brokers ?? DEFAULT_MQTT_BROKERS;

    this.initBroadcastChannel(cleanCode);
    this.connectNextBroker();

    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const wake = () => {
        if (!document.hidden) {
          this.reconnectIfNeeded();
        }
      };
      this.onLifecycleWake = wake;
      document.addEventListener('visibilitychange', wake);
      window.addEventListener('online', wake);
      window.addEventListener('pageshow', wake);
    }
  }

  public reconnectIfNeeded(): void {
    if (this.closed) return;
    if (!this.ws || this.ws.readyState === WebSocket.CLOSED || this.ws.readyState === WebSocket.CLOSING) {
      if (this.reconnectTimer !== null) {
        window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      this.connectNextBroker();
    }
  }

  private initBroadcastChannel(cleanCode: string): void {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    try {
      const ch = new BroadcastChannel(`nahawand_local_room_${cleanCode}`);
      ch.onmessage = (evt) => {
        const msg = evt.data as RoomRelayMessage | undefined;
        this.handleIncoming(msg);
      };
      this.bc = ch;
    } catch {
      this.bc = null;
    }
  }

  private handleIncoming(msg: RoomRelayMessage | undefined): void {
    if (!msg || typeof msg !== 'object') return;
    if (msg.senderId === this.senderId) return;

    if ((msg.type === 'presence' || msg.type === 'score' || msg.type === 'room:probe') && !this.knownPeers.has(msg.senderId)) {
      this.knownPeers.add(msg.senderId);
      this.onPeerJoined?.(msg.senderId);
    } else if (msg.type === 'leave') {
      this.knownPeers.delete(msg.senderId);
    }

    this.onMessage(msg);
  }

  private connectNextBroker(): void {
    if (this.closed || typeof window === 'undefined' || typeof WebSocket === 'undefined') return;
    if (this.brokers.length === 0) return;

    const url = this.brokers[this.brokerIndex % this.brokers.length];
    this.connected = false;
    this.parser = new MqttStreamParser();

    let sock: WebSocket;
    try {
      sock = new WebSocket(url, 'mqtt');
    } catch {
      this.scheduleReconnect();
      return;
    }
    sock.binaryType = 'arraybuffer';
    this.ws = sock;

    const connectTimeout = window.setTimeout(() => {
      if (!this.connected && this.ws === sock) {
        try {
          sock.close();
        } catch {
          // ignore
        }
      }
    }, 5000);

    sock.onopen = () => {
      if (this.closed || this.ws !== sock) return;
      const clientId = `nh_${this.senderId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 14)}_${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      sock.send(encodeMqttConnect(clientId, 30));
    };

    sock.onmessage = (evt) => {
      if (this.closed || this.ws !== sock) return;
      if (!(evt.data instanceof ArrayBuffer)) return;
      const packets = this.parser.push(new Uint8Array(evt.data));
      for (const pkt of packets) {
        if (pkt.packetType === 2) {
          // CONNACK
          window.clearTimeout(connectTimeout);
          if (pkt.returnCode === 0) {
            this.connected = true;
            const pid = this.packetId++;
            sock.send(encodeMqttSubscribe(pid, this.topic));
            this.startKeepAlive(sock);
            this.flushPending();
          } else {
            try {
              sock.close();
            } catch {
              // ignore
            }
          }
        } else if (pkt.packetType === 3 && pkt.payloadText) {
          try {
            const parsed = JSON.parse(pkt.payloadText) as RoomRelayMessage;
            this.handleIncoming(parsed);
          } catch {
            // ignore malformed JSON
          }
        }
      }
    };

    sock.onerror = () => {
      window.clearTimeout(connectTimeout);
    };

    sock.onclose = () => {
      window.clearTimeout(connectTimeout);
      if (this.pingTimer !== null) {
        window.clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      if (this.ws === sock) {
        this.ws = null;
        this.connected = false;
        this.scheduleReconnect();
      }
    };
  }

  private startKeepAlive(sock: WebSocket): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
    }
    this.pingTimer = window.setInterval(() => {
      if (this.closed || this.ws !== sock || sock.readyState !== WebSocket.OPEN) return;
      try {
        sock.send(encodeMqttPingreq());
      } catch {
        // ignore
      }
    }, 22000);
  }

  private scheduleReconnect(): void {
    if (this.closed || this.reconnectTimer !== null) return;
    this.brokerIndex = (this.brokerIndex + 1) % Math.max(1, this.brokers.length);
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connectNextBroker();
    }, 1400);
  }

  private flushPending(): void {
    if (!this.connected || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const queue = this.pendingQueue.splice(0, this.pendingQueue.length);
    for (const jsonText of queue) {
      try {
        this.ws.send(encodeMqttPublish(this.topic, jsonText));
      } catch {
        // ignore
      }
    }
  }

  public send(msg: RoomRelayMessage): void {
    if (this.closed) return;
    try {
      this.bc?.postMessage(msg);
    } catch {
      // ignore
    }

    const jsonText = JSON.stringify(msg);
    if (this.connected && this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(encodeMqttPublish(this.topic, jsonText));
      } catch {
        // ignore
      }
    } else if (this.pendingQueue.length < 16) {
      if (msg.type === 'move') {
        this.pendingQueue = this.pendingQueue.filter((item) => !item.includes('"type":"move"'));
      }
      this.pendingQueue.push(jsonText);
    }
  }

  public close(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.onLifecycleWake && typeof window !== 'undefined' && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onLifecycleWake);
      window.removeEventListener('online', this.onLifecycleWake);
      window.removeEventListener('pageshow', this.onLifecycleWake);
      this.onLifecycleWake = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.bc) {
      try {
        this.bc.close();
      } catch {
        // ignore
      }
      this.bc = null;
    }
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(encodeMqttDisconnect());
        }
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}
