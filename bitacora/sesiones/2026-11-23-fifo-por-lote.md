---
id: 2026-11-23-fifo-por-lote
fecha: 2026-11-23
tipo: sesion
ambito: verticeai_prototipo1
tags: [costo, fifo, lotes, migracion, venta-cero, detalle, pruebas]
resumen: Se implementó el costo FIFO por lote, se bloqueó la venta de $0 y se corrigió el detalle de venta anulada; 230 pruebas verdes, migración 8 aplicada y probada.
---

# 2026-11-23 — Costo FIFO por lote, venta de $0 y detalle anulado

**Objetivo:** reemplazar el costo promedio por lotes FIFO, bloquear la venta de
$0 y corregir la pantalla de una venta anulada, sin reescribir la historia.

**Hecho**

- `esquema.sql`: `lotes`, `consumos_lote`, `v_lotes_restantes`; `v_stock_actual`
  y `v_stock_historico` ahora suman lotes. 19 tablas, 18 vistas.
- `nucleo.py`: cada compra crea un lote; la venta y el pedido confirmado
  consumen FIFO en la misma transacción; el sobrante crea lote; el faltante
  consume FIFO; anular una venta/ajuste histórico inserta un lote de
  compensación; una compra o sobrante consumido no se anula.
- Venta de $0: rechazada en el núcleo y la API (`validacion`). Un regalo o
  consumo propio va por Ajuste.
- `MovimientoDetalle.tsx`: al anular recarga movimiento y pagos; una venta
  anulada muestra `Saldo: —`. `nucleo.venta()` devuelve saldo 0 si no está
  confirmada.
- `scripts/migracion_8_lotes.py`: crea un lote de saldo inicial con el stock y
  el costo que la base ya tenía, sin tocar ventas cerradas. Respaldo 600.
- Base del repo y copia en `~/.local/share/vertice` migradas a la versión 8:
  stock 2.420 g y histórico $21.780 conservados; `v_cuadre.diferencia = 0`.
- Pruebas nuevas: FIFO, consumo parcial sin residuo, anulación devuelve el
  lote, faltante FIFO, sobrante, sobreventa negativa, compra consumida, apertura
  como primer lote, venta de $0 y saldo 0 en venta anulada.
- PWA probada a 390x844 contra una copia migrada: una venta histórica se anuló,
  el detalle quedó en “anulada”, `Saldo: —`, pago anulado y sin botón de anular.

**Falló / se descartó**

- La primera migración intentó repartir los costos congelados entre los lotes
  históricos. No se puede: el costo promedio de una venta no se descompone en
  lotes de precios distintos sin dejar lotes negativos. Se cambió a un lote de
  saldo inicial y compensaciones al anular.
- Se descartó el promedio móvil y el “último costo” (ver ADR-0019).

**Aprendido**

- Un cambio de modelo de costo no se puede conciliar con la historia sin
  reescribirla; el saldo inicial es la frontera correcta.
- El detalle de anulación era solo un problema de refresco y de lectura del
  saldo; la transacción ya era correcta.

**Pruebas**

- 230 pruebas en verde.
- `npm run build` OK; lint 0 errores y 10 warnings `react(set-state-in-effect)`.
- Migración probada en copia: integridad OK, stock/costo idénticos, anulación
  de venta/faltante/compra histórica con `diferencia = 0`.
- Venta nueva sobre base migrada: consumió el lote inicial a 9/g, no el lote
  nuevo a 12/g.

**Siguiente**

- Desbloquear el despliegue: claves en `~/developer/.env` y `sudo` para
  Tailscale 8443.
- Medios pendientes: fechas con el reloj del dispositivo, apertura parcial por
  API, merma vs utilidad, docs de API, rate limit.
- Probar login e instalación desde el teléfono.

**Confirmaciones**

- No se usaron datos reales; todo sobre la base de prueba y copias.
- No se creó la base de producción.
- No se hizo push ni se tocó OpenCode en 443.
