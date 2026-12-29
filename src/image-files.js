const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const IMAGE_INPUT_LIMIT = 20 * 1024 * 1024;
export function validateImageInput(file) {
  if (!file?.size) throw new Error('Elegí una imagen que no esté vacía.');
  if (!allowed.has(file.type)) {
    if (/hei[cf]/i.test(`${file.type} ${file.name}`)) throw new Error('Esta foto está en HEIC/HEIF. Exportala como JPG desde tu teléfono y volvé a elegirla.');
    throw new Error('Elegí una imagen JPG, PNG o WebP.');
  }
  if (file.size > IMAGE_INPUT_LIMIT) throw new Error('La imagen supera los 20 MB. Exportá una copia más liviana.');
}

// Solo prepara vistas previas; nunca transforma el original del artista.
export async function prepareImage(file, kind = 'work') {
  validateImageInput(file);
  const objectUrl = URL.createObjectURL(file);
  const image = new Image();
  let timer;
  let canvas;
  try {
    await new Promise((resolve, reject) => {
      const fail = () => reject(new Error('No pudimos abrir esta imagen. Exportala como JPG o PNG y volvé a elegirla.'));
      timer = setTimeout(fail, 20000);
      image.onload = resolve; image.onerror = fail; image.src = objectUrl;
    });
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 48000000) throw new Error('La imagen tiene demasiados píxeles. Exportá una copia de hasta 48 megapíxeles.');
    const edge = kind === 'avatar' ? 768 : 2048;
    const ratio = Math.min(1, edge / Math.max(image.naturalWidth, image.naturalHeight));
    canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Tu navegador no pudo preparar la imagen. Probá con un navegador actualizado.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve, reject) => {
      const limit = setTimeout(() => reject(new Error('La preparación de la foto tardó demasiado. Elegí una copia más pequeña.')), 20000);
      canvas.toBlob(value => { clearTimeout(limit); value ? resolve(value) : reject(new Error('No pudimos preparar la imagen. Probá con otra copia.')); }, 'image/webp', .9);
    });
    const maxBytes = (kind === 'avatar' ? 2 : 5) * 1024 * 1024;
    if (!allowed.has(blob.type) || blob.size > maxBytes) throw new Error('La copia preparada sigue siendo muy grande. Elegí una imagen más pequeña.');
    const extension = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' }[blob.type];
    return new File([blob], `${file.name.replace(/\.[^.]+$/, '') || 'imagen'}.${extension}`, { type: blob.type });
  } finally {
    clearTimeout(timer); image.onload = null; image.onerror = null;
    URL.revokeObjectURL(objectUrl);
    if (canvas) { canvas.width = 1; canvas.height = 1; }
  }
}
