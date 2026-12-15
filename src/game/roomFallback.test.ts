import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createRoomWithFallback,
  generateLocalRoomCode,
  joinRoomWithFallback,
} from './roomFallback';

test('generateLocalRoomCode creates a 5-char unambiguous uppercase alphanumeric code', () => {
  const code = generateLocalRoomCode(() => 0.42);
  assert.equal(code.length, 5);
  assert.match(code, /^[A-Z2-9]{5}$/);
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

test('joinRoomWithFallback supports Cloudflare 405 fallback while preserving server 404 validation', async () => {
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
  const notFoundRes = await joinRoomWithFallback('ZZZZZ', real404Fetch as typeof fetch);
  assert.equal(notFoundRes.mode, 'not_found');
});
