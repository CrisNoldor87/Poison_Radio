# Poison Radio — Frontend (`Poison_Radio`)

Aplicación web de **Poison Radio** construida con **React 19 + Vite 6**. Consume exclusivamente el backend proxy en Express ([Poison_Radio_Bknd](https://github.com/CrisNoldor87/Poison_Radio_Bknd)) para explorar la librería de música por estaciones de género y reproducir audio en streaming con soporte completo de *seek* mediante `<audio controls>`.

---

## Tabla de contenidos

- [Arquitectura y flujo](#arquitectura-y-flujo)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Funcionalidades implementadas](#funcionalidades-implementadas)
- [Integración con el backend](#integración-con-el-backend)
- [Variables de entorno](#variables-de-entorno)
- [Desarrollo local y build](#desarrollo-local-y-build)
- [Despliegue en Vercel](#despliegue-en-vercel)

---

## Arquitectura y flujo

```text
React + Vite (Vercel)  ──►  Node.js + Express Proxy (Render)  ──►  Google Drive API v3 (Cuenta de servicio)
```

1. Al cargar la app, [src/services/radioApi.js](./src/services/radioApi.js) consulta `GET /api/tracks` (usando el proxy de Vite en local o `VITE_API_URL` en producción).
2. El frontend recibe el arreglo de pistas (`tracks`) y los géneros detectados (`genres`) a partir de las subcarpetas de Google Drive.
3. Cuando el usuario reproduce una canción, [src/components/RadioPlayer.jsx](./src/components/RadioPlayer.jsx) asigna `src="<API_BASE>/api/stream/:fileId"` al elemento nativo HTML5 `<audio controls>`.
4. El navegador negocia rangos de bytes (`Range` → `206 Partial Content`) directamente con Express, permitiendo barra de progreso y *seek* sin exponer nunca enlaces directos ni credenciales de Google Drive.

---

## Estructura del proyecto

```text
Poison_Radio/
├── .env.example                   # Plantilla de variables VITE_API_URL y VITE_PROXY_TARGET
├── .gitignore                     # Ignora node_modules/, dist/ y archivos .env locales
├── index.html                     # Documento HTML base (lang="es", título y favicon)
├── package.json                   # React 19, Vite 6 y scripts dev/build/preview
├── vite.config.js                 # Configuración de Vite y proxy /api -> backend local
├── public/
│   └── favicon.svg                # Icono vectorial de Poison Radio
└── src/
    ├── main.jsx                   # Punto de entrada React (StrictMode)
    ├── App.jsx                    # Estado global: librería, estación activa, cola, shuffle y repetición
    ├── index.css                  # Sistema de estilos oscuro responsive, animaciones y visualizador
    ├── services/
    │   └── radioApi.js            # Cliente HTTP (fetchTracks, getStreamUrl) y utilidades de formato
    └── components/
        ├── Header.jsx             # Marca, indicador ON AIR / STANDBY / SIN CONEXIÓN, contador y recarga
        ├── RadioPlayer.jsx        # Consola "Now Playing", <audio controls>, controles y visualizador
        └── TrackList.jsx          # Filtros por género, buscador, paginación progresiva y estados de error
```

---

## Funcionalidades implementadas

- **Reproductor `<audio controls>` nativo con consola de radio** ([RadioPlayer.jsx](./src/components/RadioPlayer.jsx)):
  - Reproducción directa desde `/api/stream/:fileId` con *seek* y *buffering* gestionados vía `206 Partial Content`.
  - Controles de anterior, reproducir/pausar, siguiente, modo aleatorio (*shuffle*), ciclos de repetición (`Lista`, `1 pista`, `Off`) y avance automático al finalizar cada pista (`onEnded`).
  - Metadatos en pantalla: título, género, formato (`MP3`, `FLAC`, `M4A`, etc.), tamaño en MB, carpeta/álbum y visualizador animado sincronizado con el estado de reproducción.
- **Estaciones por género y librería escalable** ([App.jsx](./src/App.jsx), [TrackList.jsx](./src/components/TrackList.jsx)):
  - Pestañas de estación generadas dinámicamente a partir de `genres` (`Todas` + cada carpeta de género en Drive). La cola de siguiente/anterior/aleatorio respeta la estación seleccionada.
  - Buscador instantáneo por título, nombre de archivo, carpeta/artista o género.
  - Paginación progresiva (`80` pistas por bloque con botón *Mostrar más*) para mantener el DOM ágil incluso con más de 1,000 canciones.
  - Botón **Actualizar** que consulta `GET /api/tracks?refresh=true` para refrescar la caché del backend cuando se sube música nueva.
- **Manejo claro de estados**: skeletons de carga, aviso de error de stream y tarjeta de diagnóstico paso a paso si el backend responde `503 DRIVE_NOT_CONFIGURED`.

---

## Integración con el backend

Todas las llamadas viven centralizadas en [src/services/radioApi.js](./src/services/radioApi.js):

- `fetchTracks({ refresh })` → `GET ${API_BASE}/api/tracks` (o `?refresh=true`).
- `getStreamUrl(fileId)` → `${API_BASE}/api/stream/${encodeURIComponent(fileId)}`.
- `API_BASE` toma `import.meta.env.VITE_API_URL` (eliminando barras `/` finales). Si está vacío en desarrollo local, usa rutas relativas `/api/...` redirigidas por [vite.config.js](./vite.config.js) hacia `VITE_PROXY_TARGET` (`http://localhost:3001`).

---

## Variables de entorno

| Variable | Entorno | Valor por defecto | Descripción |
| --- | --- | --- | --- |
| `VITE_API_URL` | Producción (Vercel) | `""` (vacío) | URL pública del backend en Render, sin barra final (ej. `https://tu-backend.onrender.com`) |
| `VITE_PROXY_TARGET` | Desarrollo local | `http://localhost:3001` | Destino del proxy `/api` durante `npm run dev` |

---

## Desarrollo local y build

1. Asegúrate de tener corriendo el backend `Poison_Radio_Bknd` en `http://localhost:3001`.
2. Instala dependencias y arranca Vite:

```bash
npm install
npm run dev
```

Abre `http://localhost:5173`.

Para generar y previsualizar el build de producción:

```bash
npm run build
npm run preview
```

---

## Despliegue en Vercel

1. Importa el repositorio `Poison_Radio` en Vercel (detecta automáticamente **Framework Preset: Vite**, **Build Command:** `npm run build`, **Output Directory:** `dist`).
2. En **Settings → Environment Variables**, agrega:
   - `VITE_API_URL` = `https://<tu-backend>.onrender.com`
3. En el backend (Render), incluye tu dominio `https://<tu-proyecto>.vercel.app` en `CORS_ORIGIN`.
4. Ejecuta **Redeploy** en Vercel cada vez que cambies `VITE_API_URL`, ya que Vite incrusta las variables `VITE_*` en tiempo de compilación.
