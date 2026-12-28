# Poison Radio — Frontend (React + Vite)

Interfaz web de **Poison Radio** construida con **React + Vite**. Consume exclusivamente el backend Express (`Poison_Radio_Bknd`) para listar canciones y reproducir audio mediante `<audio controls src="/api/stream/:fileId">`, sin llamar nunca directamente a Google Drive.

## Características

- Reproductor HTML5 `<audio controls>` con soporte completo de barra de progreso y *seek* gracias al proxy `206 Partial Content` del backend.
- Lista dinámica de pistas obtenida desde `GET /api/tracks` con buscador y botón de actualización (`?refresh=true`).
- Controles de transmisión: anterior, reproducir/pausar, siguiente, modo aleatorio (*shuffle*), repetición (lista / pista / desactivado) y avance automático al terminar cada canción.
- Proxy de desarrollo configurado en Vite (`/api` → `http://localhost:3001`) y soporte de `VITE_API_URL` para apuntar a un backend remoto en producción.

## Instalación y ejecución local

1. Asegúrate de tener corriendo el backend en `Poison_Radio_Bknd` (`npm run dev` en el puerto `3001`).
2. Instala las dependencias del frontend:

```bash
npm install
```

3. (Opcional) Copia `.env.example` a `.env` si necesitas cambiar el puerto del proxy o apuntar a un backend desplegado:

```bash
copy .env.example .env
```

4. Inicia el servidor de desarrollo de Vite:

```bash
npm run dev
```

Abre `http://localhost:5173` en tu navegador.

## Build de producción

```bash
npm run build
npm run preview
```

En producción, define `VITE_API_URL=https://tu-backend` antes de ejecutar `npm run build` y agrega el dominio de tu frontend en `CORS_ORIGIN` del backend.
