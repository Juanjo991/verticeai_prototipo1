---
id: 0018
fecha: 2026-11-22
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [apertura, venta, stock, costo, pwa, api]
resumen: Vender exige el par stock/costo de la apertura; 0 g y $0 es válido como “no hay stock”, y después del primer movimiento los datos conocidos de la apertura quedan congelados.
---

# Vender exige el par stock/costo

## Contexto

ADR-0016 decidió que la apertura podía quedar pendiente y no bloquear el uso.
En la práctica, eso permitía vender sin haber cargado cuántos gramos había ni
cuánto costaron. El margen de esas ventas se calculaba con costo cero y la
pantalla mostraba una ganancia que no existía.

El dueño es quien compra el stock, así que puede saber los gramos y lo que
pagó. Se decidió ser estricto en ese dato antes que aceptar márgenes falsos.

## Decisión

- Una venta confirmada exige que la apertura tenga el par **gramos de stock y
  costo total del stock**.
- `0 g + $0` es un par válido y significa “no hay stock”.
- Los gramos y el costo se cargan juntos: no se guarda uno sin el otro.
- Si hay gramos, el costo tiene que ser mayor que cero. Si no hay gramos, el
  costo tiene que ser cero.
- Un pedido en borrador se puede crear sin ese par: todavía no movió stock ni
  plata. Confirmarlo sí exige el par.
- La apertura pendiente bloquea **Vender**, no el resto de la app.
- Después del primer movimiento real, los datos ya conocidos de la apertura
  quedan congelados. Solo se pueden completar los que faltaban.
- Un movimiento real es una venta confirmada o anulada, un pago, una compra,
  un gasto, un gasto personal, un ingreso, un ajuste, una transferencia o una
  distribución. Un pedido en borrador no cuenta.
- Corregir un dato ya conocido después de un movimiento no se hace desde la
  PWA: va por un procedimiento aparte, explícito y documentado.

## Por qué

- Sin costo, el margen es una mentira y la app no puede responder bien.
- Bloquear solo la venta mantiene la promesa de que la apertura no paraliza
  todo el sistema.
- `0 g + $0` permite empezar sin stock sin inventar un costo.
- Congelar lo conocido evita reescribir la foto inicial después de haber
  vendido.

## Consecuencias

- `nucleo.registrar_venta` y `confirmar_pedido` devuelven un error de estado si
  falta el par.
- `nucleo.leer_apertura` expone `puede_vender`.
- La PWA muestra una pantalla de bloqueo en Vender con enlace a Apertura.
- El bot también queda bloqueado al confirmar una venta, porque usa el núcleo.
- Las bases nuevas nacen con la apertura pendiente; para vender hay que cargar
  el par o cerrar con `0 g + $0`.
- `hay_movimientos` deja de contar los pedidos en borrador.
- Las pruebas y los scripts de datos de prueba preparan la apertura en cero.

## Descartado

- Solo avisar y dejar vender: se probó y permitía márgenes falsos.
- Bloquear toda la app hasta completar la apertura: contradice ADR-0016 y
  detiene tareas que no dependen del stock.
- Permitir gramos con costo cero: el margen vuelve a ser ficticio.
- Bloquear también la creación de pedidos en borrador: un pedido no movió
  stock ni plata.
