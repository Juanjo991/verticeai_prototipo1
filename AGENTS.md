# Vértice — prototipo 1

Este repo es el sistema de registro de un negocio informal que compra y vende
tabaco a granel. La v1 tiene un núcleo determinístico en Python y SQLite, una
API FastAPI y una PWA. El bot de Telegram queda como legado congelado. Todavía
no hay IA conversacional.

## Comandos

```bash
./.venv/bin/python crear_db.py                   # crea negocio.db
./.venv/bin/python -m unittest discover -s tests -t . -v  # 216 pruebas
./.venv/bin/python -m bot.simular                # prueba la conversación sin Telegram
./.venv/bin/python -m bot.app --check            # valida configuración y base
./.venv/bin/python -m bot.app                    # arranca el bot
./.venv/bin/python scripts/clave.py              # genera el hash de la API
./.venv/bin/python -c "import secrets; print(secrets.token_hex(32))"  # VERTICE_SESION_SECRET
./.venv/bin/python scripts/migracion_6_apertura.py  # bases anteriores a la apertura simple
./.venv/bin/python scripts/migracion_7_cuadre.py     # bases anteriores al cuadre con apertura
# La API no lee .env sola: carga los secretos antes de arrancar.
set -a; source ~/developer/.env; set +a
./.venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8000
```

Las migraciones 6 y 7 hacen un respaldo antes de tocar la base. Todavía no hay
un runner general de migraciones.

La PWA vive en `web/`:

```bash
cd web
npm install
npm run dev
npm run build
```

Nunca corras `crear_db.py --forzar` sobre una base con datos reales.

## Estructura

- `esquema.sql` — la verdad del modelo: 17 tablas, 17 vistas, 25 triggers.
- `nucleo.py` — toda la lectura y escritura. El bot y la API no tienen SQL.
- `reportes.py` — compone las respuestas del bot; llama al núcleo, no a SQL.
- `api/` — FastAPI: autenticación, lectura y escritura; sin SQL.
- `servicios/` — arma las respuestas JSON de la API.
- `web/` — PWA React/Vite/Tailwind; consume la API, no tiene SQL.
- `bot/app.py` — el único archivo que conoce Telegram: autorización, edición y reinicio.
- `bot/sesion.py` — estado por chat y enrutamiento.
- `bot/navegar.py` — menús, listas y pantallas de resultados.
- `bot/flujos/` — venta, pedido, consumo, stock, gasto, ajuste, personal, cobrar,
  gestión de pedidos y anular. Funciones puras, sin Telegram.
- `scripts/` — datos de prueba, clave de API y prueba grande.
- `tests/` — núcleo, apertura, informes, flujos, menú, sesión, API,
  estáticos y concurrencia.
- `bitacora/` — por qué está así.

## Bot de Telegram

Queda como legado congelado. La interfaz principal es la PWA; el agente futuro
usará la API. No se le agregan flujos nuevos.

- Solo el chat de `TELEGRAM_CHAT_ID` puede usarlo. Sin token o sin chat no arranca.
- Los botones editan el panel; el texto escrito manda un panel nuevo (ADR-0011).
- Diez minutos sin actividad devuelven al menú, esté donde esté.
- Los botones de paneles viejos se ignoran; un doble toque no duplica.
- Nunca imprimir el token. `httpx` y `httpcore` quedan en WARNING.
- La lógica se prueba sin Telegram con `tests/test_sesion.py` y `bot/simular.py`.

## API

- Se arranca con Uvicorn; la documentación viva está en `/api/docs`.
- `/api/v1/salud` es público y de solo lectura: comprueba base, configuración
  y esquema, e informa si falta el build de la PWA.
- `/api/v1/apertura` permite cargar o completar la apertura desde la PWA;
  reabrir una apertura cerrada exige frase exacta y clave, y se rechaza si ya
  hay movimientos.
- Una venta confirmada exige el par stock/costo de la apertura; si falta, el
  núcleo devuelve `estado` y la API responde 409. Un pedido en borrador se
  puede crear; confirmarlo también exige el par.
- Los errores del núcleo llevan un código estable (`validacion`,
  `no_encontrado`, `conflicto`, `saldo`, `estado`) y la API los traduce a
  422/404/409. Los detalles de SQLite solo van al log.
- La API responde con `Cache-Control: no-store` y cabeceras de seguridad;
  el navegador no cachea datos financieros.
- La API no tiene SQL: llama al núcleo y a `servicios/`.
- Una conexión SQLite por request; nunca compartir `Nucleo` entre hilos.
- Las escrituras exigen `Idempotency-Key`; la clave, la acción y la respuesta
  se confirman en una sola transacción. La misma clave y el mismo cuerpo no
  duplican.
