---
id: 2026-11-22-cierre-errores
fecha: 2026-11-22
tipo: sesion
ambito: verticeai_prototipo1
tags: [pwa, errores, clientes, pagos, cuadre, migracion, seguridad]
resumen: Cierra los errores previos al despliegue con estados de error y timeout, búsqueda de clientes en el servidor, anulación de pagos antiguos y cuadre con apertura.
---

# 2026-11-22 — Cierre de errores antes del despliegue

**Objetivo:** dejar la app sin errores conocidos antes de publicarla en el
teléfono con Tailscale.

**Hecho**

- `api.ts`: timeout de 15 segundos con `AbortController`, `cache: no-store` y
  mensajes distintos para “sin conexión” y “tardó demasiado”.
- API: cabeceras `X-Content-Type-Options`, `Referrer-Policy`,
  `X-Frame-Options` y `Cache-Control: no-store` para `/api`.
- PWA: componente `EstadoError` con reintento. La app distingue una sesión
  vencida de un problema de red; Cuentas, Cobrar, Movimientos, Clientes,
  Pedidos y Apertura ya no muestran $0 ni listas vacías cuando falla la API.
- Clientes: búsqueda en el servidor con debounce de 300 ms, descarte de
  respuestas viejas, “Ver más resultados”, paginación en Clientes y selector
  compartido por Vender y Pedidos.
- Pagos antiguos: `GET /ventas/{id}/pagos`, sección “Pagos” en el detalle de la
  venta y anulación por pago con motivo. El pago no se edita ni se borra.
- Cuadre: `v_cuadre` incluye `apertura` y la resta en la diferencia. Migración
  7 sobre la base existente, con respaldo en `backups/`.
- Refresco al volver a la app: `useRefrescarAlVolver` en Inicio, Cuentas,
  Cobrar, Movimientos, Clientes y Pedidos; no hay polling.
- Pruebas y documentación.

**Verificación**

- 216 pruebas en verde.
- `npm run build` OK.
- Lint sin errores; 10 warnings de `react(set-state-in-effect)` por el patrón
  de carga inicial.
- Chrome en 390×844:
  - con el servidor apagado y el shell cacheado, la app muestra error y
    reintento, no el login ni $0;
  - al volver el servidor, Reintentar carga los datos;
  - búsqueda del cliente 25 entre 33 clientes;
  - pagos antiguos visibles y anulables desde la venta;
  - el formulario de anulación se desplaza para no quedar bajo la navegación.
- `/api/v1/cuadre` devuelve `apertura` y diferencia 0.

**Pendiente**

- systemd, Tailscale en 8443, respaldo diario y restauración probada.
- Caché de lectura y pruebas automatizadas del frontend.
- Venta de $0 y deudas iniciales de clientes.
- Procedimiento aparte para corregir un dato conocido de la apertura.
- Revisar si se mantiene el refresco solo al volver o se agrega polling.
- No se hizo push.
