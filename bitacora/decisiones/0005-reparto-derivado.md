---
id: 0005
fecha: 2026-11-19
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [finanzas, reparto, reinversion]
resumen: No hay porcentajes fijos de reparto; se registran retiro y ahorro, y la reinversión se deriva como lo que no salió.
---

# Reparto sin porcentajes fijos; la reinversión se deriva

## Contexto

El negocio no tiene una política estable de reparto. Fijar 50/30/20 en la
configuración sería inventar una regla que el dueño todavía no tiene, y un dato que
se puede contradecir con la caja real.

## Decisión

- `distribuciones` guarda solo lo que **sale** del negocio: `retiro` (al bolsillo) y
  `ahorro` (a una alcancía aparte).
- La reinversión no se registra: `reinversión = ganancia − retiros − ahorro`.
- Los porcentajes se muestran calculados sobre lo que realmente pasó, no como una
  meta configurada.
- El reporte "dónde está la plata" muestra caja, stock, por cobrar y ahorro, para que
  nada parezca perdido.

## Por qué

- Lo que no salió se quedó en el negocio: es una resta, no una intención.
- Evita un dato que puede contradecir la caja.
- El reparto se decide cada mes; el sistema lo registra, no lo impone.

## Consecuencias

- Si retira más que la ganancia, la reinversión queda negativa y el sistema lo debe
  mostrar como alerta, no esconderlo.
- El agente puede conversar el reparto, pero la decisión se guarda como retiro o
  ahorro, no como porcentaje.

## Descartado

- Porcentajes fijos en `config`: una regla inventada.
- Registrar la reinversión como fila: un dato que se puede desincronizar.