- La sesión es una cookie HttpOnly firmada; no se guardan tokens en el cliente.
- En producción, `VERTICE_COOKIE_SECURE=1` y Tailscale; nunca exponer el puerto
  a internet.

## PWA

- `web/` consume la API; no toca la base ni el núcleo.
- `npm run build` genera `dist/`; FastAPI lo sirve en el mismo origen.
- La captura rápida manda sobre el dashboard: la home abre con Vender.
- “Te deben” abre la pantalla Cobrar; registra pagos de ventas fiadas y permite
  anular el pago reciente con motivo. Los pagos antiguos se ven y se anulan
  desde el detalle de la venta.
- El botón “Registrar” abre Comprar stock, Gasto, Ajuste y Pedidos.
- Movimientos abre el detalle de cada movimiento y permite anularlo con motivo.
- Pedidos permite alta, edición, confirmación como venta y descarte con motivo.
  Confirmar exige el par stock/costo de la apertura.
- Clientes busca en el servidor con debounce y pagina resultados; Vender y
  Pedidos usan el mismo selector.
- La PWA distingue una sesión vencida de un fallo de red, muestra un error con
  reintento, tiene timeout de 15 segundos y refresca al volver a la app.
- La apertura se carga desde la PWA y puede quedar pendiente sin bloquear el
  resto de la app. Vender sí exige el par stock/costo; `0 g + $0` es válido.
- Las escrituras conservan la `Idempotency-Key` mientras el formulario no cambie.
- Sin escrituras offline en la v1: el service worker cachea el shell; la caché
  de lectura queda pendiente.
- El diseño vive en `web/src/index.css`: papel, tinta, verde libro y tabaco.

## Reglas de datos

- Un solo producto; las cantidades van en **gramos enteros**.
- La venta es `gramos + monto`; el costo se congela al confirmar.
- `fecha` es la venta real; `fecha_entrega` es la promesa del pedido.
- `borrador` se edita; `confirmada` no; `anulada` no cuenta. La confirmada es
  inmutable también en identidad y auditoría, y el número de venta del mes se
  guarda para que no cambie al anular otra.
- La venta es ingreso; el pago es caja. Fiado exige cliente.
- La compra no es gasto; el gasto personal no es gasto del negocio.
- La merma y el consumo personal bajan el stock y se muestran aparte; no restan la
  ganancia.
- Todo movimiento de plata se anula con motivo; nada se borra. La base impone
  que los movimientos solo nazcan o se anulen: no se editan ni se resucitan.
- Tres cuentas: Empresa, Bolsillo y Ahorro. Saldos derivados, nunca guardados.
  Las transferencias mueven plata y no cambian la ganancia ni el total.
- Una salida o una anulación puede dejar una cuenta en negativo: se permite,
  pero devuelve una advertencia visible. Las transferencias nuevas sin saldo
  siguen bloqueadas.
- El ahorro es personal; la inversión del dueño es capital, no deuda.
- El stock va a costo histórico en el cuadre y a promedio en la pantalla.
- Toda escritura del núcleo es todo-o-nada y toma el lock de escritura antes
  de leer y escribir; así la numeración del mes no se repite.
- La apertura se carga desde la PWA con bolsillo, ahorro, stock y costo del
  stock. No pide capital ni muestra cuadre. Puede quedar pendiente, pero
  Vender exige el par stock/costo; después del primer movimiento real los datos
  ya conocidos quedan congelados y solo se completan los que faltan. Un pedido
  en borrador o descartado no cuenta como movimiento.
- Los sellos de tiempo van en la zona horaria del negocio (`ahora()`), nunca
  en la del servidor.
- El stock es una suma: compras − ventas confirmadas ± ajustes.
- El costo del gramo es el promedio de las compras y del stock inicial.
- El reparto es sobre la ganancia; la reinversión se deriva.

## Cómo trabajar acá

- Antes de tocar el esquema, lee `bitacora/` y este archivo.
- Toda escritura pasa por `nucleo.py`; si falta una función, se agrega ahí con prueba.
- La confirmación que muestra el bot y el guardado usan la misma función
  (`calcular_venta`). No dupliques cuentas.
- Antes de decir "listo": corre las pruebas y di cuántas pasaron.
- Nunca datos reales en el repo.
- El despliegue previsto (systemd, Tailscale 8443, respaldo y restauración)
  está en `bitacora/sesiones/2026-11-23-traspaso-despliegue.md`. Todavía no hay
  servicio creado.

## Lo que no es

- No es el agente del producto. El agente futuro usará la API; todavía no está
  construido.
- No hay IA conversacional: el bot y la PWA son determinísticos.
- No emite boletas ni facturas.
- No es un sistema contable formal: el cuadre y el capital quedan como
  diagnóstico interno, no como una obligación de la PWA.
