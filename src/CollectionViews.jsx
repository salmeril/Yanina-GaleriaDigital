import { createId } from "./ids";
import { expectedItems, orderError } from "./orders";
import React, { useState, useRef } from "react";
import { groupCart } from "./collections";
import { availabilityLabels, canSelectWork, deliveryLabels } from "./work-details";
import { formatPrice } from "./data";

export function CollectionNote({ list }) {
  if (list.error) return <p role="alert" className="form-error">{list.error} <button type="button" className="text-button" onClick={list.retry}>Actualizar listas</button></p>;
  if (list.mode === "loading") return <p role="status">Buscando tus listas…</p>;
  if (list.mode === "device") return <p className="list-note">{list.owner ?
    "Por ahora tus listas se guardan en este navegador para tu cuenta." :
    "Estás de visita. Tus listas quedan en este navegador, separadas de las de tu cuenta."}</p>;
  return <p className="list-note">Tus listas son privadas y se guardan en tu cuenta.</p>;
}

export function WorkActions({ work, list, detail=false }) {
  const saved = list.favorites.includes(work.id);
  const inCart = list.cart.includes(work.id);
  const mine = list.owner === work.artistId;
  return <div className="collect-actions">
    <button type="button" className="save-heart" aria-pressed={saved} disabled={list.disabled}
      aria-label={(saved ? "Quitar de favoritos: " : "Guardar en favoritos: ")+work.title}
      onClick={()=>list.change("favorites",work.id,!saved)}>
      <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill={saved?"currentColor":"none"} stroke="currentColor" strokeWidth="1.8"><path d="M12 21 3.4 12.3C-2 6.2 6.3-1 12 5.5 17.7-1 26 6.2 20.6 12.3Z"/></svg>
      {saved ? "Guardada" : "Guardar"}
    </button>
    {mine ? <span className="sale-status">Tu obra</span> : !canSelectWork(work) ? <span className="sale-status">{availabilityLabels[work.availability]}</span>
      : inCart ? <a className="small-button" href="#/pedido">Ver carrito →</a>
      : <button type="button" className="small-button" disabled={list.disabled} onClick={()=>list.change("cart",work.id,true)}>Sumar al carrito</button>}
    {detail && <CollectionNote list={list}/>}
  </div>;
}

export function Follow({artist,list}) {
  if (list.owner === artist.id) return null;
  const followed=list.following.includes(artist.id);
  return <button className="small-button follow-artist" aria-pressed={followed} disabled={list.disabled}
    onClick={()=>list.change("following",artist.id,!followed)}>{followed ? "Dejar de seguir" : "Seguir artista"}</button>;
}

export function Favorites({list,works,artists,gallery,artistCards,ready}) {
  const [tab,setTab]=useState("favorites");
  const saved = list.favorites.map(id=>works.find(w=>w.id===id)).filter(Boolean);
  const following = artists.filter(p=>list.following.includes(p.id));
  const feed = works.filter(w=>list.following.includes(w.artistId));
  const hidden = tab==="following" ? list.following.filter(id=>!following.some(p=>p.id===id)) :
    list.favorites.filter(id=>!saved.some(w=>w.id===id));
  return <section className="section wrap">
    <p className="eyebrow">Mi colección</p><h1 className="page-title">Mis <em>favoritos.</em></h1>
    <CollectionNote list={list}/>
    <div className="filters" role="group" aria-label="Mi colección">
      <button aria-pressed={tab==="favorites"} onClick={()=>setTab("favorites")}>Obras ({saved.length})</button>
      <button aria-pressed={tab==="following"} onClick={()=>setTab("following")}>Artistas que sigo ({following.length})</button>
    </div>
    {ready && list.mode!=="loading" && list.mode!=="error" && <>
      {tab==="favorites" ? saved.length ? gallery(saved) : <div className="empty-state"><p>Guardá las obras que quieras volver a ver con el corazón.</p><a className="text-link" href="#/galeria">Explorar obras</a></div>
        : following.length ? <>{artistCards(following)}<div className="room-heading"><h2>Lo último de tus artistas</h2></div>{gallery(feed)}</> : <div className="empty-state"><p>Seguí a un artista desde su sala para encontrar acá sus obras.</p><a className="text-link" href="#/artistas">Conocer artistas</a></div>}
      {hidden.map(id=><p className="list-note" key={id}>Esta publicación ya no está visible. <button className="text-button" disabled={list.disabled} onClick={()=>list.change(tab,id,false)}>Quitar de la lista</button></p>)}
    </>}
  </section>;
}

