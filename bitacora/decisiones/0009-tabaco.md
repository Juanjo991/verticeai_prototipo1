---
id: 0009
fecha: 2026-11-19
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [producto, correccion, tabaco]
resumen: El cliente cero vende tabaco a granel, no chocolate; se corrigen los archivos vivos y la bitácora histórica no se reescribe.
---

# Corrección: el producto es tabaco

## Contexto

Las primeras conversaciones y varias entradas de la bitácora hablan de chocolate.
El cliente cero vende tabaco a granel, de forma informal, y el precio de referencia
es de 2.000 por gramo por decisión del dueño.

## Decisión

- Se corrigen los archivos vivos: configuración (`producto_nombre = tabaco`), README,
  AGENTS y comentarios del esquema.
- La bitácora histórica no se reescribe. Esta entrada la corrige y deja el rastro.
- Los textos del bot hablan de tabaco y el motivo principal del ajuste es
  “me lo fumé”.

## Por qué

El registro tiene que decir la verdad. Reescribir las sesiones anteriores borraría
el contexto de por qué se tomaron las decisiones y haría imposible entender la
historia del proyecto.

## Consecuencias

- `producto_nombre` y el saludo se leen de la configuración, no del código.
- Las decisiones anteriores siguen siendo válidas: solo cambia el producto.
- El precio de 2.000 por gramo se mantiene por decisión del dueño.

## Descartado

- Reescribir las sesiones: pierde el rastro.
- Dejar chocolate en los archivos vivos: confunde al bot y a quien lea el repo.
