---
id: 2026-11-23-negocio-cobrar-tema
fecha: 2026-11-23
tipo: sesion
ambito: verticeai_prototipo1
tags: [pwa, negocio, cobrar, tema, colores, pedidos]
resumen: Pedidos por entregar con monto, Cobrar en tarjetas expandibles, Negocio reordenado con métricas en tarjetas y gráfico ventas/gramos, y tema claro/oscuro elegible en Ajustes.
---

# 2026-11-23 — Negocio, Cobrar y tema claro/oscuro

**Objetivo:** mejorar la billetera del Negocio, dejar Cobrar como una lista
usable y resolver el color con dos modos. Se mantiene la nav de cuatro destinos
y la regla de una acción por lugar.

**Investigación**

- Se lanzó un subagente de solo lectura para revisar el código, referencias de
  POS/finanzas informales y proponer color + flujo. Entregó dos paletas
  (“Papel de libro” y “Mostrador de noche”), diagnóstico de jerarquía y
  recomendaciones de interacción. No tocó archivos.
- Se aplicó lo estructural: superficies sólidas, borde de control 3:1,
  billeteras como pestañas de papel, un solo verde de acción, tema oscuro con
  verde subido y primarios que no se vuelven crema.
- No se aplicó todavía: hoja inferior de cobro, sello de recibo, barras de
  acción pegajosas, ocultar el calendario cuando es “Hoy”, unificar inputs
  numéricos. Quedan como siguiente iteración.

**Hecho**

- **Pedidos:** el Home muestra “X pedidos por entregar · $Y” y “N para hoy”;
  si hay deuda de pedidos, el “por cobrar” agrega “De pedidos $Z”. Backend:
  `pedidos_pendientes_clp`, `pedidos_hoy` y `por_cobrar_pedidos_clp` en `panel`
  y en la billetera. Ver ADR-0026.
- **Cobrar:** la lista pasó a tarjetas por cliente que se expanden al tocarlas.
  El encabezado dice “X clientes · Y ventas fiadas” y “Ventas fiadas que todavía
  no se pagan”. Cada venta tiene un botón “Cobrar” de 48 px; el formulario de
  pago es el mismo de antes. A 320 se reordenó en dos líneas para que no se
  apriete.
- **Negocio:** orden nuevo: saldo/“Caja del negocio” → gráfico → **Operar** →
  “Este mes” en cuatro tarjetas (Ventas, Ganancia, Gastos, Margen) → flujo en
  tres columnas → stock en tarjeta con medidor y mínimo → tarjetas de Por
  cobrar y Pedidos → gastos por categoría → cuatro movimientos.
- **Gráfico:** ventas en barras (tabaco) y gramos vendidos en línea (verde), no
  el apilado costo/gasto/ganancia. El apilado se descartó porque en este negocio
  el costo es menos del 1% y la barra se veía toda verde; no comunicaba nada.
  Incluye leyenda, mes actual destacado, tooltips y una línea base.
- **Medidor de stock:** escala 0–2× el mínimo con una marca vertical en el
  mínimo; ya no marca 100% apenas se supera. Si no hay mínimo, muestra gramos y
  días.
- **Deltas:** “▲/▼ X%” además del color, para no depender solo del verde/óxido.
- **Tema:** selector Claro/Oscuro en Ajustes (primero en la página), preferencia
  local, por defecto sigue al sistema. Script inline antes del CSS para evitar
  el destello; `meta theme-color` cambia con el tema. Ver ADR-0025.
- **Paletas:** claro `#E8EBE3` de fondo, superficie `#F2F4EE`, Vender
  `#1E4D3A`; oscuro `#141A17`, superficie `#1D2521`, Vender `#2E6F54` con borde
  `#3F8666` y verde de texto `#8CC7A6`.
- **Billeteras:** pestañas de papel con borde de control y regla de 3 px del
  acento; Negocio tinta, Bolsillo tabaco, Ahorro sello. Ya no son tres bloques
  de color que compiten con Vender.

**Pruebas**

- **247 pruebas Python en verde** (las nuevas aserciones de pedidos y resumen
  del negocio incluidas).
- `npm run build` OK; `npm run lint` con **11 warnings**
  `react(set-state-in-effect)` ya existentes, sin errores.
- Lighthouse móvil: **Accesibilidad 100** en claro (Home) y en oscuro
  (Negocio).
- Chrome 390×844 y 320×568: Home, Negocio, Cobrar y Ajustes sin desbordes; sin
  errores de consola.
- Flujos: Cobrar expande cliente, muestra ventas y abre el pago; el tema cambia
  al instante, persiste al recargar y no hay destello; “Registrar” y “Cuentas”
  siguen redirigiendo.
- La sesión del Chrome headless se perdió al reiniciarse. Para verificar la UI
  se levantó una **API temporal en 127.0.0.1:8001** con una copia de la base de
  prueba y una clave de prueba; no se usó la clave real ni se tocó el servicio.
  La API temporal se apagó al terminar.

**Falló / se descartó**

- El gráfico apilado costo/gasto/ganancia no sirve con este negocio: el costo es
  mínimo y la barra queda casi toda verde. Se cambió a ventas + gramos.
- La hoja inferior de cobro y el sello de recibo del informe quedan para otra
  sesión; el pago actual funciona y el dueño lo aprobó.
- A 320 la tarjeta de Cobrar necesitó una segunda pasada: ahora el nombre y el
  total van arriba, “Ver ventas/Ocultar” abajo, y cada venta tiene fecha arriba
  y monto + Cobrar abajo.
- No se eliminó el botón “Inicio” de los destinos de la nav, como sugería el
  informe: se mantiene la regla de volver al Home desde la billetera.

**Decisiones**

- Ver `0025-dos-modos-de-color.md`.
- Ver `0026-pedidos-por-entregar.md`.

**Nota de datos**

- No se escribió en la base real. La API temporal usó una copia en
  `/tmp/vertice-ui`, ya eliminada.
- No se crearon ventas, compras, gastos ni clientes. No se leyó `.env`.
- El servicio real se reinició para servir los campos nuevos; sigue en
  127.0.0.1:8000. No se tocó el 443 ni se hizo commit/push.

**Siguiente**

- Hoja inferior para cobrar y sello de recibo.
- Barra de acción pegajosa en Vender/Comprar/Gasto/Ajuste/Personal/Mover.
- `SelectorFecha`: mostrar el calendario solo con “Otro”.
- Unificar inputs numéricos con `soloDigitos` + `formatearMiles`.
- Probar la paleta en el teléfono real y ajustar tokens según uso.
