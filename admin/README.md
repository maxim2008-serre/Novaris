# Panel de administración

Página estática para revisar las tareas de Novaris, el reparto del equipo, el tablero, la actividad de la web y la previsión financiera. No necesita instalación ni servidor.

## Abrir

Abre `admin/index.html` en el navegador. Los datos se cargan desde `admin/data.js` y `admin/web-data.js`, así que funciona también con `file://`.

## Actualizar los datos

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
- **Web**: datos de ejemplo de usuarios, tiempo de uso y movimientos. Las bajas se guardan en el navegador y el botón `Restaurar` recupera la lista inicial.

## Archivos

| Archivo | Función |
| --- | --- |
| `index.html` | Estructura de la página |
| `styles.css` | Tema oscuro y diseño responsive |
| `app.js` | Filtros, tablero, tablas y gráficos de proyecto |
| `web.js` | Analítica, usuarios y bajas del apartado Web |
| `data.js` | Datos de proyecto cargados por la página |
| `data.json` | Los mismos datos en JSON |
| `sync.mjs` | Sincronización con la API de GitHub |
| `web-data.js` | Datos de ejemplo de la web |
| `favicon.svg` | Icono de la pestaña |
