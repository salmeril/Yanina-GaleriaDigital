import { CollectionNote } from "./CollectionViews";
import React, { useEffect, useRef, useState } from "react";
import {
  backend,
  recoveryLink,
  loadWorkspace,
  hydrateProfiles,
  loadMembership,
  saveProfile,
  setWorkStatus,
  friendlyError,
} from "./backend";
import { formatPrice } from "./data";
import AdminDashboard from "./AdminDashboard";
import WorkForm from "./WorkForm";
import { profileFields } from "./work-details";
import { ShareProfile } from "./ProfileLinks";
import AccessForm from "./AccessForm";
import SellerDetails from "./SellerDetails";
import AvatarPicker from "./Avatar";
import { readWithDeadline } from "./admin-requests";
import useUnsavedChanges, { confirmDiscard } from "./useUnsavedChanges";

export function useAccount() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(Boolean(backend));
  const [recovery, setRecovery] = useState(recoveryLink);
  const [error, setError] = useState("");
  const [role, setRole] = useState(null);
  useEffect(() => {
    if (!backend) return;
    let active = true;
    let revision = 0;
    const {
      data: { subscription },
    } = backend.auth.onAuthStateChange((event, next) => {
      if (!active) return;
      revision += 1;
      setSession(next);
      setError("");
      setLoading(false);
      if (event === "PASSWORD_RECOVERY") {
        setRecovery(true);
        location.hash = "/mi-espacio";
      }
      if (event === "SIGNED_OUT") setRecovery(false);
      if (next && !location.hash.startsWith("#/"))
        location.hash = "/mi-espacio";
    });
    readWithDeadline(() => backend.auth.getSession())
      .then(({ data, error: failure }) => {
        if (!active || revision) return;
        if (failure) setError(friendlyError(failure));
        setSession(data.session);
        setLoading(false);
      })
      .catch((failure) => {
        if (active && !revision) {
          setError(friendlyError(failure));
          setLoading(false);
        }
      });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    let active = true;
    setRole(null);
    const userId = session?.user.id;
    if (backend && userId) {
      readWithDeadline(() => backend.rpc("gallery_is_admin"))
        .then(({ data, error: failure }) => {
          if (active)
            setRole({
              userId,
              isAdmin: Boolean(data),
              error: failure ? friendlyError(failure) : "",
            });
        })
        .catch((failure) => {
          if (active)
            setRole({ userId, isAdmin: false, error: friendlyError(failure) });
        });
    }
    return () => {
      active = false;
    };
  }, [session?.user.id]);
  return {
    session,
    loading: loading || Boolean(session && role?.userId !== session.user.id),
    isAdmin: Boolean(
      session && role?.userId === session.user.id && role?.isAdmin,
    ),
    recovery,
    error: error || role?.error || "",
    finishRecovery: () => setRecovery(false),
  };
}

