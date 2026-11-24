---
id: 2026-11-23-auditoria-pre-despliegue
fecha: 2026-11-23
tipo: sesion
ambito: verticeai_prototipo1
tags: [auditoria, despliegue, systemd, tailscale, respaldo, credenciales]
resumen: Auditoría técnica y visual completa; 216 pruebas verdes; despliegue preparado pero bloqueado porque el .env no tiene las claves de la API y Tailscale 8443 exige sudo.
---

# 2026-11-23 — Auditoría previa al despliegue y preparación

**Objetivo:** auditar el sistema antes de publicarlo, verificar lo que dice la
documentación y dejar el despliegue listo sin tocar OpenCode ni la base real.

**Pruebas ejecutadas**

- 216 pruebas en verde (`unittest discover`), 8,9 s.
- `npm run build` OK; `npm run lint` sin errores y 10 warnings
  `react(set-state-in-effect)` ya conocidos.
- `PRAGMA integrity_check = ok` y `foreign_key_check` sin filas en la base de
  prueba. Permisos: `negocio.db` 600, respaldos 600, directorio 700.
- Respaldo con `sqlite3.Connection.backup` y restauración en base temporal:
  integridad OK, conteos idénticos, `v_cuadre.diferencia = 0`.
- PWA recorrida en Chrome a 390x844: login, Inicio, Vender, Registrar, Comprar,
  Gasto, Ajuste, Movimientos, detalle, anulación, Cuentas, Clientes, Cobrar,
  Pedidos, alta/edición/confirmación de pedido y Apertura. Service worker y
  manifest OK. Con el servidor caído, el shell se sirve desde caché y aparece
  “Reintentar”; al volver el servidor, el reintento recupera la pantalla.

**Hallazgos altos (antes de datos reales)**

- El costo de venta usa el promedio de **todas** las compras, no el del stock
  disponible (`esquema.sql:548-559`, `nucleo.py:769-770`). Si el precio de
  compra cambia, `v_stock_historico` (`esquema.sql:574-583`) queda con un
  residuo fantasma y la utilidad/riqueza se sobreestima. Reproducción: compra
  100 g/$1.000, vende 100 g, compra 100 g/$2.000, vende 100 g → stock 0 g,
  histórico $500, ganancia $1.500 cuando la real es $1.000. El cuadre “cierra”
  porque usa el mismo error. No se ve en la base de prueba actual.
- Venta de $0: la PWA la bloquea (`Vender.tsx:92-95`) pero el núcleo y la API
  la aceptan (`nucleo.py:766-767`, `monto_clp >= 0` en `esquema.sql:157`).
  Decisión de producto pendiente.
- `0 g + $0` permite vender sin stock ni costo (ADR-0018). La PWA avisa
  “stock negativo” y “margen no confiable”, pero el margen queda en 100 %. Es
  una tensión conocida del ADR, no un bug nuevo.

**Hallazgos medios**

- Tras anular una venta, el detalle queda con datos viejos: banner “Anulado”
  pero Estado “confirmada”, Pagado/Saldo anteriores y el pago con botón
  “Anular”. `MovimientoDetalle.tsx:193-216` no recarga movimiento ni pagos.
- Una venta anulada muestra `Saldo` igual al monto porque `nucleo.venta()`
  calcula `monto - pagado` sin mirar el estado (`nucleo.py:1016-1018`).
- Reabrir apertura con clave incorrecta devuelve 401
  (`api/rutas/escritura.py:322-325`); `web/src/api.ts:107-112` interpreta todo
  401 como sesión vencida y expulsa de la PWA. Debería ser 403/422 con
  `codigo: credenciales`.
- Guardar una apertura parcial por API borra datos ya conocidos:
  `nucleo.py:319-327` agrega a `faltantes` todo campo enviado como `None`.
  Verificado: bolsillo/ahorro 5.000/3.000 y luego guardar solo stock deja
  bolsillo/ahorro en 0. La PWA manda los cuatro campos, así que hoy no se
  dispara; sí afecta a un agente futuro. Falta distinguir “campo ausente” de
  “null explícito” (`model_dump(exclude_unset=True)`).
- Merma y utilidad no son comparables: `v_ganancia_mensual` no resta merma
  (`esquema.sql:622-623`), `v_utilidad_retenida` sí (`esquema.sql:744-753`).
  En la base: ganancia mensual $24.670.400, utilidad $24.540.780; la diferencia
  es merma $1.620 + retiros/ahorro $128.000. Definir una sola métrica.
