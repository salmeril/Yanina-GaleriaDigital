import React, { useEffect, useRef, useState } from 'react';
import { friendlyError } from './backend';
import { loadCommerceAdmin, saveCommission, commissionBps, percentLabel } from './commerce';

export default function CommerceAdmin() {
  const [data, setData] = useState(null), [error, setError] = useState(''), [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false), [revision, setRevision] = useState(0);
  const flight = useRef(false);
  useEffect(() => {
    let active = true;
    loadCommerceAdmin().then(result => { if (active) { setData(result); setError(''); } }).catch(failure => { if (active) setError(friendlyError(failure)); });
    return () => { active = false; };
  }, [revision]);
  async function save(event) {
    event.preventDefault(); if (flight.current) return;
    const value = new FormData(event.currentTarget).get('commission');
    flight.current = true; setBusy(true); setError(''); setMessage('');
    try {
      const config = await saveCommission(data.config, commissionBps(value));
      setData(current => ({ ...current, config })); setMessage('La comisión quedó guardada para preparar las ventas. Los cobros siguen sin habilitarse.');
    } catch (failure) { setError(friendlyError(failure)); }
    finally { flight.current = false; setBusy(false); }
  }
  return <div className="commerce-panel">
    <div className="pilot-note"><strong>Preparación de ventas</strong><p>Modelo: cada artista cobra en Mercado Pago y la galería recibe una comisión. Los pagos, pedidos y contrataciones de envío todavía no están habilitados.</p></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="save-confirmation" role="status">{message}</p>}
    <button className="small-button" disabled={busy} onClick={() => setRevision(value => value + 1)}>Actualizar preparación de vendedores</button>
    {!data && !error && <p role="status">Cargando vendedores…</p>}
    {data && <>
      <form className="creator-form account-box" key={data.config.version} onSubmit={save}>
        <h2>Comisión por venta</h2>
        <p>Actual: {percentLabel(data.config.commission_bps)}. La tarifa que cobre Mercado Pago se calcula aparte.</p>
        <label>Porcentaje de la galería · dejalo vacío para mantenerlo pendiente<input name="commission" type="text" inputMode="decimal" maxLength="6" disabled={busy} defaultValue={data.config.commission_bps == null ? '' : data.config.commission_bps / 100} placeholder="Pendiente" /></label>
        <button className="button" disabled={busy}>{busy ? 'Guardando…' : 'Guardar comisión'}</button>
      </form>
      <h2>Preparación de cada artista</h2>
      <div className="commerce-sellers">{data.sellers.map(seller => <article className="account-box" key={seller.artist_id}>
        <h3>{seller.name}</h3>
        <p>Cobros: {seller.payment_mode ? `${seller.payment_mode === 'sandbox' ? 'cuenta de pruebas' : 'cuenta de producción'} · ${new Date(seller.payment_expires_at) > new Date() ? 'vinculada' : 'autorización vencida'}` : 'sin vincular'}</p>
        <p>Entrega: {[seller.offers_pickup && 'retiro a coordinar', seller.offers_shipping && 'envío a coordinar'].filter(Boolean).join(' y ') || 'pendiente de definir'}</p>
        <p>Origen para envíos: {seller.has_shipping_address ? 'ficha completada' : 'falta completar la ficha privada'}</p>
        <p className="auth-private">La aprobación de las obras se administra en Obras por revisar.</p>
      </article>)}</div>
    </>}
  </div>;
}
