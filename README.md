# Vértice

Aplicación web para llevar un negocio pequeño desde el teléfono: ventas por
gramo, fiados y cobros, stock valorizado por lote, costos del negocio y tres
carteras de plata (negocio, personal y ahorro).

Es un **prototipo en uso** con un primer negocio real (venta de tabaco a
granel). Este repositorio contiene la aplicación completa: PWA, API y base de
datos. Una instalación atiende a un negocio.

---

## Stack

| Capa | Tecnología |
|---|---|
| Cliente | PWA con React 19, TypeScript, Vite 8, Tailwind 4 y `vite-plugin-pwa` |
| API | Python 3.12, FastAPI, Uvicorn |
| Dominio | `nucleo.py`: reglas de negocio en Python puro, sin ORM |
| Datos | SQLite en modo WAL, con vistas y triggers |
| Infraestructura | Un VPS, servicio de usuario systemd, acceso solo por Tailscale |
| Calidad | 225 pruebas con `unittest`, `tsc`, `oxlint` |

Dependencias de Python en producción: `fastapi`, `uvicorn` y `httpx`. Nada más.

## Arquitectura

```mermaid
graph LR
  PWA[PWA React] -->|HTTPS /api/v1| API[FastAPI]
  PWA -.->|sin red| COLA[(IndexedDB: cola)]
  COLA -.->|al volver la red| API
  API --> IDEM[idempotencia.py]
  IDEM --> N[nucleo.py]
  API --> CONS[servicios/consultas.py]
  CONS --> N
  N --> DB[(SQLite)]
  DB --- TRG[vistas y triggers]
```

El diseño gira en torno a una regla: **el núcleo es la única puerta a la
base** ([ADR 0003](bitacora/decisiones/0003-nucleo-unica-puerta.md)).

- `nucleo.py` (~2.400 líneas, una clase `Nucleo`) tiene toda lectura y escritura.
  La API no tiene SQL: valida la entrada, llama al núcleo y traduce el
  resultado a HTTP. Cualquier otro cliente futuro (CLI, bot, agente) usaría las
  mismas funciones.
- Cada operación del núcleo devuelve `{"ok": True, ...}` o un error con un
  código estable (`validacion`, `no_encontrado`, `conflicto`, `saldo`,
  `estado`), que la API mapea a 422, 404 o 409. El detalle de SQLite queda en
  el log, nunca llega al cliente.
- Una conexión SQLite por request (`api/deps.py`), con `foreign_keys = ON`,
  `busy_timeout` y WAL, para que lectores y escritores no se bloqueen.
- `servicios/consultas.py` arma respuestas compuestas (por ejemplo, el panel
  del Inicio) llamando a varias funciones del núcleo.

## Modelo de datos

`esquema.sql` define 20 tablas, 18 vistas y 25 triggers. Las invariantes
importantes viven en la base, no solo en la aplicación:

- **Montos en pesos enteros y cantidades en gramos enteros.** No hay decimales
  ni flotantes en dinero.
- **Venta = gramos + monto**, sin líneas ni precio unitario
  ([0002](bitacora/decisiones/0002-venta-gramos-monto.md)). Estados `borrador`,
  `confirmada` y `anulada`: solo el borrador se edita; la confirmada es
  inmutable y ya movió stock y caja
  ([0004](bitacora/decisiones/0004-venta-con-estado.md)).
- **Costo por lote (FIFO).** Cada compra crea un registro en `lotes`; la venta
  consume los más antiguos y deja el detalle en `consumos_lote`, con el costo
  congelado al confirmar ([0019](bitacora/decisiones/0019-costo-por-lote-fifo.md)).
- **Saldos derivados.** Las tres cuentas no guardan saldo: se calculan con
  vistas sobre ventas, pagos, compras, gastos, ingresos y transferencias
  ([0013](bitacora/decisiones/0013-tres-cuentas.md)).
- **Nada se borra: se anula con motivo.** Los triggers impiden editar, borrar
  o "resucitar" movimientos de plata, escriba quien escriba en la base
  ([0007](bitacora/decisiones/0007-anulaciones.md),
  [0012](bitacora/decisiones/0012-base-impone-anulacion.md)).
- **La venta es ingreso; el pago es caja.** Un fiado es una venta sin pago y la
  deuda se deriva (`v_por_cobrar`). Los pagos parciales se suman.
- **Fechas en la zona horaria del negocio**, puestas por el servidor
  ([0020](bitacora/decisiones/0020-fecha-del-negocio-en-la-pwa.md)).

Los cambios de esquema van en `esquema.sql`, `datos_iniciales.sql` y una
migración numerada; `scripts/migrar.py` respalda la base antes de aplicarla.

## API

- 54 endpoints bajo `/api/v1`, separados en `rutas/lectura.py`,
  `rutas/escritura.py` y `rutas/respaldo.py`.
