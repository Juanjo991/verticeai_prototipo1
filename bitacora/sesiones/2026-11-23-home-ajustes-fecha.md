---
id: 2026-11-23-home-ajustes-fecha
fecha: 2026-11-23
tipo: sesion
ambito: verticeai_prototipo1
tags: [pwa, home, vender, ajustes, fecha, zona-horaria, copys]
resumen: Fecha del negocio en toda la PWA, Home con “por cobrar”/“en inventario”, Ajustes en la nav, chips de 1/2/5/10 g con “Última”, fiado avisado y botones por semántica; 235 pruebas, build y Chrome OK.
---

# 2026-11-23 — Fecha del negocio, Home y ajustes

**Objetivo:** cerrar el bloque de correcciones acordado después de la auditoría:
la fecha debe ser la del negocio, el Home debe explicar la plata y el inventario,
Vender debe partir de las cantidades usuales y Ajustes debe centralizar la app.

**Hecho**

- **Fecha del negocio:** `GET` y `POST /api/v1/sesion` devuelven `hoy`
  (`Nucleo.hoy()` con `config.zona_horaria`). `web/src/tiempo.ts` lo guarda en
  memoria; `SelectorFecha` reemplazó “Hoy/Ayer” por “Hoy/Otro” con calendario.
  `diasHasta` y `textoEntrega` ya no usan `new Date()`. Se fue `hoyLocal()`.
  Ver ADR-0020.
- **Home:** “Plata disponible” sigue siendo la suma de las tres billeteras.
  Debajo, en una línea, “por cobrar” y “en inventario” (a costo o a precio de
  venta según Ajustes). Las billeteras son tarjetas de color completo, sin el
  neto mensual; su detalle mensual vive en la página de cada billetera. Vender
  y Pedidos comparten fila; Registrar, Cobrar y Clientes quedan en la de tres.
  Se quitó “Salir” del Home.
- **Ajustes:** nueva página en la nav inferior, en el lugar de Clientes. Tiene
  inventario (a costo / a precio de venta, en `localStorage`), Apertura, cerrar
  sesión y la lista “Próximamente” con los ajustes tentativos. Clientes sigue
  desde el Home. `Cuentas` ya no tiene Apertura ni cerrar sesión.
- **Vender:** chips 1, 2, 5 y 10 g; “Última” solo si el dispositivo guardó una
  cantidad anterior y no es una de las usuales; “Otro” enfoca los gramos.
  Fiado con Anónimo muestra el aviso y lleva al buscador de cliente. Fecha por
  defecto la del negocio. Botón verde “Guardar venta” (tabaco para fiado) y
  “Stock actualizado”.
- **Comprar:** “Entró stock”, chips 100 g/500 g/1 kg, sin “Gramos enteros”,
  botón verde y copy de que sale de la caja de Empresa y no es gasto. Contexto
  “Empresa”.
- **Gasto:** “Gasto de la empresa”, botón óxido. **Ajuste:** “Salida de stock” y
  “Entrada de stock”, motivo “Otro” libre, botón verde. **Registrar:**
  “¿Qué quieres registrar?” y “Todo lo de la empresa, en un solo lugar.”
- **Movimientos:** el detalle de un ajuste traduce `faltante`/`sobrante` a
  “Salida de stock”/“Entrada de stock”; la unión de movimientos también.
- **Docs:** `AGENTS.md` (PWA, Ajustes, fecha, copys) y `README.md` (estado y
  ADR-0020) quedaron al día.

**Pruebas**

- `npm run build` OK; `npm run lint` 0 errores y 11 warnings
  `react(set-state-in-effect)` ya existentes.
- 235 pruebas en verde.
- `/api/v1/salud`, login y `/api/v1/panel` probados: `hoy: 2026-11-23`,
  `stock_venta_clp` 4.240.000 y `stock` 2.120 g.
- Chrome 390×844: Home, Vender (chips, Última, fiado anónimo, fecha),
  Ajustes (cambio de inventario y vuelta), Comprar, Gasto, Ajuste, Registrar,
  Billetera Empresa y detalle de ajuste. Sin errores de consola.
- El service worker servía el build anterior; se desregistró y se limpió la
  caché para verificar. En el teléfono puede pasar lo mismo tras un despliegue.

**Falló / se descartó**

- La fecha del teléfono (Europe/Berlin) no debe intervenir: se descartó
  `hoyLocal()` y cualquier `new Date()` para fechas del negocio.
- El chip “Última · 300 g” se cortaba o partía en dos líneas en 390 px; quedó
  “Última” y la cantidad se ve en el campo Gramos.
- El brillo de las tarjetas de billetera en las capturas fue un artefacto del
  compositor: el DOM tiene un solo monto por tarjeta.

**Decisiones**

- Ver `0020-fecha-del-negocio-en-la-pwa.md`.

**Siguiente**

- Ficha de cliente/CRM y filtros de Movimientos por cuenta.
- Ajustes tentativos: tema, respaldo, notificaciones, clientes/CRM y caché
  offline.
- Probar en el teléfono con la clave temporal y luego cambiarla.
- Revisar el “Te deben” del Home: ahora repite el “por cobrar” del encabezado.
- Pruebas automatizadas del frontend (hoy no hay).
- Caché en disco/offline y code splitting.

**Nota de datos**

- La base es de prueba; no se crearon ventas nuevas en este bloque.
- No se usaron datos reales, no se creó la base de producción y no se hizo push.
- El servicio se reinició; 8443 sigue publicado y el 443 de OpenCode intacto.

**Traspaso al próximo agente**

- Repo: `~/developer/agencia/verticeai/verticeai_prototipo1`; sesión abierta en
  la carpeta del producto.
- Leer primero: `AGENTS.md`, `README.md`, `bitacora/INDICE.md`, los ADR
  `0019-costo-por-lote-fifo.md` y `0020-fecha-del-negocio-en-la-pwa.md`, esta
  sesión y el informe `/tmp/vertice-audit/informe-diseno-ux.md` si sigue vivo.
- Estado: **235 pruebas verdes**, `npm run build` OK y `npm run lint` con
  11 warnings `react(set-state-in-effect)` ya existentes. Chrome 390×844 sin
  errores de consola.
- El trabajo de este bloque está **sin commit**. Antes de tocar nada, revisar
  `git status` y `git diff`; no commitear ni hacer push sin pedirlo.
- Datos: base de prueba en `~/.local/share/vertice/negocio.db`; el repo también
  tiene `negocio.db`. No leer `.env`, no crear base de producción, no tocar el
  443 de OpenCode ni usar Tailscale Funnel.
- Despliegue: `vertice-api.service` en `127.0.0.1:8000`; 8443 por Tailscale
  Serve. La ruta publicada es `https://vmi3740467.taila39a22.ts.net:8443`.
- El service worker puede servir el build anterior hasta la segunda recarga;
  desregistrarlo y limpiar `caches` al verificar cambios.
- Prioridad sugerida: cerrar los detalles visuales del Home (duplicado “Te
  deben”), revisar Ajustes como cáscara definitiva y probar Vender de punta a
  punta con una venta de prueba; después, ficha de cliente/CRM y pruebas del
  frontend.
