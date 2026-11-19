---
id: 0007
fecha: 2026-11-19
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [esquema, correcciones, anulaciones]
resumen: Compras, gastos, ingresos, ajustes, distribuciones y pagos se anulan con motivo; las vistas los excluyen y una venta anulada anula sus pagos.
---

# Todo movimiento de plata se anula, no se borra

## Contexto

Solo las ventas se podían anular. Un typo de 80.000 por 8.000 en una compra, o un
gasto mal cargado, distorsionaba el costo promedio y la caja para siempre. La regla
“nada se borra: se anula o se marca” no se cumplía fuera de las ventas.

## Decisión

- `compras`, `gastos`, `gastos_personales`, `ingresos`, `ajustes`, `distribuciones`
  y `pagos` tienen `anulada_en` y `motivo_anulacion`.
- Las vistas filtran las filas anuladas.
- Anular una venta anula sus pagos con un trigger, no con memoria del programador.
- Las ventas y los pagos no se pueden borrar: un trigger lo impide.

## Por qué

La confianza en los números depende de poder corregir sin reescribir. Si el error no
se puede anular, el dueño deja de usar el sistema o empieza a inventar datos.

## Consecuencias

- Las filas quedan y los reportes las excluyen.
- El bot ofrecerá “Anular” después de guardar cada movimiento.
- Los pagos anulados son devoluciones: no cuentan en caja ni en la deuda.

## Descartado

- Borrar filas o editar montos: pierde el rastro y hace imposible auditar.
- Una tabla polimórfica de correcciones: menos legible que una columna por tabla.
