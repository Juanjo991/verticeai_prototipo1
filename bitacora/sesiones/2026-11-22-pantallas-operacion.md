---
id: 2026-11-22-pantallas-operacion
fecha: 2026-11-22
tipo: sesion
ambito: verticeai_prototipo1
tags: [pwa, compras, gastos, ajustes, pedidos, anulaciones, interfaz]
resumen: La PWA ya permite comprar stock, registrar gastos y ajustes, anular movimientos y pagos recientes, y gestionar pedidos con alta, edición, confirmación y descarte.
---

# 2026-11-22 — Pantallas de operación de la PWA

**Objetivo:** completar la interfaz para el uso diario, sin depender del bot de
Telegram.

**Hecho**

- Componentes compartidos: campos numéricos y de texto, selector de fecha,
  selector de cliente con búsqueda y advertencias de saldo negativo.
- Iconos nuevos: compra, gasto, ajuste, pedido, anular y calendario.
- Hub “Registrar” en Inicio, con accesos a Comprar stock, Gasto, Ajuste y
  Pedidos.
- Comprar stock: gramos, monto, costo por gramo, proveedor, fecha, nota y
  resultado con stock posterior.
- Gasto: categoría, monto, fecha, nota y advertencia si la caja queda negativa.
- Ajuste: faltante o sobrante, gramos, motivo, fecha y valor al costo.
- Movimientos: cada fila abre el detalle y permite anular con motivo.
- Cobrar: después de un pago se puede anular ese mismo pago con motivo; la
  deuda vuelve a la lista.
- Pedidos: lista con atraso, alta, edición, confirmación como venta y descarte
  con motivo.
- Inicio: el aviso de pedidos pendientes abre la pantalla de Pedidos.
- Núcleo: un pedido descartado (borrador anulado) ya no cuenta como movimiento
  ni aparece en el historial; no congela la apertura.

**Verificación en Chrome** (390×844, base de prueba)

- Hub Registrar y sus cuatro accesos.
- Compra de 5 kg por $45.000: costo $9/g y stock posterior actualizado.
- Gasto de $3.000 y ajuste de consumo personal de 10 g.
- Anulación de una compra desde su detalle.
- Pedidos: lista con atrasos, alta, edición, confirmación como venta y
  descarte.
- Cobrar $1.000 y anular ese pago: la deuda vuelve al total.

**Pruebas**

- 214 pruebas en verde.
- `npm run build` OK.
- Lint sin errores; quedan 8 warnings de `react(set-state-in-effect)` por el
  patrón de carga inicial de las pantallas.

**Pendiente**

- Anular pagos antiguos desde el detalle de la venta; hoy solo el pago reciente
  se puede anular desde Cobrar.
- Más de 20 clientes en Vender, Clientes y el selector de Pedidos.
- Caché de lectura y pruebas automatizadas del frontend.
- Procedimiento aparte para corregir un dato conocido de la apertura.
- systemd, Tailscale, respaldo/restauración y seguridad pendiente.
- Commit de la tanda hecho; sin push.
