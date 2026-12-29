import test from 'node:test';
import assert from 'node:assert/strict';
import { boundedFetch } from '../src/network.js';
import { validateImageInput, prepareImage } from '../src/image-files.js';

test('la espera de red cancela la solicitud real', async () => {
  let signal;
  await assert.rejects(boundedFetch('https://example.test', {}, { timeoutMs: 10, fetch: async (_, init) => {
    signal = init.signal;
    return new Promise((resolve, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true }));
  } }), /GALLERY_NETWORK_TIMEOUT/);
  assert.equal(signal.aborted, true);
});
test('la espera de red también cubre un cuerpo que no llega', async () => {
  await assert.rejects(boundedFetch('https://example.test', {}, { timeoutMs: 10, fetch: async (_, init) => new Response(new ReadableStream({ start(controller) {
    init.signal.addEventListener('abort', () => controller.error(new Error('aborted')), { once: true });
  } })) }), /GALLERY_NETWORK_TIMEOUT/);
});
test('no se reintentan solicitudes fallidas y se preservan respuesta y headers', async () => {
  let calls = 0;
  const result = await boundedFetch('https://example.test', { method: 'POST' }, { fetch: async () => { calls++; return Response.json({ error: 'una sola vez' }, { status: 409, headers: { 'x-test': 'value' } }); } });
  assert.equal(calls, 1); assert.equal(result.status, 409); assert.equal(result.headers.get('x-test'), 'value');
  assert.deepEqual(await result.json(), { error: 'una sola vez' });
});
test('respeta una cancelación externa', async () => {
  const controller = new AbortController(); controller.abort();
  await assert.rejects(boundedFetch('https://example.test', { signal: controller.signal }, { fetch: async (_, init) => { assert.equal(init.signal.aborted, true); throw new Error('cancelado'); } }), /cancelado/);
});
test('HEIC, archivos vacíos y más de 20 MB dan un mensaje concreto', () => {
  assert.throws(() => validateImageInput({ size: 100, name: 'iphone.HEIC', type: 'image/heic' }), /Exportala como JPG/);
  assert.throws(() => validateImageInput({ size: 0, type: 'image/jpeg' }), /vacía/);
  assert.throws(() => validateImageInput({ size: 21 * 1024 * 1024, type: 'image/jpeg' }), /20 MB/);
  assert.doesNotThrow(() => validateImageInput({ size: 12 * 1024 * 1024, type: 'image/jpeg' }));
});
test('prepara una vista previa, conserva el original y libera la URL temporal', async () => {
  const old = { Image: globalThis.Image, document: globalThis.document, create: URL.createObjectURL, revoke: URL.revokeObjectURL };
  let revoked = false, drawing;
  const canvas = { width: 0, height: 0, getContext: () => ({ drawImage: (...args) => { drawing = args; } }), toBlob: callback => callback(new Blob(['preview'], { type: 'image/webp' })) };
  globalThis.Image = class { naturalWidth = 4000; naturalHeight = 3000; set src(value) { queueMicrotask(() => this.onload()); } };
  globalThis.document = { createElement: () => canvas };
  URL.createObjectURL = () => 'blob:fixture'; URL.revokeObjectURL = () => { revoked = true; };
  try {
    const original = new File(['original'], 'foto.jpg', { type: 'image/jpeg' });
    const result = await prepareImage(original, 'avatar');
    assert.equal(await original.text(), 'original'); assert.equal(result.type, 'image/webp');
    assert.equal(drawing[3], 768); assert.equal(drawing[4], 576); assert.equal(revoked, true);
  } finally { globalThis.Image = old.Image; globalThis.document = old.document; URL.createObjectURL = old.create; URL.revokeObjectURL = old.revoke; }
});
