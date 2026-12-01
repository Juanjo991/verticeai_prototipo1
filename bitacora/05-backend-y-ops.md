# 05 — Backend y operaciones: auditoría y deuda técnica

**Estado:** 🟡 parcial (Bloque 1: WAL, httpx/lock y CSP hechos; Bloque 2: respaldos local + Google Drive y restauración hechos; Bloque 3: instalador de VPS y systemd de usuario hechos; falta CI/Docker (Docker pospuesto), revocación, Pydantic y legacy) | **Prioridad:** 🔴 confiabilidad / 🟡 mantenibilidad  
**Fuente:** Auditoría de Claude (lectura de nucleo.py, api/, requirements.txt, esquemas, migraciones, tests)

---

## 5.1 Respaldos: solo hay respaldo antes de migrar

**Qué pasaba:** Los scripts `migracion_6_apertura.py` y `migracion_7_cuadre.py` hacían un respaldo automático antes de tocar la base, pero no había respaldo programado (cron, systemd timer, Litestream). Para datos financieros, el punto #1 es un respaldo automático y verificable de SQLite.

**Estado:** ✅ implementado (2026-12-01). Estrategia elegida: copia local por `scripts/respaldo.py` + subida a **Google Drive** por flujo de dispositivo (decisión del dueño; sin Litestream ni otro servicio).

**Qué se hizo:**
- [x] `servicios/respaldo.py`: copia con `Connection.backup`, `PRAGMA integrity_check`, rotación (7 días, mínimo 8) y nombres `negocio-AAAA-MM-DD_HHMMSS.db`. No toca las copias `.antes-migracion-*`.
- [x] `servicios/google_drive.py`: flujo de dispositivo (TV / entrada limitada), alcance `drive.file`, subida multipart y refresh del token. Credenciales en `respaldo_google.json` (600) fuera de la base.
- [x] `scripts/respaldo.py`: copia + rotación + subida opcional; `--lista`, `--solo-local`, `--restaurar` (verifica y deja una copia lista, nunca sobrescribe en caliente).
- [x] Rutas `/api/v1/respaldo*` (sesión obligatoria): estado, crear ahora, listar, descargar, guardar credenciales, iniciar/verificar dispositivo y desconectar.
- [x] Pantalla PWA Ajustes → Respaldo: estado, botón “Respaldar ahora”, descarga y conexión guiada con Google.
- [x] Pruebas: 22 nuevas en `tests/test_respaldo.py` (copia, integridad, rotación, credenciales, flujo, multipart, rutas y descarga).
- [ ] Instalar la línea de cron en el VPS (el script está listo; ver README).
- [ ] Crear el cliente OAuth real y probar una subida real (hoy las pruebas simulan Google).

---

## 5.2 Sin CI, sin Dockerfile/systemd, sin runner de migraciones

**Qué pasaba:** El despliegue era 100 % manual. Había 5 scripts de migración
sueltos (`scripts/migracion_6_apertura.py` … `scripts/migracion_10_categoria_personal.py`)
sin orquestador que sepa cuál aplicar, en qué orden y con idempotencia.

**Estado:** 🟡 parcial (2026-12-01). El dueño descartó Docker por ahora; se hizo
un instalador sin Docker para VPS.

**Qué se hizo:**
- [x] `scripts/instalar_vps.sh`: instala dependencias, compila el frontend si falta, crea la base y el archivo de secretos fuera del código, escribe el servicio y programa el respaldo. Se puede volver a correr para actualizar.
- [x] Unidad `systemd` de usuario `vertice-api.service` (la escribe el instalador; arranca en `127.0.0.1:8000`).
- [x] Nombre del dueño configurable con `--duenio`.

**Qué falta:**
- [ ] Runner de migraciones: tabla `schema_version` + script único `migrar.py` que aplica en orden, idempotente, con rollback documentado.
- [ ] GitHub Actions / GitLab CI: `lint → test → build → deploy` (manual approve).
- [ ] Dockerfile / docker-compose: **pospuesto por decisión del dueño**; no se usa en el VPS.

---

## 5.3 Dependencias: `httpx` falta en `requirements.txt` y nada está pinneado con lockfile

