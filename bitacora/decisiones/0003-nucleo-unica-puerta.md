---
id: 0003
fecha: 2026-11-18
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [arquitectura, nucleo, agentes]
resumen: Toda lectura y escritura pasa por nucleo.py; el bot y el agente son clientes del núcleo y nunca escriben SQL.
---

# El núcleo es la única puerta a la base

## Contexto

Van a convivir dos interfaces sobre la misma base: el bot de Telegram, que captura
datos duros, y más adelante el agente de terminal, que interpreta y conversa. Si
cada una escribe su propio SQL, las reglas se duplican y se desincronizan: una
calcula el IVA distinto, la otra olvida descontar stock.

## Decisión

Toda lectura y escritura pasa por funciones de `nucleo.py`. El bot no tiene SQL. El
agente tampoco: llama a las mismas funciones, a través de una CLI o de una
herramienta. La base es un detalle de implementación del núcleo.

## Por qué

- Una sola implementación de las cuentas y las validaciones.
- La IA no puede inventar una escritura: solo puede pedir una operación que ya
  existe y que valida.
- Probar el núcleo prueba a los dos clientes a la vez.
- Si mañana hay web, es un tercer cliente del mismo núcleo, no un segundo sistema.

## Consecuencias

- Toda función nueva se agrega al núcleo, con prueba.
- Si el agente necesita algo que el núcleo no tiene, se agrega ahí y no en el agente.
- El bot puede simularse sin Telegram (`bot/simular.py`) porque la lógica vive en el
  núcleo y en los flujos puros.

## Descartado

- Acceso directo a SQLite desde el agente: imposible de auditar y de testear.
- Un ORM: para este tamaño, SQL explícito en un solo archivo se lee mejor.
