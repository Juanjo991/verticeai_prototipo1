---
id: 0010
fecha: 2026-11-19
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [merma, consumo-personal, ganancia]
resumen: El consumo personal baja el stock y se muestra como dato aparte; no se resta de la ganancia. Reemplaza la decisión 0008.
---

# El consumo personal no resta ganancia

## Contexto

La auditoría propuso tratar la merma como pérdida y restarla de la ganancia. El
dueño decidió lo contrario para este negocio: cuando se fuma su propio producto o lo
regala a un amigo, no lo vive como una pérdida del negocio sino como consumo
personal. Quiere saber cuánto consume, no que le baje la ganancia.

## Decisión

- `ajustes.costo_total_clp` se mantiene: guarda el costo de los gramos que salieron
  sin venta.
- `v_ganancia_mensual` **no** resta la merma. La expone como columna informativa.
- El informe del mes muestra una línea de consumo personal con gramos y costo.
- Reemplaza la decisión 0008.

## Por qué

La ganancia mide lo que el negocio vendió. Lo que el dueño se fumó o regaló es una
decisión personal, no un costo de operación. Restarlo cambiaría el significado de la
ganancia y haría que el número no represente lo que él entiende por ganar.

## Consecuencias

- La suma de caja, stock, por cobrar y ahorro queda por debajo de la ganancia
  acumulada por el valor del consumo personal. El informe lo muestra para que la
  diferencia se entienda.
- Si algún día quiere ver la ganancia “después de fumarse lo suyo”, se calcula como
  ganancia menos consumo personal, sin cambiar la base.
- El stock sigue bajando: el producto salió físicamente.

## Descartado

- Restarlo de la ganancia: fue la propuesta de la auditoría, pero no representa la
  lectura del dueño.
- No registrar el costo: se perdería el dato de cuánto consume.
