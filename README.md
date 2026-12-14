# Novaris
Este proyecto va sobre una empresa creada por Alain, Carlos y Maxim, llamada Novaris, cuyo producto principal es CHALPROVE, una aplicación móvil diseñada bajo una premisa clara: que aprender pueda sentirse como jugar.
Hoy en día, las aplicaciones educativas suelen percibirse como una obligación, mientras que las redes sociales acaparan todo nuestro tiempo libre. Por eso, en Novaris hemos situado a CHALPROVE justo en el punto medio: un feed dinámico de retos interactivos de solo dos a cinco minutos. En ellos, el usuario aprende de forma práctica tomando decisiones ante misterios, intentos de estafa, curiosidades y situaciones de la vida real.

Para sacar esto adelante, hemos estructurado la empresa dividiendo nuestras fortalezas: Maxim lidera la dirección general y las operaciones; Carlos se encarga del diseño, la marca y la creación de contenidos; y Alain dirige las finanzas, la seguridad y toda la arquitectura tecnológica.

## Panel de administración

El directorio `admin/` contiene el panel de Novaris: tareas, reparto del equipo, tablero, usuarios reales de CHALPROVE y previsión financiera del primer año.

- Publicado en `https://chalprove.vercel.app/novaris`, con inicio de sesión y rol `admin`.
- La migración `008_novaris_admins.sql` crea las cuentas `carlos@admin.chalprove`, `maxim@admin.chalprove` y `alain@admin.chalprove` con contraseña compartida. La contraseña se entrega fuera del repositorio y se cambia desde `/account`.
- La copia que se sirve en producción vive en `chalprove-app/public/novaris/panel/`.
- Actualiza los datos del proyecto con `node admin/sync.mjs`; el script genera `admin/data.json` y `admin/data.js` desde las incidencias públicas del repositorio.
- Las instrucciones completas están en `admin/README.md`.
