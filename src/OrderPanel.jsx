import React, { useEffect, useRef, useState } from "react";
import { backend } from "./backend";
import { formatPrice } from "./data";
import { deliveryLabels } from "./work-details";
import { actionsFor, labels, views, orderError } from "./orders";
import "./orders.css";

const date = new Intl.DateTimeFormat("es-AR",{dateStyle:"medium",timeStyle:"short"});
const moment = value => date.format(new Date(value));
const price = cents => formatPrice(cents/100)+" ARS";
const number = id => id.slice(0,8).toUpperCase();
const filters = { todos:"Todos", activos:"En curso", completado:"Completados", cancelado:"Cancelados" };
const stages = ["pendiente","preparando","entregado","completado"];

function Ticket({order,view,busy,onMove}) {
  const [confirm,setConfirm] = useState(null);
  const actions = actionsFor(view,order.status);
  const canceled = order.status==="cancelado";
  return <article className="trial-ticket">
    <header>
      <div><span className="trial-ref">#{number(order.id)} · {moment(order.created_at)}</span>
        <h2>{view==="ventas" ? order.items.length===1 ? order.items[0].title : order.items.length+" obras" : order.artist_name}</h2>
      </div>
      <strong className={"trial-state "+order.status}>{labels[order.status]}</strong>
    </header>
    {!canceled && <ol className="trial-track" aria-label="Seguimiento">
      {stages.map((stage,index)=><li key={stage} aria-current={stage===order.status?"step":undefined}
        className={index<=stages.indexOf(order.status)?"reached":""}>{labels[stage]}</li>)}
    </ol>}
    <ul className="trial-lines">{order.items.map(item=><li key={item.id}>
      <div><strong>{item.title}</strong><small>{item.type==="fisica" ? "Obra física · "+(deliveryLabels[item.delivery]||"A coordinar") :
      (item.type==="musica"?"Música":"Obra digital")+" · "+(item.format||"Entrega digital")}</small></div>
      <span>{price(item.cents)}</span>
    </li>)}</ul>
    <p className="trial-total">Total simulado <strong>{price(order.cents)}</strong></p>
    <details><summary>Historial de la prueba</summary>
      <ol>{order.history.map((event,i)=><li key={i}>{moment(event.at)} · {labels[event.status]} · {event.actor}</li>)}</ol>
    </details>
    {confirm ? <div className="trial-check" role="group" aria-label="Confirmar cambio">
      <p>{confirm==="cancelado"?"¿Cancelar esta prueba? No se puede reabrir.":confirm==="completado"?
      "¿Confirmar la recepción y cerrar la prueba?":"¿Simular la entrega de todas las obras? No se enviarán archivos ni paquetes."}</p>
      <div className="collect-actions">
        <button className="small-button" disabled={busy} onClick={()=>{setConfirm(null);onMove(order,confirm);}}>Sí, confirmar</button>
        <button className="text-button" disabled={busy} onClick={()=>setConfirm(null)}>Volver</button>
      </div>
    </div> : actions.length>0 && <div className="collect-actions">
      {actions.map(([to,label])=><button key={to} disabled={busy}
        className={to==="cancelado"?"text-button":"small-button"}
        onClick={()=>to==="preparando"?onMove(order,to):setConfirm(to)}>{label}</button>)}
    </div>}
  </article>;
}

