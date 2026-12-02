---
id: 0023
fecha: 2026-11-23
tipo: decision
estado: reemplazada por 0028
ambito: verticeai_prototipo1
tags: [navegacion, informacion, home, negocio, registrar]
resumen: Vender vive solo en el Home; Negocio es el tablero y el back office; la nav queda en cuatro destinos y Registrar desaparece como pantalla separada.
---

# Una acción, un lugar: Home + Negocio

> Reemplazada por [0028](0028-tres-areas-home-negocio-bolsillo.md) en la
> navegación y en el reparto Home / Negocio / Bolsillo. Se mantiene la regla de
> “una acción, un lugar”.

## Contexto

Vender se podía abrir desde el Home, desde Registrar, desde la billetera del
Negocio y desde el botón “+” del centro. Comprar y Gasto se repetían entre
Registrar y la billetera. La nav “Billeteras” abría una página que repetía las
tres billeteras del Home. Los formularios volvían fijo al Home o a Registrar,
aunque se hubieran abierto desde una billetera.

El problema no era la cantidad de pantallas: era que ninguna tenía un trabajo
exclusivo. Cuando una acción aparece en cuatro menús, la app no tiene jerarquía.

## Decisión

- **Nav inferior:** Inicio · Movimientos · Negocio · Ajustes. No hay botón “+”.
- **Home:** Vender (única entrada), Cobrar, Clientes y alertas. Muestra las
  billeteras y el resumen. No tiene Registrar ni Pedidos.
- **Billetera Negocio:** tablero del mes + “Operar” con Comprar stock, Gasto,
  Ajuste y Mover plata. Las filas de Por cobrar y Pedidos son sus accesos.
  No repite Vender, Cobrar ni Clientes.
- **Bolsillo:** Gasto o ingreso personal y Mover plata.
- **Ahorro:** Mover plata.
- **Registrar:** deja de ser una pantalla. Su ruta redirige a Negocio y sus
  acciones viven en “Operar”.
- **`/cuentas`:** deja de ser el resumen de billeteras. Queda como `/mover`
  (solo la transferencia), y se llega desde cada billetera.
- **Volver:** cada formulario recibe el origen (`volver`) y su botón vuelve a
  ese lugar; si no hay origen, vuelve a Inicio. El botón de una billetera
  siempre dice Inicio.

## Por qué

- El Home queda para el día a día; la billetera Negocio para el análisis y las
  operaciones de back office; Movimientos para el historial; Ajustes para la
  configuración. Cada superficie tiene un trabajo.
- Vender es la acción central y vive en un solo lugar. Si se necesita desde
  otra pantalla, se vuelve al Home: es preferible un toque más a cuatro puertas
  distintas.
- La billetera deja de ser un segundo menú y se vuelve útil: muestra ventas,
  ganancia, flujo, stock, deudas, pedidos y gastos.
- El botón de volver respeta el contexto: Negocio → Operar → Gasto vuelve a
  Negocio, no al Home.

## Consecuencias

- `Registrar.tsx` queda sin ruta (la ruta redirige a Negocio). No se borra el
  archivo para no perder el diseño de las tarjetas, pero no se usa.
- La nav tiene cuatro destinos estables y desaparece el botón “+”.
- Los formularios de Vender, Comprar, Gasto, Ajuste, Cobrar, Pedidos y Mover
  usan el estado `volver`; un enlace directo cae en Inicio.
- La billetera Negocio gana una lectura de serie mensual, gastos por categoría,
  deudas y pedidos; no cambia el modelo de datos.

## Descartado

- **Mantener el “+” y Vender en el Home:** sigue habiendo dos puertas para la
  misma acción.
- **Mantener Registrar y la billetera con la misma grilla de acciones:** era la
  duplicación que se quería quitar.
- **Billetera solo de lectura con Registrar como único menú:** dejaba sin
  sentido el pedido de Pedidos y Comprar dentro del Negocio.
- **Cinco destinos con “Billeteras”:** repetía en la nav lo que ya está en el
  Home.
