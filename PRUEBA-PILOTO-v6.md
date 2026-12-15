# Arte en Línea · Primera apertura v0.6.0

Esta versión está preparada para continuar la prueba de cuentas, perfiles y carga de obras en **Netlify + Supabase**. No habilita pagos ni planes. La migración a infraestructura paga se prepara después de validar este circuito.

## Qué cambió

- Nombre e identidad Arte en Línea en encabezado, pie, favicon, títulos y metadatos.
- Símbolo original en PNG transparente: `public/marca/arte-en-linea.png`. Se acompaña con el nombre como texto legible y adaptable.
- Página Cómo participar (`#/ayuda`), con primeros pasos, límites de archivos, revisión y preguntas frecuentes.
- Próximos pasos visibles después del registro pendiente de confirmación.
- Mensajes de guardado visibles en Mi espacio y errores enfocados junto al formulario de obra.
- Control de doble envío y reutilización del identificador de un borrador si hay que reintentar.
- Aviso al recargar/cerrar la pestaña o navegar por enlaces con cambios sin guardar en el formulario de obra. Guardá siempre antes de elegir otra obra para editar.
- Carrito de demostración oculto por defecto. El catálogo aclara que las ventas todavía no están habilitadas.
- Diagnóstico de lectura en Administración y guía para sumar a Yanina como administradora.

## Actualizar en VS Code y Netlify

1. Copiá el **contenido** de `galeria-yanina` sobre tu proyecto. Conservá `.env.local`, `.git` y tus valores reales. No anides una segunda carpeta dentro del repositorio.
2. Ejecutá `npm ci` y `npm run dev`.
3. Si ya aplicaste correctamente el esquema v5, **esta versión no necesita otra migración de tablas**. Si el diagnóstico informa campos faltantes y la base está activa, usá el `supabase/schema.sql` incluido; es el mismo esquema de v5.
4. Compilá con `npm run build`, hacé commit y push a la rama que publica Netlify. Esperá a que ese commit figure como publicado. El ZIP por sí solo no actualiza la web en internet.
5. Netlify continúa con `npm run build`, directorio `dist`, Node 24. Conservá las variables de Supabase y Turnstile que ya configuraste.

Variables públicas opcionales nuevas:

```dotenv
VITE_SUPPORT_EMAIL=
VITE_ENABLE_SELECTION_DEMO=false
```

`VITE_SUPPORT_EMAIL` agrega un enlace público de asistencia en la guía. Completalo solo con un correo que quieran publicar. La segunda variable habilita únicamente la selección ficticia si se cambia a `true`; no agrega ventas reales. No hace falta añadirlas si querés usar los valores predeterminados.

El cambio de nombre no cambia el repositorio, la dirección de Netlify ni las cuentas de Supabase. No renombres el sitio de Netlify durante esta actualización sin revisar también las URLs de Auth y los dominios permitidos de Turnstile.

## Si Supabase estaba pausado

Esperá a que el proyecto termine de reactivarse y vuelva a mostrar disponibilidad en su panel. Después recargá Arte en Línea y volvé a ingresar. Mientras se reactiva, las pruebas de login, perfil, archivos y revisión pueden fallar temporalmente. No vuelvas a crear las cuentas ni cambies las claves para resolver una pausa.

En Administración → Preparar la prueba con artistas → Comprobar conexión y estructura podés probar las consultas básicas. Este diagnóstico no crea datos ni confirma SMTP, CAPTCHA o carga de archivos.

## Darle administración a Yanina

1. Yanina crea su cuenta desde la página y confirma su correo.
2. Vos abrís `supabase/asignar-admin.sql`.
3. Cambiás **EMAIL_DEL_ADMIN** por el correo exacto con el que se registró.
4. Pegás y ejecutás ese archivo en el SQL Editor de tu proyecto Supabase.
5. Yanina cierra sesión y vuelve a entrar. Aparece Administración.

El script no necesita su contraseña. Comprueba que la cuenta exista y que el correo esté confirmado. Puede repetirse y no quita tu rol ni cambia los roles de las demás cuentas. Es una operación para ejecutar desde el SQL Editor por quien administra el proyecto; el navegador no puede autoasignarse el permiso.

