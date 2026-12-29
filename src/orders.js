export const labels = {
  pendiente: "Pendiente",
  preparando: "En preparación",
  entregado: "Entrega simulada",
  completado: "Completado",
  cancelado: "Cancelado"
};
export const views = {
  compras: { title:"Mis pedidos", link:"#/pedidos", note:"Seguí cada pedido y confirmá la recepción cuando el artista simule la entrega." },
  ventas: { title:"Mis ventas", link:"#/ventas", note:"Aceptá el pedido y después simulá la entrega. La confirmación final la hace el comprador." },
  admin: { title:"Todos los pedidos", link:"#/administrar-pedidos", note:"Supervisá los pedidos de la galería. Podés cancelar una prueba que siga abierta." }
};

export function actionsFor(view, status) {
  if (!Object.hasOwn(views,view)) return [];
  const actions = [];
  if (view === "ventas" && status === "pendiente") actions.push(["preparando","Aceptar pedido"]);
  if (view === "ventas" && status === "preparando") actions.push(["entregado","Simular entrega"]);
  if (view === "compras" && status === "entregado") actions.push(["completado","Confirmar recepción"]);
  if (["pendiente","preparando"].includes(status) || (view==="admin" && status==="entregado"))
    actions.push(["cancelado","Cancelar pedido"]);
  return actions;
}

// Sólo compara lo visto con el catálogo. El vendedor y el importe se determinan en la base.
export function expectedItems(groups) {
  return groups.flatMap(group => group.works.map(work => ({
    id:work.id, version:work.version, cents:Math.round(work.price*100)
  }))).sort((a,b)=>a.id===b.id ? 0 : a.id<b.id ? -1 : 1);
}

export function orderError(error, operation) {
  if (["PGRST202","42883","42P01"].includes(error?.code))
    return "Los pedidos de prueba todavía no están habilitados. Podés seguir usando el carrito.";
  if (error?.code==="PT429") return "Alcanzaste el límite de 10 compras de prueba por hora. Volvé a intentar más tarde.";
  if (error?.code==="PT409") return operation==="checkout"
    ? "Tu carrito o el catálogo cambió. Actualizá y revisá las obras y los precios."
    : "Este pedido ya cambió. Actualizá para ver el último estado.";
  if (error?.code==="42501") return "Tu cuenta no tiene acceso a esta acción. Revisá tu sesión y tu participación.";
  if (operation==="read") return "No pudimos consultar tus pedidos. Volvé a intentar.";
  return "No pudimos confirmar el cambio. Revisá los pedidos antes de volver a intentarlo.";
}
