---
id: 2026-11-22-p0-01-archivos-estaticos
fecha: 2026-11-22
tipo: sesion
ambito: verticeai_prototipo1
tags: [seguridad, api, estaticos, pwa, path-traversal]
resumen: Se cerró el path traversal de la catch-all; la PWA solo sirve archivos dentro de web/dist y las rutas de API desconocidas devuelven 404 JSON.
---

# 2026-11-22 — P0-01: archivos estáticos solo desde web/dist

**Objetivo:** cerrar la descarga de archivos arbitrarios sin sesión desde la
ruta que sirve la PWA.

**Hecho**

- Se agregó `api/estaticos.py` con `resolver_estatico()` y `montar_spa()`.
- `resolver_estatico()` rechaza rutas absolutas, `..`, componentes ocultos,
  rutas que se resuelven fuera de `web/dist` y extensiones no permitidas.
- Si el archivo no existe y la ruta no parece un archivo, devuelve
  `index.html` para que React Router dibuje la pantalla.
- Las rutas que empiezan con `api` (sin importar mayúsculas) devuelven 404
  JSON en vez de `index.html` con 200.
- `api/main.py` ahora delega el montaje en `montar_spa()` y permite cambiar
  la carpeta del build con `VERTICE_WEB_DIST`.
- Se agregaron 12 pruebas en `tests/test_estaticos.py`: rutas legítimas,
  `//etc/passwd`, `..`, `.env`, `negocio.db`, assets inexistentes y API
  desconocida. También se prueba la app real si existe `web/dist`.

**Verificado en Uvicorn real** (copia de la base, puerto 8765)

- `GET //etc/passwd` → 404 JSON.
- `GET /%2fetc/passwd` → 404 JSON.
- `GET //home/benjamin/developer/.env` → 404 JSON.
- `GET //.../negocio.db` → 404 JSON.
- `GET /` y `GET /vender` → 200 HTML.
- `GET /assets/index-afziD8Ps.js` → 200 JavaScript.
- `GET /api/v1/no-existe` → 404 JSON.
- `GET /api/v1/panel` sin cookie → 401 JSON.

**Pruebas:** 150 en verde (138 anteriores + 12 nuevas).

**Falló / se descartó**

- No se cambió el esquema de serving ni se reemplazó por `StaticFiles` global;
  se mantuvo la catch-all con una guarda explícita y testeable.

**Aprendido**

- La ruta `/assets` ya era segura porque `StaticFiles` normaliza; el agujero
  estaba solo en la catch-all hecha a mano.
- Un `is_file()` no es una validación de seguridad: hay que comprobar que el
  archivo siga dentro del directorio permitido.

**Siguiente**

- P0-02: conexión SQLite entre hilos en `api/deps.py` + `nucleo.py`.
- Después: healthcheck real, taxonomía de errores y pruebas concurrentes.
