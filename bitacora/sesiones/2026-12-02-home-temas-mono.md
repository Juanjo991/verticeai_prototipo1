---
id: 2026-12-02
fecha: 2026-12-02
tipo: sesion
ambito: verticeai_prototipo1
tags: [frontend, diseno, home, temas, navegacion]
resumen: Primer bloque del rediseño: Home como centro de mando (Vender fijo en tinta), nav Inicio/Negocio/Bolsillo/Ajustes y tercer tema blanco y negro. Verificado en navegador a 390x844.
---

# 2026-12-02 — Home centro de mando y tema blanco y negro

**Objetivo:** bajar a código la primera parte de la propuesta de diseño: cimientos
(tokens y tres temas), Home con la acción principal visible y navegación por
áreas (Inicio, Negocio, Bolsillo, Ajustes).

## Hecho

- **Contrato v1.1 (alias):** `--primary`, `--on-primary`, `--rule`,
  `--rule-strong`, `--control`, `--raised`, `--sunken`, `--debt`, `--warn`,
  `--accent`. `--signal` ahora apunta a `--ink`: **Vender dejó de ser verde**.
- **Tema `mono` (blanco y negro):** papel `#fafaf8`, tinta `#0a0a0a`, reglas
  negras, marcas de cartera por relleno/doble/punteado y botones invertidos. Es
  un tema propio, no el claro desaturado.
- **Tema claro/oscuro:** se mantienen; `theme-color` ahora coincide con el fondo
  real en los tres temas (`#efece3`, `#1a1612`, `#fafaf8`), incluido el script
  inline de `index.html` y el manifest.
- **Home nuevo:** total de las tres carteras en `.cifra` (44 px), carteras en
  filas con monto completo (sin `clpCorto`), tira “Hoy” (Vendido/Cobrado/Gramos),
  filas de pendientes (Te deben, Pedidos, Stock, Clientes), “Ver movimientos” y
  **Vender fijo sobre la nav**. Se eliminaron el saludo, el Resumen 2×2, los
  botones sueltos Cobrar/Clientes y el Vender al final.
- **Nav inferior:** Inicio · Negocio (`/billeteras/empresa`) · Bolsillo
  (`/billeteras/bolsillo`) · Ajustes. Movimientos se abre desde el Home.
- **Ajustes:** el selector de apariencia tiene tres opciones (Claro, Oscuro,
  Blanco y negro) y el texto de inventario ya no dice “en el Home”.
- **Verificación en navegador real (390×844):**
  - Vender visible sin scroll: barra 704–773, nav 773–844, sin solape.
  - Monto `-$1.284.500` en 44 px no desborda (320/320); montos de cartera
    `$1.284.500` en 104/104.
  - `mono`: fondo `rgb(250,250,248)`, tinta `rgb(10,10,10)`, borde superior del
    total 2 px negro, botón Vender negro con texto papel.
  - Las tres marcas de cartera se distinguen sin color: rellena, doble, punteada.
  - Los tres temas conmutan y actualizan `theme-color`.
- **Pruebas:** 273 backend en verde; `npm run build` OK; oxlint en 28 warnings
  (ninguno nuevo).

## Falló / se descartó

- **Barra fija dentro de `.aparece`:** la animación deja un `transform` aplicado
  y eso convierte al contenedor en el bloque de referencia de `position: fixed`;
  la barra terminaba a media pantalla. Se movió como hermana de `.aparece`.
- **Service worker en la verificación:** servía el bundle anterior; hubo que
  recargar con `ignoreCache` para ver el cambio.
- **Framer Motion / View Transitions / cambio de tipografía:** no se agregaron
  todavía. Primero se estabiliza la estructura y los temas.

## Aprendido

- Un `transform` (incluido el de una animación con `fill-mode: both`) crea un
  bloque contenedor para `position: fixed`. Cualquier barra fija debe vivir
  fuera de un ancestro animado.
- `--signal` era el token de “acción” y de “positivo” a la vez; llevarlo a tinta
  elimina el verde de toda la app sin tocar cada pantalla.
- Para el tema B/N, la diferencia de carteras no puede depender del color: la
  marca (rellena/doble/punteada) y el tipo de regla son el diferenciador.

## Decisiones

- [decisión] **Vender = tinta sólida**; el verde desaparece. Solo deuda/pérdida
  conserva rojo (y en mono se marca con signo/regla).
- [decisión] **Tercer tema `mono`** (blanco y negro) como tema canónico.
- [decisión] **Nav Inicio · Negocio · Bolsillo · Ajustes**; Movimientos es una
  vista transversal, no un tab.
- [abierto] Tipografía (Schibsted Grotesk) y Etapa 2 de tamaño de datos.
- [abierto] Bolsillo como app de gastos y Negocio como CRM.
- [abierto] Sistema de movimiento completo (View Transitions, sheets `<dialog>`).

## Siguiente

- Revisar el Home en el teléfono real, al sol, con datos reales.
- Seguir con Bolsillo (gastos personales y categorías) y Negocio (CRM).
- Tipografía y microinteracciones después de validar la estructura.

## Commits

- `5795274` — Home centro de mando y tema blanco y negro.
- `bf7bda9` — documentación del Home y los temas.