export default function Workspace({
  account,
  list,
  onCatalogChange,
  adminOnly = false,
  accessMode = "login",
  isAccessRoute = false,
}) {
  const [passwordChange, setPasswordChange] = useState(false);
  useEffect(() => {
    if (account.session && !account.recovery && isAccessRoute)
      location.hash = "/mi-espacio";
  }, [account.session, account.recovery, isAccessRoute]);
  if (account.loading)
    return (
      <section className="section wrap" role="status">
        Comprobando tu sesión…
      </section>
    );
  if (account.error)
    return (
      <section className="section wrap">
        <p className="form-error" role="alert">
          {account.error}
        </p>
        <button className="button" onClick={() => location.reload()}>
          Volver a intentar
        </button>
      </section>
    );
  if (!account.session)
    return (
      <section className="section wrap auth-layout">
        <div className="auth-intro">
          <p className="eyebrow">Compradores, artistas y compositores</p>
          <h1 className="page-title">Un lugar para<br /><em>el arte.</em></h1>
          <p className="lead">Tu colección, tus artistas y tu lugar para crear.</p>
          <ul className="auth-benefits">
            <li>Guardá obras en favoritos y seguí a sus artistas.</li>
            <li>Probá el carrito con una selección por artista.</li>
            <li>Solicitá ser artista para publicar tus obras.</li>
          </ul>
          <p className="auth-private">Tu cuenta empieza con un perfil privado. La publicación de obras requiere revisión de la galería.</p><a className="text-link" href="#/ayuda">Cómo empezar en Arte en Línea</a>
          <a className="text-link" href="#/galeria">Seguir explorando las obras</a>
        </div>
        <AccessForm key={accessMode} mode={accessMode} />
      </section>
    );
  if (account.recovery || passwordChange)
    return (
      <section className="section wrap">
        <AccessForm
          mode="password"
          onPasswordSaved={() => {
            account.finishRecovery();
            setPasswordChange(false);
          }}
        />
      </section>
    );
  if (adminOnly) {
    if (!account.isAdmin)
      return (
        <section className="section wrap">
          <h1 className="page-title">
            Acceso de <em>administración.</em>
          </h1>
          <p className="lead">Tu cuenta no tiene permisos para este panel.</p>
          <a className="button" href="#/mi-espacio">
            Ir a mi espacio
          </a>
        </section>
      );
    return (
      <AdminDashboard
        user={account.session.user}
        onCatalogChange={onCatalogChange}
      />
    );
  }
  return (
    <ArtistDashboard
      list={list} isAdmin={account.isAdmin}
      key={account.session.user.id}
      user={account.session.user}
      onCatalogChange={onCatalogChange}
      onPasswordChange={() => setPasswordChange(true)}
    />
  );
}