- “Pendientes X para hoy” cuenta los atrasados como de hoy
  (`nucleo.py:1584-1588`, `Inicio.tsx:188`). La base tiene 4 pedidos y los 4
  están atrasados; la home dice “4 para hoy”.
- `/salud` no valida triggers ni migraciones (`nucleo.py:158-185`). Con
  `trg_venta_inmutable` y `trg_pago_valido` borrados sigue respondiendo `ok`.
- `/api/docs` y `/api/openapi.json` son públicos (`api/main.py:24-29`).
  Pendiente de endurecimiento ya reconocido.
- Rate limit de login en memoria y por IP (`api/main.py:58-115`); detrás de
  Tailscale todos son `127.0.0.1`, así que 5 claves malas bloquean al dueño.
  `/apertura/reabrir` no tiene límite.
- Fechas de la PWA calculadas con el reloj del dispositivo, no con
  `config.zona_horaria`: `formato.ts:17-42`, usado en Pedidos, PedidoDetalle,
  Vender y PedidoForm. En un equipo en otra zona, “Atrasado” y la fecha de la
  venta se corren un día. En el teléfono de Chile coincide.

**Hallazgos bajos**

- Montos enteros gigantes producen `OverflowError` y 500 (`nucleo.py:743-770`).
- Pydantic devuelve 422 con lista, no con `{codigo}` (`escritura.py:17-125`).
- Migración 6 no repara un estado parcial: si la columna existe pero falta la
  fila de `_migraciones` y `datos_faltantes` es NULL, no hace nada y la apertura
  queda “puede vender” sin stock (`migracion_6_apertura.py:26-32`).
- Las 6 distribuciones históricas están congeladas y no se pueden anular;
  `anular_distribucion` es código muerto.
- La base de prueba mezcla `creada_en` estilo UTC (`YYYY-MM-DD HH:MM:SS`) con
  el formato nuevo (`T...-03:00`); el `ORDER BY creado` textual puede desordenar
  el mismo día. En una base nueva no ocurre.
- SQL directo permite insertar una venta `anulada` sin motivo; “la base impone”
  es parcial.
- El chip “Transferencia” desborda 10 px su píldora a 390 px en Vender y
  PedidoDetalle (medido: scrollWidth 121 > clientWidth 111).
- El pie fijo de Vender tapa los chips de fecha en la primera pantalla; se
  resuelve al desplazar. El input de login no tiene `id`/`name` (aviso de
  accesibilidad en consola).

**Despliegue preparado**

- `~/.local/share/vertice` 700; `negocio.db` copiada de la base de prueba, 600,
  integridad OK.
- `respaldo.py` (700) y `backups/` 700; respaldo y restauración probados.
- `vertice-respaldo.timer` activo (03:30 hora del servidor, retención 14 días).
- `vertice-api.service` instalado y **detenido**: usa
  `EnvironmentFile=~/developer/.env`, luego `VERTICE_DATOS`, 
  `VERTICE_COOKIE_SECURE=1`, `VERTICE_WEB_DIST` y Uvicorn en 127.0.0.1:8000.
- Pre-flight del comando del servicio con credenciales temporales fuera del
  `.env`: salud 200, PWA 200, login 200, cookie `Secure; HttpOnly;
  SameSite=strict`, base copiada con apertura confirmada.
- Tailscale: 443 sigue apuntando a `127.0.0.1:4096` (OpenCode, HTTP 200).
  8443 **no** se publicó: `tailscale serve` respondió “Access denied” y pide
  sudo/operator. No se hizo `serve reset` ni se tocó 443.

**Bloqueadores**

1. `~/developer/.env` no contiene `VERTICE_CLAVE_HASH` ni
   `VERTICE_SESION_SECRET` (solo GitHub, Google y Telegram). Sin ellas el login
   responde 503. No se leyó ningún valor; se verificó solo la presencia.
2. `tailscale serve --https=8443` exige sudo u operador. Comando preparado.

**Decisiones de producto abiertas**

- Venta de $0: bloquearla también en el núcleo o permitirla en la PWA.
- Deudas iniciales de clientes: hoy no existen.
- Procedimiento para corregir un dato conocido de la apertura.
- Merma: ¿resta utilidad retenida, ganancia, o solo se muestra aparte?

**Confirmaciones**

- No se leyeron ni imprimieron valores de `~/developer/.env`.
- No se usaron datos reales; todo corrió sobre la base de prueba y copias en
  `/tmp` y `~/.local/share/vertice`.
- No se creó la base de producción.
- No se hizo push ni se tocó OpenCode en 443.
- El árbol del repo queda con esta sesión y la fila nueva del índice como únicos cambios.