**Qué pasa:** `tests/test_concurrencia.py` importa `httpx` pero no está en `requirements.txt`. No hay `requirements.lock` ni `pip-tools` / `uv lock` / `poetry.lock`. Cada `pip install` puede traer versiones distintas.

**Qué arreglar:**
- [x] Añadir `httpx` a `requirements.txt` (0.28.1, la versión con la que pasan los tests).
- [x] Generar `requirements.lock` (con `./.venv/bin/pip freeze`; sin hashes, pip-tools/uv no están instalados).
- [ ] CI: `pip install -r requirements.lock` (hash-checked) — cuando exista CI.
- [ ] `dependabot.yml` o `renovate.json` para actualizaciones automáticas con PR.

---

## 5.4 Cabeceras de seguridad: sin CSP; `/api/docs` público antes del login

**Qué pasa:** La API responde con `Cache-Control: no-store` y algunas cabeceras, pero falta `Content-Security-Policy`. Swagger UI en `/api/docs` y ReDoc en `/api/redoc` son accesibles sin autenticación (información de esquema, endpoints, modelos).

**Qué arreglar:**
- [x] CSP restrictiva: `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`. *'unsafe-inline' es una concesión v1 por el script de tema inline y los `style={{}}`; follow-up: nonce/hash.*
- [x] Proteger `/api/docs`, `/api/redoc` y `/api/openapi.json`: middleware exige sesión válida cuando `VERTICE_COOKIE_SECURE=1` (se evalúa por request).
- [x] HSTS (`Strict-Transport-Security: max-age=31536000; includeSubDomains`) cuando `VERTICE_COOKIE_SECURE=1`.

---

## 5.5 Sesión sin estado de 30 días y sin revocación; rate limit en memoria

**Qué pasa:** Cookie firmada (`VERTICE_SESION_SECRET`) con expiración 30 días, sin lista de revocación (logout no invalida server-side). Rate limit de login (`api/auth.py`) vive en `dict` en memoria y se reinicia al reiniciar el servidor. Riesgo bajo en Tailscale, pero conviene anotarlo.

**Qué arreglar:**
- [ ] Añadir tabla `sesiones_revocadas (jti, revocado_en)` y chequeo en middleware de auth
- [ ] Logout = insert en tabla + borrar cookie
- [ ] Rate limit persistente: Redis (si ya hay infra) o SQLite con `ratelimit` table + limpieza TTL
- [ ] Documentar: "30 días sin revocación" como riesgo aceptado para v1

---

## 5.6 `nucleo.py`: 2 312 líneas, 113 funciones en una clase

**Qué pasa:** Funciona y está probado (251 tests), pero es un *god object*. Dividirlo por dominio (ventas, cuentas, stock, gastos, apertura, informes…) facilitará todo: tests unitarios más rápidos, PRs más chicos, onboarding.

**Qué arreglar:**
- [ ] Definir módulos: `nucleo/ventas.py`, `nucleo/cuentas.py`, `nucleo/stock.py`, `nucleo/gastos.py`, `nucleo/apertura.py`, `nucleo/informes.py`, `nucleo/__init__.py` (fachada)
- [ ] Migrar función a función con test verde en cada paso (boy-scout rule)
- [ ] Mantener `Nucleo` como fachada pública para no romper `api/` ni `bot/`

---

## 5.7 Modelos Pydantic: `gramos: int` sin límites; validación viva solo en el núcleo

**Qué pasa:** Esquemas como `VentaCrear` tienen `gramos: int` sin `Field(gt=0, le=...)`. La validación de negocio (ej. stock disponible) está en el núcleo, pero los límites básicos (positivo, máximos razonables) deberían estar en el contrato OpenAPI para 422 temprano y documentación viva.

**Qué arreglar:**
- [ ] `gramos: Annotated[int, Field(gt=0, le=10_000)]` (límite según regla de negocio)
- [ ] `monto: Annotated[int, Field(ge=0, le=10_000_000)]` (centavos)
- [ ] `precio_referencia_gramo: Annotated[int, Field(gt=0, le=100_000)]`
- [ ] `stock_minimo_g: Annotated[int, Field(ge=0, le=1_000_000)]`
- [ ] Verificar que los 422 nuevos no rompen tests existentes

---

## 5.8 `journal_mode=WAL` no confirmado

