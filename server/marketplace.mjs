import { labServer } from '../lab-isolation.mjs';
function isolatedEnvironment() {
  try { return labServer(process.env); } catch { return {}; }
}
import { createClient } from '@supabase/supabase-js';
import { randomBytes, createHash, createCipheriv, createDecipheriv, timingSafeEqual } from 'node:crypto';
import { boundedFetch } from '../src/network.js';

const cookieName = '__Host-ael_mp_state';
const serverFetch = (input, init) => boundedFetch(input, init, { timeoutMs: 8000 });
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const json = (value, status = 200, extra = {}) => new Response(JSON.stringify(value), { status, headers: { ...headers, 'Content-Type': 'application/json', ...extra } });
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const hash = value => createHash('sha256').update(value).digest('hex');
function same(a, b) {
  const x = Buffer.from(a || ''), y = Buffer.from(b || '');
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}
export function seal(value, key, context) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(context));
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), ciphertext.toString('base64url')].join('.');
}
export function unseal(value, key, context) {
  const [version, nonce, tag, data, extra] = value.split('.');
  if (version !== 'v1' || !nonce || !tag || !data || extra) throw fail('Credencial inválida. Volvé a conectar tu cuenta.');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(nonce, 'base64url'));
  decipher.setAAD(Buffer.from(context)); decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8');
}
function configuration(env, oauth = false) {
  const site = new URL(env.PUBLIC_SITE_URL || 'https://configuracion-incompleta.invalid');
  if (!env.PUBLIC_SITE_URL || site.protocol !== 'https:' || site.username || site.password || site.pathname !== '/' || site.search || site.hash) throw fail('Falta configurar el servidor de cobros.', 503);
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw fail('Falta configurar el servidor de cobros.', 503);
  const supabase = new URL(env.SUPABASE_URL);
  if (supabase.protocol !== 'https:' || supabase.username || supabase.password || supabase.pathname !== '/' || supabase.search || supabase.hash) throw fail('Revisá la configuración del servidor.', 503);
  const mode = env.MP_MODE || 'sandbox';
  if (mode !== 'sandbox') throw fail('Revisá el modo de Mercado Pago.', 503);
  const key = Buffer.from(env.MP_TOKEN_ENCRYPTION_KEY || '', 'base64');
  if (oauth && (!/^\d+$/.test(env.MP_CLIENT_ID || '') || !env.MP_CLIENT_SECRET || key.length !== 32)) throw fail('La conexión con Mercado Pago todavía no está configurada.', 503);
  return { origin: site.origin, redirectUri: `${site.origin}/.netlify/functions/mp-callback`, mode, key };
}
const defaultDatabase = env => createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: serverFetch },
});
async function authenticate(request, config, db) {
  if (request.headers.get('origin') !== config.origin) throw fail('Esta acción debe iniciarse desde la galería.', 403);
  const token = request.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token || token.length > 8192) throw fail('Ingresá a tu cuenta para continuar.', 401);
  const { data, error } = await db.auth.getUser(token);
  if (error || !data?.user?.id) throw fail('Tu sesión venció. Volvé a ingresar.', 401);
  return data.user;
}
function cookie(value, maxAge) {
  return `${cookieName}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
function redirect(config, result) {
  return new Response(null, { status: 303, headers: { ...headers, Location: `${config.origin}/?cobros=${result}#/mi-espacio`, 'Set-Cookie': cookie('', 0) } });
}

