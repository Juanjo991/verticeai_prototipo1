---
id: 0016
fecha: 2026-11-22
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [apertura, pwa, producto, cuentas, cuadre]
resumen: La apertura se carga desde la PWA con bolsillo, ahorro, stock y costo; no pide capital ni muestra cuadre, y puede quedar pendiente sin bloquear el uso.
---

# Apertura simple, sin capital ni cuadre visible

> La parte de “no bloquea el uso” se ajusta en el ADR-0018: Vender exige el
> par stock/costo. El resto de la app sigue funcionando con la apertura
> pendiente.

## Contexto

ADR-0013 modeló tres cuentas, capital aportado y un cuadre. En la práctica, el
dueño de este negocio no separa plata del negocio y plata personal, no tiene
planillas y no necesita entender capital ni cuadre. La apertura con capital
producía una diferencia que él no podía explicar y bloqueaba el comienzo.

También se descartó hacer la apertura con un script de terminal: la app es para
el dueño, y la apertura debe hacerse desde la app.

## Decisión

- La apertura se carga desde la PWA con cuatro datos opcionales: bolsillo,
  ahorro, gramos de stock y costo del stock.
- No se pide capital, fecha ni notas. La fecha se pone sola.
- La Caja del negocio empieza en cero; las ventas entran ahí.
- La apertura puede quedar pendiente y no bloquea el uso. El aviso aparece en
  Inicio y se completa cuando haya datos.
- Cerrar la apertura es explícito. Reabrirla exige la frase
  `REABRIR CONTABILIDAD` y la clave, y se rechaza si ya hay movimientos.
- El cuadre y el capital quedan como diagnóstico interno; la PWA no los muestra.
- Las deudas anteriores a la app no se cargan como ventas sin stock. Si se
  necesitan, van en una tabla de deudas iniciales con su forma de cobro.

## Por qué

- Es lo que el dueño sabe y no lo obliga a inventar historia.
- El stock inicial con su costo permite calcular el margen de las ventas nuevas.
- No bloquear la app deja que el dueño se acostumbre a usarla antes de ordenar
  todos los datos.
- Una venta sin movimiento de stock sería una venta falsa: contaría ingreso,
  ventas y ganancia que no existen.

## Consecuencias

- `aperturas.datos_faltantes` guarda qué quedó pendiente.
- `aperturas.capital_aportado_clp` queda en cero y sin uso en la PWA.
- `v_cuadre` y `v_capital_aportado` siguen existiendo como diagnóstico, pero no
  se muestran en la app ni en el panel.
- Migración 6 agrega `datos_faltantes`; la base de prueba fue migrada con
  respaldo en `backups/`.
- La deuda inicial queda pendiente como tanda aparte.

## Descartado

- Script de terminal como camino principal: el dueño usa la app.
- Pedir capital: es ruido para este negocio.
- Bloquear la app hasta completar la apertura.
- Crear una venta sin mover stock para deudas viejas.
- Reconstruir compras, retiros o ganancias pasadas.
