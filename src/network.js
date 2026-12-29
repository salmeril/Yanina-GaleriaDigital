// Cancelar la solicitud real, sin reintentar escrituras cuyo resultado sea incierto.
export async function boundedFetch(input, init = {}, options = {}) {
  const send = options.fetch || globalThis.fetch;
  const address = String(input?.url || input);
  const upload = ['POST', 'PUT'].includes(String(init.method || input?.method || 'GET').toUpperCase()) && /\/storage\/v1\/object\/(?!sign\/|list\/|info\/)/.test(address);
  const timeoutMs = options.timeoutMs ?? (upload ? 90000 : 30000);
  const controller = new AbortController();
  const parent = init.signal || input?.signal;
  const abort = () => controller.abort(parent.reason);
  if (parent?.aborted) abort();
  else parent?.addEventListener('abort', abort, { once: true });
  let expired = false;
  const timer = setTimeout(() => { expired = true; controller.abort(); }, timeoutMs);
  try {
    const response = await send(input, { ...init, signal: controller.signal });
    // El plazo también cubre la descarga del cuerpo de la respuesta.
    const body = await response.arrayBuffer();
    return new Response([204, 205, 304].includes(response.status) ? null : body, {
      status: response.status, statusText: response.statusText, headers: response.headers,
    });
  } catch (failure) {
    if (expired) throw new Error('GALLERY_NETWORK_TIMEOUT: El servicio tardó demasiado. Conservamos el formulario. Actualizá los datos del panel para comprobar si se guardó antes de volver a enviar.');
    throw failure;
  } finally {
    clearTimeout(timer);
    parent?.removeEventListener('abort', abort);
  }
}
