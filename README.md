# Vértice — prototipo 1

Registro de un negocio informal que compra y vende tabaco a granel: ventas,
compras, gastos, fiado, stock y ganancia. La interfaz es un bot de Telegram
determinístico. Todavía no hay IA ni web.

## Comandos

```bash
python3 crear_db.py                                  # crea negocio.db
python3 -m unittest discover -s tests -t . -v         # 138 pruebas
python3 -m bot.simular                               # conversación sin Telegram
python3 scripts/datos_prueba.py                      # datos de dos meses (una vez)
```

`crear_db.py` se niega a sobrescribir una base existente. Para recrearla:
`python3 crear_db.py --forzar`. La base queda con permisos 600. En producción,
define `VERTICE_DATOS` para que viva fuera del código.

## Bot de Telegram

El entorno virtual `.venv` ya está creado. El token y el chat autorizado viven en
`~/developer/.env`, fuera del repositorio.

```bash
./.venv/bin/python -m bot.app --check    # valida token, chat y base
./.venv/bin/python -m bot.app            # arranca el bot
```

Solo el chat de `TELEGRAM_CHAT_ID` puede usarlo. Después de diez minutos sin
actividad, el bot vuelve al menú principal, esté donde esté. Si el token se expone,
revócalo en BotFather y actualiza el `.env`.

## API

La API es la fachada para la PWA. Usa la misma base y el mismo núcleo.

```bash
./.venv/bin/python scripts/clave.py       # genera VERTICE_CLAVE_HASH
./.venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8000
```

La documentación viva queda en `/api/docs` y el contrato en
`/api/openapi.json`. Las escrituras exigen `Idempotency-Key`. La sesión es una
cookie HttpOnly firmada; no hay tokens en localStorage. En producción,
`VERTICE_COOKIE_SECURE=1` y el servicio se publica por Tailscale, nunca abierto
a internet.

## PWA

La interfaz vive en `web/` y consume la API. No tiene SQL.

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
tests/              núcleo, informes, flujos, menú, sesión y API
bitacora/           por qué está así
AGENTS.md           reglas para trabajar en este repo
```

## Datos de prueba

`scripts/datos_prueba.py` llena la base con septiembre, octubre y noviembre de 2026:
41 ventas, 3 pedidos, compras, gastos, consumo personal, ingresos, retiros y ahorro.
Es idempotente: si ya hay ventas, no agrega nada.

`scripts/prueba_grande.py` recorre todas las pantallas y flujos contra la base real,
agrega unos datos del día y deja la base con 43 ventas y 4 pedidos.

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
- El ahorro es personal. La inversión del dueño es capital aportado, no deuda.
- El stock se valora a costo histórico para el cuadre y a costo promedio para la
  pantalla de stock; no es FIFO.
- Los sellos de tiempo (creación, edición, anulación) van en la zona horaria
  del negocio, nunca en la del servidor.
- El stock es una suma: compras − ventas confirmadas ± ajustes.
- El reparto es sobre la ganancia; la reinversión se deriva.

## Estado

Bot completo con todos los flujos y pantallas, anulación con motivo desde el
resultado o desde "Movimientos", 138 pruebas en verde y la base con datos de
prueba. La PWA está en `web/`: login, panel, cuentas, movimientos, clientes y
venta rápida, con service worker y manifest. Auditoría externa del 2026-11-20
corregida (transacciones, guardias de la base, sin fecha, sellos de tiempo,
simulador). Pendiente antes de entregar: rotar el token, dejarlo como servicio
systemd, probar un respaldo y definir la apertura inicial. Decisiones de modelo
pendientes: ver bitácora.
