---
id: 2026-11-22-cobrar-pwa
fecha: 2026-11-22
tipo: sesion
ambito: verticeai_prototipo1
tags: [pwa, cobrar, deudas, fiado, pagos]
resumen: La PWA ya tiene pantalla Cobrar para ventas fiadas; muestra deudas, registra pagos parciales y actualiza el total.
---

# 2026-11-22 — Pantalla Cobrar en la PWA

**Objetivo:** cerrar el hueco entre vender fiado y cobrar la deuda desde la app.

**Hecho**

- `web/src/screens/Cobrar.tsx`: lista las ventas con saldo, permite elegir una,
  registrar un pago total o parcial y elegir efectivo o transferencia.
- `web/src/api.ts`: `deudas()` y `registrarPago()` con `Idempotency-Key` estable
  mientras el formulario no cambie.
- `web/src/types.ts`: tipos de deuda y pago.
- Inicio: “Te deben” ahora abre `/cobrar`.
- App: ruta `/cobrar`.
- Prueba de API para pago parcial: la deuda baja de $2.000 a $1.500.

**Verificado en Chrome** (copia de la base, 390×844)

- Inicio mostró “Te deben $2.965.667”.
- Cobrar listó 4 ventas con saldo.
- Se eligió la deuda de Cami de $399.000 y se cobraron $100.000.
- La lista se actualizó: total $2.865.667 y la deuda de Cami quedó en $299.000.
- El pago se registró como pago de la venta, no como una venta nueva.

**Pruebas**

- 194 pruebas en verde.
- `npm run build` OK.
- Lint con los warnings preexistentes de `react(set-state-in-effect)`,
  incluido el patrón nuevo de Cobrar.
- No se tocó el núcleo ni la base.

**Sobre deudas anteriores a la app**

- No se implementaron como ventas sin stock. Una venta siempre mueve stock y
  cuenta como venta; una deuda vieja no tiene venta que la respalde.
- Si Nico tiene deudas anteriores, la opción correcta es una tabla de deudas
  iniciales con su forma de cobro, no una venta ficticia. Queda para una tanda
  aparte.