export function Cart({list,works,artists,ready,Image,refreshCatalog}) {
  const {groups,unavailable,cents}=groupCart(list.cart,works,list.owner);
  const [reviewed,setReviewed]=useState("");
  const attempt=useRef(null);
  const sending=useRef(false);
  const [saved,setSaved]=useState(0);
  const [issue,setIssue]=useState("");
  const [pending,setPending]=useState(false);
  const fingerprint=JSON.stringify(groups.map(g=>[g.artistId,g.works.map(w=>[w.id,w.price,w.version,w.delivery])]));
  async function send() {
    if (sending.current || list.disabled || list.mode!=="account" || unavailable.length || reviewed!==fingerprint) return;
    sending.current=true;setPending(true);setIssue("");
    try {
      if(!attempt.current) attempt.current=createId();
      const count=await list.checkout(attempt.current,expectedItems(groups));
      setSaved(count);setReviewed("");attempt.current=null;
      window.scrollTo({top:0,behavior:"smooth"});
    } catch(e) {
      setIssue(orderError(e,"checkout"));
      setReviewed("");
    } finally {
      sending.current=false;setPending(false);
    }
  }
  const remove=id=><button type="button" className="text-button" disabled={list.disabled} onClick={()=>{setReviewed("");list.change("cart",id,false);}}>Quitar</button>;
  return <section className="section wrap">
    <p className="eyebrow">Compra de prueba</p><h1 className="page-title">Tu <em>carrito.</em></h1>
    <p className="lead">Revisá tu selección por artista. Esta prueba no genera cobros, reservas ni envíos reales.</p>
    <CollectionNote list={list}/>
    {saved>0 && <div className="pilot-note" role="status">
      <strong>{saved===1?"Guardamos un pedido de prueba.":"Guardamos "+saved+" pedidos de prueba."}</strong>
      <p>Podés seguir el estado de cada artista por separado.</p>
      <a className="text-link" href="#/pedidos">Ir a Mis pedidos</a>
    </div>}
    {list.owner && !saved && <a href="#/pedidos" className="text-link">Ver mis pedidos de prueba</a>}
    {issue && <div className="pilot-note" role="alert"><p>{issue}</p>
      <button className="small-button" onClick={()=>{setIssue("");setReviewed("");list.retry();refreshCatalog?.();}}>Actualizar carrito y catálogo</button>
    </div>}
    {ready && list.mode!=="loading" && list.mode!=="error" && <>
      {unavailable.map(id=><div key={id} className="pilot-note">{works.find(w=>w.id===id)?.title || "Una obra"} ya no está disponible. No se incluye en el total. {remove(id)}</div>)}
      {groups.length ? <div className="checkout-grid"><div>
        {groups.map(group=><section className="artist-basket" key={group.artistId}>
          <h2><a href={"#/artistas/"+group.artistId}>{artists.find(p=>p.id===group.artistId)?.name || "Artista"}</a></h2>
          {group.works.map(w=><article className="order-item" key={w.id}>
            <Image artwork={w}/><div><h3><a href={"#/obras/"+w.id}>{w.title}</a></h3>
            <p>{formatPrice(w.price)} ARS</p><small>{w.type==="fisica" ? "Obra física · "+(deliveryLabels[w.delivery]||"A coordinar") : "Entrega digital · "+(w.file_format||"Formato a definir")}</small>{remove(w.id)}</div>
          </article>)}
          <p className="summary-line">Subtotal del artista <strong>{formatPrice(group.cents/100)} ARS</strong></p>
        </section>)}
      </div><aside className="order-summary"><h2>Resumen</h2>
        <p>{groups.length===1?"1 artista":groups.length+" artistas"} · {groups.reduce((n,g)=>n+g.works.length,0)} obra(s)</p>
        <p className="summary-line">Total de obras <strong>{formatPrice(cents/100)} ARS</strong></p>
        {groups.some(g=>g.works.some(w=>w.type==="fisica")) && <p className="delivery-note">El envío se coordina con cada artista. No está incluido en este importe.</p>}
        {unavailable.length>0 ? <p>Quitá las obras no disponibles para continuar.</p>
          : reviewed!==fingerprint ? <button className="button" type="button" disabled={list.disabled || !!issue}
            onClick={()=>{attempt.current=null;setSaved(0);setReviewed(fingerprint);}}>Revisar compra de prueba</button>
          : <div className="trial-check">
            {list.mode==="account" ? <>
              <p>Se guardará un pedido de prueba por artista. Cada artista podrá verlo en su panel. No se compartirán datos de contacto.</p>
              <button className="button" type="button" disabled={pending || list.disabled} onClick={send}>
                {pending ? "Guardando…" : "Crear pedidos de prueba"}
              </button>
            </> : <>
              <p role="status">Selección revisada. No se generaron pedidos ni cargos.</p>
              {!list.owner ? <p>Para crear un pedido de prueba, <a className="text-link" href="#/ingresar">ingresá</a> y elegí las obras con tu cuenta. Las listas de visitante están separadas.</p> :
                <p>Para generar pedidos necesitás sincronizar el carrito con tu cuenta.</p>}
            </>}
            <button className="text-button" disabled={pending} onClick={()=>setReviewed("")}>Volver a la selección</button>
          </div>}
      </aside></div> : !saved && <p className="empty-state">Todavía no hay obras disponibles en tu carrito.</p>}
      <a className="text-link" href="#/galeria">Seguir explorando</a>
    </>}
  </section>;
}
