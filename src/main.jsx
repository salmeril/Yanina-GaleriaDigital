import SearchBox from "./SearchBox";
import { discover, matches } from "./discovery";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  artworks as initialArtworks,
  artists as initialArtists,
  workTypes,
  formatPrice,
} from "./data";
import "./styles.css";
import "./design.css";
import "./atmosphere.css";
import { backend, loadCatalog, friendlyError } from "./backend";
import Workspace, { useAccount } from "./Workspace";
import { accessRoutes } from "./AccessForm";
import PanelBoundary from "./PanelBoundary";
import { Avatar } from "./Avatar";
import "./accounts.css";
import { ProfileLinks, ShareProfile } from "./ProfileLinks";
import { WorkFacts, WorkMedia } from "./WorkPresentation";
import { canSelectWork, availabilityLabels } from "./work-details";
import "./creator.css";
import "./pilot.css";
import { brand, selectionDemoEnabled } from "./brand";
import HelpPage from "./HelpPage";

function ArtworkImage({ artwork, className = "" }) {
  const [failed, setFailed] = useState("");
  if (artwork.artist_id && (!artwork.image || failed === artwork.image))
    return <div className={`art-image media-unavailable ${className}`}>Portada temporalmente no disponible</div>;
  if (artwork.image)
    return (
      <img
        className={`art-image ${className}`}
        src={artwork.image}
        onError={() => setFailed(artwork.image)}
        alt={artwork.alt}
        loading="lazy"
      />
    );
  return (
    <div
      className={`art-image abstract ${artwork.palette} ${className}`}
      role="img"
      aria-label="Composición abstracta de demostración"
    >
      <span className="paint paint-one" />
      <span className="paint paint-two" />
      <span className="paint paint-three" />
      <span className="drawn-line" />
      <small className="sample-label">Imagen de ejemplo</small>
    </div>
  );
}

// Capas decorativas de color. La animación se resuelve enteramente en CSS.
function ColorMist({ hero = false }) {
  return (
    <div
      className={`color-mist${hero ? " color-mist-hero" : ""}`}
      aria-hidden="true"
    >
      <span className="mist-magenta" />
      <span className="mist-blue" />
      <span className="mist-gold" />
    </div>
  );
}

function Brand() {
  return <a className="brand brand-artelinea" href="#/" aria-label="Arte en Línea, inicio">
    <img className="arte-symbol" src="/marca/arte-en-linea.png" alt="" width="64" height="64" />
    <span className="brand-caption">Arte <span className="brand-line">en Línea</span><small>{brand.tagline}</small></span>
  </a>;
}

