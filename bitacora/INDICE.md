# Bitácora — verticeai_prototipo1

Decisiones y sesiones de esta versión. La bitácora transversal está en
`~/developer/bitacora/`.

Mapa del código: `../MAPA.md`. Reglas: `../AGENTS.md`.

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
| [0019](decisiones/0019-costo-por-lote-fifo.md) | 2026-11-23 | Costo por lote FIFO; el promedio queda solo en pantalla | aceptada |
| [0020](decisiones/0020-fecha-del-negocio-en-la-pwa.md) | 2026-11-23 | La fecha de los formularios es la del negocio, no la del teléfono | aceptada |
| [0021](decisiones/0021-ajustes-cascara-definitiva.md) | 2026-11-23 | Ajustes es preferencias y sesión, no una hoja de ruta | aceptada |
| [0022](decisiones/0022-precio-y-stock-minimo-editables.md) | 2026-11-23 | Precio de venta y stock mínimo editables desde Ajustes | aceptada |
| [0023](decisiones/0023-una-accion-un-lugar.md) | 2026-11-23 | Una acción, un lugar: Home + Negocio | reemplazada por 0028 |
| [0024](decisiones/0024-transporte-y-categoria-libre.md) | 2026-11-23 | El transporte es del negocio y “Otro” tiene nombre | aceptada |
| [0025](decisiones/0025-dos-modos-de-color.md) | 2026-11-23 | Dos modos de color y billeteras de papel | reemplazada por 0029 |
| [0026](decisiones/0026-pedidos-por-entregar.md) | 2026-11-23 | Pedidos por entregar no son pedidos por cobrar | aceptada |
| [0027](decisiones/0027-categoria-libre-personal.md) | 2026-11-23 | “Otro” también tiene nombre en el Bolsillo | aceptada |
| [0028](decisiones/0028-tres-areas-home-negocio-bolsillo.md) | 2026-12-02 | Tres áreas: Home, Negocio y Bolsillo | aceptada |
| [0029](decisiones/0029-tres-temas-vender-en-tinta.md) | 2026-12-02 | Tres temas y Vender en tinta | reemplazada por 0032 |
| [0030](decisiones/0030-categorias-en-tabla.md) | 2026-12-03 | Categorías de gasto en tabla, con dibujo | aceptada |
| [0031](decisiones/0031-sin-bot-y-acciones-en-inicio.md) | 2026-12-03 | Sin bot; acciones en el Inicio | aceptada (bot); acciones sin efecto por 0032 |
| [0032](decisiones/0032-mostrador-de-noche.md) | 2026-12-03 | Mostrador de noche: diseño oscuro y redondeado, Inicio por carteras | aceptada |

## Auditorías técnicas

| # | Fecha | Título | Estado |
|---|---|---|---|
| [01](01-bugs-criticos-frontend.md) | 2026-11-24 | Bugs críticos frontend | hecha |
| [02](02-cola-offline.md) | 2026-11-24 | Cola offline y sincronización | parcial (falta centralizar rutas y ADR offline) |
| [03](03-ux-y-diseno.md) | 2026-11-24 | UX y diseño | parcial (Home, nav, tres temas, tipografía, Bolsillo y Negocio CRM hechos; faltan categorías propias y Stock) |
| [04](04-arquitectura-frontend.md) | 2026-11-24 | Arquitectura frontend: deuda técnica | pendiente |
| [05](05-backend-y-ops.md) | 2026-11-30 | Backend y operaciones: auditoría y deuda técnica | parcial (WAL, CSP, respaldos e instalador VPS/systemd hechos; falta CI y más) |
| [06](06-auditoria-produccion.md) | 2026-12-03 | Auditoría para salir a producción y comparación con Catalina | abierta |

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
| [2026-11-23](sesiones/2026-11-23-auditoria-pre-despliegue.md) | Auditoría previa al despliegue y preparación; bloqueada por credenciales |
| [2026-11-23](sesiones/2026-11-23-fifo-por-lote.md) | Costo FIFO por lote, venta de $0 y detalle anulado |
| [2026-11-23](sesiones/2026-11-23-home-billeteras.md) | Home y billeteras apretables, gasto personal, caché y gzip |
| [2026-11-23](sesiones/2026-11-23-home-ajustes-fecha.md) | Fecha del negocio, Home con inventario, Ajustes en la nav y Vender con chips |
| [2026-11-23](sesiones/2026-11-23-frontend-home-vender.md) | Mejora del frontend: Home, Vender, Ajustes y service worker |
| [2026-11-23](sesiones/2026-11-23-home-resumen-precios.md) | Home con resumen, Empresa en tinta y precios en Ajustes |
| [2026-11-23](sesiones/2026-11-23-home-negocio-navegacion.md) | Home + Negocio, una acción por lugar y categoría libre de gasto |
| [2026-11-23](sesiones/2026-11-23-negocio-cobrar-tema.md) | Negocio, Cobrar y tema claro/oscuro |
| [2026-11-23](sesiones/2026-11-23-home-resumen-clientes-personal.md) | Resumen del Home, ficha de cliente y Bolsillo |
| [2026-11-24](sesiones/2026-11-24-frontend-offline-chips-tema.md) | Cola offline, ChipSelector, tema sistema, useApi, 13 escrituras migradas |
| [2026-11-25](sesiones/2026-11-25-pedidos-stock-nav.md) | Botón Pedidos corregido y pestaña Stock/Negocio con serie histórica |
| [2026-12-01](sesiones/2026-12-01-cola-offline.md) | Cierre de cola offline: indicador de pendientes, pantalla de revisión y reenvío por api.ts |
| [2026-12-01](sesiones/2026-12-01-css-sistema-unico.md) | Un solo sistema de diseño: migración de clases huérfanas y tokens unificados |
| [2026-12-01](sesiones/2026-12-01-backend-bloque1.md) | Backend Bloque 1: WAL, httpx + lockfile y CSP/HSTS/docs protegidas |
| [2026-12-01](sesiones/2026-12-01-respaldos-google.md) | Respaldos: copia local verificada y subida a Google Drive por flujo de dispositivo |
| [2026-12-01](sesiones/2026-12-01-instalador-vps.md) | Instalador de VPS sin Docker: entorno, base, secretos, systemd y cron |
| [2026-12-02](sesiones/2026-12-02-home-temas-mono.md) | Home centro de mando, nav por áreas y tema blanco y negro |
| [2026-12-02](sesiones/2026-12-02-rediseno-completo.md) | Rediseño completo: tipografía, movimiento, Bolsillo, Negocio CRM y Ahorro |
| [2026-12-02](sesiones/2026-12-02-cierre-traspaso.md) | Cierre y traspaso: estado, decisiones, pendientes y trampas para el próximo agente |
| [2026-12-03](sesiones/2026-12-03-auditoria-produccion.md) | Auditoría para producción, categorías, acciones en el Inicio y fin del bot |
| [2026-12-03](sesiones/2026-12-03-ajustes-v1.md) | Ajustes del dueño sobre la v1 y vista previa en el puerto 8446 |
| [2026-12-03](sesiones/2026-12-03-github-publico.md) | GitHub público: llave SSH, README para externos y CONTEXTO.md para IA |