**Qué pasa:** En `nucleo.py` solo se ven `PRAGMA foreign_keys=ON` y `busy_timeout`. WAL mejora concurrencia lectores/escritores y es crítico si la API escala a >1 worker. Vale revisarlo y activarlo.

**Qué arreglar:**
- [x] Añadir `PRAGMA journal_mode=WAL` en `Nucleo.__init__` tras abrir conexión (verificado: `journal_mode = wal`).
- [x] Verificar que no rompe migraciones ni tests de concurrencia (251 tests OK).
- [x] Documentar: "WAL activado por defecto; `busy_timeout=5000` cubre contención".

---

## 5.9 Código muerto: bot de Telegram congelado y `reportes.py`

**Qué pasa:** El bot queda como legado congelado (solo chat autorizado, sin flujos nuevos). `reportes.py` compone respuestas del bot; la PWA usa `servicios/`. Ambos son peso muerto en el repo principal.

**Qué arreglar:**
- [ ] Mover `bot/` y `reportes.py` a `legacy/` (carpeta a nivel de repo, no en paquete)
- [ ] O borrar si la decisión es "no se mantiene ni se documenta"
- [ ] Actualizar `README.md` y `AGENTS.md` para reflejar que la interfaz es solo PWA + API

---

## 5.10 `README.md` y `AGENTS.md` se solapan y hay deriva

**Qué pasa:** El README dice "235 pruebas"; hoy son 251. Ambos archivos duplican comandos, estructura y reglas. La fuente de verdad para *cómo trabajar* es `AGENTS.md`; el README debería ser solo "qué es, cómo arrancar, enlaces".

**Qué arreglar:**
- [ ] README: descripción de 3 líneas, `./.venv/bin/python -m unittest discover...`, enlace a `AGENTS.md` y a `bitacora/INDICE.md`
- [ ] AGENTS.md: mantiene comandos, estructura, reglas de datos, cómo trabajar
- [ ] Eliminar duplicados; sincronizar números de tests en un solo lugar (script `scripts/conteo_tests.py` o badge dinámico)

---

## 5.11 Tabla de problemas (resumen)

| # | Problema | Severidad | Esfuerzo | Archivos clave |
|---|---|---|---|---|
| 5.1 | Sin respaldo automático / verificado | 🔴 Crítico | M | `scripts/`, systemd/cron, (Litestream) |
| 5.2 | Sin CI, Docker, systemd, runner migraciones | 🔴 Crítico | L | `Dockerfile`, `docker-compose.yml`, `systemd/`, `scripts/migrar.py` |
| 5.3 | `httpx` faltante; sin lockfile | 🟡 Alto | S | `requirements.txt`, `requirements.lock`, `dependabot.yml` |
| 5.4 | Sin CSP; `/api/docs` público | 🟡 Alto | S | `api/main.py`, `api/middleware/` |
| 5.5 | Sesión 30d sin revocación; rate limit en memoria | 🟢 Medio | M | `api/auth.py`, `nucleo/` (tabla revocación), Redis/SQLite rate limit |
| 5.6 | `nucleo.py` monolito 2 312 líneas | 🟡 Mantenibilidad | L | `nucleo/` (nuevo paquete) |
| 5.7 | Pydantic sin `Field(gt/le)` | 🟢 Bajo | S | `api/esquemas.py`, `servicios/` |
| 5.8 | `journal_mode=WAL` no confirmado | 🟢 Bajo | S | `nucleo.py` (`__init__`) |
| 5.9 | Bot y `reportes.py` peso muerto | 🟢 Limpieza | S | `bot/`, `reportes.py`, `legacy/` |
| 5.10 | README/AGENTS deriva y duplicados | 🟢 Limpieza | S | `README.md`, `AGENTS.md` |

---

## 5.12 Checklist de qué arreglar (orden sugerido)

### Bloque 1 — Confiabilidad inmediata (hacer esta semana)
- [ ] 5.1 Respaldos automáticos + verificación + restore probado
- [ ] 5.3 `httpx` en requirements + lockfile + dependabot
- [ ] 5.4 CSP + proteger `/api/docs` + HSTS
- [ ] 5.8 `journal_mode=WAL` en `Nucleo.__init__`

