# Vértice — prototipo 1

Registro de un negocio informal que compra y vende tabaco a granel: ventas,
compras, gastos, fiado, stock y ganancia. La interfaz principal es una PWA
React; el bot de Telegram queda como legado congelado. Todavía no hay IA
conversacional.

## Comandos

```bash
./.venv/bin/python crear_db.py                       # crea negocio.db
./.venv/bin/python -m unittest discover -s tests -t . -v  # 216 pruebas
./.venv/bin/python -m bot.simular                    # conversación sin Telegram
./.venv/bin/python scripts/datos_prueba.py           # datos de dos meses (una vez)
```

`crear_db.py` se niega a sobrescribir una base existente. Para recrearla:
`python3 crear_db.py --forzar`. La base queda con permisos 600. En producción,
define `VERTICE_DATOS` para que viva fuera del código.

## Bot de Telegram

Queda como legado congelado; la interfaz principal es la PWA. El entorno virtual
`.venv` ya está creado. El token y el chat autorizado viven en
`~/developer/.env`, fuera del repositorio.

```bash
./.venv/bin/python -m bot.app --check    # valida configuración y base
./.venv/bin/python -m bot.app            # arranca el bot; ahí se valida el token
```

Solo el chat de `TELEGRAM_CHAT_ID` puede usarlo. Después de diez minutos sin
actividad, el bot vuelve al menú principal, esté donde esté. Si el token se expone,
revócalo en BotFather y actualiza el `.env`.

## API

La API es la fachada para la PWA. Usa la misma base y el mismo núcleo.

```bash
./.venv/bin/python scripts/clave.py       # genera VERTICE_CLAVE_HASH
./.venv/bin/python -c "import secrets; print(secrets.token_hex(32))"  # VERTICE_SESION_SECRET
# La API no lee ~/developer/.env sola: carga los secretos en la shell.
set -a; source ~/developer/.env; set +a
./.venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8000
```

La documentación viva queda en `/api/docs` y el contrato en
`/api/openapi.json`. `/api/v1/salud` es público y de solo lectura: comprueba
base, configuración y esquema, e informa si falta el build de la PWA.
Los errores del núcleo llevan código (`validacion`, `no_encontrado`,
`conflicto`, `saldo`, `estado`) y la API los traduce a 422/404/409; el detalle
de SQLite solo queda en el log. Las escrituras exigen `Idempotency-Key` y
confirman la clave, la acción y la respuesta en una sola transacción.
`/api/v1/apertura` permite cargar la apertura desde la PWA; reabrirla exige
frase exacta y clave, y se rechaza si ya hay movimientos. Una venta confirmada
exige el par stock/costo de la apertura; si falta, la API responde 409 con
código `estado`. La sesión es una cookie HttpOnly firmada; no hay tokens en
localStorage. En producción, `VERTICE_COOKIE_SECURE=1` y el servicio se publica
por Tailscale, nunca abierto a internet.

## PWA

La interfaz vive en `web/` y consume la API. No tiene SQL. La pantalla
“Cobrar” registra pagos de ventas fiadas y permite anular el pago reciente con
motivo; los pagos antiguos se ven y se anulan desde el detalle de la venta. La
apertura se carga desde la PWA con bolsillo, ahorro, stock y costo; no pide
capital ni muestra cuadre. Vender queda bloqueado hasta que el par stock/costo
esté cargado; `0 g + $0` es válido como “no hay stock”. El botón “Registrar”
abre Comprar stock, Gasto, Ajuste y Pedidos. Cada movimiento se puede abrir para
anularlo con motivo. La PWA muestra un error con reintento cuando la API no
responde, tiene timeout de 15 segundos, busca clientes en el servidor y refresca
al volver a la app.

```bash
cd web
npm install
npm run dev      # http://127.0.0.1:5173 con proxy a la API
npm run build    # genera dist/; FastAPI lo sirve en producción
```

## Estructura

```
esquema.sql         17 tablas, 17 vistas, 25 triggers
datos_iniciales.sql configuración de arranque (Nico, tabaco, 2.000/g)
crear_db.py         crea la base desde cero
nucleo.py           la única puerta de lectura y escritura
reportes.py         respuestas para el bot (sin SQL)
api/                FastAPI: auth, lectura y escritura; sin SQL
servicios/          respuestas JSON para la API
bot/app.py          cableado de Telegram: autorización, edición y reinicio
bot/sesion.py       estado por chat y enrutamiento
bot/navegar.py      menús, listas y pantallas de resultados
bot/flujos/         venta, pedido, consumo, stock, gasto, ajuste, personal,
                    cobrar, gestión de pedidos y anular
bot/simular.py      el bot completo en la terminal, sin Telegram
web/                PWA React/Vite/Tailwind; consume la API, sin SQL
scripts/            datos de prueba, clave de API y prueba grande
tests/              núcleo, apertura, informes, flujos, menú, sesión, API,
                    estáticos y concurrencia
bitacora/           por qué está así
AGENTS.md           reglas para trabajar en este repo
```

