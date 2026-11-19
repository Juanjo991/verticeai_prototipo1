---
id: 0008
fecha: 2026-11-19
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [esquema, merma, ganancia]
resumen: La merma es una pérdida económica; el ajuste guarda el costo congelado y la ganancia del mes lo resta.
---

# La merma es una pérdida y entra en la ganancia

## Contexto

Un ajuste por “me lo fumé” o “regalé” bajaba el stock pero no la ganancia. El mes
mostraba una ganancia inflada y la identidad entre lo ganado y los activos dejaba de
cerrar.

## Decisión

- `ajustes.costo_total_clp` guarda el costo de los gramos al momento del ajuste.
- `v_ganancia_mensual` resta los faltantes y suma los sobrantes.
- El mes muestra una línea de merma separada.

## Por qué

El stock que se fue sin venta es una pérdida económica. Ignorarla es mentir sobre la
ganancia del negocio.

## Consecuencias

- La ganancia del mes baja cuando hay consumo personal o pérdida.
- Un sobrante compensa: es stock que aparece sin costo nuevo.
- La identidad caja + stock + por cobrar + ahorro = ganancia acumulada se mantiene.

## Descartado

- Tratar la merma como gasto: no salió plata, salió mercadería.
- Ignorarla: la ganancia deja de ser confiable.
