---
id: 0030
fecha: 2026-12-03
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [categorias, esquema, gastos]
resumen: Las categorías de gasto viven en una tabla con dibujo; las propias se guardan como 'otro' con nombre, sin rehacer las tablas de gastos.
---
# Categorías en tabla
## Contexto
La PWA ofrecía cinco categorías que el núcleo rechazaba. El dueño pidió categorías propias con dibujos.
## Decisión
Tabla `categorias`; las tablas de gastos no cambian.
## Por qué
Es una migración solo aditiva: no toca movimientos de plata.
## Consecuencias
Un gasto guarda el nombre, no el id: renombrar una categoría no cambia la historia. Los ingresos siguen con sus tres tipos.
## Descartado
Quitar el CHECK reconstruyendo las tablas.
