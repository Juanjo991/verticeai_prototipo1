---
id: 2026-11-23-home-negocio-navegacion
fecha: 2026-11-23
tipo: sesion
ambito: verticeai_prototipo1
tags: [pwa, navegacion, home, negocio, gastos, cobrar, migracion]
resumen: Vender solo en el Home, nav de cuatro destinos, Negocio como tablero y back office, Registrar eliminado, transporte del negocio y categoría libre para "Otro"; 247 pruebas, build, Chrome 390/320 y migración 9.
---

# 2026-11-23 — Home + Negocio, una acción por lugar

**Objetivo:** quitar la repetición de acciones, ordenar la navegación y hacer
útil la billetera del Negocio. Vender y Comprar conservan su lógica; lo que
cambia es dónde se abren y cómo vuelven.

**Hecho**

- **Navegación:** la nav inferior quedó en cuatro destinos: Inicio,
  Movimientos, Negocio y Ajustes. Se quitó el “+” y el botón “Billeteras”.
  `/billeteras/empresa` es la billetera del Negocio; `/cuentas` redirige a
  `/mover`.
- **Home:** Vender es la única entrada y ocupa el ancho completo. Debajo,
  Cobrar y Clientes. Los pedidos pendientes aparecen como alerta que lleva a
  Negocio. Se quitó Registrar. El encabezado “por cobrar / en inventario” es
  dato, no enlace.
- **Billetera Negocio:** back a Inicio; saldo; gráfico de ventas y ganancia de
  6 meses; “Este mes” con ventas, costo, gastos, ganancia, margen y comparación
  contra el mes anterior; “Movimiento de la billetera” con entró/salió/neto y la
  aclaración de que no es el saldo; Stock con días, costo, venta y mínimo; filas
  de Por cobrar y Pedidos; “Operar” con Comprar stock, Gasto, Ajuste y Mover
  plata; gastos del mes por categoría; movimientos recientes.
- **Registrar:** dejó de ser una pantalla. Su ruta redirige a Negocio y sus
  acciones viven en “Operar”. El archivo `Registrar.tsx` queda sin ruta.
- **Bolsillo y Ahorro:** back a Inicio. Bolsillo conserva Gasto o ingreso
  personal y Mover plata; Ahorro solo Mover plata.
- **Volver al origen:** `useVolver` y `BotonVolver` usan el estado `volver` y el
  historial. Vender desde Home vuelve a Inicio; Comprar/Gasto/Ajuste desde
  Negocio vuelven a Negocio; Cobrar desde Negocio vuelve a Negocio y desde Home
  a Inicio; Pedidos desde Negocio vuelve a Negocio; Mover vuelve a la billetera
  de origen.
- **“Empresa” → “Negocio”** en toda la interfaz y la API. El código interno
  `empresa` se conserva en la base, las vistas y las rutas. Se actualizaron
  `NOMBRES_CUENTA`, `datos_iniciales.sql`, `reportes.py` y las pruebas.
- **Gastos:** “Otro” muestra “Nombre de la categoría”, separado de la nota. Se
  guarda en `gastos.categoria_detalle` (migración 9). Se quitó Transporte de los
  gastos personales; la pantalla explica que combustible y transporte son del
  negocio. El detalle y el historial muestran el nombre libre.
- **Cobrar:** la lista se agrupa por cliente, con subtotal y sus ventas debajo.
  El formulario de cobro al tocar una venta no cambió. El encabezado muestra
  “X clientes · Y ventas”.

**Pruebas**

- **247 pruebas Python en verde** (235 base + configuración/precio/stock + 4
  nuevas de categoría libre, transporte, resumen del negocio y API de gasto).
- `npm run build` OK; `npm run lint` con **11 warnings**
  `react(set-state-in-effect)` ya existentes, sin errores.
- Chrome 390×844 y 320×568: Home, Negocio, Mover, Gasto, Cobrar y Vender sin
  desbordes; la nav deja espacio bajo el contenido; sin errores de consola.
- Flujos de vuelta probados: Negocio → Comprar → Negocio; Negocio → Cobrar →
  Negocio; Home → Cobrar → Inicio; Negocio → Pedidos → Negocio; Negocio →
  Mover → Negocio.
- Redirecciones probadas: `/registrar` → `/billeteras/empresa`; `/cuentas` →
  `/mover`.
- Gasto con categoría libre probado contra la API: `categoria='otro'`,
  `categoria_detalle='Pesas'`; el detalle devolvió “Pesas” y luego se anuló.

**Falló / se descartó**

- El `CHECK` de `gastos.categoria` impide guardar el nombre libre en la misma
  columna. Se resolvió con `categoria_detalle` y la migración 9, no con una
  reconstrucción de tabla.
- No se muestra merma ni ganancia en el Home; la ganancia vive en Negocio.
- El gráfico de entradas/salidas de Bolsillo/Ahorro se conserva. En Negocio se
  reemplazó por ventas + ganancia.
- La lista de Pedidos conserva su botón de volver a Pedidos; si se entra desde
  Negocio y se pasa por un formulario, el retorno a Negocio puede perderse. Es
  una deuda menor de la cadena de estados.
- `Registrar.tsx` queda sin ruta; no se borró el archivo.

**Decisiones**

- Ver `0023-una-accion-un-lugar.md`.
- Ver `0024-transporte-y-categoria-libre.md`.

**Nota de datos**

- Se aplicó la migración 9 a la base de prueba de la API
  (`~/.local/share/vertice/negocio.db`) y a la base del repo, con respaldo en
  `backups/negocio.db.antes-migracion-9`.
- Se creó un gasto de prueba de $1.000 con categoría “Pesas” (id 8) y se anuló
  con motivo “Gasto de prueba de categoría libre; no corresponde a un gasto
  real.” No quedó en los totales.
- No se crearon ventas, compras, clientes ni otros gastos.
- No se leyó `.env`, no se tocó el 443 y no se hizo commit ni push.
- La API se reinició por los cambios de backend.

**Siguiente**

- Ficha de cliente/CRM y filtros de Movimientos.
- Pruebas automatizadas del frontend.
- Caché de lectura en disco/offline.
- Revisar en el teléfono la densidad de la billetera Negocio y el gráfico.
- Si se quiere preservar el origen en toda la cadena de Pedidos, completar el
  estado `volver` en `PedidoForm` y `PedidoDetalle`.
