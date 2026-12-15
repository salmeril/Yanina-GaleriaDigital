# Arte en Línea · Migración después de la prueba

Estado actual: React/Vite servido por Netlify; autenticación, Postgres y archivos en Supabase. Este documento prepara la decisión, no ejecuta una migración.

## Trasladar la web

La compilación genera archivos estáticos en `dist` y cabeceras para Netlify (`_headers`) y Apache (`.htaccess`). Puede trasladarse el frontend a un hosting compatible manteniendo el proyecto Supabase; en ese caso no cambia la identidad de las cuentas ni la ubicación de las obras. Hay que actualizar dominio, HTTPS, URLs de Auth, dominios de Turnstile y volver a compilar con las variables correctas.

## Trasladar también Supabase

Si se decide alojar todo en un servidor propio, hay que elegir infraestructura capaz de ejecutar los servicios necesarios. La documentación oficial propone Docker; no alcanza con subir `dist` y un archivo SQL a un hosting de archivos estáticos.

Antes del cambio hay que preparar y ensayar:

- Respaldo y restauración de esquema, filas, usuarios de Auth, relaciones por UUID y permisos. Conservar los identificadores que vinculan cuentas, perfiles, obras y carpetas.
- Copia separada de los archivos de Storage, además de sus referencias en base de datos. Un respaldo SQL no debe darse por equivalente a una copia de todas las imágenes y audios.
- Configuración de Auth, SMTP, CAPTCHA, claves, buckets privados, políticas RLS y URLs públicas.
- HTTPS, cabeceras, logs, actualizaciones y backups con una prueba de restauración.
- Prueba en un entorno paralelo con registro, ingreso, recuperación, carga, revisión y lectura sin sesión.
- Ventana de cambio, revisión de escrituras nuevas, plan de vuelta atrás y eventual nuevo inicio de sesión.

No borrar ni pausar el proyecto de origen hasta verificar la copia de datos, archivos y funcionamiento del destino. Las credenciales y respaldos de usuarios no se guardan en el repositorio ni dentro de este ZIP.

## Funciones que siguen después

Pedidos persistentes, control transaccional de stock, cobros, notificaciones y entregas físicas/digitales. Los planes de publicación quedan para el final, según lo acordado.

Referencias oficiales:

- https://supabase.com/docs/guides/self-hosting
- https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore
- https://supabase.com/docs/guides/self-hosting/restore-from-platform
