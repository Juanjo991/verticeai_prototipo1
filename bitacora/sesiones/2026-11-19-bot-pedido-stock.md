---
id: 2026-11-19-bot-pedido-stock
fecha: 2026-11-19
tipo: sesion
ambito: verticeai_prototipo1
tags: [bot, pedido, stock, flujos]
resumen: Se agregan los flujos de pedido y de compra de stock, con pruebas y simulador; 57 pruebas en verde.
---

# 2026-11-19 — Pedido y comprar stock

**Objetivo:** replicar el patrón del flujo de venta en los dos flujos que siguen.

**Hecho**

- `bot/flujos/pedido.py`: gramos, monto con referencia, cliente obligatorio, fecha
  de entrega con botones Hoy, Mañana, Otro día y Sin fecha, confirmación que aclara
  que no descuenta stock, guardado y corrección por campo.
- `bot/flujos/stock.py`: gramos, monto, proveedor con los últimos dos como botones
  más Nuevo y Saltar, confirmación con stock antes y después y costo promedio antes
  y después, guardado y corrección por campo.
- El menú ya expone Pedido y Comprar stock; los dos dejaron de ser “pendiente”.
- El simulador enruta los cuatro flujos.
- 57 pruebas en verde.

**Decisiones de interfaz**

- El pedido exige cliente: no hay opción anónima.
- La fecha del pedido se elige con botones; “Otro día” acepta el formato día/mes/año.
- El proveedor se elige entre los últimos dos, o se escribe uno nuevo, o se salta.
- La confirmación de compra muestra el costo promedio que quedaría, no solo el
  precio de esta compra.

**Pendiente**

- La pantalla de Pedidos: lista, edición, concretar venta y anular.
- Los flujos de gasto, ajuste, cobrar y personal.
- La tarea de diez minutos y el cableado con Telegram.
