---
id: 2026-11-23-home-billeteras
fecha: 2026-11-23
tipo: sesion
ambito: verticeai_prototipo1
tags: [pwa, home, billeteras, diseno, cache, gzip, ux, rendimiento]
resumen: Home con plata disponible y billeteras apretables, páginas de billetera con gráfico y acciones, gasto/ingreso personal, caché en memoria y gzip; 235 pruebas y build OK.
---

# 2026-11-23 — Home, billeteras y primera pasada de rendimiento

**Objetivo:** aplicar la auditoría de diseño/UX: que el Home sea el centro de
acciones, que las billeteras se puedan abrir, que Clientes muestre la última
compra y que la app se sienta más rápida, sin rehacer todo.

**Hecho**

- **Home nuevo:** “Plata disponible” = suma de las tres billeteras
  ($21.732.333). Debajo, en chico, “por cobrar” y “mercadería a costo”. Las
  billeteras son pestañas apretables con color propio y el neto del mes.
  Acciones: Vender (primaria), Registrar, Cobrar y Clientes. Las alertas
  (pedidos, deuda, apertura, cuentas negativas) son filas, no tarjetas.
- **Páginas de billetera** en `/billeteras/:cuenta`: saldo, serie de 6 meses,
  movimientos y acciones. Empresa agrega vendido/ganancia/caja del mes, stock a
  costo y a precio de referencia, y por cobrar. Bolsillo agrega gasto/ingreso
  personal y mover plata. Ahorro, mover plata.
- **Endpoint nuevo** `GET /api/v1/cuentas/{cuenta}/resumen?meses=6`, con saldo,
  serie de `v_flujo_cuenta_mensual`, movimientos recientes con detalle humano y,
  para Empresa, stock, por cobrar, ganancia y caja. `GET /panel` agrega
  `flujo_mes`.
- **Personal** en `/personal`: gasto o ingreso del bolsillo, categorías, monto,
  fecha y nota. Usa los endpoints existentes `/personal/gastos` e
  `/personal/ingresos`; se agregaron pruebas.
- **Rendimiento P0:** gzip en FastAPI (JS 366 KB → 104 KB), cache inmutable para
  `/assets/*` y `no-cache` para el shell; caché en memoria de 10 s para lecturas,
  invalidada en cada escritura; debounce de Vender/PedidoForm 250→80 ms, selector
  de clientes 300→120 ms (0 al abrir); esqueletos en Home/billetera.
- **UI:** Vender ya no tapa “Hoy/Ayer” con la barra fija; el pago es 2+1 en móvil
  y “Transferencia” ya no se corta; a 320 px no hay desborde; “Ver todo” es un
  link táctil; las filas de Billeteras tienen chevron; el detalle de una venta
  anulada muestra `Saldo: —` y refresca.
- **Clientes:** la lista muestra la última compra (el endpoint ya la traía).
- **Nav:** “Cuentas” pasa a “Billeteras”; el “+” sigue siendo Vender.
- **Visual:** dirección “Libro de mostrador” del informe: papel más limpio,
  verde dominante, tabaco para stock, azul sello para ahorro, pestañas con color,
  radios 12/14, una sola sombra, filas de libro y sellos de estado.

**Pruebas**

- 235 pruebas en verde; build OK; lint 0 errores y 11 warnings
  `react(set-state-in-effect)`.
- Endpoint de billetera probado en API: Empresa (serie 6, stock, venta a
  referencia, movimientos), Bolsillo sin bloque Empresa y 404 para cuenta
  inexistente.
- Gasto/ingreso personal probados por API y por la PWA.
- Navegación real en Chrome 390×844 y 320×568: Home, Empresa, Bolsillo, Ahorro,
  Personal, Vender, Billeteras, Clientes, Movimientos; sin errores de consola.
- Caché verificada: Empresa → Inicio sin requests de `/api` y sin “Cargando…”.
- Gzip verificado con `content-encoding: gzip`; assets con
  `Cache-Control: immutable`; `/` con `no-cache`.

**Decisiones**

- El número grande del Home es **plata disponible**, no patrimonio.
- La mercadería se muestra **a costo** en el Home y **a precio de referencia**
  en Empresa; no se mezcla con la caja.
- Se usa la dirección visual “Libro de mostrador” como hipótesis; el usuario
  ajustará textos y colores después de verla.

**Falló / se descartó**

- El primer intento de migración de costos históricos por lote no era viable;
  quedó el lote de saldo inicial (sesión anterior).
- La grilla de 3 pagos cortaba “Transferencia”; se cambió a 2+1.

**Siguiente**

- Ficha de cliente/CRM (historial de compras y pagos, acciones vender/cobrar/
  pedir) y filtros de Movimientos por cuenta.
- Revisar textos con el usuario; el diseño ya está en la app.
- Propósito de la nav inferior y el “+” (hoy duplica acciones del Home).
- Caché en disco/offline, code splitting y presupuesto de rendimiento.
- Probar en el teléfono con la clave temporal y luego cambiarla.

**Nota de datos**

- La base es de prueba. La prueba de la pantalla Personal dejó un gasto personal
  de $1.000 **anulado** con motivo “prueba de UI”; no es un dato real.
- No se usaron datos reales, no se creó la base de producción y no se hizo push.
- El servicio se reinició con el código nuevo; 8443 sigue publicado y el 443 de
  OpenCode intacto.
