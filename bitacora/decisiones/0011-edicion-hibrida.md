---
id: 0011
fecha: 2026-11-19
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [bot, telegram, edicion, ux]
resumen: En Telegram, los botones editan el panel y los mensajes de texto mandan un panel nuevo; así la conversación se lee en orden.
---

# En Telegram, los botones editan y el texto manda un mensaje nuevo

## Contexto

Si después de que el usuario escribe un dato se editara el mensaje anterior, la
pregunta siguiente quedaría arriba de la respuesta y la conversación se leería al
revés. Ese es el problema práctico de editar todo.

## Decisión

- Cuando el usuario aprieta un botón, el bot edita el mensaje que contiene el panel.
- Cuando el usuario escribe un dato, el bot manda un mensaje nuevo debajo y ese pasa
  a ser el panel actual.
- El resultado de guardar se edita sobre la confirmación, porque se dispara con un
  botón.
- `/start` y `/menu` mandan un mensaje nuevo.
- Si una edición falla, se manda un panel nuevo; si el mensaje fue borrado, no se
  insiste.

## Por qué

El orden del chat es parte de la interfaz. Editar todo desordena la lectura; mandar
todo llena el chat de menús viejos. La combinación deja el chat limpio y mantiene la
conversación legible.

## Consecuencias

- Se guarda el identificador del panel actual por chat; los botones de paneles
  viejos se consideran inactivos.
- Los mensajes del usuario quedan en el historial; el panel del bot se mueve.
- La tarea de diez minutos edita el último panel en silencio o no hace nada.

## Descartado

- Editar siempre: la respuesta aparece antes del dato que la originó.
- Mandar siempre: el chat se llena de menús y el usuario pierde el hilo.
