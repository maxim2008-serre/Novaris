# Panel de administración

Página del panel de Novaris: tareas, reparto del equipo, tablero, usuarios reales de CHALPROVE y previsión financiera. El apartado Web consulta la base de datos de producción a través de la aplicación.

## Abrir

Publicado en `https://chalprove.vercel.app/novaris`. Exige sesión iniciada y rol `admin`; sin sesión redirige a `/login?next=/novaris`. La copia servida vive en `chalprove-app/public/novaris/panel/`.

Para revisar solo el diseño sin datos reales, abre `admin/index.html` con un servidor estático. Las peticiones a `/api/novaris` fallarán fuera de la aplicación y el apartado Web mostrará el aviso de conexión.

## Actualizar los datos del proyecto

```bash
node admin/sync.mjs
```

El script lee las incidencias públicas de `maxim2008-serre/Novaris`, calcula los totales por persona y escribe `admin/data.json` y `admin/data.js`. Con un token que tenga permisos de Projects, también lee el estado de `Novaris-proyect`.

```powershell
$env:GITHUB_TOKEN = "ghp_..."
node admin/sync.mjs
```

## Criterios

- **Hecha**: estado `Done` en el tablero o incidencia cerrada.
- **En curso**: estado `Doing` en el tablero o etiqueta `en-curso` si no hay tablero.
- **Aprobada**: estado `Approved` en el tablero.
- **Pendiente**: el resto.
- **Equipo**: Carlos (CEO · Marketing), Maxim (Programación) y Alain (Finanzas), con 27 tareas por persona.
- **Finanzas**: previsión del primer año. A partir del año 2 la sociedad pasa a PYME y queda fuera del modelo.
- **Web**: usuarios, sesiones, tiempo de uso, partidas y movimientos leídos de `users`, `auth_sessions`, `game_results`, `game_runs`, `subscriptions` y `admin_audit_log`. Las bajas son definitivas, exigen escribir el nombre y quedan registradas en auditoría.

## Archivos

| Archivo | Función |
| --- | --- |
| `index.html` | Estructura de la página |
| `styles.css` | Tema oscuro, tipografías locales y diseño responsive |
| `app.js` | Filtros, tablero, tablas y gráficos de proyecto |
| `web.js` | Analítica, usuarios, refresco y bajas del apartado Web |
| `data.js` | Datos de proyecto cargados por la página |
| `data.json` | Los mismos datos en JSON |
| `sync.mjs` | Sincronización con la API de GitHub |
| `fonts/` | Manrope y Space Grotesk servidas localmente |
| `favicon.svg` | Icono de la pestaña |
