export const lists = ["favorites", "following", "cart"];
export const storageKey = userId => "arte-en-linea:08:" + (userId || "visitante");

export function cleanLists(raw, remote = false) {
  const valid = remote ? /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i : /^[a-z0-9-]{1,80}$/i;
  return Object.fromEntries(lists.map(k => [k, [...new Set(Array.isArray(raw?.[k])
    ? raw[k].filter(id => typeof id === "string" && valid.test(id)) : [])].slice(0,200)]));
}

export function editLists(state, {kind, id, keep}) {
  if (!lists.includes(kind)) throw new Error("Lista desconocida.");
  const items = state[kind].filter(item => item !== id);
  if (keep && items.length >= 200) throw new Error("Tu lista admite hasta 200 elementos.");
  return { ...state, [kind]: keep ? [id, ...items] : items };
}

export function groupCart(ids, works, owner) {
  const index = new Map(works.map(w => [w.id, w]));
  const groups = new Map(), unavailable = [];
  let cents = 0;
  for (const id of new Set(ids)) {
    const work = index.get(id);
    if (!work || (work.status && work.status !== "publicada") || work.artistId === owner ||
      (work.availability && work.availability !== "disponible") || !(work.price > 0) || !Number.isFinite(work.price)) {
      unavailable.push(id);
      continue;
    }
    const row = groups.get(work.artistId) || { artistId:work.artistId, works:[], cents:0 };
    row.works.push(work);
    row.cents += Math.round(work.price * 100);
    cents += Math.round(work.price * 100);
    groups.set(work.artistId,row);
  }
  return { groups:[...groups.values()], unavailable, cents };
}
