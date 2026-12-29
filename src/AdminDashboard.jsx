import SearchBox from "./SearchBox";
import { matches } from "./discovery";
import SystemStatus from "./SystemStatus";
import { WorkFacts, WorkMedia } from "./WorkPresentation";
import React, { useEffect, useRef, useState } from "react";
import { loadAdmin, reviewWork, updateMembership, friendlyError } from "./backend";
import { formatPrice } from "./data";

const participationLabels = { pendiente: "Pendiente de habilitación", habilitada: "Habilitada", suspendida: "Suspendida para publicación" };
const isEnabled = membership => membership?.status === "habilitada" && (!membership.valid_until || new Date(membership.valid_until) > new Date());

export default function AdminDashboard({ user, onCatalogChange }) {
  const [data, setData] = useState(null);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("revision");
  const [savingKey, setSavingKey] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [refreshError, setRefreshError] = useState("");
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState(null);
  const request = useRef(0);
  const mounted = useRef(false);
  const inFlight = useRef(false);
  const busy = Boolean(savingKey);
  async function refresh() {
    const revision = ++request.current;
    setRefreshing(true);
    try {
      const next = await loadAdmin();
      if (mounted.current && request.current === revision) { setData(next); setRefreshError(""); }
    } catch (failure) {
      if (mounted.current && request.current === revision) setRefreshError(friendlyError(failure));
    } finally {
      if (mounted.current && request.current === revision) setRefreshing(false);
    }
  }
  useEffect(() => {
    mounted.current = true;
    refresh();
    return () => { mounted.current = false; request.current += 1; };
  }, []);
  async function act(operation, success, key, apply) {
    if (inFlight.current) return;
    inFlight.current = true;
    request.current += 1;
    setRefreshing(false);
    setSavingKey(key); setError(""); setMessage(""); setFeedback(null);
    try {
      const row = await operation();
      if (!row) throw new Error("No se recibió la confirmación. Actualizá el panel antes de volver a guardar.");
      if (!mounted.current) return;
      setData(current => apply(current, row));
      setMessage(success); setFeedback({ key, text: success });
      // La respuesta de la escritura confirma el cambio; la lectura posterior no la bloquea.
      refresh();
      Promise.resolve().then(() => onCatalogChange()).catch(() => {});
    } catch (failure) {
      if (mounted.current) {
        const text = friendlyError(failure);
        setError(text); setFeedback({ key, error: true, text });
      }
    } finally {
      inFlight.current = false;
      if (mounted.current) setSavingKey("");
    }
  }
  const pending = data?.works.filter(work => work.status === "revision") || [];
  const drafts = data?.works.filter(work => ["borrador", "cambios"].includes(work.status)) || [];
  const approved = data?.works.filter(work => work.status === "publicada") || [];
  const byArtist = new Map(data?.profiles.map(profile => [profile.id, profile]));
  const requests = new Set(data?.memberships.filter(m=>m.status==="pendiente" && m.requested_at).map(m=>m.artist_id));
  const members = tab==="artistas" || tab==="solicitudes";
  const people = (data?.profiles || []).filter(person => (tab!=="solicitudes" || requests.has(person.id)) && matches(query, person.name, person.email, person.discipline, person.id));
  const selectedWorks = (tab === "borradores" ? drafts : tab === "publicadas" ? approved : pending)
    .filter(work => matches(query, work.title, work.medium, byArtist.get(work.artist_id)?.name));
  return <section className="section wrap">
    <p className="eyebrow">Administración de la galería</p>
    <h1 className="page-title">Personas, obras<br />y <em>encuentros.</em></h1>
    <div className="dashboard-top"><p>{user.email}</p><a className="small-button" href="#/administrar-pedidos">Pedidos de prueba</a><a className="small-button" href="#/mi-espacio">Mi perfil y sesión</a><button className="text-button" disabled={busy || refreshing} onClick={refresh}>{refreshing ? "Actualizando panel…" : "Actualizar panel"}</button></div>
    <SystemStatus />
    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="save-confirmation" role="status">{message}</p>}
    {refreshError && <p className="form-error" role="alert">{data ? "No se pudo actualizar la lista. Se conserva el último estado disponible. " : ""}{refreshError}</p>}
    {!data ? <p className="empty-state">{refreshing ? "Cargando la administración…" : "Podés reintentar con Actualizar panel."}</p> : <>
      <div className="admin-stats"><div><strong>{data.profiles.length}</strong><span>Participantes</span></div><div><strong>{pending.length}</strong><span>Obras por revisar</span></div><div><strong>{approved.length}</strong><span>Obras aprobadas</span></div></div>
      <div className="filters" role="group" aria-label="Secciones de administración">{[["revision", `Obras por revisar (${pending.length})`], ["solicitudes", "Solicitudes ("+requests.size+")"], ["artistas", "Participantes"], ["borradores", `Borradores y cambios (${drafts.length})`], ["publicadas", `Obras aprobadas (${approved.length})`]].map(([id, label]) => <button key={id} aria-pressed={tab === id} onClick={() => { setTab(id); setQuery(""); }}>{label}</button>)}</div>
      <SearchBox label={members ? "Buscar por nombre, correo o disciplina" : "Buscar por obra, técnica o artista"}
        query={query} onQuery={setQuery} onReset={query ? () => setQuery("") : null}
        count={members ? people.length : selectedWorks.length} />
      {members ? <>
        <p className="delivery-note">Habilitar a una persona le permite enviar obras a revisión. Cada obra se publica después de ser enviada y aprobada.</p>
        {tab==="solicitudes" && data.memberships.some(m=>!("requested_at" in m)) && <p className="form-error">Para activar las solicitudes, ejecutá supabase/actualizar-v0.8.sql en el SQL Editor de Supabase.</p>}
        {data.contactsWarning && <p className="form-error" role="alert">{data.contactsWarning}</p>}
        {!people.length && <p className="empty-state">No encontramos participantes.</p>}
        <div className="admin-members">{people.map(profile => {
          const membership = data.memberships.find(item => item.artist_id === profile.id);
          const key = `membership:${profile.id}`;
          return membership && <MembershipCard key={`${profile.id}-${membership.version}`} profile={profile} membership={membership} busy={busy} saving={savingKey === key} feedback={feedback?.key === key ? feedback : null} onSave={status => act(() => updateMembership(membership, status), "Participación guardada. La persona debe actualizar Mi espacio para ver su habilitación.", key, (current, row) => ({ ...current, memberships: current.memberships.map(old => old.artist_id === row.artist_id ? row : old) }))} />;
        })}</div>
      </> : <>
        <p className="delivery-note">{tab === "borradores" ? "Estas obras ya están guardadas y todavía no fueron enviadas, o están siendo corregidas. Solo se muestran aquí para seguimiento administrativo; no aparecen en el catálogo público." : "Revisá las imágenes, los datos y el precio sugerido. Podés aprobar o devolver con una observación."}</p>
        <div className="admin-reviews">{selectedWorks.map(work => {
          const artist = data.profiles.find(profile => profile.id === work.artist_id);
          const membership = data.memberships.find(item => item.artist_id === work.artist_id);
          const key = `work:${work.id}`;
          return tab === "borradores" ? <AwaitingWorkCard key={`${work.id}-${work.version}`} work={work} artist={artist} enabled={isEnabled(membership)} onParticipants={() => { setQuery(artist?.name || ""); setTab("artistas"); }} /> : <ReviewCard key={`${work.id}-${work.version}`} work={work} artist={artist} canApprove={isEnabled(membership) && artist?.is_public} lastReview={data.reviews.find(review => review.work_id === work.id)} busy={busy} saving={savingKey === key} feedback={feedback?.key === key ? feedback : null} onDecision={(decision, note) => act(() => reviewWork(work, decision, note), decision === "publicada" ? "La obra quedó aprobada y publicada." : "Se enviaron las observaciones al espacio del artista.", key, (current, row) => ({ ...current, works: current.works.map(old => old.id === row.id ? { ...old, ...row } : old) }))} />;
        })}</div>
        {!selectedWorks.length && <div className="empty-state"><p>{query ? "Ninguna obra coincide con tu búsqueda." : "No hay obras en esta sección."}</p>{!query && tab === "revision" && drafts.length > 0 && <><p>Hay {drafts.length} obra(s) guardada(s) que todavía no están listas para revisar.</p><button className="small-button" onClick={() => setTab("borradores")}>Ver borradores y cambios</button></>}</div>}
      </>}
    </>}
  </section>;
}