export default function OrderPanel({account,view}) {
  const owner=account.session?.user.id;
  const allowed=Boolean(owner && !account.loading && (view!=="admin" || account.isAdmin));
  const [filter,setFilter]=useState("todos");
  const [page,setPage]=useState(0);
  const [refresh,setRefresh]=useState(0);
  const [data,setData]=useState(null);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const writing=useRef(false);
  const feedback=useRef(null);
  const retry=()=>setRefresh(v=>v+1);
  useEffect(()=>{
    if (!allowed) return;
    let active=true;
    setLoading(true);setError("");
    async function read() {
      try {
        const result=await backend.rpc("gallery_trial_inbox",{p_owner:owner,p_view:view,p_filter:filter,p_page:page});
        if(result.error) throw result.error;
        if(!result.data?.orders) throw new Error();
        if(!active) return;
        if(page>0 && !result.data.orders.length) {setPage(0);return;}
        setData(result.data);
      } catch(e) {
        if(active) {setData(null);setError(orderError(e,"read"));}
      } finally {if(active) setLoading(false);}
    }
    read();
    return ()=>{active=false;};
  },[owner,view,allowed,filter,page,refresh]);

  async function move(order,next) {
    if(writing.current || loading || !allowed) return;
    writing.current=true;setSaving(true);setError("");setNotice("");
    try {
      const result=await backend.rpc("gallery_trial_move",{
        p_owner:owner,p_id:order.id,p_view:view,p_from:order.status,p_to:next
      });
      if(result.error) throw result.error;
      if(result.data!==next) throw new Error();
      setNotice("Pedido #"+number(order.id)+" · "+labels[next]+".");
      retry();
    } catch(e) {
      setError(orderError(e,"move"));
    } finally {
      writing.current=false;setSaving(false);
      feedback.current?.scrollIntoView({block:"center",behavior:"smooth"});
    }
  }

  const change=(value,index)=>{setNotice("");setData(null);setFilter(value);setPage(index);};
  const meta=views[view];
  const busy=saving||loading;
  return <section className="section wrap trial-page">
    <p className="eyebrow">Arte en Línea · Prueba sin cargos</p>
    <h1 className="page-title">{meta.title}</h1>
    {account.loading ? <p role="status">Comprobando tu sesión…</p> : !allowed ?
      <div className="pilot-note">{owner ? "Esta sección requiere permisos de administración." :
        <>Ingresá para ver tus pedidos de prueba. <a href="#/ingresar" className="text-link">Iniciar sesión</a></>}</div>
    : <>
      <p className="lead">{meta.note}</p>
      <nav className="trial-nav" aria-label="Pedidos de prueba">
        <a href="#/mi-espacio">Mi espacio</a>
        {Object.entries(views).filter(([key])=>key!=="admin" || account.isAdmin).map(([key,item])=>
          <a key={key} href={item.link} aria-current={view===key?"page":undefined}>{item.title}</a>)}
        {view==="admin" && <a href="#/admin">Administración</a>}
      </nav>
      <div className="trial-stats">{data && [[data.total,"Pedidos"],[data.active,"En curso"],[data.completed,"Completados"],[price(data.amount),"Total simulado de completados"]].map(([value,label])=>
        <div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
      <div className="trial-tools">
        <div className="filters" role="group" aria-label="Filtrar por estado">
          {Object.entries(filters).map(([key,label])=><button key={key} disabled={busy}
            aria-pressed={key===filter} onClick={()=>{if(key!==filter) change(key,0);}}>{label}</button>)}
        </div>
        <button className="small-button" disabled={busy} onClick={()=>{setNotice("");retry();}}>Actualizar pedidos</button>
      </div>
      <div ref={feedback} aria-live="polite">
        {notice && <p className="save-confirmation">{notice}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        {loading && <p>Consultando pedidos…</p>}
        {saving && <p>Guardando el cambio…</p>}
      </div>
      {data && !data.orders.length && <div className="empty-state">
        <p>{filter==="todos"?"Todavía no hay pedidos de prueba.":"No hay pedidos en este estado."}</p>
        {view==="compras" && <a href="#/galeria" className="text-link">Explorar las obras</a>}
      </div>}
      {data?.orders.map(order=><Ticket key={order.id+order.status} order={order} view={view} busy={busy || Boolean(error)} onMove={move}/>)}
      {data?.matches>10 && <div className="trial-tools">
        <button className="small-button" disabled={!page || busy} onClick={()=>change(filter,page-1)}>Anterior</button>
        <span>Página {page+1} de {Math.ceil(data.matches/10)}</span>
        <button className="small-button" disabled={(page+1)*10>=data.matches || busy} onClick={()=>change(filter,page+1)}>Siguiente</button>
      </div>}
    </>}
  </section>;
}
