import React, { useState } from "react";
import { backend, friendlyError } from "./backend";
import { brand } from "./brand";
export default function SystemStatus() {
  const [checks, setChecks] = useState([]);
  const [busy, setBusy] = useState(false);
  async function check() {
    if (busy) return;
    setBusy(true);
    const queries = [
      ["Perfiles y enlaces", () => backend.from("gallery_profiles").select("id,avatar_path,public_location,website,instagram").limit(0)],
      ["Ficha de obras", () => backend.from("gallery_works").select("id,gallery_images,year,dimensions,framing,delivery,file_format,resolution,license,deliverables,duration_seconds,availability").limit(0)],
      ["Participantes y revisión", () => backend.from("gallery_memberships").select("artist_id,status").limit(0)],
    ];
    queries.push(["Solicitudes de artista · versión 0.8", () => backend.from("gallery_memberships").select("requested_at").limit(0)]);
    queries.push(["Pedidos de prueba · versión 0.9", async () => {
      const {data,error}=await backend.auth.getSession();
      if(error || !data.session) throw error || new Error("Volvé a ingresar.");
      return backend.rpc("gallery_trial_inbox",{p_owner:data.session.user.id,p_view:"admin",p_filter:"todos",p_page:0});
    }]);
    const results = await Promise.all(queries.map(async ([label, run]) => {
      try { const result = await run(); if (result.error) throw result.error; return { label, ok: true }; }
      catch (error) { return { label, ok: false, message: label.includes("0.9") && ["PGRST202","42883"].includes(error?.code) ? "Ejecutá supabase/actualizar-v0.9.sql en el SQL Editor del proyecto." : friendlyError(error) }; }
    }));
    setChecks(results); setBusy(false);
  }
  return <details className="system-status account-box"><summary>Preparar la prueba con artistas</summary>
    <p>Versión {brand.version}. Comprobá que el panel pueda consultar las tablas y los campos necesarios.</p>
    <button type="button" className="small-button" onClick={check} disabled={busy || !backend}>{busy ? "Comprobando…" : "Comprobar conexión y estructura"}</button>
    <ul aria-live="polite">{checks.map(item => <li key={item.label}><strong>{item.label}: {item.ok ? "consulta disponible" : "revisar"}</strong>{item.message && <p>{item.message}</p>}</li>)}</ul>
    <p className="auth-private">Esta consulta no prueba el envío de correos, CAPTCHA ni la carga de archivos. Confirmalos con una cuenta de prueba y una obra antes de invitar al grupo.</p>
    <div className="help-faq"><details><summary>Cómo darle administración a Yanina</summary><ol><li>Que cree su cuenta y confirme el correo desde la web.</li><li>Desde el SQL Editor del proyecto, ejecutá supabase/asignar-admin.sql con su correo en lugar de EMAIL_DEL_ADMIN.</li><li>Que cierre sesión y vuelva a ingresar. Aparecerá Administración.</li></ol><p>Agregar a Yanina conserva tu acceso. Habilitarla como participante es un permiso distinto.</p></details></div>
    <a className="text-link" href="#/ayuda">Ver la guía para participantes</a>
  </details>;
}