- **Escrituras idempotentes.** Toda escritura exige un header
  `Idempotency-Key`. La clave, la huella del cuerpo y la respuesta se guardan en
  la misma transacción que la operación (`operaciones_idempotentes`). Un
  reintento devuelve la respuesta original; la misma clave con otro cuerpo da
  409. Esto hace segura la cola offline.
- **Autenticación.** Una sola clave por instalación, guardada como hash
  `scrypt` en una variable de entorno. La sesión es una cookie firmada
  `HttpOnly`, `SameSite=Strict` y `Secure` en producción. El login acepta 5
  intentos cada 15 minutos por IP.
- **Cabeceras.** CSP estricta, HSTS en producción y documentación de la API
  solo con sesión.
- La API también sirve la PWA compilada (`api/estaticos.py`).

## PWA

- Una pantalla por ruta en `web/src/screens/` (25), piezas compartidas en
  `components/`, contratos en `types.ts` y llamadas en `api.ts`, con una caché
  corta de lectura.
- **Offline.** Si una escritura falla por red, queda en IndexedDB con su misma
  `Idempotency-Key` y se reenvía al volver la conexión. La pantalla lo dice
  ("Venta por enviar"); no finge que se guardó.
- El service worker pregunta antes de actualizar, para no cambiar la app en
  medio de una venta.
- **Sistema de diseño** en un solo archivo (`web/src/index.css`): tokens de
  color, radio, tipografía y movimiento, con tres temas (oscuro por defecto,
  claro y blanco y negro) ([0032](bitacora/decisiones/0032-mostrador-de-noche.md)).
  Tipografías: Schibsted Grotesk para la interfaz e IBM Plex Mono para las
  cifras.

## Respaldos

`scripts/respaldo.py` copia la base con la API de backup de SQLite (consistente
aunque haya escrituras), la verifica con `PRAGMA integrity_check`, rota las
copias antiguas y, si hay una cuenta conectada, la sube a Google Drive con el
alcance `drive.file` mediante el flujo de dispositivo de OAuth. Restaurar nunca
sobrescribe la base en caliente. Detalle en [`docs/OPERACION.md`](docs/OPERACION.md).

## Pruebas

```bash
./scripts/verificar.sh
```

Corre las 225 pruebas, compila la PWA a una carpeta temporal y pasa el lint.

| Archivo | Cubre |
|---|---|
| `test_nucleo.py` | Ventas, pedidos, FIFO, cuentas, anulaciones, triggers, fechas |
| `test_api.py` | Endpoints, sesión, idempotencia, códigos de error |
| `test_concurrencia.py` | Peticiones simultáneas contra un Uvicorn real |
| `test_apertura.py`, `test_categorias.py`, `test_respaldo.py`, `test_estaticos.py` | Cada módulo |

## Correr en local

```bash
python3 -m venv .venv && ./.venv/bin/pip install -r requirements.lock
./.venv/bin/python crear_db.py
./.venv/bin/python scripts/datos_prueba.py        # datos inventados
(cd web && npm install && npm run build)

export VERTICE_CLAVE_HASH="$(./.venv/bin/python scripts/clave.py)"   # pide una clave de 12+ caracteres
export VERTICE_SESION_SECRET="$(python3 -c 'import secrets;print(secrets.token_hex(32))')"
export VERTICE_COOKIE_SECURE=0
./.venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8000
```

Abre `http://127.0.0.1:8000` en vista de teléfono. El repositorio no trae
secretos: las variables se generan en cada instalación y `.env.example` solo
lista sus nombres. Instalación en un servidor: [`docs/OPERACION.md`](docs/OPERACION.md).

## Estructura

```text
nucleo.py            dominio: única puerta a la base
esquema.sql          tablas, vistas y triggers
datos_iniciales.sql  configuración y categorías iniciales
migraciones/         cambios de esquema numerados
api/                 FastAPI: app, sesión, idempotencia, rutas, estáticos
servicios/           consultas compuestas, respaldo, Google Drive
web/                 PWA (React + Vite + Tailwind)
tests/               pruebas del núcleo y la API
scripts/             instalar, migrar, respaldar, verificar, datos de prueba
bitacora/            decisiones (ADR) y sesiones de trabajo
docs/                operación
```

## Cómo se documenta

- [`AGENTS.md`](AGENTS.md): reglas de construcción y de datos. Las sigue
  cualquier persona o asistente de código que trabaje en el repo.
- [`MAPA.md`](MAPA.md): mapa del código y dónde tocar cada cosa.
- [`bitacora/`](bitacora/INDICE.md): 32 decisiones de arquitectura con contexto,
  motivo y alternativas descartadas, más un registro de las sesiones de trabajo.

## Limitaciones conocidas

- Una instalación por negocio: no es multi-tenant.
- Un solo producto, medido en gramos.
- La PWA no tiene pruebas automáticas; se revisa en el navegador.
- No hay CI: la verificación corre a mano con `verificar.sh`.
- La app necesita conexión la primera vez que se abre; después tolera cortes.