function App() {
  const [route, setRoute] = useState(() =>
    location.hash.startsWith("#/") ? location.hash.slice(1) : "/",
  );
  const [filter, setFilter] = useState("todas");
  const [query, setQuery] = useState("");
  const [artistQuery, setArtistQuery] = useState("");
  const [sort, setSort] = useState("recent");
  const [artworks, setArtworks] = useState(backend ? [] : initialArtworks);
  const [artists, setArtists] = useState(backend ? [] : initialArtists);
  const [catalogError, setCatalogError] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(Boolean(backend));
  const catalogRequest = useRef(0);
  const account = useAccount();
  const refreshCatalog = useCallback(async () => {
    if (!backend) return;
    const revision = ++catalogRequest.current;
    setCatalogLoading(true);
    try {
      const data = await loadCatalog();
      if (revision !== catalogRequest.current) return;
      setArtists(data.artists);
      setArtworks(data.artworks);
      setCatalogError("");
    } catch (error) {
      if (revision !== catalogRequest.current) return;
      setArtists([]);
      setArtworks([]);
      setCatalogError(friendlyError(error));
    } finally {
      if (revision === catalogRequest.current) setCatalogLoading(false);
    }
  }, []);
  useEffect(() => {
    refreshCatalog();
    const timer = setInterval(refreshCatalog, 8 * 60 * 1000);
    window.addEventListener("focus", refreshCatalog);
    return () => {
      catalogRequest.current += 1;
      clearInterval(timer);
      window.removeEventListener("focus", refreshCatalog);
    };
  }, [refreshCatalog, account.session?.user.id]);
  const [cart, setCart] = useState([]);
  const [selection, setSelection] = useState(null);
  const sharedId = route.match(/^\/obras\/([a-z0-9-]+)$/i)?.[1];
  const worksPage = route === "/galeria" || Boolean(sharedId);
  const [notice, setNotice] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const dialogRef = useRef(null);
  const mainRef = useRef(null);
  const firstRoute = useRef(true);
  const artist = artists.find((item) => route === `/artistas/${item.id}`);
  const knownRoute =
    [
      "/",
      "/galeria",
      "/artistas",
      "/yanina",
      "/mi-espacio",
      "/admin",
      "/pedido",
      "/ayuda",
    ].includes(route) || worksPage || route in accessRoutes || artist;
  const published = backend ? artworks.filter(work => work.status === "publicada") : artworks;
  const selected = published.find(work => work.id === (selection || sharedId));
  const results = discover(published, artists, {query, type:filter, sort});
  const people = artists.filter(person => matches(artistQuery, person.name, person.discipline, person.public_location));
  function resetSearch() { setQuery(""); setSort("recent"); setFilter("todas"); }
  function closeWork() {
    setSelection(null);
    if (location.hash.startsWith("#/obras/")) {
      history.replaceState(history.state, "", "#/galeria");
      setRoute("/galeria");
    }
  }
  const cartWorks = cart
    .map((id) => artworks.find((work) => work.id === id))
    .filter(work => work && canSelectWork(work));
  const subtotal = cartWorks.reduce((sum, work) => sum + work.price, 0);
  const hasPhysical = cartWorks.some((work) => work.type === "fisica");

  useEffect(() => {
    const navigate = () => {
      setRoute(location.hash.startsWith("#/") ? location.hash.slice(1) : "/");
      setSelection(null);
    };
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);

  useEffect(() => {
    const page = route === "/registro" ? "Crear cuenta" : route === "/ingresar" ? "Ingresar" : route === "/mi-espacio" ? "Mi espacio" : route === "/admin" ? "Administración" : route === "/ayuda" ? "Cómo participar" : artist?.name;
    document.title = page ? `${page} · ${brand.name}` : `${brand.name} · Galería colectiva`;
  }, [route, artist?.name]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    if (!firstRoute.current) mainRef.current?.focus({ preventScroll: true });
    firstRoute.current = false;
  }, [route]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            entry.target.classList.remove("pending");
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }
      },
      { threshold: 0.08 },
    );
    document.querySelectorAll(".reveal:not(.visible)").forEach((element) => {
      element.classList.add("pending");
      observer.observe(element);
    });
    return () => observer.disconnect();
  }, [route, filter, artworks, artists, query, artistQuery, sort]);

  useEffect(() => {
    if (selected) {
      if (!dialogRef.current?.open) dialogRef.current?.showModal();
    } else if (dialogRef.current?.open) dialogRef.current.close();
  }, [selected]);

  function addToCart(work) {
    if (!selectionDemoEnabled || !canSelectWork(work)) return;
    setCart((current) =>
      current.includes(work.id) ? current : [...current, work.id],
    );
    setReviewed(false);
    setNotice(`“${work.title}” está en tu selección de prueba.`);
  }

  function gallery(items) {
    if (!items.length) return <p className="empty-state">{catalogLoading ? "Cargando obras…" : "Todavía no hay obras publicadas para este recorrido."}</p>;
    return (
      <div className="art-grid">
        {items.map((work) => (
          <article className="art-card reveal" key={work.id}>
            <button
              className="work-preview"
              onClick={() => setSelection(work.id)}
              aria-label={`Ver ${work.title}`}
              aria-haspopup="dialog"
            >
              <div className="art-frame">
                <ArtworkImage artwork={work} />
                <span className="expand" aria-hidden="true">
                  <span className="arrow-icon" />
                </span>
              </div>
            </button>
            <div className="art-meta">
              <span>
                {workTypes.find((type) => type.id === work.type)?.name}
              </span>
              <span>{work.medium}</span>
            </div>
            <h3>
              <button
                className="title-button"
                onClick={() => setSelection(work.id)}
              >
                {work.title}
              </button>
            </h3>
            <a className="artist-credit" href={`#/artistas/${work.artistId}`}>
              {artists.find((person) => person.id === work.artistId)?.name}
            </a>
            <div className="price-row">
              <strong>
                {formatPrice(work.price)} <small>ARS</small>
              </strong>
{selectionDemoEnabled ? (              <button disabled={!canSelectWork(work)} onClick={() => addToCart(work)} className="small-button">
                {!canSelectWork(work) ? availabilityLabels[work.availability] : cart.includes(work.id) ? "En tu selección ✓" : "Seleccionar +"}
              </button>) : <span className="sale-status">{!canSelectWork(work) ? availabilityLabels[work.availability] : "Catálogo en apertura"}</span>}
            </div>
          </article>
        ))}
      </div>
    );
  }

  function artistCards(list = artists) {
    return (
      <div className="collection-grid">
        {list.map((person) => (
          <a
            className="collection-card reveal"
            key={person.id}
            href={`#/artistas/${person.id}`}
          >
            <div className="collection-art">
              {published.some((work) => work.artistId === person.id) ? (
                <ArtworkImage
                  artwork={published.find(
                    (work) => work.artistId === person.id,
                  )}
                />
              ) : (
                <div className="artist-cover-placeholder" aria-hidden="true">
                  {person.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <span className="collection-tag">
                {backend ? "Conocé su sala" : "Perfil de ejemplo"}
              </span>
              <span className="collection-arrow" aria-hidden="true">
                <span className="arrow-icon" />
              </span>
            </div>
            <div className="collection-person">
              <Avatar name={person.name} src={person.avatar_url} />
              <div><h3>{person.name}</h3><p>{person.discipline}</p></div>
            </div>
          </a>
        ))}
      </div>
    );
  }

  return (
    <>
      <a
        className="skip"
        href="#contenido"
        onClick={(event) => {
          event.preventDefault();
          mainRef.current?.focus();
        }}
      >
        Ir al contenido
      </a>
      <ColorMist />
      <div className="edition">
        {backend
          ? "ARTE EN LÍNEA · PRIMERA APERTURA PARA ARTISTAS"
          : "ADELANTO DE LA PLATAFORMA · ARTISTAS, OBRAS Y PRECIOS DE EJEMPLO"}
      </div>
      <header className="header wrap">
        <Brand />
        <nav aria-label="Principal">
          <a href="#/galeria">Obras</a>
          <a href="#/artistas">Artistas</a>
          <a href="#/ayuda">Cómo participar</a>
          {account.isAdmin && <a href="#/admin">Administración</a>}
          {selectionDemoEnabled && (          <a
            href="#/pedido"
            aria-label={`Selección de prueba, ${cart.length} obras`}
          >
            Selección ({cart.length})
          </a>)}
          {account.session ? (
            <a className="access-link" href="#/mi-espacio">Mi espacio</a>
          ) : (
            <span className="header-account">
              <a href="#/ingresar">Ingresar</a>
              <a className="access-link" href="#/registro">Crear cuenta</a>
            </span>
          )}
        </nav>
      </header>
      <div className="status-notice wrap" role="status">
        {notice}
      </div>
      <main id="contenido" ref={mainRef} tabIndex="-1">
        {catalogLoading && (
          <p className="wrap delivery-note" role="status">
            Actualizando la galería…
          </p>
        )}
        {worksPage && published.some(work => work.cover_path && !work.image) && <div className="wrap delivery-note" role="status">
          Algunas portadas no se pudieron cargar. <button className="text-button" onClick={refreshCatalog} disabled={catalogLoading}>Reintentar imágenes</button>
        </div>}
        {catalogError && (
          <div className="wrap">
            <p className="form-error" role="alert">
              No se pudo cargar la galería. {catalogError}
            </p>
            <button className="text-button" onClick={refreshCatalog}>
              Volver a intentar
            </button>
          </div>
        )}
        {backend &&
          !catalogLoading &&
          !catalogError &&
          !published.length &&
          route === "/galeria" && (
            <p className="wrap delivery-note">
              La primera selección de obras se está preparando.
            </p>
          )}
        {route === "/" && (
          <>
            <section className="hero wrap">
              <ColorMist hero />
              <div className="hero-copy reveal">
                <p className="eyebrow">
                  <span className="dot" /> Una galería. Muchas formas de crear.
                </p>
                <h1>
                  <span>El arte</span>
                  <span>nos</span>
                  <em>encuentra.</em>
                </h1>
                <p className="lead">
                  Descubrí artistas y compositores. Encontrá una obra que te
                  mueva, en la forma que más conecte con vos.
                </p>
                <div className="hero-actions">
                  <a className="button" href="#/galeria">
                    Explorá las obras{" "}
                    <span className="arrow-icon" aria-hidden="true" />
                  </a>
                  <a className="hero-secondary" href="#/artistas">
                    Conocé a sus artistas
                  </a>
                </div>
              </div>
              <div className="hero-art reveal">
                <div className="hero-sticker">
                  Visual.
                  <br />
                  Sonoro.
                  <br />
                  <em>Colectivo.</em>
                </div>
                <div className="hero-paper">
                  <ArtworkImage artwork={published[0] || initialArtworks[0]} />
                  <div className="paper-caption">
                    <span>Una obra, una mirada.</span>
                    <span aria-hidden="true" className="arrow-icon" />
                  </div>
                </div>
                <div className="mini-paper">
                  <ArtworkImage
                    artwork={
                      published.find((work) => work.type === "digital") ||
                      initialArtworks[2]
                    }
                  />
                </div>
                <div className="sound-card" aria-hidden="true">
                  <span>
                    La música
                    <br />
                    también es arte.
                  </span>
                  <div className="sound-bars">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((bar) => (
                      <i key={bar} />
                    ))}
                  </div>
                </div>
              </div>
              <div className="hero-bottom">
                <span>ARTE VISUAL</span>
                <span>MÚSICA Y COMPOSICIÓN</span>
                <span>UN ESPACIO COMPARTIDO</span>
                <a href="#/galeria" aria-label="Explorar el catálogo">
                  <span className="arrow-icon" aria-hidden="true" />
                </a>
              </div>
            </section>
            <div className="ticker" aria-hidden="true">
              <div>
                {[0, 1, 2, 3].map((index) => (
                  <span key={index}>
                    ARTE <i>✳</i> MÚSICA <i>✳</i> OBRAS <i>✳</i> ENCUENTROS{" "}
                    <i>✳</i>{" "}
                  </span>
                ))}
              </div>
            </div>
            <section className="section wrap formats-section">
              <div className="section-top reveal">
                <div>
                  <p className="eyebrow">Encontrá tu próximo recorrido</p>
                  <h2>
                    El arte toma
                    <br />
                    <em>muchas formas.</em>
                  </h2>
                </div>
                <p className="section-description">
                  Elegí por dónde empezar. Cada formato abre una manera distinta
                  de encontrarte con una obra.
                </p>
              </div>
              <div className="format-grid">
                {[
                  {
                    id: "fisica",
                    number: "01",
                    name: "Obras físicas",
                    text: "Originales y piezas para habitar tus espacios.",
                    palette: "format-orange",
                    label: "Ver obras físicas",
                  },
                  {
                    id: "digital",
                    number: "02",
                    name: "Arte digital",
                    text: "Creaciones que viajan con vos en nuevos formatos.",
                    palette: "format-purple",
                    label: "Ver arte digital",
                  },
                  {
                    id: "musica",
                    number: "03",
                    name: "Música y partituras",
                    text: "Composiciones para escuchar y descubrir.",
                    palette: "format-blue",
                    label: "Ver música y partituras",
                  },
                ].map((format) => (
                  <a
                    className={`format-card ${format.palette} reveal`}
                    key={format.id}
                    href="#/galeria"
                    onClick={() => { resetSearch(); setFilter(format.id); }}
                    aria-label={format.label}
                  >
                    <div className="format-top">
                      <span>{format.number}</span>
                      <span className="arrow-icon" aria-hidden="true" />
                    </div>
                    <h3>{format.name}</h3>
                    <p>{format.text}</p>
                  </a>
                ))}
              </div>
            </section>
            <section className="section wrap featured-section">
              <div className="section-top reveal">
                <div>
                  <p className="eyebrow">Descubrir una obra</p>
                  <h2>
                    Explorá.
                    <br />
                    <em>Dejate encontrar.</em>
                  </h2>
                </div>
                <a className="text-link" href="#/galeria">
                  Ver el catálogo
                </a>
              </div>
              {gallery(published.slice(0, 3))}
            </section>
            <section className="community">
              <div className="wrap community-inner reveal">
                <span className="community-symbol" aria-hidden="true">
                  ✳
                </span>
                <div>
                  <p className="eyebrow">Una comunidad de creadores</p>
                  <h2>
                    Tu obra.
                    <br />
                    Más encuentros.
                  </h2>
                  <p>
                    La plataforma está pensada para que artistas y compositores
                    presenten su trabajo, administren su catálogo y lo acerquen
                    a nuevas personas.
                  </p>
                  <a className="button light" href="#/mi-espacio">
                    Entrá a tu espacio
                  </a>
                </div>
              </div>
            </section>
            <section className="section wrap">
              <div className="section-top">
                <div>
                  <p className="eyebrow">Detrás de cada creación</p>
                  <h2>
                    Conocé a sus <em>artistas.</em>
                  </h2>
                </div>
                <a className="text-link" href="#/artistas">
                  Todas las salas
                </a>
              </div>
              {artistCards()}
            </section>
          </>
        )}
        {worksPage && (
          <section className="section wrap">
            <p className="eyebrow">Arte para descubrir</p>
            <h1 className="page-title">
              Las <em>obras.</em>
            </h1>
            <p className="lead">
              Originales para recibir en tu casa. Creaciones digitales y música
              para llevar con vos.
            </p>
            <div
              className="filters"
              role="group"
              aria-label="Filtrar obras por formato"
            >
              {workTypes.map((type) => (
                <button
                  key={type.id}
                  aria-pressed={filter === type.id}
                  onClick={() => setFilter(type.id)}
                >
                  {type.name}
                </button>
              ))}
            </div>
            <SearchBox label="Buscar por obra, técnica o artista" query={query} onQuery={setQuery}
              sort={sort} onSort={setSort} count={results.length}
              onReset={query || filter !== "todas" || sort !== "recent" ? resetSearch : null} />
            {sharedId && !selected && !catalogLoading && !catalogError && <div className="pilot-note" role="status">
              Esta obra ya no está disponible. <a className="text-link" href="#/galeria">Ver el catálogo</a>
            </div>}
            {published.length && !results.length ? <p className="empty-state">No encontramos obras con esos filtros.</p> : gallery(results)}
          </section>
        )}
        {route === "/artistas" && (
          <section className="section wrap">
            <p className="eyebrow">La comunidad</p>
            <h1 className="page-title">
              Artistas y <em>compositores.</em>
            </h1>
            <p className="lead">
              Cada sala reúne una mirada, un recorrido y sus creaciones.
            </p>
            <SearchBox label="Buscar por nombre, disciplina o localidad" query={artistQuery} onQuery={setArtistQuery}
              count={people.length} onReset={artistQuery ? () => setArtistQuery("") : null} />
            {people.length ? artistCards(people) : !catalogLoading && !catalogError && <p className="empty-state">{artistQuery ? "No encontramos artistas con esa búsqueda." : "Todavía no hay salas públicas."}</p>}
          </section>
        )}
        {artist && (
          <section className="section wrap">
            <a className="back" href="#/artistas">
              ← Todas las salas
            </a>
            <div className="profile">
              <Avatar name={artist.name} src={artist.avatar_url} className="avatar-room" />
              <div>
                <p className="eyebrow">{artist.discipline}</p>
                <h1 className="page-title">{artist.name}</h1>
                <p className="lead preserve-lines">{artist.bio}</p>
                <ProfileLinks profile={artist} />
                <ShareProfile id={artist.id} />
              </div>
            </div>
            <div className="room-heading">
              <h2>Sus obras</h2>
              <span>{published.filter(work => work.artistId === artist.id).length} obras · {backend ? "Publicadas" : "De ejemplo"}</span>
            </div>
            {gallery(published.filter((work) => work.artistId === artist.id))}
          </section>
        )}
        {route === "/yanina" && (
          <section className="section wrap about-page">
            <p className="eyebrow">El origen del encuentro</p>
            <h1 className="page-title">
              Yanina <em>Baldesari.</em>
            </h1>
            <p className="lead">
              Arteterapeuta. Sus talleres conectan la expresión artística, los
              materiales y la exploración personal.
            </p>
            <p className="lead">
              Esta galería abre un espacio compartido para que artistas y
              compositores puedan mostrar sus trabajos y acercarlos a nuevas
              personas.
            </p>
            <p className="demo-note">
              Arte en Línea nace como un espacio colectivo impulsado por Yanina Baldesari. En esta primera apertura, sus artistas preparan sus perfiles y comparten sus primeras obras.
            </p>
            <a
              className="button"
              href="https://www.instagram.com/yaninabaldesari/"
              target="_blank"
              rel="noreferrer"
            >
              Conocé a Yanina
            </a>
          </section>
        )}
        {(["/mi-espacio", "/admin"].includes(route) || route in accessRoutes) && (
          <PanelBoundary key={`${route}-${account.session?.user.id || "visitor"}`}>
          <Workspace
            account={account}
            onCatalogChange={refreshCatalog}
            adminOnly={route === "/admin"}
            accessMode={accessRoutes[route] || "login"}
            isAccessRoute={route in accessRoutes}
          />
          </PanelBoundary>
        )}
        {route === "/ayuda" && <HelpPage signedIn={Boolean(account.session)} />}
        {route === "/pedido" && !selectionDemoEnabled && <section className="section wrap"><p className="eyebrow">Primera apertura</p><h1 className="page-title">El catálogo está <em>creciendo.</em></h1><p className="lead">Las compras todavía no están habilitadas. Podés conocer a sus artistas y descubrir sus obras.</p><a className="button" href="#/galeria">Recorrer las obras</a></section>}
        {route === "/pedido" && selectionDemoEnabled && (
          <section className="section wrap">
            <p className="eyebrow">Recorrido de compra · Demostración</p>
            <h1 className="page-title">
              Tu <em>selección.</em>
            </h1>
            <p className="demo-note">
              Podés probar la selección y revisar los formatos de entrega. Los
              pagos y la compra real están pendientes de integrar.
            </p>
            {cartWorks.length ? (
              <div className="checkout-grid">
                <div>
                  {cartWorks.map((work) => (
                    <article className="order-item" key={work.id}>
                      <ArtworkImage artwork={work} />
                      <div>
                        <h3>{work.title}</h3>
                        <p>
                          {
                            artists.find(
                              (person) => person.id === work.artistId,
                            )?.name
                          }
                        </p>
                        <p>{formatPrice(work.price)} ARS</p>
                        <small>
                          {work.type === "fisica"
                            ? "Obra física · Requiere envío o retiro"
                            : "Entrega digital · Acceso privado después del pago"}
                        </small>
                        <button
                          className="text-button"
                          onClick={() => {
                            setCart((current) =>
                              current.filter((id) => id !== work.id),
                            );
                            setReviewed(false);
                          }}
                        >
                          Quitar
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
                <aside className="order-summary">
                  <h2>Resumen</h2>
                  <p className="summary-line">
                    <span>Subtotal de obras</span>
                    <strong>{formatPrice(subtotal)} ARS</strong>
                  </p>
                  {hasPhysical && (
                    <p className="delivery-note">
                      Envío físico pendiente de cotización según destino,
                      embalaje y características de cada obra.
                    </p>
                  )}
                  {cartWorks.some((work) => work.type !== "fisica") && (
                    <p className="delivery-note">
                      Los archivos digitales necesitarán entrega protegida y una
                      licencia de uso definida por cada autor.
                    </p>
                  )}
                  <p className="delivery-note">
                    Precios de demostración. Las condiciones de venta y los
                    costos adicionales se definirán antes de cobrar.
                  </p>
                  <button className="button" onClick={() => setReviewed(true)}>
                    Revisar pedido de ejemplo
                  </button>
                  {reviewed && (
                    <p role="status" className="demo-note">
                      Revisaste una selección de {cart.length} obra(s). El
                      siguiente paso será conectar el pago y confirmar la
                      entrega. Este adelanto no genera pedidos ni reservas.
                    </p>
                  )}
                </aside>
              </div>
            ) : (
              <div className="empty-state">
                <p>Todavía no seleccionaste obras.</p>
                <a className="button" href="#/galeria">
                  Explorá el catálogo
                </a>
              </div>
            )}
          </section>
        )}
        {!knownRoute && !catalogLoading && !catalogError && (
          <section className="section wrap">
            <h1 className="page-title">Busquemos otro recorrido.</h1>
            <a className="button" href="#/">
              Volver al inicio
            </a>
          </section>
        )}
      </main>
      <footer className="footer wrap">
        <div>
          <Brand />
          <p>Un espacio para artistas, compositores y sus obras.</p>
        </div>
        <div>
          <a href="#/yanina">Conocé a Yanina </a>
          <a href="#/ayuda">Guía para artistas</a>
          <span>Arte en Línea · Primera apertura</span>
        </div>
      </footer>
      <div className="developer-credit wrap">
        <span>Diseño y desarrollo</span>
        <a
          href="https://www.instagram.com/otbcreativestudio/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="OTB Creative Studio, diseño y desarrollo. Abrir Instagram en otra pestaña"
        >
          <strong className="otb-mark">OTB</strong>
          <span className="otb-name">
            CREATIVE
            <br />
            STUDIO
          </span>
          <span className="arrow-icon" aria-hidden="true" />
        </a>
      </div>
      <dialog
        ref={dialogRef}
        className="art-dialog"
        aria-labelledby="dialog-title"
        onClose={closeWork}
      >
        {selected && (
          <>
            <form method="dialog">
              <button className="close-dialog" autoFocus>
                Cerrar ×
              </button>
            </form>
            <WorkMedia key={selected.id} work={selected} fallback={<ArtworkImage artwork={selected} />} />
            <div className="dialog-caption">
              <div>
                <p className="eyebrow">{selected.medium}</p>
                <h2 id="dialog-title">{selected.title}</h2>
                <a
                  className="artist-credit"
                  href={`#/artistas/${selected.artistId}`}
                >
                  {
                    artists.find((person) => person.id === selected.artistId)
                      ?.name
                  }{" "}
                </a>
                <p className="preserve-lines">{selected.details}</p>
                <WorkFacts work={selected} />
                <ShareProfile key={selected.id} id={selected.id} work />
                <p>
                  {formatPrice(selected.price)} ARS{" "}
                  {selected.artist_id ? "" : "· Precio de ejemplo"}
                </p>
              </div>
              {selectionDemoEnabled ? (              <button
                className="small-button"
                disabled={!canSelectWork(selected)}
                onClick={() => addToCart(selected)}
              >
                {!canSelectWork(selected) ? availabilityLabels[selected.availability] : cart.includes(selected.id)
                  ? "En tu selección ✓"
                  : "Seleccionar +"}
              </button>) : <p className="sale-status">Ventas todavía no habilitadas</p>}
            </div>
            <p className="demo-note">
              {selected.type === "fisica"
                ? "Entrega física. El costo y la cobertura del envío se confirmarán antes de pagar."
                : "Entrega digital. El formato y la licencia deberán estar definidos antes de la compra."}
            </p>
          </>
        )}
      </dialog>
    </>
  );
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
