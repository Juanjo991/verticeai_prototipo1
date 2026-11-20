# Vértice — prototipo 1

Este repo es el sistema de registro de un negocio informal que compra y vende
tabaco a granel. La v1 captura por Telegram, con un núcleo determinístico en
Python y SQLite. No hay IA ni web todavía.

## Comandos

```bash
python3 crear_db.py                              # crea negocio.db
python3 -m unittest discover -s tests -t . -v     # 118 pruebas
python3 -m bot.simular                           # prueba la conversación sin Telegram
./.venv/bin/python -m bot.app --check            # valida token, chat y base
./.venv/bin/python -m bot.app                    # arranca el bot
```

Nunca corras `crear_db.py --forzar` sobre una base con datos reales.

## Estructura

- `esquema.sql` — la verdad del modelo: 16 tablas, 17 vistas, 25 triggers.
- `nucleo.py` — toda la lectura y escritura. El bot no tiene SQL.
- `reportes.py` — compone las respuestas; llama al núcleo, no a SQL.
- `bot/app.py` — el único archivo que conoce Telegram: autorización, edición y reinicio.
- `bot/sesion.py` — estado por chat y enrutamiento.
- `bot/navegar.py` — menús, listas y pantallas de resultados.
- `bot/flujos/` — venta, pedido, consumo, stock, gasto, ajuste, personal, cobrar,
  gestión de pedidos y anular. Funciones puras, sin Telegram.
- `scripts/` — datos de prueba y prueba grande.
- `tests/` — núcleo, informes, flujos, menú y sesión.
- `bitacora/` — por qué está así.

## Bot de Telegram

- Solo el chat de `TELEGRAM_CHAT_ID` puede usarlo. Sin token o sin chat no arranca.
- Los botones editan el panel; el texto escrito manda un panel nuevo (ADR-0011).
- Diez minutos sin actividad devuelven al menú, esté donde esté.
- Los botones de paneles viejos se ignoran; un doble toque no duplica.
- Nunca imprimir el token. `httpx` y `httpcore` quedan en WARNING.
- La lógica se prueba sin Telegram con `tests/test_sesion.py` y `bot/simular.py`.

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
