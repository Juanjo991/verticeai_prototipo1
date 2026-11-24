---
id: 2026-11-23-frontend-home-vender
fecha: 2026-11-23
tipo: sesion
ambito: verticeai_prototipo1
tags: [pwa, frontend, home, vender, ajustes, accesibilidad, service-worker]
resumen: Home sin el “Te deben” duplicado, Vender con monto formateado y guardia de doble envío, Ajustes como cáscara definitiva, copys consistentes y aviso de versión nueva; 235 pruebas, build, Lighthouse 100 y Chrome 390/320 verificados.
---

# 2026-11-23 — Mejora del frontend: Home, Vender y Ajustes

**Objetivo:** cerrar los detalles visuales y de interacción que quedaron del
bloque anterior, sin tocar el modelo de datos ni la estructura que ya funciona:
Home sin repeticiones, Vender probado de punta a punta, Ajustes decidido como
cáscara definitiva, copys y botones consistentes, accesibilidad y actualización
del service worker.

**Hecho**

- **Home.** Se quitó la fila “Te deben”, que repetía el “por cobrar” del
  encabezado y apuntaba al mismo `/cobrar`. El encabezado ahora usa dos enlaces
  que envuelven como unidades completas, sin el punto medio colgando a 320 px.
  “Vender” quedó centrado y sin flecha; “Pedidos (4)” tiene `aria-label` con
  “4 pendientes”. El estado vacío de “Lo último” invita a registrar la primera
  venta. Probado en 390×844 y 320×568: `scrollWidth` igual a `clientWidth`, sin
  desbordes, y la nav deja 16 px libres bajo el pie.
- **Vender.** El monto se escribe en formato CLP (`600.000`) usando
  `soloDigitos`/`formatearMiles`; los campos de gramos y monto usan teclado
  numérico con `type="text"` e `inputMode="numeric"`. El error de validación
  vive junto al botón de guardar y enfoca el campo que falla; se limpia al
  corregir. La `Idempotency-Key` y la guardia de envío pasaron a refs: dos
  toques seguidos crean una sola venta. El cálculo descarta respuestas viejas.
  “Otra venta” es verde, reinicia el formulario y enfoca los gramos. El pie
  muestra “Efectivo” en vez del enum `efectivo`.
- **Ajustes.** Se quitó la lista “Próximamente” y la nota “para otra sesión”.
  Quedó Inventario / El negocio (Apertura) / Sesión (cerrar sesión). Ver
  ADR-0021.
- **Consistencia.** “Billeteras” como título y “La plata” como etiqueta; la
  página de billetera ya no repite el nombre dos veces; el detalle traduce
  `efectivo`/`confirmada`/`anulada` y los nombres de cuenta; los títulos de
  etiqueta perdieron el punto final (Clientes, Movimientos, Pedidos abiertos,
  Gasto de la empresa, Ajuste de stock, Tu bolsillo). El tabaco quedó para
  fiado y compras de stock; “Otro ajuste”, “Otro” personal y “Ver pedido”
  pasaron a botón primario.
- **Accesibilidad y rendimiento.** Foco visible también en `textarea`;
  placeholder con opacidad plena; `prefers-reduced-motion` cubre pestañas y el
  desplazamiento suave del detalle de pago; la etiqueta de la pestaña Bolsillo
  pasó de 4,36:1 a papel pleno. Lighthouse móvil: Accesibilidad 100, Buenas
  prácticas 100, SEO 100. El JS inicial queda en 105,9 KB gzip y el CSS en
  5,8 KB, dentro del presupuesto de 120 KB.
- **Service worker.** `registerType` pasó de `autoUpdate` a `prompt` con
  `useRegisterSW`: cuando hay una versión nueva aparece un aviso compacto
  (“Versión nueva”, Recargar, Después) y la app no recarga sola ni pierde un
  formulario. Verificado con un service worker en `waiting`: el aviso aparece,
  “Recargar” activa la versión nueva y el aviso desaparece.

**Pruebas**

- 235 pruebas Python en verde (`Ran 235 tests ... OK`).
- `npm run build` OK; `npm run lint` con 11 warnings
  `react(set-state-in-effect)` ya existentes, sin errores.
- Lighthouse móvil (snapshot): Accesibilidad 100, Buenas prácticas 100, SEO 100;
  el único fallo es `llms.txt`, que no aplica a esta app.
- Chrome 390×844 y 320×568: Home, Vender, Ajustes, Billeteras, Billetera
  Empresa, Movimientos, Clientes y Registrar sin desbordes horizontales ni
  errores de consola. Actualización del service worker probada en vivo.
- Scanner `avoid-ai-design`: 0 hallazgos P0/P1/P2 en 38 archivos.

**Falló / se descartó**

- Al probar el teclado se creó sin querer una venta de 1 g por $600.000
  (id 45, Anónimo, efectivo): quedó anulada con el motivo “Venta de prueba del
  flujo de Vender (PWA): se usó para verificar teclado y formato de monto; no
  corresponde a una venta real.”
- La venta intencional de prueba (id 46, 1 g, cliente Prueba, fiado, $2.000,
  fecha del negocio) quedó anulada con el motivo “Venta de prueba del flujo de
  Vender (PWA): 1 g fiado a Prueba.” Después de las dos anulaciones el stock
  volvió a 2.120 g, la deuda a $2.965.667 y los saldos a la línea base.
- El campo de fecha nativo muestra `11/23/2026` en un Chrome con locale
  inglés; en un teléfono es-CL se verá `23/11/2026`. No se reemplazó el input
  nativo.
- No se movió Clientes a Ajustes ni se agregó una hoja de ruta.
- No se hizo code splitting: el bundle ya está bajo el presupuesto y el
  beneficio no justificaba tocar el enrutado.
- Las dos ventas de prueba anuladas siguen apareciendo en “Lo último” con la
  marca “anulado”; es el rastro de auditoría y se conserva.

**Decisiones**

- Ver `0021-ajustes-cascara-definitiva.md`.

**Nota de datos**

- Base de prueba en `~/.local/share/vertice/negocio.db`. No se usaron datos
  reales ni se creó una base de producción.
- Únicas escrituras: ventas 45 y 46, ambas anuladas con motivo. No se crearon
  clientes, compras ni gastos.
- No se leyó `.env`, no se tocó el 443 y no se hizo commit ni push.

**Siguiente**

- Ficha de cliente/CRM y filtros de Movimientos por cuenta.
- Pruebas automatizadas del frontend.
- Caché de lectura en disco/offline.
- Si se retoma un ajuste tentativo (tema, respaldo, notificaciones), decidirlo
  antes de mostrarlo en Ajustes.
- Probar en el teléfono real con la clave temporal y luego cambiarla.
