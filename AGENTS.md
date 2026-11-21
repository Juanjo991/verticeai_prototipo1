# Vértice — prototipo 1

Este repo es el sistema de registro de un negocio informal que compra y vende
tabaco a granel. La v1 captura por Telegram, con un núcleo determinístico en
Python y SQLite. No hay IA ni web todavía.

## Comandos

```bash
python3 crear_db.py                              # crea negocio.db
python3 -m unittest discover -s tests -t . -v     # 138 pruebas
python3 -m bot.simular                           # prueba la conversación sin Telegram
./.venv/bin/python -m bot.app --check            # valida token, chat y base
./.venv/bin/python -m bot.app                    # arranca el bot
./.venv/bin/python scripts/clave.py              # genera el hash de la API
./.venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8000
```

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
- `tests/` — núcleo, informes, flujos, menú, sesión y API.
- `bitacora/` — por qué está así.

## Bot de Telegram

- Solo el chat de `TELEGRAM_CHAT_ID` puede usarlo. Sin token o sin chat no arranca.
- Los botones editan el panel; el texto escrito manda un panel nuevo (ADR-0011).
- Diez minutos sin actividad devuelven al menú, esté donde esté.
- Los botones de paneles viejos se ignoran; un doble toque no duplica.
- Nunca imprimir el token. `httpx` y `httpcore` quedan en WARNING.
- La lógica se prueba sin Telegram con `tests/test_sesion.py` y `bot/simular.py`.

## API

- Se arranca con Uvicorn; la documentación viva está en `/api/docs`.
- La API no tiene SQL: llama al núcleo y a `servicios/`.
- Una conexión SQLite por request; nunca compartir `Nucleo` entre hilos.
- Las escrituras exigen `Idempotency-Key`; la misma clave y el mismo cuerpo no
  duplican.
- La sesión es una cookie HttpOnly firmada; no se guardan tokens en el cliente.
- En producción, `VERTICE_COOKIE_SECURE=1` y Tailscale; nunca exponer el puerto
  a internet.

## PWA

- `web/` consume la API; no toca la base ni el núcleo.
- `npm run build` genera `dist/`; FastAPI lo sirve en el mismo origen.
- La captura rápida manda sobre el dashboard: la home abre con Vender.
- Las escrituras conservan la `Idempotency-Key` mientras el formulario no cambie.
- Sin escrituras offline en la v1: se cachea lectura, no plata.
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
- El ahorro es personal; la inversión del dueño es capital, no deuda.
- El stock va a costo histórico en el cuadre y a promedio en la pantalla.
- Toda escritura del núcleo es todo-o-nada: ante cualquier error se deshace.
- Los sellos de tiempo van en la zona horaria del negocio (`ahora()`), nunca
  en la del servidor.
- El stock es una suma: compras − ventas confirmadas ± ajustes.
- El costo del gramo es el promedio de las compras.
- El reparto es sobre la ganancia; la reinversión se deriva.

## Cómo trabajar acá

- Antes de tocar el esquema, lee `bitacora/` y este archivo.
- Toda escritura pasa por `nucleo.py`; si falta una función, se agrega ahí con prueba.
- La confirmación que muestra el bot y el guardado usan la misma función
  (`calcular_venta`). No dupliques cuentas.
- Antes de decir "listo": corre las pruebas y di cuántas pasaron.
- Nunca datos reales en el repo.

## Lo que no es

- No es el agente del producto. Ese será una plantilla de despliegue
  (`deploy/agente/AGENTS.md.tmpl`), no un `AGENTS.md` de este árbol.
- No hay IA: el bot es 100% determinístico.
- No hay web ni dashboard.
- No emite boletas ni facturas.
