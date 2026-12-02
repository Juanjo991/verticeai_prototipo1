---
id: 0028
fecha: 2026-12-02
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [navegacion, home, negocio, bolsillo, crm, pwa]
resumen: La nav queda Inicio · Negocio · Bolsillo · Ajustes; Movimientos pasa a vista transversal. Negocio es un CRM dedicado, Bolsillo una app de gastos personales y Vender sigue solo en el Home.
---

# Tres áreas: Home, Negocio y Bolsillo

## Contexto

El ADR-0023 dejó la nav en Inicio · Movimientos · Negocio · Ajustes y una sola
billetera para las tres cuentas. La auditoría de UX encontró que “Negocio”
abría Stock, que el Bolsillo no tenía entrada en la nav y que el Home enterraba
Vender. El dueño describió su modelo mental: el Home es la vista general de la
persona, el Negocio es un CRM y el Bolsillo es su app de gastos personales.

## Decisión

- **Nav inferior:** Inicio · Negocio · Bolsillo · Ajustes. Movimientos deja de
  ser un tab y se abre desde el Home y desde cada cartera.
- **Home:** “Total en tus carteras”, carteras en filas con su marca, tira “Hoy”,
  pendientes (Te deben, Pedidos, Stock, Clientes) y **Vender fijo sobre la nav**.
  Vender es la única entrada a la venta.
- **Negocio (`/billeteras/empresa`):** CRM y tablero. Caja, Operar (Comprar,
  Gasto, Ajuste, Pedidos), Te deben, Pedidos por entregar, Clientes, Este mes,
  flujo, stock e historial. No repite Vender.
- **Bolsillo (`/billeteras/bolsillo`):** app de gastos personales. Registrar
  gasto, Ingreso, reparto por categoría y movimientos. Sin pestañas anidadas.
- **Ahorro (`/billeteras/ahorro`):** billetera con mover plata e historial.
- **Clientes:** se abre desde el Home y desde Negocio.
- **Registrar:** sigue sin ser pantalla; `/registrar` redirige a Negocio.

## Por qué

- Cada superficie tiene un trabajo exclusivo: Home para el día a día, Negocio
  para el back office y el CRM, Bolsillo para la plata personal, Ajustes para
  la configuración.
- Vender sigue en un solo lugar y con la máxima jerarquía visual.
- El dueño piensa su negocio en tres áreas; la nav ahora refleja ese modelo y
  deja de esconder el Bolsillo.

## Consecuencias

- `Billetera.tsx` queda solo para Ahorro; `Negocio.tsx` y `Bolsillo.tsx` son
  pantallas dedicadas.
- Movimientos pierde el tab pero gana un enlace desde el Home y desde cada
  cartera.
- El ADR-0023 queda reemplazado en la navegación y en el reparto de áreas; se
  mantiene su regla de “una acción, un lugar”.

## Descartado

- Mantener Movimientos como tab: ocupaba un destino sin ser una tarea diaria.
- Una sola billetera para las tres cuentas: mezclaba CRM, gastos personales y
  ahorro en la misma pantalla.
- Repetir Vender dentro de Negocio: diluye la acción principal.
