---
id: 2026-11-22-p0-02-hilos-sqlite
fecha: 2026-11-22
tipo: sesion
ambito: verticeai_prototipo1
tags: [api, sqlite, concurrencia, hilos, pruebas]
resumen: Se desactivó la atadura de hilo en la conexión SQLite por pedido y se agregó una prueba real de concurrencia con Uvicorn; 151 pruebas en verde.
---

# 2026-11-22 — P0-02: SQLite entre hilos

**Objetivo:** eliminar los `500` intermitentes cuando dos pedidos de la API
usan SQLite al mismo tiempo.

**Hecho**

- `nucleo.py`: `sqlite3.connect` ahora usa `check_same_thread=False`.
- Se mantiene una conexión por pedido; no se comparte entre peticiones.
- Se agregó `tests/test_concurrencia.py`: levanta Uvicorn en un puerto libre,
  crea una base temporal, inicia sesión y lanza 20 lecturas del panel y 12
  gastos en paralelo.
- La prueba verifica que no haya `500` por hilo y que los 12 gastos queden
  escritos exactamente una vez.
- Se actualizaron los conteos de pruebas en `AGENTS.md` y `README.md` a 151.

**Resultado**

- Prueba de concurrencia: OK.
- Suite completa: **151 pruebas en verde**.
- La base, el bot y la PWA no cambiaron de comportamiento.

**Por qué es seguro**

`check_same_thread=False` solo desactiva la comprobación de identidad de hilo.
No permite que dos pedidos compartan la misma conexión: cada request abre y
cierra la suya. SQLite sigue serializando escrituras con su lock y el
`busy_timeout` de 5 segundos.

**Pendiente / no resuelto acá**

- La idempotencia sigue sin ser atómica (P1-01).
- La numeración del mes sigue teniendo carrera (P2-03).
- El token de Telegram fue revocado por el dueño; hay que confirmar que el
  token nuevo esté en el `.env` del servidor.
- Healthcheck real y taxonomía de errores.

**Siguiente**

- Healthcheck real (P2-06) y errores de API (P2-12).
- Después: idempotencia atómica y numeración, que tocan el núcleo.
