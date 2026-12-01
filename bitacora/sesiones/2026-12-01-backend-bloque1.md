---
id: 2026-12-01
fecha: 2026-12-01
tipo: sesion
ambito: verticeai_prototipo1
tags: [backend, seguridad, sqlite, dependencias, ops]
resumen: Fase 2 Bloque 1 (parcial): WAL activado, httpx + requirements.lock y CSP/HSTS/docs protegidas. Respaldos automáticos quedaron pendientes de decidir cron vs Litestream.
---

# 2026-12-01 — Backend: Bloque 1 de confiabilidad

**Objetivo:** avanzar la Fase 2 (backend/ops) con los ítems que no requieren
decisión de producto. Los respaldos automáticos (5.1) quedaron en pausa hasta
elegir cron vs Litestream.

## Hecho

- **WAL (5.8):** `PRAGMA journal_mode = WAL` en `Nucleo.__init__`, tras
  `foreign_keys` y `busy_timeout`. Verificado: `journal_mode = wal`. Los 251
  tests siguen verdes (incluida concurrencia).
- **Dependencias (5.3):** `httpx==0.28.1` agregado a `requirements.txt` (lo usan
  los tests y faltaba). `requirements.lock` generado con `pip freeze` (no hay
  pip-tools/uv; sin hashes, anotado como pendiente para CI).
- **Seguridad de la API (5.4):**
  - CSP en todas las respuestas: `default-src 'self'; script-src 'self'
    'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:;
    font-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors
    'none'; base-uri 'none'; form-action 'self'`. *'unsafe-inline' es concesión
    v1 (script de tema inline + `style={{}}`); follow-up: nonce/hash.*
  - `/api/docs`, `/api/redoc` y `/api/openapi.json` exigen sesión válida cuando
    `VERTICE_COOKIE_SECURE=1`. Se evalúa **por request** (`_es_produccion()`),
    no al importar, para que los tests no dependan del entorno.
  - HSTS cuando `VERTICE_COOKIE_SECURE=1`.
- **Verificación:** TestClient confirma dev=200 / prod sin cookie=401 / prod con
  cookie=200 + HSTS; servidor real sirve CSP sobre el HTML; salud OK.

## Falló / se descartó

- Deshabilitar las docs al importar (`openapi_url=None`) se descartó: hacía que
  `test_openapi` dependiera del entorno al importar. El middleware por request es
  más robusto y permite al dueño ver las docs autenticado.

## Aprendido

- El HTML compilado tiene un script inline (bootstrap de tema) y React usa
  `style={{}}`: un CSP sin `'unsafe-inline'` rompería ambos. Queda como deuda
  pasar a nonce/hash.
- WAL es persistente en el archivo de la base: se activa en la primera apertura
  con `Nucleo`, no hace falta tocarlo en cada conexión (pero es inocuo).

## Decisiones

- [decisión] Docs vivas protegidas por sesión en producción, no deshabilitadas.
- [abierto] Respaldos: cron + `.backup` vs Litestream (5.1).
- [abierto] Lockfile con hashes cuando haya pip-tools/uv y CI.

## Siguiente

- Decidir el método de respaldo y implementarlo con `integrity_check` + restore
  probado.
- Resto de Fase 2: Docker/CI/systemd, revocación de sesión, rate limit
  persistente, `Field(gt/le)` en Pydantic, legacy, README/AGENTS.