// Dependencias inyectables para probar el flujo sin cuentas ni cobros reales.
export function createMarketplaceRoutes({ env = isolatedEnvironment(), database = () => defaultDatabase(env), fetch: send = serverFetch, now = () => Date.now() } = {}) {
  return {
    async status(request) {
      if (request.method !== 'GET') return json({ error: 'Método no permitido.' }, 405, { Allow: 'GET' });
      try { const config = configuration(env, true); return json({ configured: true, mode: config.mode, checkout_enabled: false }); }
      catch { return json({ configured: false, checkout_enabled: false }); }
    },
    async start(request) {
      if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405, { Allow: 'POST' });
      try {
        const config = configuration(env, true), db = database();
        const user = await authenticate(request, config, db);
        const state = randomBytes(32).toString('base64url');
        const verifier = randomBytes(48).toString('base64url');
        const { data, error } = await db.rpc('gallery_begin_mp_oauth', {
          p_artist_id: user.id, p_state_hash: hash(state), p_verifier_ciphertext: seal(verifier, config.key, `oauth:${user.id}`),
        });
        if (error?.code === '42501') throw fail('La galería debe habilitar tu participación antes de vincular cobros.', 403);
        if (error) throw fail('No pudimos preparar la conexión. El equipo debe revisar la actualización de ventas.', 503);
        if (!data) throw fail('Esperá 30 segundos antes de volver a vincular.', 429);
        const auth = new URL('https://auth.mercadopago.com.ar/authorization');
        auth.search = new URLSearchParams({ client_id: env.MP_CLIENT_ID, response_type: 'code', platform_id: 'mp',
          redirect_uri: config.redirectUri, state, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256' }).toString();
        return json({ url: auth.href }, 200, { 'Set-Cookie': cookie(state, 480) });
      } catch (error) { return json({ error: error.status ? error.message : 'No pudimos iniciar la conexión. Probá nuevamente.' }, error.status || 503); }
    },
    async callback(request) {
      if (request.method !== 'GET') return json({ error: 'Método no permitido.' }, 405, { Allow: 'GET' });
      let config;
      try {
        config = configuration(env, true);
        const params = new URL(request.url).searchParams;
        const state = params.get('state');
        const savedCookie = request.headers.get('cookie')?.split(';').map(x => x.trim()).find(x => x.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
        if (!state || !/^[A-Za-z0-9_-]{43}$/.test(state) || !same(state, savedCookie)) return redirect(config, 'sesion-invalida');
        const db = database();
        const { data: pending, error } = await db.rpc('gallery_claim_mp_oauth', { p_state_hash: hash(state) });
        if (error || !pending?.artist_id) return redirect(config, 'sesion-invalida');
        if (params.has('error')) return redirect(config, 'cancelado');
        const code = params.get('code');
        if (!code || code.length > 2048) return redirect(config, 'fallo');
        const verifier = unseal(pending.verifier_ciphertext, config.key, `oauth:${pending.artist_id}`);
        const response = await send('https://api.mercadopago.com/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
          client_id: env.MP_CLIENT_ID, client_secret: env.MP_CLIENT_SECRET, grant_type: 'authorization_code', code,
          redirect_uri: config.redirectUri, code_verifier: verifier, test_token: config.mode === 'sandbox',
        }) });
        if (!response.ok) return redirect(config, 'fallo');
        const token = await response.json();
        if (token.live_mode === true || typeof token.access_token !== 'string' || !token.access_token || typeof token.refresh_token !== 'string' || !token.refresh_token || !/^\d+$/.test(String(token.user_id || '')) || !Number.isFinite(token.expires_in) || token.expires_in <= 0 || token.expires_in > 366 * 86400) return redirect(config, 'fallo');
        const { data: saved, error: saveError } = await db.rpc('gallery_finish_mp_oauth', {
          p_artist_id: pending.artist_id, p_state_hash: hash(state), p_mp_user_id: String(token.user_id), p_mode: config.mode,
          p_credentials_ciphertext: seal(JSON.stringify({ access_token: token.access_token, refresh_token: token.refresh_token }), config.key, `seller:${pending.artist_id}:${config.mode}`),
          p_expires_at: new Date(now() + token.expires_in * 1000).toISOString(),
        });
        return redirect(config, !saveError && saved === true ? 'conectado' : 'fallo');
      } catch { return config ? redirect(config, 'fallo') : json({ error: 'La conexión con Mercado Pago necesita configuración.' }, 503); }
    },
    async remove(request) {
      if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405, { Allow: 'POST' });
      try {
        const config = configuration(env), db = database();
        const user = await authenticate(request, config, db);
        const { error } = await db.rpc('gallery_remove_mp_connection', { p_artist_id: user.id });
        if (error) throw fail('No pudimos quitar la conexión. Actualizá el estado antes de reintentar.', 503);
        return json({ removed: true });
      } catch (error) { return json({ error: error.status ? error.message : 'No pudimos quitar la conexión.' }, error.status || 503); }
    },
  };
}
