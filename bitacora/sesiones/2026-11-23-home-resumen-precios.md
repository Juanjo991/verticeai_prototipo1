---
id: 2026-11-23-home-resumen-precios
fecha: 2026-11-23
tipo: sesion
ambito: verticeai_prototipo1
tags: [pwa, home, ajustes, precio, stock-minimo, configuracion]
resumen: Home sin historial con resumen de stock y consumo propio, Empresa en tinta, tuerca en Ajustes y precio/stock mínimo editables; 243 pruebas, build, Lighthouse 100 y Chrome 390/320 verificados.
---

# 2026-11-23 — Home con resumen y precios en Ajustes

**Objetivo:** aplicar la devolución sobre el Home y Ajustes: separar el color de
Empresa del botón Vender, sacar el historial del Home, mostrar stock y consumo
propio, cambiar el ícono de Ajustes por una tuerca y permitir editar el precio
de venta por gramo y el stock mínimo.

**Hecho**

- **Home.** Se fue “Lo último” y “Ver todo”. En su lugar quedó un bloque
  “Resumen” con dos filas: stock disponible (gramos y días estimados según los
  últimos 30 días) y consumo propio del mes (solo gramos, sin costo). Se quitó
  “Stock” del pie; quedan “Vendido hoy” y “Cobrado hoy”. Si el stock está en el
  mínimo o debajo, aparece una alerta con enlace a Comprar. No se muestra merma
  ni ganancia: la ganancia vive en la billetera.
- **Colores.** La pestaña Empresa pasó de verde a tinta; Vender sigue verde y
  queda como el único bloque verde de la acción. Bolsillo sigue tabaco y Ahorro
  azul sello.
- **Ajustes.** El ícono de la nav es una tuerca; el de sliders se conserva para
  Ajuste de stock. Se agregó la sección “Precios y stock” con dos campos:
  precio de venta por gramo (2.000 por defecto) y stock mínimo (0 = sin aviso).
  El campo de precio se escribe formateado (`2.000`) y el guardado usa
  `Idempotency-Key` y guardia contra doble toque.
- **Backend.** `nucleo.actualizar_config()` con lista blanca
  (`precio_referencia_gramo`, `stock_minimo_g`), `nucleo.consumo_propio()` y
  `nucleo.dias_stock()`. `GET /api/v1/config` y `PATCH /api/v1/config`; el panel
  devuelve `precio_referencia_gramo`, `stock_minimo_g`, `alerta_stock`,
  `consumo_propio_mes` y `dias_stock`. El precio nuevo no reescribe ventas.
- **Accesibilidad.** El alert de stock es un enlace completo, los campos tienen
  etiqueta y teclado numérico, y la tuerca mantiene el `aria-label` de la nav.

**Pruebas**

- **243 pruebas Python en verde** (235 anteriores + 8 de configuración,
  consumo propio, días de stock y API).
- `npm run build` OK; `npm run lint` con 11 warnings
  `react(set-state-in-effect)` ya existentes, sin errores.
- Lighthouse móvil en Ajustes: Accesibilidad 100, Buenas prácticas 100, SEO 100.
- Chrome 390×844 y 320×568: Home y Ajustes sin desbordes; la nav deja 17 px
  libres bajo el pie a 320. Sin errores de consola.
- Cambio de precio probado: 2.000 → 2.100; Vender sugirió 2.100 para 1 g;
  después se restauró a 2.000.
- Stock mínimo probado: 2.500 g con stock de 2.120 g; el Home mostró la alerta
  “Quedan 2.120 g. Tu mínimo es 2.500 g.”; después se restauró a 0 y la alerta
  desapareció.
- Scanner `avoid-ai-design`: 0 hallazgos P0/P1/P2.

**Falló / se descartó**

- No se muestran merma ni ganancia en el Home: la ganancia se ve en la
  billetera y la merma quedó fuera por decisión del dueño.
- No se agregaron nombre editable, meta de ahorro, notificaciones ni respaldo:
  quedan para otra sesión, como se acordó.
- No se agregó una categoría al ajuste: el consumo propio se calcula por el
  motivo normalizado (“Consumo personal” / “consumo personal”). Si se quiere
  robustez total, una migración futura puede agregar la categoría.
- A 320 px el botón “Registrar” perdió el “+” decorativo: el texto solo entra
  sin cortarse. No se perdió ninguna función.

**Decisiones**

- Ver `0022-precio-y-stock-minimo-editables.md`.

**Nota de datos**

- Base de prueba. Las únicas escrituras fueron de configuración: precio 2.100 y
  mínimo 2.500 durante la prueba, restaurados a 2.000 y 0 al terminar. No se
  crearon ventas, compras, gastos ni clientes.
- No se leyó `.env`, no se tocó el 443 y no se hizo commit ni push.
- La API se reinició con `systemctl --user restart vertice-api.service` porque
  se tocó el backend.

**Siguiente**

- Ficha de cliente/CRM y filtros de Movimientos por cuenta.
- Pruebas automatizadas del frontend.
- Caché de lectura en disco/offline.
- Si se retoma respaldo o metas de ahorro, decidirlo antes de mostrarlo en
  Ajustes.