## Datos de prueba

`scripts/datos_prueba.py` llena la base con septiembre, octubre y noviembre de 2026:
38 ventas confirmadas, 3 pedidos, compras, gastos, consumo personal, ingresos,
retiros y ahorro. Es idempotente: si ya hay ventas, no agrega nada.

`scripts/prueba_grande.py` recorre todas las pantallas y flujos contra la base real,
agrega unos datos del día y deja la base con 43 filas de ventas (39 confirmadas y
4 pedidos).

## Reglas del modelo

- Un solo producto: las cantidades van en gramos enteros.
- Una venta es gramos + monto; el costo se congela al confirmar.
- `fecha` es la fecha real de la venta; `fecha_entrega` es la promesa del pedido.
- Venta: `borrador` editable, `confirmada` inmutable, `anulada` no cuenta.
- La venta es ingreso; el pago es caja. Fiado exige cliente.
- La compra no es gasto; el gasto personal no es gasto del negocio.
- La merma y el consumo personal bajan el stock y se muestran aparte; no restan la
  ganancia.
- Todo movimiento de plata se anula con motivo; nada se borra. La base lo
  impone: los movimientos no se editan, no se resucitan y no se borran.
- La venta confirmada es inmutable también en identidad y auditoría; el número
  de venta del mes se guarda y no cambia al anular otra.
- Tres cuentas: Empresa, Bolsillo y Ahorro. Los saldos se derivan de
  movimientos, nunca se guardan. Mover plata entre cuentas es una transferencia
  que no crea ni destruye riqueza.
- Una salida o una anulación puede dejar una cuenta en negativo: se permite,
  pero devuelve una advertencia visible. Las transferencias nuevas sin saldo
  siguen bloqueadas.
- La apertura se carga desde la PWA con bolsillo, ahorro, stock y costo del
  stock. No pide capital ni muestra cuadre. Puede quedar pendiente, pero
  Vender exige el par stock/costo; `0 g + $0` es válido. Después del primer
  movimiento real, los datos conocidos quedan congelados y solo se completan
  los que faltaban.
- El ahorro es personal. La inversión del dueño es capital aportado, no deuda.
- El cuadre y el capital son diagnóstico interno: la PWA no los muestra ni los
  pide en la apertura.
- El stock se valora a costo histórico para el cuadre y a costo promedio para la
  pantalla de stock; no es FIFO.
- Los sellos de tiempo (creación, edición, anulación) van en la zona horaria
  del negocio, nunca en la del servidor.
- El stock es una suma: compras − ventas confirmadas ± ajustes.
- El reparto es sobre la ganancia; la reinversión se deriva.

## Estado

216 pruebas en verde. La PWA tiene login, Inicio, Vender, Registrar (Comprar
stock, Gasto, Ajuste), Movimientos con detalle y anulación, Cuentas, Clientes
con búsqueda y paginación, Cobrar con anulación del pago reciente, detalle de
venta con todos los pagos y su anulación, Pedidos (lista, alta, edición,
confirmación y descarte) y Apertura; el service worker y el manifest están
generados. La auditoría externa dejó cerrados los P0 de archivos estáticos e
hilos de SQLite, el contrato de errores, la idempotencia atómica, la numeración
del mes, el stock posterior a la venta, los saldos negativos con advertencia y
la apertura simple desde la PWA. El ADR-0018 agregó una regla nueva: Vender
exige el par stock/costo de la apertura (`0 g + $0` es válido) y los datos
conocidos de la apertura se congelan después del primer movimiento real. La
migración 7 agregó la apertura al cuadre interno.

El bot de Telegram queda como legado congelado. El token anterior fue revocado;
falta confirmar que el token nuevo esté en `~/developer/.env` y que el bot
arranque.

Pendiente antes de entregar:

- systemd, Tailscale Serve, respaldo y restauración probados.
- Migraciones reproducibles para otras bases.
- Verificar el arranque con el token nuevo.
- Decidir si se cargan deudas iniciales de clientes; hoy no existen.
- Rechazar o aceptar formalmente la venta de $0.
- Caché de lectura de la PWA (hoy solo se cachea el shell).
- Pruebas automatizadas del frontend.
- Procedimiento aparte para corregir un dato conocido de la apertura.
- Endurecimiento pendiente: rate limit, revocación de sesión, docs de API y
  `Idempotency-Key` declarada como requerida. Las cabeceras de seguridad y
  `Cache-Control: no-store` ya están.

La base de prueba del repo tiene la apertura confirmada en cero y puede vender.
Para probar el bloqueo de Vender hay que usar una base nueva o una copia con la
apertura pendiente.

El contexto para la siguiente etapa, auditoría y despliegue con systemd y
Tailscale, está en
`bitacora/sesiones/2026-11-23-traspaso-despliegue.md`.
