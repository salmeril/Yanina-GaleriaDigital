# Arte en Línea · laboratorio 0.7.0

Rama de prueba independiente. No fusionar en main ni ejecutar SQL en el proyecto de la galería. Los archivos de instalación históricos de la galería no corresponden a este entorno.

## Probar sin conectar servicios

Descargá el ZIP de esta rama y extraelo **en otra carpeta**. Abrí la carpeta que contiene package.json en VS Code, con Node 24. No copies el .env.local de tu proyecto. En la terminal:

    npm ci
    npm run dev

Abrí la dirección local que indique Vite. La franja superior identifica el laboratorio. Tocá **Probar una foto sin subirla**: elegí una imagen de hasta 20 MB para comparar el recorte circular con la portada y sus tamaños. También podés probar un HEIC para ver la indicación de formato. La herramienta usa el procesamiento real de la app en el navegador; no escribe en Storage. Las obras visibles sin conexión son de ejemplo. Los registros y guardados están desactivados sin base de prueba.

## Probar cuentas y guardados en otro Supabase

1. Creá un proyecto Supabase de pruebas **nuevo y vacío**. No copies registros, archivos, cuentas ni claves actuales. En su SQL Editor ejecutá únicamente supabase/schema.sql completo, una vez. Se cancela si encuentra la galería, usuarios o buckets existentes. No ejecutes los scripts de actualización del proyecto anterior.
2. Localmente, copiá .env.example a .env.local **en esta carpeta nueva**. Completá VITE_LAB_SUPABASE_URL y VITE_LAB_SUPABASE_PUBLISHABLE_KEY con la URL y la clave pública del proyecto nuevo. Reiniciá Vite. En Netlify usá exclusivamente el contexto de prueba de esta rama y su URL de retorno de autenticación en el proyecto nuevo. No cambies Production ni las variables originales.
3. Creá dos cuentas de prueba. Para hacer admin a una, usá supabase/asignar-admin.sql únicamente en el proyecto nuevo, con su correo confirmado. En Administración habilitá la otra cuenta. Guardá una foto y una obra con esa cuenta, recargá y revisá que persistan. Probá también una desconexión, la revisión, la publicación y los permisos.
4. Las funciones ignoran los secretos normales y solo permiten sandbox. Dejá LAB_* sin configurar para probar fotos y perfiles. No se hacen cobros, reservas ni envíos. El porcentaje y el correo quedan pendientes.
5. Para cerrar la prueba local, detené Vite con Ctrl+C. No hay que revertir nada en la galería original.

## Comprobaciones

    npm test
    npm run build

La versión estable sigue en main. Para llevar cambios a la galería, revisar y pasar únicamente las mejoras validadas, no la configuración ni el SQL de este laboratorio.
