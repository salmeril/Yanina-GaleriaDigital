import { backend } from './backend';
import { boundedFetch } from './network';
import { readWithDeadline } from './admin-requests';

export const percentLabel = bps => bps == null ? 'Pendiente de definir' : `${(bps / 100).toLocaleString('es-AR')} %`;
export function commissionBps(value) {
  if (!String(value).trim()) return null;
  const clean = String(value).trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(clean) || Number(clean) > 100) throw new Error('Indicá un porcentaje entre 0 y 100, con hasta dos decimales.');
  return Math.round(Number(clean) * 100);
}
export async function loadSellerCommerce(userId) {
  return readWithDeadline(async () => {
    const [settings, status] = await Promise.all([
      backend.from('gallery_seller_settings').select('*').eq('artist_id', userId).maybeSingle(),
      backend.rpc('gallery_commerce_status'),
    ]);
    if (settings.error) throw settings.error;
    if (status.error) throw status.error;
    return { settings: settings.data || { artist_id: userId, offers_pickup: false, offers_shipping: false, dispatch_days: 5, delivery_notes: '' }, status: status.data };
  });
}
export async function saveSellerCommerce(userId, previous, fields) {
  const query = previous.version
    ? backend.from('gallery_seller_settings').update(fields).eq('artist_id', userId).eq('version', previous.version)
    : backend.from('gallery_seller_settings').insert({ ...fields, artist_id: userId });
  const { data, error } = await query.select().maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Las modalidades cambiaron en otra pestaña. Actualizá antes de guardar.');
  return data;
}
export async function serverMarketplaceStatus() {
  try {
    const response = await boundedFetch('/.netlify/functions/marketplace-status', { cache: 'no-store' }, { timeoutMs: 6000 });
    return response.ok ? await response.json() : { configured: false };
  } catch { return { configured: false }; }
}
export async function marketplaceAction(action) {
  const { data, error } = await backend.auth.getSession();
  if (error || !data.session) throw new Error('Ingresá a tu cuenta para vincular cobros.');
  const response = await boundedFetch(`/.netlify/functions/mp-${action}`, {
    method: 'POST', headers: { Authorization: `Bearer ${data.session.access_token}` },
  }, { timeoutMs: 25000 });
  let result;
  try { result = await response.json(); } catch { throw new Error('La conexión de cobros estará disponible después de configurar el servidor en Netlify.'); }
  if (!response.ok) throw new Error(result.error || 'No pudimos completar esta acción.');
  return result;
}
export async function loadCommerceAdmin() {
  return readWithDeadline(async () => {
    const { data, error } = await backend.rpc('gallery_admin_commerce');
    if (error) throw error;
    return data;
  });
}
export async function saveCommission(config, bps) {
  const { data, error } = await backend.rpc('gallery_set_commission', { p_version: config.version, p_commission_bps: bps });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || !row.version) throw new Error('Actualizá la configuración para comprobar el guardado.');
  return row;
}