**Administradora y participante habilitada son permisos diferentes.** Para que Yanina publique obras propias, debe completar su perfil público y habilitar también su participación desde Participantes. No se asigna administración a los artistas invitados para que puedan cargar obras.

## Prueba completa antes de invitar al grupo

Empezá con un grupo pequeño, por ejemplo cinco artistas, y una o dos obras por persona.

| Paso | Resultado que hay que comprobar |
| --- | --- |
| Cuenta externa | Registro, recepción del correo, confirmación e ingreso |
| Recuperación | El enlace de recuperación permite elegir una contraseña y volver a ingresar |
| Foto y perfil | Se guardan y permanecen después de recargar |
| Borrador | Se guarda una obra con portada y una imagen adicional y permanece al recargar |
| Participación | Lucas o Yanina habilita al artista desde Administración |
| Revisión | El artista activa su perfil público y envía la obra; el admin la aprueba o devuelve con observaciones |
| Sala pública | En una ventana sin sesión solo se ven perfil visible y obras aprobadas |
| Separación de cuentas | Otra cuenta no puede editar obras ajenas ni ver domicilios, teléfonos o fechas de nacimiento |
| CAPTCHA | Aparece, se completa y permite la solicitud; expirado o sin token no permite continuar |
| Errores | Si falla una acción, se ve el aviso y el formulario conserva sus datos |

Lucas informó que el correo ya funcionó con una cuenta externa. Después de la reactivación, falta confirmar nuevamente el circuito completo en la versión desplegada. El código por sí solo no puede verificar la configuración remota del correo o de Turnstile.

## Qué revisar en los servicios

- Supabase: proyecto activo, registro habilitado y confirmación de correo activa. El envío predeterminado restringe destinatarios; para un grupo externo usar el SMTP configurado que efectivamente entregue correos.
- Auth Site URL y Redirect URLs: deben incluir la raíz HTTPS de la web que se usa para la prueba. Los enlaces de correo vuelven a esa raíz; no agregues `#/ingresar` a la configuración de Auth.
- Turnstile: site key pública en la compilación y dominios permitidos; secret key solo en Supabase con su validación del lado del servicio.
- Revisar límites de intentos y de envío de correo según el proveedor. Un widget en la página no prueba que la validación de CAPTCHA esté activada en Supabase.
- Definir quién atiende consultas y solicitudes sobre cuentas/datos y publicar un contacto válido. Antes de abrir la convocatoria general, completar los textos de privacidad y participación con el responsable del proyecto; no se incluyeron datos legales inventados.
- Acordar una forma de registrar problemas. Basta anotar dispositivo, paso, resultado esperado y mensaje recibido, sin contraseñas ni claves.

## Verificación de esta entrega

Se comprobó la compilación en modo de muestra y con configuración de Supabase/Turnstile; el logo, la guía y las fichas públicas en navegador; el formulario con fallos simulados, la reutilización del identificador y el bloqueo de doble envío; la guía posterior al registro; el diagnóstico de estructura; y el script de administración en PostgreSQL de prueba, incluyendo conservación del primer administrador y rechazo de autoasignación desde el rol de navegador.

No se crearon cuentas reales, no se asignaron roles en el Supabase remoto ni se probó una carga real en ese servicio durante esta entrega. El proyecto estaba reactivándose según informó Lucas. Falta ejecutar la tabla de prueba anterior una vez desplegado.

El prompt completo y el método están en BRIEF-DE-MARCA.txt. El símbolo fue creado con generación de imágenes integrada. Brief: una A expresiva atravesada por una línea magenta, con un círculo dorado sobre fondo transparente, para la galería colectiva Arte en Línea. La palabra de marca se presenta como texto del sitio.

## Referencias técnicas

- SMTP: https://supabase.com/docs/guides/auth/auth-smtp
- CAPTCHA: https://supabase.com/docs/guides/auth/auth-captcha
- Redirecciones: https://supabase.com/docs/guides/auth/redirect-urls

La revisión de dependencias de esta entrega no encontró vulnerabilidades conocidas mediante `npm audit --omit=dev`. Esto no sustituye las pruebas de acceso y la configuración del servicio.