function AwaitingWorkCard({ work, artist, enabled, onParticipants }) {
  return <article className="admin-review account-box"><WorkMedia work={work} /><div>
    <p className="eyebrow">{work.status === "cambios" ? "En corrección" : "Borrador · pendiente de envío"}</p><h2>{work.title}</h2><p>{artist?.name || "Artista"} · {work.medium}</p><p className="preserve-lines">{work.details}</p><WorkFacts work={work} /><p><strong>{formatPrice(work.price)} ARS</strong></p>
    <div className="pilot-note"><strong>Para que pase a revisión</strong><p>{!enabled ? "Primero habilitá la participación de esta persona. Después debe recargar Mi espacio, activar su perfil público y presionar Enviar a revisión en esta obra." : !artist?.is_public ? "La participación está habilitada. La persona debe activar y guardar su perfil público y después presionar Enviar a revisión en esta obra." : !work.cover_path ? "La participación está habilitada y el perfil es público. Falta guardar una portada antes de enviar la obra a revisión." : "La participación está habilitada. La persona debe entrar a Mi espacio, actualizar su panel y presionar Enviar a revisión en esta obra."}</p>{!enabled && <button className="small-button" onClick={onParticipants}>Ver participantes</button>}</div>
  </div></article>;
}

function MembershipCard({ profile, membership, busy, saving, feedback, onSave }) {
  const [status, setStatus] = useState(membership.status);
  return (
    <form
      className="account-box creator-form"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(status);
      }}
    >
      <h2>{profile.name}</h2>
      {membership.status==="pendiente" && <p className="favorite-total">{membership.requested_at ? "Solicitó ser artista el "+new Date(membership.requested_at).toLocaleDateString("es-AR") : "Comprador · Sin solicitud registrada"}</p>}
      <p>{profile.discipline || "Disciplina pendiente de completar"}</p>
      <div className="participant-contact">{profile.email ? <><a href={`mailto:${encodeURIComponent(profile.email)}`}>{profile.email}</a><small>{profile.email_confirmed ? "Correo confirmado" : "Correo pendiente de confirmación"}</small></> : <p>Correo no disponible en esta consulta.</p>}</div>
      <p className="stored-participation">Estado guardado: <strong>{participationLabels[membership.status]}</strong></p>
      <small className="user-id">Cuenta {profile.id}</small>
      <p className="delivery-note">
        Perfil{" "}
        {profile.is_public
          ? "marcado como público por el artista"
          : "privado por decisión del artista"}
        .
      </p>
      <label>
        Participación
        <select
          value={status}
          disabled={busy}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="pendiente">Pendiente de habilitación</option>
          <option value="habilitada">Habilitada</option>
          <option value="suspendida">Suspendida para publicación</option>
        </select>
      </label>
      <button
        className="button"
        disabled={busy || status === membership.status}
      >
        {saving ? "Guardando participación…" : "Guardar participación"}
      </button>
      {!busy && status === membership.status && <small>No hay cambios pendientes por guardar.</small>}
      {feedback && <p className={feedback.error ? "form-error" : "save-confirmation"} role={feedback.error ? "alert" : "status"}>{feedback.text}</p>}
      {isEnabled(membership) && <p className="delivery-note">La persona ya puede enviar obras a revisión. Si ve un aviso anterior, debe actualizar Mi espacio. Habilitar la participación no publica sus obras automáticamente.</p>}
    </form>
  );
}

