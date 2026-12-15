import { useEffect } from "react";
export const confirmDiscard = () => window.confirm("Tenés cambios sin guardar en esta obra. ¿Querés salir y descartarlos?");
export default function useUnsavedChanges(dirty) {
  useEffect(() => {
    if (!dirty) return;
    const leaving = event => { event.preventDefault(); event.returnValue = ""; };
    const navigating = event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.("a[href]");
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const next = new URL(link.href, location.href);
      if (next.origin === location.origin && next.pathname === location.pathname && next.hash === location.hash) return;
      if (link.getAttribute("href") === "#contenido") return;
      if (!confirmDiscard()) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("beforeunload", leaving);
    document.addEventListener("click", navigating, true);
    return () => { window.removeEventListener("beforeunload", leaving); document.removeEventListener("click", navigating, true); };
  }, [dirty]);
}
