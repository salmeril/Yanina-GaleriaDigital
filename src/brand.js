export const brand = {
  name: "Arte en Línea",
  tagline: "Arte visual · Música · Creación",
  version: "0.7.0",
  beta: true,
};
export const selectionDemoEnabled = import.meta.env.VITE_LAB_ENABLE_SELECTION_DEMO === "true";
const supportEmail = import.meta.env.VITE_LAB_SUPPORT_EMAIL?.trim() || "";
export const supportHref = /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(supportEmail) ? `mailto:${supportEmail}` : "";