function ReviewCard({
  work,
  artist,
  canApprove,
  lastReview,
  busy,
  saving,
  feedback,
  onDecision,
}) {
  const [error, setError] = useState("");
  function submit(event) {
    event.preventDefault();
    const decision = event.nativeEvent.submitter?.value;
    const note = String(
      new FormData(event.currentTarget).get("note") || "",
    ).trim();
    if (!decision) {
      setError("Elegí Aprobar o Solicitar cambios.");
      return;
    }
    if (decision === "cambios" && !note) {
      setError("Escribí qué necesitás que cambie el artista.");
      return;
    }
    setError("");
    onDecision(decision, note);
  }
  return (
    <article className="admin-review account-box">
      <div className="review-preview">
        <WorkMedia key={work.id} work={work} fallback={<p className="delivery-note">La portada no se pudo abrir. Actualizá el panel antes de decidir.</p>} />
      </div>
      <div>
        <p className="eyebrow">
          {work.status === "revision"
            ? "Pendiente de revisión"
            : "Obra aprobada"}
        </p>
        <h2>{work.title}</h2>
        <p className="artist-credit">
          {artist?.name || "Artista"} · {work.medium}
        </p>
        <p className="review-description preserve-lines">{work.details}</p>
        <WorkFacts work={work} />
        <p>
          <strong>
            Precio sugerido por el artista {formatPrice(work.price)} ARS
          </strong>
        </p>
        {lastReview?.note && (
          <p className="review-note">
            <strong>Última observación</strong>
            <br />
            {lastReview.note}
          </p>
        )}
        <form className="creator-form" onSubmit={submit}>
          <label>
            Observación para el artista
            <textarea
              name="note"
              maxLength="1500"
              rows="3"
              placeholder="Indicá cambios de presentación, datos o precio cuando haga falta."
            />
          </label>
          <p className="form-error" role="alert">
            {error}
          </p>
          <div className="account-actions">
            {work.status === "revision" && (
              <button
                name="decision"
                value="publicada"
                className="button"
                disabled={busy || !canApprove || !work.image}
              >
                {saving ? "Guardando decisión…" : "Aprobar y publicar"}
              </button>
            )}
            <button
              name="decision"
              value="cambios"
              className="small-button"
              disabled={busy}
            >
              {work.status === "publicada"
                ? "Retirar y solicitar cambios"
                : "Solicitar cambios"}
            </button>
          </div>
          {feedback && <p className={feedback.error ? "form-error" : "save-confirmation"} role={feedback.error ? "alert" : "status"}>{feedback.text}</p>}
          {work.status === "revision" && !canApprove && (
            <p className="delivery-note">
              Para aprobar, la participación debe estar habilitada y el perfil
              marcado como público.
            </p>
          )}
        </form>
      </div>
    </article>
  );
}
