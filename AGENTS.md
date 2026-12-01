# Vértice — prototipo 1

Este repo es el sistema de registro de un negocio informal que compra y vende
tabaco a granel. La v1 tiene un núcleo determinístico en Python y SQLite, una
API FastAPI y una PWA. El bot de Telegram queda como legado congelado. Todavía
no hay IA conversacional.

## Comandos

```bash
./.venv/bin/python crear_db.py                   # crea negocio.db
./.venv/bin/python -m unittest discover -s tests -t . -v  # 273 pruebas
./.venv/bin/python -m bot.simular                # prueba la conversación sin Telegram
./.venv/bin/python -m bot.app --check            # valida configuración y base
./.venv/bin/python -m bot.app                    # arranca el bot
./.venv/bin/python scripts/clave.py              # genera el hash de la API
./.venv/bin/python -c "import secrets; print(secrets.token_hex(32))"  # VERTICE_SESION_SECRET
./.venv/bin/python scripts/migracion_6_apertura.py  # bases anteriores a la apertura simple
./.venv/bin/python scripts/migracion_7_cuadre.py     # bases anteriores al cuadre con apertura
./.venv/bin/python scripts/migracion_8_lotes.py      # bases anteriores al costo FIFO por lote
./.venv/bin/python scripts/migracion_9_categoria_gasto.py  # agrega categoria_detalle a gastos
./.venv/bin/python scripts/migracion_10_categoria_personal.py  # agrega categoria_detalle a personales
./.venv/bin/python scripts/respaldo.py            # copia local verificada + sube a Drive si hay cuenta
./.venv/bin/python scripts/respaldo.py --lista    # respaldos disponibles
./scripts/instalar_vps.sh                         # instala la app en un VPS (sin Docker)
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

- `esquema.sql` — la verdad del modelo: 19 tablas, 18 vistas, 25 triggers.
- `nucleo.py` — toda la lectura y escritura. El bot y la API no tienen SQL.
- `reportes.py` — compone las respuestas del bot; llama al núcleo, no a SQL.
- `api/` — FastAPI: autenticación, lectura y escritura; sin SQL.
- `servicios/` — arma las respuestas JSON de la API; `respaldo.py` y
  `google_drive.py` hacen las copias y la subida.
- `web/` — PWA React/Vite/Tailwind; consume la API, no tiene SQL.
- `bot/app.py` — el único archivo que conoce Telegram: autorización, edición y reinicio.
- `bot/sesion.py` — estado por chat y enrutamiento.
- `bot/navegar.py` — menús, listas y pantallas de resultados.
- `bot/flujos/` — venta, pedido, consumo, stock, gasto, ajuste, personal, cobrar,
  gestión de pedidos y anular. Funciones puras, sin Telegram.
- `scripts/` — datos de prueba, clave de API, respaldo e instalador de VPS.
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
- `/api/v1/config` lee y edita solo `precio_referencia_gramo` y
  `stock_minimo_g`; el `PATCH` exige `Idempotency-Key`. El precio nuevo no
  reescribe ventas: vale para las próximas y para valorizar el stock actual.
- `/api/v1/respaldo` crea copias locales verificadas, las lista y descarga, y
  conecta Google Drive con el flujo de dispositivo. Exige sesión. Las
  credenciales de Google viven fuera de la base (`respaldo_google.json`, 600).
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
- Una acción vive en un solo lugar (ADR-0023). La nav inferior es Inicio,
  Movimientos, Negocio y Ajustes; no hay “+” ni pantalla Registrar.
- El Home abre con “Total disponible” (suma de las tres billeteras) y debajo
  “por cobrar” y “en inventario”. Las billeteras son pestañas de papel con una
  regla del color de la cuenta (Negocio tinta, Bolsillo tabaco, Ahorro sello);
  el monto va en tinta y Vender es el único relleno verde. Vender es la única
  entrada a la venta y ocupa el ancho completo; debajo van Cobrar y Clientes.
- El “Resumen” del Home es una grilla 2×2 de tarjetas: Por cobrar (clientes y
  “de pedidos”), Pedidos por entregar (monto y cuántos para hoy), Stock
  disponible (gramos y días; en óxido si está bajo el mínimo) y Consumo propio.
  No hay alerta de pedidos fuera del resumen. No muestra el historial ni un
  menú Registrar.
- La billetera del Negocio es el tablero y el back office. Orden: saldo/“caja del
  negocio”, gráfico de ventas y gramos de 6 meses (con el monto de cada mes y un
  resumen del mes actual), **Operar** (Comprar stock, Gasto, Ajuste, Mover
  plata), “Este mes” en cuatro tarjetas (Ventas brutas + cantidad, Ganancia
  después de costo y gastos, Gastos y compras con desglose, Margen), tira de
  flujo (Entró/Salió/Neto), tarjeta de stock con barra contra el mínimo,
  tarjetas de Por cobrar y Pedidos por entregar (con montos y “para hoy”),
  gastos del mes por categoría y cuatro movimientos recientes. No repite Vender,
  Cobrar ni Clientes y no compara contra el mes anterior en las tarjetas.
- El botón de arriba de cualquier billetera dice Inicio. Las pantallas de
  operación reciben su origen (`volver`) y vuelven a él: Negocio → Operar →
  Gasto vuelve a Negocio; desde el Home vuelve a Inicio.
- Ajustes ocupa el lugar de Clientes en la nav inferior y usa el ícono de
  tuerca; el ícono de sliders queda para Ajuste de stock. Reúne inventario (a
  costo o a precio de venta, preferencia local), apariencia (Claro/Oscuro,
  preferencia local), precio de venta por gramo, stock mínimo, Apertura,
  Respaldo y cerrar sesión. No aloja Clientes ni una hoja de ruta de funciones
  futuras: Clientes
  se sigue abriendo desde el Home (ADR-0021).
- El gasto y el ingreso personal se registran desde el Bolsillo (`/personal`).
  La billetera tiene dos botones separados, Gasto e Ingreso, y su composición
  del mes muestra un donut por categoría; los movimientos quedan cortos.
- “Otro” en Gasto del negocio, gasto personal e ingreso pide un **nombre de
  categoría** separado de la nota. Se guarda en `categoria_detalle` (migraciones
  9 y 10) y aparece en el detalle, el historial y la composición.
- Clientes busca mientras se escribe (debounce) y cada tarjeta abre
  `/clientes/:id`: compras, ticket promedio, deuda, última compra, historial y
  acciones Cobrar (filtrado) y Vender con el cliente precargado.
- Mover plata se abre desde cada billetera; la opción elegida se marca con borde,
  tinte y check. “Retirar a mi bolsillo” se llama “Retirar ganancia”.
- Las lecturas se cachean en memoria 10 s; cada escritura invalida la caché. La
  API comprime con gzip y sirve los assets con hash como inmutables.
- Cobrar se abre desde el Home y desde la tarjeta Por cobrar del Negocio. La
  lista agrupa por cliente en tarjetas que se expanden al tocarlas; cada venta
  fiada tiene un botón “Cobrar” que abre el pago. El pago reciente se puede
  anular con motivo; los pagos antiguos se ven y se anulan desde el detalle de
  la venta.
- Comprar stock, Gasto, Ajuste de stock y Pedidos viven en “Operar” dentro de la
  billetera del Negocio. `/registrar` redirige a esa billetera; `/mover` es la
  transferencia entre billeteras.
- Los formularios usan la fecha del negocio (`GET /api/v1/sesion` devuelve
  `hoy`; el núcleo la calcula con `config.zona_horaria`), nunca la del teléfono
  ni la del servidor. `SelectorFecha` ofrece “Hoy” y “Otro” con calendario.
- Vender: chips 1, 2, 5 y 10 g; “Última” solo si hay una cantidad anterior en
  el dispositivo; “Otro” enfoca los gramos. Fiado con Anónimo avisa y pide
  cliente. El botón es verde para efectivo/transferencia y tabaco para fiado.
- Comprar stock: chips 100 g, 500 g y 1 kg; “Entró stock”; el pago sale de la
  caja del Negocio y no es gasto. Gasto usa el botón óxido. Ajuste distingue
  “Salida de stock” y “Entrada de stock”, con motivo “Otro” libre.
- Gasto: categorías Transporte, Packaging y Otro. “Otro” exige un nombre libre
  (máximo 40 caracteres) que se guarda en `gastos.categoria_detalle` y aparece
  en la billetera y los reportes. La nota es aparte. Todo transporte y
  combustible es gasto del negocio; no se ofrece Transporte en gastos
  personales.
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
- Sin escrituras offline en la v1: el service worker cachea el shell. La caché
  de lectura en memoria dura 10 s; la caché en disco/offline queda pendiente.
- El service worker avisa cuando hay una versión nueva y recarga solo si el
  dueño lo pide, para no perder un formulario a medio llenar.
- La apariencia se elige en Ajustes (Claro/Oscuro) y se guarda en
  `localStorage`; `html[data-tema]` cambia los tokens de `index.css`. No hay
  tema por servidor ni por cuenta.
- El diseño vive en `web/src/index.css`: papel, tinta, verde libro y tabaco,
  con tokens para claro/oscuro, fondos de acción, bordes de control y pestañas
  de billetera.

## Reglas de datos

- Un solo producto; las cantidades van en **gramos enteros**.
- La venta es `gramos + monto`; el costo se congela al confirmar.
- `fecha` es la venta real; `fecha_entrega` es la promesa del pedido.
- Un pedido en borrador es un compromiso: no mueve stock ni plata. “Pedidos por
  entregar” cuenta los borradores y su monto. “Por cobrar de pedidos” es la
  parte de la deuda de ventas fiadas que tiene `fecha_entrega`.
- `borrador` se edita; `confirmada` no; `anulada` no cuenta. La confirmada es
  inmutable también en identidad y auditoría, y el número de venta del mes se
  guarda para que no cambie al anular otra.
- La venta es ingreso; el pago es caja. Fiado exige cliente.
- La compra no es gasto; el gasto personal no es gasto del negocio.
- Todo transporte y combustible del vehículo es gasto del negocio, aunque el
  viaje sea personal; no se ofrece Transporte en gastos personales.
- `gastos.categoria` es una de transporte, packaging u otro; el nombre libre de
  “Otro” vive en `gastos.categoria_detalle` y no se mezcla con la nota.
- En gastos personales e ingresos, el nombre libre de “Otro” vive en
  `categoria_detalle` (migración 10); la categoría base sigue siendo una de las
  permitidas y la nota es aparte.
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
- Cada compra (y la apertura) es un lote con sus gramos y su costo. Una venta
  consume los gramos del lote más antiguo primero (FIFO); su costo es la suma
  de los lotes consumidos. El stock es la suma de los lotes restantes. El
  promedio por gramo solo se muestra en pantalla; no se usa para el margen.
- Una venta de $0 no existe: un regalo o consumo propio va por Ajuste.
- Una compra o un sobrante ya consumido no se anula: primero se anula la venta
  o el ajuste que lo consumió.
- Toda escritura del núcleo es todo-o-nada y toma el lock de escritura antes
  de leer y escribir; así la numeración del mes no se repite.
- La apertura se carga desde la PWA con bolsillo, ahorro, stock y costo del
  stock. No pide capital ni muestra cuadre. Puede quedar pendiente, pero
  Vender exige el par stock/costo; después del primer movimiento real los datos
  ya conocidos quedan congelados y solo se completan los que faltan. Un pedido
  en borrador o descartado no cuenta como movimiento.
- Los sellos de tiempo van en la zona horaria del negocio (`ahora()`), nunca
  en la del servidor.
- El stock es la suma de los gramos que quedan en cada lote: apertura, compras
  y sobrantes, menos ventas confirmadas y faltantes.
- El precio de venta por gramo es una referencia editable: sugiere el monto de
  las próximas ventas y valoriza el stock, pero no cambia ventas ya guardadas.
- El stock mínimo es un umbral de aviso. Si es 0 no hay aviso; si el stock queda
  en el mínimo o debajo, el Home invita a comprar.
- El costo de una venta es el de los lotes que consume, del más antiguo al más
  nuevo (FIFO). No hay promedio para el margen.
- El reparto es sobre la ganancia; la reinversión se deriva.

## Cómo trabajar acá

- Antes de tocar el esquema, lee `bitacora/` y este archivo.
- Toda escritura pasa por `nucleo.py`; si falta una función, se agrega ahí con prueba.
- La confirmación que muestra el bot y el guardado usan la misma función
  (`calcular_venta`). No dupliques cuentas.
- Antes de decir "listo": corre las pruebas y di cuántas pasaron.
- Nunca datos reales en el repo.
- El despliegue se hace con `scripts/instalar_vps.sh` (systemd de usuario,
  cron de respaldo, datos fuera del código). El detalle y el comando de
  Tailscale 8443 están en `bitacora/sesiones/2026-11-23-traspaso-despliegue.md`.

## Lo que no es

- No es el agente del producto. El agente futuro usará la API; todavía no está
  construido.
- No hay IA conversacional: el bot y la PWA son determinísticos.
- No emite boletas ni facturas.
- No es un sistema contable formal: el cuadre y el capital quedan como
  diagnóstico interno, no como una obligación de la PWA.
