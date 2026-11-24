---
id: 0026
fecha: 2026-11-23
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [pedidos, fiado, metricas, home, api]
resumen: "Pedidos por entregar" cuenta borradores con su monto; "por cobrar de pedidos" es solo la deuda fiada con fecha_entrega. No son la misma métrica.
---

# Pedidos por entregar no son pedidos por cobrar

## Contexto

El Home mostraba “4 pedidos pendientes” como un conteo. El dueño preguntó si
eran pedidos no entregados y pidió cambiarlo por “pedidos por cobrar”, que le
parecía más útil.

En el modelo hay dos cosas distintas:

- Un **pedido** es una venta en `borrador`: tiene cliente, gramos, monto y una
  fecha de entrega prometida, pero no mueve stock ni plata. “Pendiente” significa
  no confirmado/entregado.
- Una **venta fiada** es una venta confirmada con forma de pago `fiado` y saldo
  pendiente. Ya movió stock y aparece en Cobrar. Si nació de un pedido, conserva
  su `fecha_entrega`.

Llamar “por cobrar” a todos los pedidos mezclaría un compromiso con una deuda.

## Decisión

- **Pedidos por entregar:** cuenta y suma los borradores
  (`pedidos_pendientes`, `pedidos_pendientes_clp`), e informa cuántos son para
  hoy (`pedidos_hoy`). No son deuda.
- **Por cobrar de pedidos:** es la parte de `v_por_cobrar` cuya venta tiene
  `fecha_entrega` (`por_cobrar_pedidos_clp`). Es deuda real y ya está incluida
  en el total de “Por cobrar”.
- El Home muestra “X pedidos por entregar · $Y” y, si hay deuda de pedidos, el
  “por cobrar” agrega “De pedidos $Z”.
- La billetera del Negocio muestra dos tarjetas: Por cobrar (con el desglose) y
  Pedidos por entregar (con monto y “para hoy”).

## Por qué

- El dueño necesita dos decisiones distintas: **qué tengo que entregar** y
  **qué plata me deben**. Mezclarlas da una falsa sensación de caja.
- Un borrador puede cancelarse sin mover nada; una venta fiada ya movió stock y
  es una deuda que se cobra o se anula con motivo.
- El desglose “de pedidos” da la información que el dueño pedía sin duplicar el
  total de deuda.

## Consecuencias

- `panel` y `billetera_resumen` devuelven `pedidos_pendientes_clp`,
  `pedidos_hoy` y `por_cobrar_pedidos_clp`.
- La alerta del Home ya no dice “pedidos pendientes”; dice “pedidos por
  entregar” con monto.
- Si un pedido se confirma como fiado, deja de ser “por entregar” y su saldo
  aparece en “por cobrar de pedidos”.
- Un pedido confirmado como efectivo/transferencia no queda en ninguna de las
  dos métricas de deuda.

## Descartado

- **Llamar “por cobrar” a todos los borradores:** no son deuda y confunden la
  caja.
- **Mostrar solo el conteo de pedidos:** no dice cuánto compromiso hay.
- **Sumar los pedidos al total de por cobrar:** duplicaría deuda cuando se
  confirmen como fiado.
