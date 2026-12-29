import React, { useEffect, useRef, useState } from 'react';
import { friendlyError } from './backend';
import { loadSellerCommerce, saveSellerCommerce, serverMarketplaceStatus, marketplaceAction, percentLabel } from './commerce';

export default function SellerCommerce({ userId }) {
  const [data, setData] = useState(null), [error, setError] = useState(''), [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false), [loading, setLoading] = useState(true), [revision, setRevision] = useState(0);
  const [server, setServer] = useState({ configured: false });
  const flight = useRef(false);
  useEffect(() => {
    let active = true;
    setLoading(true);
    loadSellerCommerce(userId).then(next => { if (active) { setData(next); setError(''); } })
      .catch(failure => { if (active) setError(friendlyError(failure)); }).finally(() => { if (active) setLoading(false); });
    serverMarketplaceStatus().then(value => { if (active) setServer(value); });
    return () => { active = false; };
  }, [userId, revision]);
  useEffect(() => {
    const url = new URL(location.href), result = url.searchParams.get('cobros');
    if (!result) return;
    const messages = { conectado: 'Volviste de Mercado Pago. Comprobá el estado de tu conexión debajo.', cancelado: 'Cancelaste la vinculación. Podés hacerla más adelante.', 'sesion-invalida': 'El intento venció o se abrió desde otro navegador. Volvé a iniciar la conexión.', fallo: 'No se pudo completar la vinculación. Volvé a iniciarla; si persiste, avisale al equipo.' };
    setMessage(messages[result] || 'Actualizá para comprobar tu conexión.');
    url.searchParams.delete('cobros'); history.replaceState(history.state, '', url);
  }, []);
  async function save(event) {
    event.preventDefault(); if (flight.current) return;
    const values = new FormData(event.currentTarget);
    flight.current = true; setBusy(true); setError(''); setMessage('');
    try {
      const dispatch = Number(values.get('dispatch_days'));
      if (!Number.isInteger(dispatch) || dispatch < 0 || dispatch > 60) throw new Error('Indicá entre 0 y 60 días de preparación.');
      const settings = await saveSellerCommerce(userId, data.settings, {
        offers_pickup: values.has('offers_pickup'), offers_shipping: values.has('offers_shipping'), dispatch_days: dispatch,
        delivery_notes: String(values.get('delivery_notes') || '').trim(),
      });
      setData(current => ({ ...current, settings })); setMessage('Guardamos tus modalidades de entrega. Todavía no se generan pedidos ni envíos.');
    } catch (failure) { setError(friendlyError(failure)); }
    finally { flight.current = false; setBusy(false); }
  }
  async function connect() {
    if (flight.current) return;
    flight.current = true; setBusy(true); setError(''); setMessage('');
    try {
      const result = await marketplaceAction('start'), url = new URL(result.url);
      if (url.origin !== 'https://auth.mercadopago.com.ar' || url.pathname !== '/authorization') throw new Error('No pudimos validar la dirección de Mercado Pago.');
      location.assign(url.href);
    } catch (failure) { setError(friendlyError(failure)); }
    finally { flight.current = false; setBusy(false); }
  }
  async function remove() {
    if (flight.current) return;
    if (!confirm('¿Querés quitar la conexión de cobros guardada en esta web? También podés revocar el permiso desde tu cuenta de Mercado Pago.')) return;
    flight.current = true; setBusy(true); setError('');
    try {
      await marketplaceAction('remove');
      setData(current => ({ ...current, status: { ...current.status, connection: null } }));
      setMessage('Quitamos la conexión de esta web. Para revocar la autorización de la aplicación, hacelo también desde Mercado Pago.');
    } catch (failure) { setError(friendlyError(failure)); }
    finally { flight.current = false; setBusy(false); }
  }
  const connection = data?.status?.connection;
  const expired = connection && new Date(connection.expires_at).getTime() <= Date.now();
  return <details className="seller-details account-box commerce-panel">
    <summary><span>Cobros y entregas</span><small>Prepará tu cuenta para vender</small></summary>
    <p className="auth-private">Cada artista cobrará en su cuenta de Mercado Pago y la galería recibirá una comisión. Estamos preparando esta etapa; todavía no se pueden realizar compras.</p>
    {loading && <p role="status">Cargando tus preferencias…</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="save-confirmation" role="status">{message}</p>}
    {!loading && !data && <button className="small-button" onClick={() => setRevision(value => value + 1)}>Reintentar</button>}
    {data && <>
      <div className="commerce-status-grid"><div><strong>Cuenta de cobro</strong><p>{connection ? expired ? 'Autorización vencida · volvé a vincular' : `Vinculada · ${connection.mode === 'sandbox' ? 'pruebas' : 'producción'}` : 'Sin vincular'}</p></div><div><strong>Comisión de la galería</strong><p>{percentLabel(data.status.commission_bps)}</p></div></div>
      <p className="auth-private">La tarifa de Mercado Pago es adicional a la comisión de la galería. Vincular tu cuenta guarda una autorización; no inicia un cobro ni habilita ventas.</p>
      {server.configured ? <button className="small-button" type="button" disabled={busy} onClick={connect}>{busy ? 'Procesando…' : connection ? 'Volver a vincular Mercado Pago' : `Vincular Mercado Pago${server.mode === 'sandbox' ? ' · pruebas' : ''}`}</button> : <p className="delivery-note">El equipo está preparando la conexión con Mercado Pago. Podés guardar tus preferencias de entrega mientras tanto.</p>}
      {connection && <button className="text-button" type="button" disabled={busy} onClick={remove}>Quitar conexión de esta web</button>}
      <form className="creator-form" key={data.settings.version || 'new'} onSubmit={save}>
        <fieldset className="auth-fields" disabled={busy}>
          <legend>Obras físicas</legend>
          <p className="auth-private">Marcá las opciones que podrías ofrecer. Sin selección, la modalidad queda pendiente. No hay correo ni tarifas automáticas configurados.</p>
          <label className="checkbox-label"><input type="checkbox" name="offers_pickup" defaultChecked={data.settings.offers_pickup} />Puedo coordinar retiro con el comprador</label>
          <label className="checkbox-label"><input type="checkbox" name="offers_shipping" defaultChecked={data.settings.offers_shipping} />Puedo preparar la obra para un envío a coordinar</label>
          <label>Días hábiles que necesitás para preparar la obra<input name="dispatch_days" type="number" min="0" max="60" step="1" required defaultValue={data.settings.dispatch_days} /><small>Preparación y embalaje. El tiempo de viaje del correo se define aparte.</small></label>
          <label>Notas para preparar tus entregas · privadas<textarea name="delivery_notes" maxLength="1000" rows="3" defaultValue={data.settings.delivery_notes} placeholder="Ej.: embalaje especial, horarios disponibles para coordinar." /></label>
          <p className="auth-private">La dirección de origen se completa en Datos personales y de venta. No se publica en tu perfil.</p>
          <button className="button">{busy ? 'Guardando…' : 'Guardar preferencias de entrega'}</button>
        </fieldset>
      </form>
      <div className="pilot-note"><strong>Obras digitales y música</strong><p>Las muestras del catálogo no son el archivo vendido. La entrega privada al comprador se incorporará junto con los pedidos y la confirmación de pago.</p></div>
      <button className="text-button" disabled={busy} onClick={() => setRevision(value => value + 1)}>Actualizar estado de cobros</button>
    </>}
  </details>;
}
