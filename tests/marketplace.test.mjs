import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createMarketplaceRoutes, seal, unseal } from '../server/marketplace.mjs';

const artist = '11111111-1111-4111-8111-111111111111';
const env = { PUBLIC_SITE_URL: 'https://galeria.example', SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'server-only-fixture', MP_CLIENT_ID: '12345', MP_CLIENT_SECRET: 'secret-fixture',
  MP_TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'), MP_MODE: 'sandbox' };
const request = (method = 'POST', headers = {}) => new Request('https://galeria.example/.netlify/functions/mp-start', {
  method, headers: { origin: env.PUBLIC_SITE_URL, authorization: 'Bearer user-fixture', ...headers },
});
function fixture(overrides = {}) {
  const calls = [], states = new Map(); let providerCalls = 0, saved;
  const db = {
    auth: { getUser: async token => token === 'user-fixture' ? { data: { user: { id: artist } } } : { error: new Error('expired') } },
    rpc: async (name, args) => {
      calls.push({ name, args });
      if (name === 'gallery_begin_mp_oauth') { states.set(args.p_state_hash, { artist_id: artist, verifier_ciphertext: args.p_verifier_ciphertext }); return { data: true }; }
      if (name === 'gallery_claim_mp_oauth') { const value = states.get(args.p_state_hash); states.delete(args.p_state_hash); return { data: value || null }; }
      if (name === 'gallery_finish_mp_oauth') { saved = args; return { data: true }; }
      return { data: true };
    },
  };
  const routes = createMarketplaceRoutes({ env, database: () => db, fetch: async (url, init) => {
    providerCalls++;
    assert.equal(url, 'https://api.mercadopago.com/oauth/token');
    const body = JSON.parse(init.body);
    assert.equal(body.test_token, true); assert.equal(body.grant_type, 'authorization_code');
    assert.equal(body.redirect_uri, 'https://galeria.example/.netlify/functions/mp-callback');
    assert.ok(body.code_verifier.length >= 43);
    return Response.json({ access_token: 'private-token', refresh_token: 'private-refresh', user_id: 998877, expires_in: 600 });
  }, ...overrides });
  return { routes, calls, db, get saved() { return saved; }, get providerCalls() { return providerCalls; } };
}
async function initiate(f) {
  const response = await f.routes.start(request());
  assert.equal(response.status, 200);
  const url = new URL((await response.json()).url);
  return { url, state: url.searchParams.get('state'), cookie: response.headers.get('set-cookie').split(';')[0], response };
}
const callback = flow => new Request(`https://galeria.example/.netlify/functions/mp-callback?code=code-fixture&state=${flow.state}`, { headers: { cookie: flow.cookie } });

test('sin configuración no hay conexión ni pagos habilitados', async () => {
  const routes = createMarketplaceRoutes({ env: {} });
  assert.deepEqual(await (await routes.status(request('GET'))).json(), { configured: false, checkout_enabled: false });
  assert.equal((await routes.start(request())).status, 503);
});
test('OAuth rechaza otro origen y sesiones inválidas antes de crear un estado', async () => {
  const f = fixture();
  assert.equal((await f.routes.start(request('POST', { origin: 'https://otra.example' }))).status, 403);
  assert.equal((await f.routes.start(request('POST', { authorization: 'Bearer expired' }))).status, 401);
  assert.equal(f.calls.length, 0);
});
test('solo POST inicia o quita una conexión', async () => {
  const f = fixture();
  assert.equal((await f.routes.start(request('GET'))).status, 405);
  assert.equal((await f.routes.remove(request('GET'))).status, 405);
  assert.equal(f.calls.length, 0);
});
test('inicio usa PKCE, estado aleatorio, cookie segura y solo ID verificado', async () => {
  const f = fixture(), flow = await initiate(f);
  const stored = f.calls[0].args;
  assert.equal(stored.p_artist_id, artist);
  assert.notEqual(stored.p_state_hash, flow.state);
  assert.equal(stored.p_state_hash, createHash('sha256').update(flow.state).digest('hex'));
  const verifier = unseal(stored.p_verifier_ciphertext, Buffer.from(env.MP_TOKEN_ENCRYPTION_KEY, 'base64'), `oauth:${artist}`);
  assert.equal(flow.url.searchParams.get('code_challenge'), createHash('sha256').update(verifier).digest('base64url'));
  assert.equal(flow.url.searchParams.get('code_challenge_method'), 'S256');
  assert.match(flow.response.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Lax/);
  assert.equal(flow.response.headers.get('cache-control'), 'no-store');
});
test('sin cookie o con estado cambiado no se consulta Mercado Pago', async () => {
  const f = fixture(), flow = await initiate(f);
  const response = await f.routes.callback(new Request(callback(flow).url));
  assert.match(response.headers.get('location'), /sesion-invalida/); assert.equal(f.providerCalls, 0);
});
test('callback guarda credenciales cifradas y rechaza el replay', async () => {
  const f = fixture(), flow = await initiate(f);
  const result = await f.routes.callback(callback(flow));
  assert.equal(result.status, 303); assert.match(result.headers.get('location'), /cobros=conectado/);
  assert.equal(f.saved.p_artist_id, artist); assert.equal(f.saved.p_mode, 'sandbox');
  assert.ok(!f.saved.p_credentials_ciphertext.includes('private-token'));
  const credentials = JSON.parse(unseal(f.saved.p_credentials_ciphertext, Buffer.from(env.MP_TOKEN_ENCRYPTION_KEY, 'base64'), `seller:${artist}:sandbox`));
  assert.equal(credentials.access_token, 'private-token');
  assert.equal(await result.text(), '');
  assert.match((await f.routes.callback(callback(flow))).headers.get('location'), /sesion-invalida/);
  assert.equal(f.providerCalls, 1);
});
test('cancelar autorización no llama al proveedor', async () => {
  const f = fixture(), flow = await initiate(f);
  const url = new URL(callback(flow).url); url.searchParams.set('error', 'access_denied');
  assert.match((await f.routes.callback(new Request(url, { headers: { cookie: flow.cookie } }))).headers.get('location'), /cancelado/);
  assert.equal(f.providerCalls, 0);
});
test('errores del proveedor no filtran credenciales ni se anuncian como éxito', async () => {
  const f = fixture({ fetch: async () => { throw new Error(env.MP_CLIENT_SECRET); } }), flow = await initiate(f);
  const response = await f.routes.callback(callback(flow));
  assert.match(response.headers.get('location'), /cobros=fallo/);
  assert.ok(!JSON.stringify([...response.headers]).includes(env.MP_CLIENT_SECRET));
  assert.equal(f.saved, undefined);
});
test('quitar conexión actúa solo sobre la cuenta autenticada', async () => {
  const f = fixture();
  const response = await f.routes.remove(request());
  assert.equal(response.status, 200);
  assert.deepEqual(f.calls[0], { name: 'gallery_remove_mp_connection', args: { p_artist_id: artist } });
});
test('una credencial cifrada no se puede trasladar entre artistas o entornos', () => {
  const key = Buffer.from(env.MP_TOKEN_ENCRYPTION_KEY, 'base64'), ciphertext = seal('token', key, `seller:${artist}:sandbox`);
  assert.equal(unseal(ciphertext, key, `seller:${artist}:sandbox`), 'token');
  assert.throws(() => unseal(ciphertext, key, 'seller:another:sandbox'));
  assert.throws(() => unseal(ciphertext, key, `seller:${artist}:production`));
});
