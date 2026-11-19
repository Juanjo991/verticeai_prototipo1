---
id: 0001
fecha: 2026-11-18
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [esquema, alcance, crm]
resumen: La v1 se construye con un esquema nuevo y mínimo; el esquema CRM heredado queda como referencia para el cliente de los relojes.
---

# Base nueva, no poda del esquema heredado

## Contexto

El esquema heredado de `vertice` tiene 22 tablas y fue diseñado como CRM para una
pyme con pipeline, empresas, vínculos, tareas y motor de eventos. El cliente cero
vende chocolate a granel a conocidos: compra, vende, fía y quiere saber cuánto gana.

## Decisión

La versión 1 usa un esquema nuevo, escrito desde cero para ese negocio. No se poda
el esquema viejo ni se intenta reutilizar.

El esquema heredado queda intacto en `_d_referencia/vertice/esquema.sql` como
material de consulta y como base del cliente de los relojes.

## Por qué

- Trece tablas de vocabulario que el cliente no tiene obligan a explicar conceptos
  inexistentes en cada lectura.
- El esquema viejo no puede representar la venta real sin perder pesos: guarda
  precio unitario entero y multiplica por cantidad.
- La v1 es también un vehículo de aprendizaje: un modelo de nueve tablas se lee
  entero y se puede defender.

## Consecuencias

- Se reescriben `nucleo.py` y los flujos del bot; las 29 pruebas actuales se van con
  el esquema viejo.
- Se conservan las lecciones: caja distinta de ganancia, stock derivado, costo
  congelado, venta inmutable.
- El CRM no se pierde: vive en la referencia y sirve para otro cliente.

## Descartado

- Podar el esquema existente: deja tablas, vistas y triggers apuntando a conceptos
  que ya no existen.
- Usar el esquema completo y esconder el 70% en el bot: el modelo seguiría contando
  una historia falsa.
