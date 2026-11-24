---
id: 0027
fecha: 2026-11-23
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [gastos, ingresos, categorias, migracion, personal]
resumen: Gasto personal e ingreso también guardan el nombre libre de "Otro" en categoria_detalle; migración 10. El historial y la composición muestran ese nombre.
---

# “Otro” también tiene nombre en el Bolsillo

## Contexto

En Gasto del negocio, “Otro” ya pedía un nombre libre y lo guardaba en
`gastos.categoria_detalle` (ADR-0024). En cambio, en el Bolsillo, elegir “Otro”
solo guardaba `categoria='otro'`; no aparecía ningún campo para escribir el
nombre y el historial mostraba “otro”. Lo mismo pasaba con los ingresos
personales de tipo “otro”.

El dueño lo encontró al usar el Bolsillo: no podía nombrar la categoría y
sospechaba, con razón, que el problema se repetía en otras partes.

## Decisión

- `gastos_personales` e `ingresos` ganan `categoria_detalle` con la **migración
  10**, igual que `gastos` con la 9.
- La categoría base sigue siendo una de las permitidas:
  - gasto personal: comida, ocio, salud, ropa, otro.
  - ingreso: trabajo, regalo, otro.
- Cuando la base es `otro`, la interfaz exige un nombre (máximo 40 caracteres) y
  lo guarda en `categoria_detalle`. La nota sigue aparte.
- El detalle del movimiento, el historial y la composición del mes usan
  `COALESCE(categoria_detalle, categoria/tipo)`.
- El Bolsillo separa los botones **Gasto** e **Ingreso** y muestra la
  composición por categoría.

## Por qué

- Un gasto llamado “Once” y otro llamado “Regalo” son categorías distintas; sin
  nombre, “Otro” no sirve para analizar.
- La nota no es una categoría: mezclarla impide agrupar y comparar.
- La columna nueva evita pelear con los `CHECK` existentes y conserva las
  categorías base para los reportes históricos.

## Consecuencias

- Las bases existentes necesitan la migración 10; las nuevas la traen desde
  `esquema.sql`.
- El historial deja de mostrar “otro” cuando hay nombre.
- La composición del mes puede incluir categorías libres y agruparlas.
- Los movimientos viejos con `categoria_detalle` vacío siguen mostrando su
  categoría base.

## Descartado

- **Guardar el nombre en `categoria`:** choca con el `CHECK` de la tabla.
- **Usar la nota como categoría:** no agrupa y ensucia el detalle.
- **Una tabla de categorías:** demasiado para un negocio de un solo producto.
- **Dejar “Otro” sin nombre:** era el bug que el dueño reportó.
