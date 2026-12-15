# Arte en Línea · Primera apertura v0.6.0

Galería colectiva React + Vite. En esta etapa se prueba en Netlify con Supabase para cuentas, perfiles, imágenes y obras. La migración a infraestructura paga se planifica después del piloto.

Leé **PRUEBA-PILOTO-v6.md** para instalar, probar y darle administración a Yanina sin quitar el acceso de Lucas. Si la base ya está en v5, esta versión no requiere cambiar las tablas.

Incluye nueva identidad, logo transparente, guía Cómo participar, ayuda tras el registro, avisos de guardado, prevención de doble envío y diagnóstico de estructura en Administración. Las ventas y los planes continúan pendientes. La selección de demostración está oculta por defecto.

## Empezar

Usá Node.js 24 y ejecutá en esta carpeta.

```sh
npm ci
npm run dev
```

Para compilar, ejecutá `npm run build`. La salida se genera en `dist`.

Leé **PUBLICAR-DONWEB.md** para la publicación final y **CONECTAR-CUENTAS.md** para activar Supabase. El esquema y los permisos están en `supabase/schema.sql`. Las variables de ejemplo están en `.env.example`.

El menú muestra Ingresar y Crear cuenta. Sin las dos variables de conexión la web muestra el catálogo ficticio y los formularios de acceso visibles, con un aviso y el botón de envío deshabilitado. Los campos permiten escribir. No se crean cuentas de muestra ni se guardan contraseñas localmente. Con ambas variables, carga perfiles y obras desde Supabase. La cuenta nueva empieza con un perfil privado y un catálogo vacío.

## Archivos de trabajo

- `src/main.jsx` contiene la galería pública y la selección de demostración.
- `src/AccessForm.jsx` contiene ingreso, registro, recuperación y reenvío de confirmación.
- `src/accounts.css` contiene los estilos de acceso.
- `src/Avatar.jsx` contiene la foto pública y su selector con vista previa.
- `src/SellerDetails.jsx` contiene la ficha privada de participación y venta.
- `src/PanelBoundary.jsx` contiene la recuperación ante errores de render del panel.
- `src/Workspace.jsx` contiene la sesión y los paneles de artistas y administración.
- `src/AdminDashboard.jsx` contiene habilitación de participantes y revisión de obras.
- `src/PriceEstimator.jsx` y `src/pricing.js` contienen el orientador de precio por costos.
- `src/WorkForm.jsx` contiene el formulario adaptable de obras y su vista previa.
- `src/WorkPresentation.jsx` muestra imágenes y datos de la obra en catálogo, vista previa y revisión.
- `src/ProfileLinks.jsx` contiene los enlaces del artista y la función para compartir su sala.
- `src/creator.css` contiene los estilos de perfiles y obras.
- `src/backend.js` integra autenticación, datos y archivos.
- `src/data.js` contiene las obras ficticias para el modo de muestra y las etiquetas de formato.
- `src/styles.css` contiene los estilos base y del panel.
- `src/design.css` aplica la dirección visual inspirada en la referencia de video, con portada, bloques de color, tarjetas y animaciones al recorrer la página.
- `netlify.toml` contiene el comando de compilación y la salida para Netlify.

## Identidad y alcance

La marca es Arte en Línea. El símbolo está en `public/marca/arte-en-linea.png`; el nombre se muestra como texto adaptable. La referencia histórica de Yanina se conserva como material previo y no se usa como logo de la marca.

Los registros nuevos empiezan con participación pendiente. Un administrador habilita al artista, revisa sus obras y aprueba su publicación o solicita cambios. Leé **ADMIN-Y-PLANES.md** para asignar el primer administrador y probar el circuito. El carrito, los pagos, los envíos y la entrega de archivos vendidos todavía están en desarrollo.

El archivo CONECTAR-CUENTAS.md detalla las verificaciones realizadas y las pruebas pendientes contra el servicio real.

La compilación genera `.htaccess` para Apache/DonWeb y `_headers` para el adelanto en Netlify. Las cabeceras deben verificarse en el servidor final.

## Paleta y bruma de color

La interfaz toma la nueva referencia cromática aportada por Lucas, con índigo #14015a, celeste #89bcf1, magenta #b1016d, violeta #5b316c y dorado #fab522. La bruma se define en `src/atmosphere.css`, importado después de los estilos anteriores. Las capas decorativas tienen movimiento automático lento y respetan la preferencia de movimiento reducido del dispositivo.
