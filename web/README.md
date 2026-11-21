# Vértice — PWA

Interfaz web móvil de Vértice. Consume la API FastAPI de `../api` y no toca
SQLite.

## Desarrollo

```bash
npm install
npm run dev      # http://127.0.0.1:5173, proxy /api a 127.0.0.1:8000
```

La API debe estar corriendo en `127.0.0.1:8000`.

## Build

```bash
npm run build
```

Genera `dist/` con el service worker y el manifest. FastAPI sirve `dist/` en
producción; no se publica aparte.

## Diseño

Paleta de mostrador: papel, tinta, verde libro y tabaco. Tipografías Bricolage
Grotesque y IBM Plex Mono. Captura rápida primero, dashboard después.
