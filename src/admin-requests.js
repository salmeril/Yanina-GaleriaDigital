// Acotar solo lecturas: una demora no debe mantener bloqueado un guardado confirmado.
export async function readWithDeadline(operation, timeoutMs = 12000) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error("La consulta está tardando más de lo esperado. Podés volver a actualizar el panel.");
      error.code = "GALLERY_READ_TIMEOUT";
      reject(error);
    }, timeoutMs);
  });
  try { return await Promise.race([Promise.resolve().then(operation), timeout]); }
  finally { clearTimeout(timer); }
}
