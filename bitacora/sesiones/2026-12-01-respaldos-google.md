---
id: 2026-12-01
fecha: 2026-12-01
tipo: sesion
ambito: verticeai_prototipo1
tags: [respaldo, google-drive, sqlite, api, pwa, ops]
resumen: Respaldo local verificado y subida a Google Drive por flujo de dispositivo, con pantalla en Ajustes y restauración probada. Falta instalar el cron en el VPS y probar con un cliente OAuth real.
---

# 2026-12-01 — Respaldos: copia local + Google Drive

**Objetivo:** cerrar el riesgo #1 de la Fase 2 (datos financieros sin respaldo
automático). El dueño eligió Google Drive para no depender de otro servicio y
pidió dejarlo preparado para conectar la cuenta después desde la PWA.

## Hecho

- **Copia local (`servicios/respaldo.py`):** `Connection.backup` de SQLite
  (consistente aunque el servidor escriba), `PRAGMA integrity_check` antes de
  aceptar el archivo, rotación de 7 días con mínimo de 8 copias. Solo toca
  nombres `negocio-AAAA-MM-DD_HHMMSS.db`; nunca las `.antes-migracion-*`.
- **Google Drive (`servicios/google_drive.py`):** flujo de dispositivo
  (“OAuth for TV and Limited-Input Device Applications”), que no necesita
  navegador en el VPS. Alcance `drive.file` (solo archivos que crea la app).
  Subida multipart, refresh del token y reintento ante 401.
- **Credenciales fuera de la base:** `client_secret` y `refresh_token` viven en
  `respaldo_google.json` con permisos 600. Así un respaldo de `negocio.db` no
  arrastra las credenciales. El archivo está en `.gitignore`.
- **API (`api/rutas/respaldo.py`):** estado, crear ahora, listar, descargar,
  guardar credenciales, iniciar/verificar dispositivo y desconectar. Todo exige
  sesión; no usa la idempotencia de ventas porque son operaciones de
  administración.
- **Script (`scripts/respaldo.py`):** copia + rotación + subida opcional;
  `--lista`, `--solo-local` y `--restaurar`. La restauración verifica la copia y
  deja un archivo `.restaurado-*` listo; imprime los pasos y nunca sobrescribe
  la base en caliente.
- **PWA:** Ajustes → Respaldo. Muestra el estado, permite “Respaldar ahora”,
  descargar copias y conectar Google con el código de dispositivo (la pantalla
  se actualiza sola al autorizar).
- **Pruebas:** 22 nuevas en `tests/test_respaldo.py` (copia, integridad,
  rotación, permisos 600, flujo pendiente/conectado/rechazado, multipart, rutas,
  descarga y 401 sin sesión). Total: **273 pruebas en verde**.

## Falló / se descartó

- **Litestream:** descartado por el dueño. Suma un bucket S3 y credenciales;
  para este caso, copia local + Drive cubre el riesgo con menos piezas.
- **Tipo de cliente OAuth “Escritorio”:** no sirve para el flujo de
  dispositivo. El cliente debe ser “TV y dispositivos de entrada limitada”.
- **Guardar las credenciales en `config` (la base):** se descartó porque el
  respaldo de la base las incluiría.

## Aprendido

- El flujo de dispositivo permite autorizar desde el teléfono del dueño aunque
  el servidor no tenga navegador: el VPS pide el código y hace el polling.
- `drive.file` es el alcance mínimo útil: la app no puede leer el resto del
  Drive de la persona.
- La pantalla de consentimiento en modo “Testing” exige agregar el correo como
  usuario de prueba; si no, Google rechaza la autorización.
- Para descargar una copia desde la PWA, la ruta de la API sirve el archivo con
  la cookie de sesión; no hace falta exponer `backups/` como estático.

## Decisiones

- [decisión] Respaldo = copia local cada 6 h (cron) + subida a Google Drive por
  flujo de dispositivo. Sin Litestream.
- [decisión] Credenciales de Google en archivo aparte con permisos 600, fuera
  de la base.
- [decisión] Restaurar deja una copia verificada y no sobrescribe en caliente.

## Siguiente

- Instalar la línea de cron en el VPS (está en el README).
- Crear el cliente OAuth real, pegar ID/secreto en Ajustes → Respaldo y probar
  una subida real.
- Resto de Fase 2: CI/Docker/systemd, revocación de sesión, rate limit
  persistente, `Field(gt/le)` en Pydantic, legacy y README/AGENTS.
