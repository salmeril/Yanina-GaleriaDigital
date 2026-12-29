export const brand = {
  name: "Arte en Línea",
  tagline: "Arte visual · Música · Creación",
  version: "0.8.0",
  beta: true,
};
const supportEmail = import.meta.env.VITE_SUPPORT_EMAIL?.trim() || "";
export const supportHref = /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(supportEmail) ? `mailto:${supportEmail}` : "";
