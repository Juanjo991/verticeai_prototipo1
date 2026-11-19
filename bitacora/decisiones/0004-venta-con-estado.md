---
id: 0004
fecha: 2026-11-19
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [esquema, ventas, estados]
resumen: La venta tiene tres estados; solo el borrador se edita, la confirmada ya movió stock y caja y la anulada no cuenta.
---

# La venta tiene estado: borrador, confirmada, anulada

## Contexto

El dueño anota un pedido antes de entregarlo y el cliente puede cambiar la cantidad
o el precio antes de juntarse. Una venta confirmada, en cambio, ya descontó stock y
sumó ingreso: editarla reescribiría la historia.

## Decisión

`ventas.estado` tiene tres valores:

- `borrador`: pedido anotado, editable, no cuenta para stock ni ingreso.
- `confirmada`: entregado, inmutable, cuenta.
- `anulada`: se cayó, no cuenta, queda la huella y el motivo.

El camino rápido del bot ("Venta") crea una confirmada. "Pedido" crea un borrador que
se edita y se confirma al entregar.

## Por qué

- Resuelve el caso real sin una tabla de correcciones con deltas.
- El stock y la caja solo se mueven cuando el hecho ocurrió.
- La venta confirmada no se puede reescribir: la regla la impone un trigger, no la
  memoria del programador.

## Consecuencias

- El camino normal sigue siendo corto; el estado solo aparece si se usa "Pedido".
- No se anula una venta con pagos registrados: primero habría que devolver.
- Una venta anulada no se reabre.

## Descartado

- Editar ventas confirmadas: rompe la trazabilidad del stock y de la caja.
- Tabla de correcciones con diferencias: más compleja para el mismo resultado.
