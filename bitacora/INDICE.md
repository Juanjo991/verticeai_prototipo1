# Bitácora — verticeai_prototipo1

Decisiones y sesiones de esta versión. La bitácora transversal está en
`~/developer/bitacora/`.

## Decisiones

| # | Fecha | Título | Estado |
|---|---|---|---|
| [0001](decisiones/0001-base-nueva.md) | 2026-11-18 | Base nueva, no poda del esquema heredado | aceptada |
| [0002](decisiones/0002-venta-gramos-monto.md) | 2026-11-18 | La venta es gramos y monto, sin ítems | aceptada |
| [0003](decisiones/0003-nucleo-unica-puerta.md) | 2026-11-18 | El núcleo es la única puerta a la base | aceptada |
| [0004](decisiones/0004-venta-con-estado.md) | 2026-11-19 | La venta tiene estado: borrador, confirmada, anulada | aceptada |
| [0005](decisiones/0005-reparto-derivado.md) | 2026-11-19 | Reparto sin porcentajes fijos; reinversión derivada | aceptada |
| [0006](decisiones/0006-fechas-venta-entrega.md) | 2026-11-19 | La fecha de venta y la de entrega son distintas | aceptada |
| [0007](decisiones/0007-anulaciones.md) | 2026-11-19 | Todo movimiento de plata se anula, no se borra | aceptada |
| [0008](decisiones/0008-merma-en-ganancia.md) | 2026-11-19 | La merma es una pérdida y entra en la ganancia | aceptada |
| [0009](decisiones/0009-tabaco.md) | 2026-11-19 | Corrección: el producto es tabaco | aceptada |
| [0010](decisiones/0010-consumo-personal.md) | 2026-11-19 | El consumo personal no resta ganancia (reemplaza 0008) | aceptada |
| [0011](decisiones/0011-edicion-hibrida.md) | 2026-11-19 | En Telegram, botones editan y texto manda un panel nuevo | aceptada |
| [0012](decisiones/0012-base-impone-anulacion.md) | 2026-11-20 | La base impone que los movimientos solo nazcan o se anulen | aceptada |
| [0013](decisiones/0013-tres-cuentas.md) | 2026-11-20 | Tres cuentas y transferencias explícitas | parcialmente reemplazada por 0016 |
| [0014](decisiones/0014-api-fastapi.md) | 2026-11-21 | FastAPI como fachada de la PWA | aceptada |
| [0015](decisiones/0015-pwa.md) | 2026-11-21 | La PWA es la cara de Vértice | aceptada |
| [0016](decisiones/0016-apertura-simple.md) | 2026-11-22 | Apertura simple desde la PWA, sin capital ni cuadre | aceptada; ajustada por 0018 |
| [0017](decisiones/0017-saldos-negativos-con-advertencia.md) | 2026-11-22 | Saldos negativos con advertencia | aceptada |
| [0018](decisiones/0018-venta-exige-apertura.md) | 2026-11-22 | Vender exige el par stock/costo; `0 g + $0` es válido | aceptada |

## Sesiones

| Fecha | Título |
|---|---|
| [2026-11-18](sesiones/2026-11-18-modelo-minimo.md) | Modelo mínimo: primera definición |
| [2026-11-18](sesiones/2026-11-18-costos-finanzas.md) | Costos, ingresos y reparto |
| [2026-11-19](sesiones/2026-11-19-esquema-v1.md) | Esquema, núcleo y limpieza |
| [2026-11-19](sesiones/2026-11-19-auditoria.md) | Auditoría y correcciones de fondo |
| [2026-11-19](sesiones/2026-11-19-bot.md) | Menú, venta y consumo |
| [2026-11-19](sesiones/2026-11-19-bot-pedido-stock.md) | Pedido y comprar stock |
| [2026-11-19](sesiones/2026-11-19-bot-completo.md) | Bot completo |
| [2026-11-20](sesiones/2026-11-20-traspaso.md) | Traspaso para el siguiente chat |
| [2026-11-20](sesiones/2026-11-20-auditoria-y-correcciones.md) | Auditoría externa y correcciones A/B |
| [2026-11-20](sesiones/2026-11-20-fase0-guardias.md) | Fase 0: guardias para la web |
| [2026-11-20](sesiones/2026-11-20-ronda-c-cuentas.md) | Ronda C: cuentas y transferencias |
| [2026-11-21](sesiones/2026-11-21-api.md) | API FastAPI |
| [2026-11-21](sesiones/2026-11-21-pwa.md) | PWA |
| [2026-11-21](sesiones/2026-11-21-cierre.md) | Cierre de sesión: de Telegram a PWA |
| [2026-11-21](sesiones/2026-11-21-auditoria-pre-produccion.md) | Auditoría antes de probar con datos reales |
| [2026-11-22](sesiones/2026-11-22-p0-01-archivos-estaticos.md) | Cierre de P0-01: archivos estáticos desde `web/dist` |
| [2026-11-22](sesiones/2026-11-22-p0-02-hilos-sqlite.md) | Cierre de P0-02: SQLite entre hilos |
| [2026-11-22](sesiones/2026-11-22-p2-06-salud.md) | Cierre de P2-06: healthcheck real |
| [2026-11-22](sesiones/2026-11-22-p2-12-errores.md) | Cierre de P2-12: contrato de errores |
| [2026-11-22](sesiones/2026-11-22-p1-01-idempotencia-atomica.md) | Cierre de P1-01: idempotencia atómica y numeración |
| [2026-11-22](sesiones/2026-11-22-p1-03-p1-04-venta.md) | Cierre de P1-03/P1-04: stock posterior y “Otra venta” |
| [2026-11-22](sesiones/2026-11-22-p1-05-saldos-negativos.md) | Cierre de P1-05: saldos negativos con advertencia |
| [2026-11-22](sesiones/2026-11-22-p1-07-claves-pwa.md) | Cierre de P1-07: claves estables en la PWA |
| [2026-11-22](sesiones/2026-11-22-apertura-simple.md) | Apertura simple desde la PWA |
| [2026-11-22](sesiones/2026-11-22-cobrar-pwa.md) | Cobrar ventas fiadas desde la PWA |
| [2026-11-22](sesiones/2026-11-22-cierre-auditoria.md) | Cierre de auditoría y correcciones: estado y pendientes |
| [2026-11-22](sesiones/2026-11-22-revision-post-cierre.md) | Revisión después del cierre: hallazgos verificados y siguiente bloque |
| [2026-11-22](sesiones/2026-11-22-venta-exige-apertura.md) | Vender exige stock y costo; apertura congelada e idempotencia vencida |
| [2026-11-22](sesiones/2026-11-22-pantallas-operacion.md) | Pantallas de compras, gastos, ajustes, anulaciones y pedidos |
| [2026-11-22](sesiones/2026-11-22-cierre-errores.md) | Cierre de errores: timeout, reintento, clientes, pagos y cuadre |
| [2026-11-23](sesiones/2026-11-23-traspaso-despliegue.md) | Traspaso para auditar el VPS y desplegar en el puerto 8443 |
