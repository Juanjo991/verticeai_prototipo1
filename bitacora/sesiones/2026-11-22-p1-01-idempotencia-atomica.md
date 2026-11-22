---
id: 2026-11-22-p1-01-idempotencia-atomica
fecha: 2026-11-22
tipo: sesion
ambito: verticeai_prototipo1
tags: [idempotencia, transacciones, sqlite, concurrencia, numeracion]
resumen: La clave de idempotencia, la acción y la respuesta se guardan en una sola transacción; toda escritura del núcleo toma el lock antes de leer y escribir.
---

# 2026-11-22 — P1-01: idempotencia atómica y numeración

**Objetivo:** que un reintento no duplique una venta, un pago o una
transferencia, y que dos ventas concurrentes no compartan número de mes.

**Hecho**

- `nucleo.py`: `_transaccion()` ahora abre con `BEGIN IMMEDIATE`. El lock de
  escritura se toma antes de leer.
- Se agregó `_en_transaccion` y `transaccion_escritura()`: si ya hay una
  transacción abierta, los métodos internos se suman y no confirman solos.
- `api/idempotencia.py`: buscar la clave, ejecutar la acción y guardar la
  respuesta ocurren dentro de la misma transacción. Si algo falla, se deshace
  todo.
- `idempotencia_guardar` ya no usa `INSERT OR REPLACE`: usa `INSERT` normal.
  Un conflicto deshace la operación en vez de sobrescribir.
- `api/idempotencia.py` usa `ErrorNegocio` para provocar el rollback cuando el
  núcleo devuelve `ok: False`, y después traduce el código a HTTP.
- La numeración del mes se calcula dentro de la transacción que ya tiene el
  lock, tanto en ventas directas como en confirmación de pedidos.

**Pruebas**

- 175 pruebas en verde.
- 8 peticiones concurrentes con la misma clave y cuerpo crean **una sola
  venta** y devuelven el mismo `venta_id`.
- 10 ventas concurrentes con claves distintas obtienen números **1 a 10**, sin
  `409` ni `500`.
- 8 entradas concurrentes directas al núcleo, cada una con su propia conexión,
  obtienen números **1 a 8**: la protección es de la base, no solo de la API.
- Si falla el guardado de idempotencia después de ejecutar la venta, no queda
  venta ni clave: la transacción se deshace completa.

**Consecuencias**

- Las escrituras se serializan. Para un solo dueño es aceptable; una escritura
  puede esperar hasta el `busy_timeout` de 5 segundos y luego recibir `503`.
- Cualquier consumidor futuro del núcleo queda protegido por el lock, no solo
  la API.
- Los números anulados no se reutilizan; los huecos son intencionales.

**Pendiente**

- Limpieza de claves de idempotencia vencidas.
- Evaluar el rendimiento si algún día hay más escritores concurrentes.
- Apertura, saldos negativos, stock mostrado y venta de $0 siguen pendientes.
