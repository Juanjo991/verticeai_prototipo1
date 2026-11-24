---
id: 0019
fecha: 2026-11-23
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [costo, lotes, fifo, stock, margen, migracion]
resumen: Cada compra es un lote; la venta consume el lote más antiguo primero (FIFO) y el promedio queda solo como dato de pantalla. La migración 8 arranca con un lote de saldo inicial.
---

# Costo por lote FIFO, no por promedio

## Contexto

El modelo anterior calculaba el costo del gramo como el promedio de **todas**
las compras, incluidas las que ya se habían vendido. Cuando el precio de
compra cambia, ese promedio deja un “stock histórico” fantasma al llegar a
stock 0 y sobreestima la utilidad y la riqueza.

Ejemplo verificado: compra 100 g/$1.000, vende 100 g, compra 100 g/$2.000,
vende 100 g. Queda stock 0 g, pero el histórico daba $500 y la ganancia $1.500
cuando la real era $1.000. El cuadre “cerraba” porque usaba el mismo error.

El dueño pidió que el costo salga de los gramos comprados en cada oportunidad,
con la división simple de esa compra, y que el promedio no se use para el
margen.

## Decisión

- Cada compra es un **lote** con `gramos`, `costo_total_clp` y su costo unitario
  (`costo_total / gramos`). La apertura es el primer lote; un sobrante crea su
  propio lote valorizado al costo del lote más antiguo con stock.
- Una venta consume los lotes **del más antiguo al más nuevo (FIFO)**. Su costo
  congelado es la suma de los gramos consumidos de cada lote a ese costo.
- El stock es la suma de los gramos que quedan en cada lote. El costo histórico
  es la suma del costo que queda en cada lote. Si el stock es 0, vale $0.
- El promedio por gramo queda solo como dato de pantalla; no se usa para el
  margen.
- Si una venta supera el stock, se permite (ADR-0017), el excedente se valora
  al costo del último lote conocido y el stock queda negativo con advertencia.
- Una compra o un sobrante ya consumido no se anula: primero se anula la venta
  o el ajuste que lo consumió.
- Una venta de $0 no existe: un regalo o consumo propio va por Ajuste.
- La migración 8 no reescribe ventas cerradas. Crea un **lote de saldo inicial**
  con el stock y el costo que la base ya tenía; desde ahí las compras y ventas
  nuevas usan FIFO. Si se anula un movimiento anterior, el núcleo inserta un
  lote de compensación para que el stock y el cuadre sigan cuadrando.

## Por qué

- El promedio mezcla compras viejas y nuevas; el margen de una venta deja de
  corresponder a lo que costó esa mercadería.
- El costo por lote es auditable: se puede mostrar de qué compra salió cada
  gramo.
- El stock a 0 vale $0 y el cuadre deja de esconder diferencias.
- No reescribir la historia respeta la inmutabilidad de la venta confirmada y
  permite migrar una base existente sin cambiar su resultado histórico.

## Consecuencias

- `esquema.sql` pasa a 19 tablas y 18 vistas: `lotes`, `consumos_lote` y
  `v_lotes_restantes`.
- `nucleo.calcular_venta` usa el costo FIFO; `registrar_venta` y
  `confirmar_pedido` guardan los consumos de lote en la misma transacción.
- Una venta de $0 se rechaza en el núcleo y la API (`validacion`).
- El detalle de una venta anulada muestra `Saldo: —` y se refresca solo.
- La base de prueba quedó migrada a la versión 8: stock 2.420 g y costo
  histórico $21.780 se conservaron; `v_cuadre.diferencia = 0`.
- La migración 8 deja un respaldo con permisos 600 antes de tocar la base.
- El bot de Telegram, legado, sigue mostrando “costo promedio” en pantalla;
  ese número ya no es el costo de la venta.

## Descartado

- **Promedio móvil del inventario**: sigue siendo un promedio; el dueño pidió
  el costo de la compra concreta.
- **Último costo de compra**: es una división simple, pero si queda stock viejo
  y se compra más caro, el margen de ese stock viejo sale mal.
- **Reescribir el costo de las ventas históricas con FIFO**: cambiaría la
  utilidad ya cerrada y rompería la inmutabilidad de la venta confirmada.
- **Dejar el promedio actual**: fue el origen del stock fantasma y de los
  márgenes falsos.
