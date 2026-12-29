import React from "react";
import { supportHref } from "./brand";
export default function HelpPage({ signedIn }) {
  return <section className="section wrap help-page">
    <p className="eyebrow">Primera apertura · Artistas y compositores</p>
    <h1 className="page-title">Tu arte,<br /><em>en línea.</em></h1>
    <p className="lead">Un espacio para presentar quién sos, preparar tus obras y compartir tu recorrido. Estamos probando la plataforma junto a sus primeros artistas.</p>
    <div className="pilot-note"><strong>Qué podés hacer en esta etapa</strong><p>Guardar obras en Favoritos, seguir artistas desde sus salas y probar el carrito por artista. Si querés publicar, pedí la habilitación en Mi espacio. Los pagos, las ventas y las entregas todavía no están habilitados.</p></div>
    <ol className="join-steps">
      <li><strong>Creá tu cuenta y confirmá el correo</strong><p>Registrate con un correo al que tengas acceso. Abrí el enlace de confirmación que recibas y volvé a ingresar. Si no llega, revisá spam o pedí un nuevo enlace.</p><a href="#/reenviar-confirmacion">Pedir otro correo de confirmación</a></li>
      <li><strong>Solicitá ser artista</strong><p>En Mi espacio elegí «Solicitar ser artista». Después agregá tu nombre artístico, disciplina, presentación y foto. Podés sumar tus enlaces y una ubicación general. Tu fecha de nacimiento, teléfono y domicilio son privados.</p></li>
      <li><strong>Prepará tu primera obra</strong><p>Elegí obra física, digital o música. Sumá título, descripción, precio sugerido, una portada y los datos del formato. Podés revisar la vista previa y guardar un borrador para continuar después. El equipo de la galería puede consultarlo para ayudarte; el público solo ve obras aprobadas.</p></li>
      <li><strong>Esperá la habilitación y enviá a revisión</strong><p>La administración habilita tu participación. Para enviar una obra también necesitás activar tu perfil público y cargar una portada. Las observaciones aparecen en Tus obras.</p></li>
      <li><strong>Compartí tu sala</strong><p>Cuando tu perfil esté habilitado y visible, podés compartir su enlace. Las obras aparecen al público después de ser aprobadas. Si editás una obra publicada, vuelve a borrador para revisarla de nuevo.</p></li>
    </ol>
    <div className="account-actions"><a className="button" href={signedIn ? "#/mi-espacio" : "#/registro"}>{signedIn ? "Ir a mi espacio" : "Crear mi cuenta"}</a><a className="small-button" href="#/galeria">Recorrer las obras</a></div>
    <h2>Antes de subir tus archivos</h2>
    <div className="file-guide"><p><strong>Foto de perfil</strong><br />JPG, PNG o WebP · original de hasta 20 MB. La foto se optimiza antes de subir.</p><p><strong>Portada e imágenes de obra</strong><br />JPG, PNG o WebP · original de hasta 20 MB por imagen. Preparamos copias de vista previa. Una portada y hasta cinco imágenes adicionales.</p><p><strong>Audio de muestra</strong><br />MP3, WAV u OGG · hasta 10 MB.</p></div>
    <p className="auth-private">Subí material propio o autorizado. Usá vistas previas y muestras: el archivo final para entregar después de una compra se incorporará en otra etapa.</p>
    <h2>Preguntas para empezar</h2>
    <div className="help-faq">
      <details><summary>¿Por qué mi perfil todavía no aparece?</summary><p>Revisá que hayas activado Mostrar mi perfil y que tu participación esté habilitada. Solo las obras aprobadas aparecen en la sala pública.</p></details>
      <details><summary>¿Tengo que completar el domicilio para cargar una obra?</summary><p>Podés empezar con tu perfil artístico y tus borradores. La ficha de domicilio es privada y corresponde a la preparación de futuras entregas físicas; no se publica en tu sala.</p></details>
      <details><summary>¿Cómo pruebo un pedido?</summary><p>Ingresá con tu cuenta antes de sumar obras. En Carrito, revisá y confirmá la prueba. Se guarda un pedido por artista en Mi espacio → Mis pedidos. El artista lo acepta desde Mis ventas y simula la entrega. Volvé a Mis pedidos, actualizá y confirmá la recepción. No hay cobros, reservas ni envíos reales.</p></details>
      <details><summary>¿Se puede vender durante esta prueba?</summary><p>Esta etapa está dedicada a cuentas, perfiles y catálogo. Cargar un precio no genera cobros, pedidos ni reservas.</p></details>
      <details><summary>¿Por qué no puedo subir una foto del iPhone?</summary><p>Si está en HEIC/HEIF, exportala como JPG y volvé a elegirla. La web prepara una copia liviana y conserva tu original en el dispositivo.</p></details>
      <details><summary>¿Qué hago si el servicio no responde?</summary><p>Esperá unos minutos y volvé a intentar. Si estabas editando, conservá la pestaña abierta. Avisale a quien te invitó e indicá qué botón usaste y el mensaje que apareció. Nunca envíes tu contraseña.</p></details>
      <details><summary>¿Puedo ocultar mi sala?</summary><p>Sí. Desactivá Mostrar mi perfil y guardá los cambios. Tus obras dejarán de aparecer en el catálogo público; tus borradores seguirán en Mi espacio. Para otras solicitudes sobre tu cuenta o tus datos, contactá al equipo que te invitó.</p></details>
    </div>
    <aside className="pilot-note"><strong>Tu experiencia nos ayuda a mejorar</strong><p>Si encontrás un problema, contanos desde qué dispositivo entraste, en qué paso ocurrió y qué mensaje viste. No incluyas contraseñas, claves ni información de otras personas.</p>{supportHref && <a className="text-link" href={supportHref}>Escribir al equipo</a>}</aside>
  </section>;
}
