---
id: 2026-11-23-home-resumen-clientes-personal
fecha: 2026-11-23
tipo: sesion
ambito: verticeai_prototipo1
tags: [pwa, home, negocio, clientes, personal, mover, migracion]
resumen: Total disponible, resumen 2x2, Negocio sin comparaciones y con ventas por mes, ficha de cliente, categoría libre personal y selección visible al mover plata; 251 pruebas y Chrome 390/320.
---

# 2026-11-23 — Resumen del Home, ficha de cliente y Bolsillo

**Objetivo:** cerrar los detalles del Home, ordenar “Este mes” en Negocio,
convertir Clientes en una ficha útil, corregir el bug de “Otro” en el Bolsillo y
hacer visible la opción elegida al mover plata.

**Hecho**

- **Home:** “Plata disponible” → **“Total disponible”**. El Resumen pasó a una
  grilla 2×2: Por cobrar (clientes y de pedidos), Pedidos por entregar (monto y
  para hoy), Stock (gramos/días o bajo mínimo) y Consumo propio. La alerta de
  pedidos salió de afuera del resumen. El encabezado “por cobrar / en
  inventario” se mantiene como titular.
- **Negocio:** se quitó la comparación “vs mes anterior” y los porcentajes de
  las tarjetas. El gráfico de ventas y gramos ahora muestra el monto de cada mes
  y un resumen del mes actual con ventas, ganancia y gramos. “Este mes” quedó:
  Ventas brutas + cantidad; Ganancia después de costo y gastos; Gastos y compras
  con desglose; Margen. La ganancia sigue siendo ventas − costo de lo vendido −
  gastos; la compra de stock es salida de caja/inventario y no se resta dos
  veces.
- **Mover plata:** “Retirar a mi bolsillo” → **“Retirar ganancia”**. La opción
  elegida se marca con borde verde, tinte y check, además de `aria-pressed`.
- **Clientes:** búsqueda en vivo con debounce de 150 ms, sin botón. Cada cliente
  es una tarjeta apretable con compras, última compra, deuda y ticket promedio.
  Nueva ficha `/clientes/:id` con compras, ticket, deuda, última compra, días sin
  comprar, historial de ventas/pedidos y acciones **Cobrar** (filtra ese cliente)
  y **Vender** (precarga el cliente).
- **Backend de clientes:** `GET /clientes/{id}` ahora incluye `historial`;
  `GET /deudas` acepta `persona_id`; el total de la lista filtrada se calcula
  sobre el filtro.
- **Bolsillo:** botones separados **Gasto** e **Ingreso** (abren Personal con el
  tipo elegido). “Otro” pide nombre de categoría y se guarda en
  `categoria_detalle`; el historial y la composición lo muestran. Nuevo donut
  de composición del mes con selector Gastos/Ingresos. Los movimientos bajan a
  cuatro.
- **Migración 10:** agrega `categoria_detalle` a `gastos_personales` e
  `ingresos`. Aplicada a la base de la API y a la del repo, con respaldos.
- **Corrección del bug:** el campo “Nombre de la categoría” aparece tanto en
  gasto personal como en ingreso cuando se elige “Otro”.

**Pruebas**

- **251 pruebas Python en verde** (nuevas de categoría libre personal,
  composición, historial de cliente, deudas filtradas y API).
- `npm run build` OK; `npm run lint` con **11 warnings**
  `react(set-state-in-effect)` ya existentes, sin errores.
- Lighthouse móvil en Home: **Accesibilidad 100**, Buenas prácticas 100, SEO 100.
- Chrome 390×844 y 320×568: Home, Negocio, Clientes, ficha, Personal y Mover sin
  desbordes ni errores de consola.
- Probado: búsqueda en vivo filtra a un cliente; ficha con historial; Cobrar
  filtrado vuelve al cliente; Vender abre con el cliente precargado; “Otro”
  muestra el campo; Ingreso abre en Ingreso; Mover marca la selección.
- La sesión de Chrome se perdió al reiniciarse el headless. Se verificó con una
  **API temporal en 127.0.0.1:8001** sobre una copia de la base de prueba y una
  clave de prueba; no se usó la clave real. La API temporal se apagó y la copia
  se eliminó.

**Falló / se descartó**

- No se implementó todavía la hoja inferior de cobro, el sello de recibo, las
  barras de acción pegajosas, el calendario solo con “Otro” ni la unificación de
  inputs numéricos.
- El gráfico de Negocio no usa columnas apiladas de costo/gasto/ganancia: con
  el costo actual (<1%) la barra se veía toda verde. Se usan ventas en barras y
  gramos en línea, con el monto de cada mes.
- No se cambió la definición de ganancia: la compra de stock no se resta dos
  veces.

**Decisiones**

- Ver `0027-categoria-libre-personal.md`.
- Las definiciones de pedidos y ganancia ya estaban en `0026` y en las reglas de
  datos.

**Nota de datos**

- Se aplicó la migración 10 a `~/.local/share/vertice/negocio.db` y a la base
  del repo, con respaldos `negocio.db.antes-migracion-10`.
- No se escribió en la base real. La API temporal usó una copia en
  `/tmp/vertice-ui`, ya eliminada.
- No se crearon ventas, compras, gastos ni clientes nuevos.
- No se leyó `.env`, no se tocó el 443 y no se hizo commit ni push.
- La API real se reinició para servir los campos nuevos.

**Siguiente**

- Hoja inferior de cobro y sello de recibo.
- Barra de acción pegajosa en formularios.
- `SelectorFecha`: calendario solo con “Otro”.
- Unificar inputs numéricos con `soloDigitos` + `formatearMiles`.
- Probar los cambios en el teléfono real y seguir ajustando el modo claro.
