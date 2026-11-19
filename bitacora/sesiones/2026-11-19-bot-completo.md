---
id: 2026-11-19-bot-completo
fecha: 2026-11-19
tipo: sesion
ambito: verticeai_prototipo1
tags: [bot, telegram, flujos, pruebas]
resumen: Bot completo con todos los flujos, navegación, cableado de Telegram y 70 pruebas; base llena con dos meses de datos de prueba.
---

# 2026-11-19 — Bot completo

**Objetivo:** cerrar el bot de Telegram y probarlo de punta a punta.

**Hecho**

- Flujos nuevos: gasto, ajuste, personal (gasto, ingreso, retiro y ahorro),
  cobrar y gestión de pedidos (editar gramos, monto o fecha, concretar y anular).
- Navegación: menú dinámico, pedidos, deudas, el negocio (hoy, mes, detalle,
  stock, dónde está la plata, clientes y ficha) y resumen personal.
- `bot/sesion.py` enruta; `bot/app.py` es el único archivo que conoce Telegram:
  autorización por chat, edición híbrida, panel actual, guardia contra doble toque,
  tarea de diez minutos, `/help`, `/menu`, `/cancel` y manejador de errores.
- 70 pruebas en verde, incluidas las de sesión que aprietan botones y escriben datos.
- `scripts/datos_prueba.py`: dos meses de datos (septiembre, octubre y noviembre),
  41 ventas, 3 pedidos, gastos, consumo personal, ingresos y retiros. Es idempotente.
- `scripts/prueba_grande.py`: recorre todas las pantallas y flujos contra la base
  real. Dejó 43 ventas, 4 pedidos y deudas abiertas.
- La base `negocio.db` queda con esos datos para la prueba manual.

**Decisiones**

- Edición híbrida (ADR-0011).
- Los resultados ofrecen “Anular”; la fila deja de contar y queda el motivo.
- El consumo rápido pide solo gramos, con botones de 1, 2 y 3.

**Pendiente**

- **Rotar el token del bot.** En la primera prueba, el registro de `httpx` mostró la
  URL con el token. Se silenció `httpx` y `httpcore`, pero el token ya apareció:
  hay que revocarlo en BotFather y actualizar `~/developer/.env`.
- Dejar el bot como servicio systemd para que corra siempre.
- Probar un respaldo y una restauración.
- Definir la apertura inicial (stock, caja y deudas que Nico ya tiene).

**Aprendido**

- Probar la sesión sin Telegram atrapa errores de flujo antes de tocar la API.
- El cableado se valida con `--check` y un arranque corto; el resto es la prueba
  manual.
