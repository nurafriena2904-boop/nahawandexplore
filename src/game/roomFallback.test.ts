import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanRoomCodeInput,
  createRoomWithFallback,
  generateLocalRoomCode,
  isValidRoomCodeFormat,
  joinRoomWithFallback,
} from './roomFallback';
import {
  MqttStreamParser,
  encodeMqttConnect,
  encodeMqttPublish,
  encodeMqttSubscribe,
} from './publicRoomRelay';

test('generateLocalRoomCode creates a 5-char unambiguous uppercase alphanumeric code', () => {
  const code = generateLocalRoomCode(() => 0.42);
  assert.equal(code.length, 5);
  assert.match(code, /^[A-Z2-9]{5}$/);
});

test('cleanRoomCodeInput normalizes pasted WhatsApp/QR invite URLs and messy room codes', () => {
  assert.equal(cleanRoomCodeInput('https://ais-pre.run.app/?room=a7k9p '), 'A7K9P');
  assert.equal(cleanRoomCodeInput('https://ais-pre.run.app/?room='), '');
  assert.equal(cleanRoomCodeInput('  a7-k 9p\u200B '), 'A7K9P');
  assert.equal(isValidRoomCodeFormat('A7K9P'), true);
  assert.equal(isValidRoomCodeFormat('AB'), false);
});

test('createRoomWithFallback immediately falls back to local Guru (Hos) room on HTTP 405 (Cloudflare Workers)', async () => {
  const mockFetch = async () =>
    new Response('Method Not Allowed', {
      status: 405,
      headers: { 'content-type': 'text/plain' },
    });

  const room = await createRoomWithFallback(mockFetch as typeof fetch);
  assert.equal(room.isLocal, true);
  assert.equal(room.status, 'lobby');
  assert.match(room.code, /^[A-Z2-9]{5}$/);
  assert.ok(room.hostSecret.startsWith('local_'));
});

test('createRoomWithFallback falls back cleanly when static host returns 200 text/html SPA fallback or throws network error', async () => {
  const htmlFetch = async () =>
    new Response('<!doctype html><html></html>', {
      status: 200,
      headers: { 'content-type': 'text/html' },
    });
  const htmlRoom = await createRoomWithFallback(htmlFetch as typeof fetch);
  assert.equal(htmlRoom.isLocal, true);
  assert.equal(htmlRoom.code.length, 5);

  const errFetch = async () => {
    throw new TypeError('Failed to fetch');
  };
  const errRoom = await createRoomWithFallback(errFetch as typeof fetch);
  assert.equal(errRoom.isLocal, true);
  assert.equal(errRoom.code.length, 5);
});

test('createRoomWithFallback uses remote server room when POST /api/rooms returns valid JSON', async () => {
  const okFetch = async () =>
    new Response(
      JSON.stringify({ code: 'K7M9P', hostSecret: 'srv_secret_123', status: 'lobby' }),
      {
        status: 200,
        headers: { 'content-type': 'application/json' },
      },
    );

  const room = await createRoomWithFallback(okFetch as typeof fetch);
  assert.deepEqual(room, {
    code: 'K7M9P',
    hostSecret: 'srv_secret_123',
    status: 'lobby',
    isLocal: false,
  });
});

test('joinRoomWithFallback bridges cross-device 404 via cloud relay while rejecting invalid formats or strict mode', async () => {
  const cf405Fetch = async () =>
    new Response('Method Not Allowed', {
      status: 405,
      headers: { 'content-type': 'text/plain' },
    });
  const cfRes = await joinRoomWithFallback('ab12c', cf405Fetch as typeof fetch);
  assert.equal(cfRes.mode, 'local');
  if (cfRes.mode === 'local') {
    assert.equal(cfRes.code, 'AB12C');
    assert.equal(cfRes.status, 'playing');
  }

  const real404Fetch = async () =>
    new Response(JSON.stringify({ error: 'Kod bilik tidak dijumpai.' }), {
      status: 404,
      headers: { 'content-type': 'application/json' },
    });

  // Default cross-device mode (fixes iPhone on ais-pre joining Guru on ais-dev or after restart)
  const crossDeviceRes = await joinRoomWithFallback('https://ais-dev.run.app/?room=zzzzz', real404Fetch as typeof fetch);
  assert.equal(crossDeviceRes.mode, 'local');
  if (crossDeviceRes.mode === 'local') {
    assert.equal(crossDeviceRes.code, 'ZZZZZ');
  }

  // Strict server validation mode
  const strictNotFoundRes = await joinRoomWithFallback('ZZZZZ', real404Fetch as typeof fetch, {
    allowCrossDeviceFallback: false,
  });
  assert.equal(strictNotFoundRes.mode, 'not_found');

  // Invalid/short codes always fail cleanly without hitting the network
  const shortRes = await joinRoomWithFallback('AB', real404Fetch as typeof fetch);
  assert.equal(shortRes.mode, 'not_found');
});

test('MQTT binary encoder and stream parser round-trip UTF-8 JSON packets even across split chunks', () => {
  const conn = encodeMqttConnect('nh_test_1', 30);
  assert.equal(conn[0], 0x10);
  assert.equal(conn[4], 0x4d); // M

  const sub = encodeMqttSubscribe(7, 'nahawand_explorace/v1/rooms/A7K9P');
  assert.equal(sub[0], 0x82);

  const payload = JSON.stringify({
    type: 'move',
    senderId: 'u1',
    player: { name: 'Ustazah Āminah', outfit: 'sut_nilam', x: 1.5, z: 19.2 },
  });
  const pub = encodeMqttPublish('nahawand_explorace/v1/rooms/A7K9P', payload);
  const connack = new Uint8Array([0x20, 0x02, 0x00, 0x00]);

  const parser = new MqttStreamParser();
  const combined = new Uint8Array(connack.length + pub.length);
  combined.set(connack, 0);
  combined.set(pub, connack.length);

  // Split arbitrarily across two chunks to test reassembly
  const part1 = combined.subarray(0, 15);
  const part2 = combined.subarray(15);

  const out1 = parser.push(part1);
  assert.equal(out1.length, 1);
  assert.equal(out1[0].packetType, 2);
  assert.equal(out1[0].returnCode, 0);

  const out2 = parser.push(part2);
  assert.equal(out2.length, 1);
  assert.equal(out2[0].packetType, 3);
  assert.equal(out2[0].topic, 'nahawand_explorace/v1/rooms/A7K9P');
  assert.equal(out2[0].payloadText, payload);
});
