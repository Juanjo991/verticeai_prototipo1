---
id: 2026-12-02
fecha: 2026-12-02
tipo: sesion
ambito: verticeai_prototipo1
tags: [frontend, diseno, tipografia, movimiento, bolsillo, negocio, crm]
resumen: Rediseño completo de la PWA con el personaje “Libreta de mostrador”: Schibsted Grotesk, tres temas, Bolsillo y Negocio dedicados, modales con dialog y gráficos monocromáticos. Se corrigió /ventas/historial, que FastAPI capturaba como venta por id.
---

# 2026-12-02 — Rediseño completo: Libreta de mostrador

**Objetivo:** implementar la propuesta de diseño completa con un subagente en
modo build: tipografía, movimiento, Bolsillo, Negocio y limpieza, sin tocar
backend ni base.

## Hecho

- **Tipografía y movimiento (Contrato v1.2):** Schibsted Grotesk para la
  interfaz e IBM Plex Mono 400/500/600 para cifras. Escala 12/14/16/18/22/32/44;
  `.cifra` a 44 px y `letter-spacing` −0.01em. Duraciones 90/140/200/280/520 ms;
  solo `transform`/`opacity`; sin `transition: all` ni animación de ancho/alto;
  hovers solo con puntero; targets de 44 px.
- **Tres temas:** claro, oscuro y `mono`; `theme-color` y manifest sincronizados.
  El rojo queda para deuda, pérdida, atraso y anulación.
- **Componentes nuevos:** `Monto` (cifra con `$` pequeño), `Seccion` (regla
  doble), `Hoja` (`<dialog>` con Escape y foco atrapado), `Reparto` (tramas SVG
  en vez de donut).
- **Bolsillo (`/billeteras/bolsillo`):** app de gastos personales con mes,
  saldo, Registrar gasto / Ingreso, reparto por categoría y movimientos.
- **Negocio (`/billeteras/empresa`):** CRM y tablero: caja, Operar en 4 celdas,
  Te deben, Pedidos, Clientes, Este mes, flujo, stock e historial. Sin Vender.
- **Ahorro (`/billeteras/ahorro`):** billetera dedicada con mover plata e
  historial; `Billetera.tsx` ya no contiene las tres cuentas.
- **Modales:** gasto personal, ingreso y mover plata migrados a `<dialog>`.
- **Gráficos:** barras, negocio y stock monocromáticos; el reparto usa tramas.
- **Limpieza:** eliminados `FABVender`, `BilleteraTabs`, `GraficoDona`,
  `Registrar`, `Cuentas` y clases sin uso.
- **Bug corregido:** `/api/v1/ventas/historial` era capturado por
  `/ventas/{venta_id}` por el orden de las rutas; se movió la ruta literal y se
  agregó una prueba (`HistorialVentas`).

## Falló / se descartó

- **Categorías propias del Bolsillo:** requieren migración y backend. La UI
  queda con las categorías actuales + “Otro” con nombre libre; anotado.
- **Verificación del reparto con datos reales:** la base de prueba estaba vacía;
  se validó estructura, temas y montos, no cifras reales por categoría.
- **Stock histórico:** se adaptó a los tokens globales, pero no se rediseñó.
- **Service worker:** durante la verificación servía el bundle anterior; hubo
  que recargar con `ignoreCache` y activar la versión nueva.

## Aprendido

- En FastAPI/Starlette el orden de las rutas importa: una ruta literal debe ir
  antes que una paramétrica del mismo prefijo.
- `<dialog>` + `showModal` da Escape y foco atrapado sin dependencias; el foco
  vuelve al botón que lo abrió.
- El tema `mono` obliga a diferenciar con marcas y tramas, no con color. Eso
  ordena también los temas con color.
- `Monto` resuelve el `$` pequeño y evita desbordes midiendo dígitos.

## Decisiones

- Ver `0028-tres-areas-home-negocio-bolsillo.md` (nav y áreas).
- Ver `0029-tres-temas-vender-en-tinta.md` (temas y Vender).

## Verificación

- `npm run build` OK; `npm run lint` 28 warnings (sin nuevos).
- 274 pruebas backend OK (se agregó la del historial).
- Navegador 390×844 y 375×667: sin desborde horizontal, los tres temas
  conmutan, Vender visible y sin solape, `<dialog>` cierra con Escape y
  devuelve el foco, montos largos caben, sin errores de consola.
- Flujo real en la base de prueba: registrar un gasto personal actualizó saldo,
  reparto y movimientos.

## Siguiente

- Categorías propias del Bolsillo (migración + API + selector).
- Rediseñar Stock histórico y revisar los 60 `text-xs` restantes.
- Probar con datos reales en el teléfono, al sol.

## Commits

- `3c4317f` — corrige `/ventas/historial` y agrega prueba.
- `377f4b2` — rediseño frontend completo.
- `f9a6900` — documentación y ADR 0028/0029.
