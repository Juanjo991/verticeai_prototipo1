---
id: 0006
fecha: 2026-11-19
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [esquema, fechas, pedidos]
resumen: La fecha de la venta es la entrega real y la fecha de entrega es la promesa del pedido; al confirmar, venta y pago usan la misma fecha.
---

# La fecha de venta y la fecha de entrega son distintas

## Contexto

Un pedido se anota el 19 de noviembre para entregarse el 5 de diciembre. Si la venta
se fecha al anotar y el pago al confirmar, la ganancia cae en noviembre y la caja en
diciembre. Las dos cifras dejan de cuadrar en el mismo mes.

## Decisión

- `ventas.fecha` es la fecha real de la venta, es decir, la entrega efectiva.
- `ventas.fecha_entrega` es la promesa del pedido y solo existe en borradores.
- Al confirmar un pedido, `fecha` pasa a la fecha de entrega (por defecto hoy) y el
  pago se registra con esa misma fecha.
- La fecha en que se anotó el pedido queda en `creada_en`.

## Por qué

La ganancia y la caja tienen que caer en el mismo período. Si no, el mes que tuvo el
trabajo no muestra el ingreso y el mes que tuvo la plata no muestra el costo.

## Consecuencias

- El trigger de inmutabilidad incluye `fecha_entrega`.
- El pedido muestra dos fechas: cuándo se anotó y para cuándo es.
- Confirmar tarde o temprano se resuelve eligiendo la fecha de venta.

## Descartado

- Usar `fecha` como promesa y corregir después: mezcla los meses.
- Guardar la fecha del pedido solo en `creada_en` y no mostrarla: se pierde el
  contexto de cuándo lo pidió el cliente.
