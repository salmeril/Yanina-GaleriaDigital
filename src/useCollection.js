import { useEffect, useRef, useState } from "react";
import { backend } from "./backend";
import { cleanLists, editLists, lists, storageKey } from "./collections";

const blank = { ...cleanLists(), totals:{}, mode:"loading", error:"" };

function stored(owner) {
  try { return cleanLists(JSON.parse(localStorage.getItem(storageKey(owner))), Boolean(owner)); }
  catch { return cleanLists(); }
}

async function request(owner, changes, restore = false) {
  const { data, error } = await backend.rpc("gallery_collection", {
    p_owner:owner, p_changes:changes, p_restore:restore
  });
  if (error) throw error;
  if (data?.owner !== owner) throw new Error("Sesión pendiente");
  return { ...cleanLists(data,true), totals:data.totals || {}, mode:"account", owner, error:"" };
}

export default function useCollection(account) {
  const owner = account.loading ? undefined : account.session?.user.id || null;
  const [state, set] = useState(blank);
  const [revision, refresh] = useState(0);
  const seq = useRef(0);
  const writing = useRef(false);
  const current = state.owner === owner ? state : blank;
  useEffect(() => {
    let active = true;
    writing.current = false;
    set({ ...blank, owner });
    async function load() {
      if (owner === undefined || writing.current) return;
      const token = ++seq.current;
      const local = stored(owner);
      const device = { ...blank, ...local, mode:"device", owner };
      try {
        const pending = lists.flatMap(kind => local[kind].map(id => ({kind,id,keep:true})));
        const next = owner ? await request(owner, pending, true) : device;
        if (!active || token !== seq.current) return;
        if (owner && pending.length) {
          try { localStorage.removeItem(storageKey(owner)); } catch { /* Almacenamiento restringido */ }
        }
        set(next);
      } catch (e) {
        if (!active || token !== seq.current) return;
        if (["PGRST202","42883"].includes(e.code)) set(device);
        else set(old => ({ ...old, mode:"error",error:"No pudimos sincronizar tus listas." }));
      }
    }
    load();
    const sync = e => { if (e.type === "focus" || e.key === storageKey(owner)) load(); };
    window.addEventListener("focus",sync);
    window.addEventListener("storage",sync);
    return () => {
      active=false; ++seq.current;
      window.removeEventListener("focus",sync);
      window.removeEventListener("storage",sync);
    };
  },[owner,revision]);

  async function change(kind,id,keep) {
    if (writing.current || !["account","device"].includes(current.mode)) return;
    const change = {kind,id,keep};
    const token = ++seq.current;
    writing.current = true;
    set({...current,busy:true,error:""});
    try {
      if (current.mode === "account") {
        const next = await request(owner,[change]);
        if (seq.current === token) set(next);
      } else {
        const updated = editLists(stored(owner),change);
        localStorage.setItem(storageKey(owner),JSON.stringify(updated));
        set({...current,...updated,error:"",busy:false});
      }
    } catch(e) {
      if (seq.current === token) set({...current,busy:false,
        error:e.message?.includes("200 elementos") ? e.message :
          current.mode === "device" ? "No pudimos guardar en este navegador. Revisá el almacenamiento." :
          "No pudimos confirmar el cambio. Actualizá las listas y revisá la disponibilidad."});
    } finally {
      if (seq.current === token) writing.current = false;
    }
  }
  async function checkout(batch,expected) {
    if (!owner || current.mode !== "account" || writing.current) throw new Error("Carrito ocupado");
    const token=++seq.current;
    writing.current=true;
    set({...current,busy:true,error:""});
    try {
      const result=await backend.rpc("gallery_trial_checkout",{
        p_owner:owner,p_batch:batch,p_expected:expected
      });
      if(result.error) throw result.error;
      if(!Number.isInteger(result.data) || result.data<1) throw new Error("Sin confirmación");
      // La base ya consumió el carrito; reconsultar también cubre un reintento
      // posterior a una respuesta perdida, sin borrar nuevas obras en otra pestaña.
      if(seq.current===token) {
        set({...current,busy:false,cart:[]});
        refresh(v=>v+1);
      }
      return result.data;
    } finally {
      if(seq.current===token) {
        writing.current=false;
        set(old=>({...old,busy:false}));
      }
    }
  }
  return {...current, owner, change, checkout, retry:()=>refresh(x=>x+1),
    disabled:current.busy || !["account","device"].includes(current.mode)};
}