function ArtistDashboard({ list, isAdmin, user, onCatalogChange, onPasswordChange }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [prepare, setPrepare] = useState(false);
  const [editing, setEditing] = useState(null);
  const [newKey, setNewKey] = useState(0);
  const [workFilter, setWorkFilter] = useState("todas");
  const avatarFile = useRef(null);
  const [profileDirty, setProfileDirty] = useState(false);
  const [workDirty, setWorkDirty] = useState(false);
  const [workBusy, setWorkBusy] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState(null);
  const [avatarPreparing, setAvatarPreparing] = useState(false);
  const unsaved = profileDirty || workDirty || avatarPreparing || workBusy || busy;
  useUnsavedChanges(unsaved);
  useEffect(() => {
    if (!pendingPhoto) return;
    const url = URL.createObjectURL(pendingPhoto.file);
    setData(current => current?.profile.avatar_path === pendingPhoto.path && !current.profile.avatar_url
      ? { ...current, profile: { ...current.profile, avatar_url: url } } : current);
    return () => URL.revokeObjectURL(url);
  }, [pendingPhoto]);
  const profileFlight = useRef(false);
  const [profileProgress, setProfileProgress] = useState("");
  const editorRef = useRef(null);
  const feedbackRef = useRef(null);
  useEffect(() => { if (message || error) { feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); feedbackRef.current?.focus({ preventScroll: true }); } }, [message, error]);
  const request = useRef(0);
  const profileDraft = useRef(false);
  profileDraft.current = profileDirty || avatarPreparing;
  const participationEnabled =
    data?.membership.status === "habilitada" &&
    (!data.membership.valid_until ||
      new Date(data.membership.valid_until) > new Date());

  async function refresh(reloadProfile = false) {
    const revision = ++request.current;
    try {
      const next = await loadWorkspace(user.id);
      if (request.current === revision) {
        if (reloadProfile && next.profile.version > (data?.profile.version || 0)) {
          setProfileDirty(false);
          avatarFile.current = null;
        }
        setData(current => ({
          ...next,
          profile: current && ((!reloadProfile && profileDraft.current) || current.profile.version > next.profile.version)
            ? current.profile : next.profile,
          membership: current?.membership?.version > next.membership.version ? current.membership : next.membership,
        }));
        setError("");
      }
    } catch (failure) {
      if (request.current === revision) setError(friendlyError(failure));
    }
  }
  useEffect(() => {
    refresh();
    return () => {
      request.current += 1;
    };
  }, [user.id]);
  useEffect(() => {
    let active = true;
    let latest = 0;
    const refreshParticipation = async () => {
      if (document.visibilityState === "hidden") return;
      const revision = ++latest;
      try {
        const membership = await loadMembership(user.id);
        if (active && revision === latest) setData(current => current && (!current.membership.version || membership.version >= current.membership.version) ? { ...current, membership } : current);
      } catch {
        // Conservar los datos y formularios actuales ante una consulta de fondo fallida.
      }
    };
    window.addEventListener("focus", refreshParticipation);
    const timer = setInterval(refreshParticipation, 30000);
    return () => { active = false; clearInterval(timer); window.removeEventListener("focus", refreshParticipation); };
  }, [user.id]);

  const requested = data?.membership.status === "pendiente" && data.membership.requested_at;
  const creator = Boolean(prepare || requested || data?.works.length || data?.profile.is_public ||
    (data && data.membership.status !== "pendiente") || workDirty || workBusy);
  async function applyForArtist() {
    if (busy || workBusy || avatarPreparing) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const { data: row, error } = await backend.rpc("gallery_request_artist",{p_owner:user.id});
      if (error) throw error;
      const membership = Array.isArray(row) ? row[0] : row;
      if (membership?.artist_id !== user.id || !membership.requested_at) throw new Error("Actualizá los datos para comprobar el estado.");
      setPrepare(true);
      setData(now=>now.membership.version > membership.version ? now : {...now,membership});
      setMessage("Solicitud enviada. Mientras la revisamos, podés preparar tu perfil y tus borradores.");
    } catch (e) { setError(friendlyError(e)); }
    finally { setBusy(false); }
  }

  async function updateProfile(event) {
    event.preventDefault();
    if (profileFlight.current || avatarPreparing || workBusy) return;
    const values = new FormData(event.currentTarget);
    const name = String(values.get("name")).trim();
    if (!name) {
      setError("Completá tu nombre.");
      return;
    }
    profileFlight.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const profile = await saveProfile(data.profile, {
        name,
        ...profileFields(values),
        discipline: String(values.get("discipline")).trim(),
        bio: String(values.get("bio")).trim(),
        is_public: values.has("is_public"),
      }, avatarFile.current, values.has("remove_avatar"), setProfileProgress);
      request.current++;
      const photo = avatarFile.current;
      avatarFile.current = null;
      setProfileDirty(false);
      if (photo || !profile.avatar_path)
        setPendingPhoto(photo && profile.avatar_path ? { file: photo, path: profile.avatar_path } : null);
      setData((current) => ({ ...current, profile }));
      setMessage(photo ? "Tu foto y tu perfil quedaron guardados." : "Tu perfil quedó guardado.");
      if (photo && profile.avatar_path) {
        void hydrateProfiles([profile]).then(([updated]) => {
          if (!updated?.avatar_url) return;
          setData(current => current?.profile.version === updated.version
            ? { ...current, profile: updated } : current);
        });
      }
      onCatalogChange();
    } catch (failure) {
      setError(friendlyError(failure));
    } finally {
      profileFlight.current = false; setProfileProgress("");
      setBusy(false);
    }
  }

  async function toggle(work) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const status = ["publicada", "revision"].includes(work.status)
        ? "borrador"
        : "revision";
      const changed = await setWorkStatus(work, status);
      setData(current => ({ ...current, works: current.works.map(item =>
        item.id === changed.id ? { ...item, ...changed } : item) }));
      setWorkFilter("todas");
      setMessage(
        status === "revision"
          ? "La obra se envió a revisión."
          : "La obra volvió a borrador.",
      );
      void refresh();
      onCatalogChange();
    } catch (failure) {
      setError(friendlyError(failure));
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    if (unsaved && !confirmDiscard()) return;
    setBusy(true);
    setError("");
    try {
      const { error: failure } = await backend.auth.signOut({ scope: "local" });
      if (failure) throw failure;
    } catch (failure) {
      setError(friendlyError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section wrap">
      <p className="eyebrow">Mi espacio</p>
      <h1 className="page-title">
        {creator ? <>Tu sala, <em>tu recorrido.</em></> : <>Tu <em>espacio.</em></>}
      </h1>
      <div className="dashboard-top">
        <p>{user.email}</p>
        <button
          className="text-button"
          onClick={() => { if (!unsaved || confirmDiscard()) onPasswordChange(); }}
          disabled={busy || workBusy}
        >
          Cambiar contraseña
        </button>
        <button className="small-button" onClick={logout} disabled={busy || workBusy}>
          Cerrar sesión
        </button>
      </div>
      <div className="action-feedback" ref={feedbackRef} tabIndex="-1">
        {error && <p className="form-error" role="alert">{error}</p>}
        {message && <p className="save-confirmation" role="status">{message}</p>}
      </div>
      {list && <div className="account-collection">
        <strong>{participationEnabled ? "Artista y comprador" : "Comprador"}{isAdmin ? " · Administración" : ""}</strong>
        <div className="collect-actions">
          <a className="small-button" href="#/favoritos">Favoritos ({list.favorites.length}) · Artistas ({list.following.length})</a>
          <a className="small-button" href="#/pedidos">Mis pedidos</a>
          {creator && <a className="small-button" href="#/ventas">Mis ventas</a>}
          <a className="small-button" href="#/pedido">Carrito ({list.cart.length})</a>
        </div>
        <CollectionNote list={list}/>
      </div>}
      {data?.membership.status === "pendiente" && <div className="pilot-note">
        {requested ? <><strong>Solicitud de artista en revisión</strong><p>Te avisamos acá cuando se habilite tu participación.</p></> :
        <><strong>¿Querés publicar tus obras?</strong>
          <p>La galería revisa tu solicitud antes de habilitar los envíos de obras.</p>
          <div className="collect-actions">
          {"requested_at" in data.membership ? <button className="small-button" disabled={busy || workBusy || avatarPreparing} onClick={applyForArtist}>Solicitar ser artista</button>
          : <p className="list-note">Las solicitudes desde la web todavía no están activas. Podés pedir la habilitación al equipo de la galería.</p>}
          {!creator && <button className="text-button" onClick={()=>setPrepare(true)}>Preparar mi perfil artístico</button>}
          </div>
        </>}
        <a className="text-link" href="#/ayuda">Guía para artistas</a>
      </div>}
      {creator && <SellerDetails userId={user.id}/>}
      <button className="text-button" onClick={() => {
        if (profileDraft.current && !window.confirm("Actualizar también el perfil descartará los cambios locales si existe una versión más nueva. ¿Continuar?")) return;
        void refresh(true);
      }} disabled={busy || workBusy || avatarPreparing}>
        Actualizar datos del panel
      </button>
      {!data ? (
        <p className="empty-state">
          {error
            ? "No se pudieron cargar tus datos. Podés reintentar con el botón de arriba."
            : "Cargando tu espacio…"}
        </p>
      ) : (
        <>
          {creator && <>
          <div className="membership-banner">
            <strong>
              Participación{" "}
              {
                {
                  pendiente: "pendiente de habilitación",
                  habilitada: participationEnabled ? "habilitada" : "vencida",
                  suspendida: "suspendida para publicación",
                }[data.membership.status]
              }
            </strong>
            <p>
              {participationEnabled
                ? "Podés preparar tus trabajos y enviarlos a revisión."
                : "Podés preparar tus borradores. La administración debe habilitar tu participación para enviarlos a revisión."}
            </p>

          </div>
          <div className="creator-progress" aria-label="Preparar tu sala">
            <div><strong>Tu perfil</strong><p>{data.profile.bio && data.profile.discipline ? "Presentación cargada" : "Completá tu disciplina y presentación"}</p></div>
            <div><strong>Tu catálogo</strong><p>{data.works.length ? `${data.works.length} obra(s) cargada(s)` : "Cargá tu primera obra"}</p></div>
            <div><strong>Tu sala pública</strong><p>{data.profile.is_public && participationEnabled ? `${data.works.filter(work => work.status === "publicada").length} obra(s) publicada(s)` : "Requiere perfil público y habilitación"}</p></div>
          </div>
          </>}
          <div className={creator ? "creator-grid" : "buyer-profile"}>
            <form
              className="creator-form account-box"
              onSubmit={updateProfile}
              onChange={() => setProfileDirty(true)}
              key={`${user.id}-${data.profile.version}`}
            >
              <h2>Tu perfil</h2>
              <fieldset className="auth-fields" disabled={busy || workBusy}>
              <AvatarPicker profile={data.profile} disabled={busy || workBusy} onFile={file => { avatarFile.current = file; }} onPreparing={setAvatarPreparing} />
              <label>
                {creator ? "Nombre artístico" : "Nombre o seudónimo"}
                <input
                  name="name"
                  required
                  maxLength="100"
                  defaultValue={data.profile.name}
                />
              </label>
              <div className="artist-fields" hidden={!creator}>
              <label>
                Disciplina
                <input
                  name="discipline"
                  maxLength="120"
                  defaultValue={data.profile.discipline}
                />
              </label>
              <label>
                Presentación
                <textarea
                  name="bio"
                  rows="5"
                  maxLength="1500"
                  defaultValue={data.profile.bio}
                />
              </label>
              <label>Ubicación pública · opcional<input name="public_location" maxLength="120" placeholder="Ej.: Buenos Aires, Argentina" defaultValue={data.profile.public_location} /><small>Solo lo que quieras mostrar; evitá escribir tu domicilio.</small></label>
              <label>Sitio web · opcional<input name="website" type="url" maxLength="300" placeholder="https://…" defaultValue={data.profile.website} /></label>
              <label>Instagram · opcional<input name="instagram" type="url" maxLength="300" placeholder="https://www.instagram.com/tuusuario/" defaultValue={data.profile.instagram} /></label>
              <label className="checkbox-label">
                <input
                  name="is_public"
                  type="checkbox"
                  defaultChecked={data.profile.is_public}
                />{" "}
                Mostrar mi perfil en el directorio público
              </label>
              <p className="delivery-note">
                Tu correo es privado. Al activar el perfil se muestran tu nombre
                artístico, foto, disciplina, presentación, ubicación pública y enlaces una vez habilitada tu
                participación. Si lo ocultás, tus obras también dejan de
                aparecer en el catálogo público.
              </p>
              </div>
              </fieldset>
              {profileDirty && !profileProgress && <p className="auth-private">Tenés cambios en tu perfil. Guardalos antes de salir.</p>}
              <p role="status">{profileProgress}</p>
              <button className="button" disabled={busy || workBusy || avatarPreparing}>
                {avatarPreparing ? "Preparando foto…" : profileProgress || "Guardar perfil"}
              </button>
              {data.profile.is_public &&
                participationEnabled && (
                  <a className="text-link" href={`#/artistas/${user.id}`}>
                    Ver mi sala
                  </a>
                )}
              {creator && <ShareProfile id={user.id} enabled={data.profile.is_public && participationEnabled} />}
            </form>
            {creator && <div className="account-box" ref={editorRef} tabIndex="-1">
              <h2>{editing ? "Editar obra" : "Cargar una obra"}</h2>
              <WorkForm
                key={editing?.id || `new-${newKey}`}
                userId={user.id}
                previous={editing}
                onBusy={setWorkBusy}
                locked={busy}
                onDirty={setWorkDirty}
                onSaved={saved => {
                  setData(current => ({ ...current, works: [saved, ...current.works.filter(work => work.id !== saved.id)] }));
                  setEditing(null);
                  setWorkDirty(false); setWorkFilter("todas"); setError("");
                  setNewKey((current) => current + 1);
                  setMessage("Guardamos «" + saved.title + "» como borrador. Para publicarla, enviala a revisión desde Tus obras.");
                  void refresh();
                  onCatalogChange();
                }}
                onCancel={() => { setWorkDirty(false); setEditing(null); }}
              />
            </div>}
          </div>
          {creator && <>
          <div className="room-heading">
            <h2>Tus obras</h2>
            {list?.mode==="account" && <button type="button" disabled={list.disabled} className="text-button" onClick={list.retry}>Actualizar favoritos</button>}
            <span>{data.works.length} trabajo(s)</span>
          </div>
          <p className="delivery-note">
            Enviá tus obras a revisión cuando tu participación esté habilitada,
            tu perfil sea público y tengan portada. La administración aprobará
            su publicación o te dejará una observación. Al editar una obra
            vuelve a borrador.
          </p>
          <div className="filters" role="group" aria-label="Filtrar tus obras">
            {Object.entries({ todas: "Todas", borrador: "Borradores", revision: "En revisión", cambios: "Con observaciones", publicada: "Publicadas" }).map(([key, label]) => <button key={key} aria-pressed={workFilter === key} onClick={() => setWorkFilter(key)}>{label} ({data.works.filter(work => key === "todas" || work.status === key).length})</button>)}
          </div>
          <div className="workspace-works">
            {data.works.filter(work => workFilter === "todas" || work.status === workFilter).map((work) => (
              <article className="draft-card" key={work.id}>
                {work.image && (
                  <img className="art-image" src={work.image} alt={work.alt} />
                )}
                <h3>{work.title}</h3>
                {list?.mode==="account" && <p className="favorite-total">Guardada en favoritos por {list.totals[work.id] || 0} {list.totals[work.id]===1?"persona":"personas"}</p>}
                <p>
                  {formatPrice(work.price)} ARS ·{" "}
                  {
                    {
                      publicada: "Publicada",
                      revision: "En revisión",
                      cambios: "Cambios solicitados",
                      borrador: "Borrador",
                    }[work.status]
                  }
                </p>
                {data.reviews.find((review) => review.work_id === work.id)
                  ?.note && (
                  <p className="review-note">
                    <strong>Última observación</strong>
                    <br />
                    {
                      data.reviews.find((review) => review.work_id === work.id)
                        .note
                    }
                  </p>
                )}
                {data.reviews.filter(review => review.work_id === work.id).length > 0 && <details className="review-history"><summary>Historial de revisión</summary><ul>{data.reviews.filter(review => review.work_id === work.id).map(review => <li key={review.id}><strong>{review.decision === "publicada" ? "Aprobada" : "Cambios solicitados"}</strong> · {new Date(review.created_at).toLocaleDateString("es-AR")}<p>{review.note || "Sin observaciones."}</p></li>)}</ul></details>}
                {!["publicada", "revision"].includes(work.status) && <p className="delivery-note">{!participationEnabled ? "Tu cuenta debe estar habilitada para enviar esta obra. Si el equipo ya lo hizo, usá Actualizar datos del panel." : !data.profile.is_public ? "Para enviar esta obra, activá y guardá Mostrar mi perfil en el directorio público." : !work.cover_path ? "Agregá y guardá una portada para enviar esta obra a revisión." : "La obra está guardada como borrador. Presioná Enviar a revisión para que el equipo pueda aprobarla."}</p>}
                {editing?.id === work.id && <p className="delivery-note">Terminá o cancelá la edición antes de cambiar el estado.</p>}
                <div className="account-actions">
                  <button
                    className="small-button"
                    disabled={busy || workBusy}
                    onClick={() => {
                      if (work.id !== editing?.id && workDirty && !confirmDiscard()) return;
                      if (work.id !== editing?.id) setWorkDirty(false);
                      setEditing(work);
                      setError("");
                      editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                      editorRef.current?.focus({ preventScroll: true });
                    }}
                  >
                    Editar
                  </button>
                  <button
                    className="small-button"
                    disabled={
                      busy || workBusy || editing?.id === work.id ||
                      (!["publicada", "revision"].includes(work.status) &&
                        (!data.profile.is_public ||
                          !work.cover_path ||
                          !participationEnabled))
                    }
                    onClick={() => toggle(work)}
                  >
                    {["publicada", "revision"].includes(work.status)
                      ? "Volver a borrador"
                      : "Enviar a revisión"}
                  </button>
                </div>
              </article>
            ))}
          </div>
          {data.works.length > 0 && !data.works.some(work => workFilter === "todas" || work.status === workFilter) && <p className="empty-state">No tenés obras en este estado.</p>}
          {!data.works.length && (
            <p className="empty-state">Todavía no cargaste obras.</p>
          )}
          </>}
        </>
      )}
    </section>
  );
}

