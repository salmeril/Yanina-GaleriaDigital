# Mercado Pago · solo laboratorio

Opcional. No hace falta para probar fotos o la galería. No configurar sobre el sitio ni el proyecto Supabase actuales. Esta rama no crea cobros.

Para ensayar OAuth en una URL HTTPS independiente, usá exclusivamente una aplicación de pruebas con Authorization Code y PKCE S256. Registrá como retorno la URL del laboratorio seguida de /.netlify/functions/mp-callback. En el entorno de funciones exclusivo de la prueba usá:

- LAB_SITE_URL: origen HTTPS de la vista de prueba.
- LAB_SUPABASE_URL: la misma URL de proyecto nuevo que VITE_LAB_SUPABASE_URL.
- LAB_SUPABASE_SERVICE_ROLE_KEY: clave de servidor del proyecto de prueba.
- LAB_MP_CLIENT_ID y LAB_MP_CLIENT_SECRET: aplicación de pruebas.
- LAB_MP_TOKEN_ENCRYPTION_KEY: clave exclusiva de laboratorio de 32 bytes en Base64, generada con node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))".
- LAB_MP_MODE: sandbox.

Nunca subas secretos a Git ni los pongas en variables VITE_. Probá únicamente con cuentas de prueba. Para retirar el acceso, quitá la conexión y revocá también el permiso en Mercado Pago. La autorización no crea un pedido ni confirma ventas.
