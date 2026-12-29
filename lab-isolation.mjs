// Identificador público del proyecto en uso. No es una credencial.
const protectedRef = 'yqyolruokpsehwyypzah';
export function labOrigin(raw, inherited) {
  if (!raw) return '';
  const match = /^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/.exec(raw);
  if (!match || match[1] === protectedRef ||
      (inherited && new URL(inherited).origin === new URL(raw).origin)) {
    throw new Error('Usá la URL de un proyecto Supabase nuevo y exclusivo para pruebas.');
  }
  return new URL(raw).origin;
}

// Las funciones no heredan credenciales normales ni admiten cobros en producción.
export function labServer(env) {
  const origin = labOrigin(env.LAB_SUPABASE_URL, env.SUPABASE_URL || env.VITE_SUPABASE_URL);
  const site = env.LAB_SITE_URL;
  if (!origin || !site || new URL(site).hostname === 'monumental-frangollo-5a2461.netlify.app' ||
      (env.VITE_LAB_SUPABASE_URL && labOrigin(env.VITE_LAB_SUPABASE_URL) !== origin) ||
      (env.LAB_MP_MODE && env.LAB_MP_MODE !== 'sandbox')) return {};
  return {
    PUBLIC_SITE_URL: site, SUPABASE_URL: origin,
    SUPABASE_SERVICE_ROLE_KEY: env.LAB_SUPABASE_SERVICE_ROLE_KEY,
    MP_CLIENT_ID: env.LAB_MP_CLIENT_ID, MP_CLIENT_SECRET: env.LAB_MP_CLIENT_SECRET,
    MP_TOKEN_ENCRYPTION_KEY: env.LAB_MP_TOKEN_ENCRYPTION_KEY, MP_MODE: 'sandbox',
  };
}