### Bloque 2 — Operaciones y despliegue (próximas 2 semanas)
- [ ] 5.2 Dockerfile + docker-compose + systemd unit + runner migraciones
- [ ] 5.5 Revocación de sesión (tabla + middleware) + rate limit persistente

### Bloque 3 — Mantenibilidad (baches siguientes)
- [ ] 5.6 Partir `nucleo.py` por dominio (fachada pública intacta)
- [ ] 5.7 `Field(gt/le)` en esquemas Pydantic
- [ ] 5.9 Mover `bot/` y `reportes.py` a `legacy/` o borrar
- [ ] 5.10 Unificar README/AGENTS; sincronizar conteo de tests

---

## 5.13 Archivos a tocar (por bloque)

| Bloque | Archivo | Qué |
|---|---|---|
| 1 | `scripts/backup.py` (nuevo) | `.backup` + `integrity_check` + retención |
| 1 | `requirements.txt` | Añadir `httpx`, pinnear versiones |
| 1 | `requirements.lock` (nuevo) | `pip-compile requirements.in` |
| 1 | `api/main.py` | CSP middleware, `openapi_url=None` en prod |
| 1 | `nucleo.py` | `PRAGMA journal_mode=WAL` |
| 2 | `Dockerfile` (nuevo) | Multi-stage, non-root, healthcheck |
| 2 | `docker-compose.yml` (nuevo) | API + migraciones |
| 2 | `systemd/vertice-api.service` (nuevo) | Unidad systemd para VPS |
| 2 | `scripts/migrar.py` (nuevo) | Runner con tabla `schema_version` |
| 2 | `.github/workflows/ci.yml` (nuevo) | Lint, test, build, deploy manual |
| 2 | `api/auth.py` | Tabla `sesiones_revocadas`, rate limit persistente |
| 3 | `nucleo/` (nuevo paquete) | `ventas.py`, `cuentas.py`, `stock.py`, `gastos.py`, `apertura.py`, `informes.py`, `__init__.py` |
| 3 | `api/esquemas.py` | `Field(gt=0, le=...)` en todos los modelos de entrada |
| 3 | `legacy/` (nuevo) | Mover `bot/`, `reportes.py` |
| 3 | `README.md`, `AGENTS.md` | Unificar, sincronizar tests |

---

## 5.14 Decisiones abiertas

- [abierto] **Respaldos**: ¿`.backup` por cron (simple, local) o **Litestream** (replicación continua a S3/MinIO, más robusto)? Litestream añade dependencia y configuración; cron + `.backup` cubre RPO 6 h.
- [abierto] **Rate limit persistente**: ¿SQLite (tabla + `DELETE WHERE expirado < now()`) o **Redis** (si ya se usa para caché/sesiones)? Hoy no hay Redis.
- [abierto] **Partir `nucleo.py`**: ¿Módulos planos (`nucleo/ventas.py`…) o subpaquetes (`nucleo/ventas/__init__.py`, `nucleo/ventas/queries.py`)? Empezar plano; subir complejidad solo si hace falta.
- [abierto] **`legacy/` vs borrar**: ¿Mover a `legacy/` (historia git preservada, fácil revertir) o borrar y confiar en git? Mover es más seguro.
- [abierto] **CI**: ¿GitHub Actions (gratis en público, self-hosted en privado) o GitLab CI / Forgejo Actions? El repo está en GitHub hoy.

---

## Lo que queda zanjado

- [decisión] Este archivo documenta 10 puntos de auditoría backend/ops con checklist accionable y prioridad.
- [decisión] Bloque 1 (confiabilidad inmediata) es prioridad sobre bloques 2 y 3.
- [abierto] Elegir estrategia de respaldos (cron vs Litestream) antes de implementar 5.1.
- [abierto] Elegir rate limit persistente (SQLite vs Redis) antes de implementar 5.5.
- [propuesta] Partir `nucleo.py` por dominio manteniendo fachada pública; hacer en PRs chicos con tests verdes.
- [propuesta] Mover `bot/` y `reportes.py` a `legacy/` (no borrar) y actualizar README/AGENTS.

---

> **Nota:** La auditoría de Claude vio esto en una pasada de código. Los 251 tests pasan hoy. Ningún punto rompe funcionamiento actual; son deuda técnica y riesgos operativos.