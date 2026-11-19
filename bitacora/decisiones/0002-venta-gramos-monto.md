---
id: 0002
fecha: 2026-11-18
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [esquema, ventas, precios]
resumen: Una venta guarda gramos y monto, sin líneas ni precio unitario; el costo de esos gramos se congela al vender.
---

# La venta es gramos y monto, sin ítems

## Contexto

El negocio vende un solo producto y lo pesa. El precio no es fijo: a mayor cantidad,
más probable la rebaja, y el dueño cierra "300 gramos por siete lucas". Un precio
unitario entero no representa eso: 7.000 / 300 = 23,33, se guarda 23 y la venta
queda en 6.900. Se pierden pesos justo en el dato que importa.

## Decisión

`ventas` guarda `gramos`, `monto_clp` y `costo_total_clp` (congelado). No existe
`venta_items` ni precio unitario. Si algún día hay dos productos en una misma venta,
se agregan líneas en otra versión.

## Por qué

- El dato que el dueño conoce y dice es el total, no el precio por gramo.
- El monto se guarda exacto, sin redondeos que se acumulan.
- El costo congelado permite calcular el margen de esa venta sin que cambie cuando
  el chocolate suba de precio.
- Con un solo producto, una línea por venta es una tabla de más.

## Consecuencias

- El margen se calcula por venta: `monto - costo_total`.
- El precio de referencia del producto es una sugerencia, nunca una regla.
- Las ventas con más de un producto requieren una versión nueva del esquema.

## Descartado

- `precio_unitario_clp` entero: pierde pesos en cada trato no divisible.
- `precio_unitario` decimal: dinero en coma flotante, el error se acumula.
- `venta_items` con una sola fila: estructura para un caso que no existe todavía.
