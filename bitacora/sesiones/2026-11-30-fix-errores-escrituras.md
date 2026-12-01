---
id: 2026-11-30
fecha: 2026-11-30
tipo: sesion
ambito: verticeai_prototipo1
tags: [frontend, bugs, offline, escrituras]
resumen: Fix crítico: manejo de errores en escrituras offline (Opción B). `ejecutarEscritura` ya no lanza excepción en 4xx/5xx, devuelve {ok, error}. 11 pantallas migradas. Cola offline: 409 y 401 no se borran, mutex en procesarCola.
---

# 2026-11-30 — Fix crítico: errores en escrituras offline

**Objetivo:** Arreglar el bug donde el botón Guardar quedaba muerto para siempre ante errores 409/422/500 (ej. "sin stock").

## Hecho

### 1. Cambio central en `offlineQueue.ts`
- **`ejecutarEscritura`**: Ya NO hace `throw` en errores 4xx/5xx del servidor. Devuelve `{ ok: false, error: { mensaje, codigo }, status }`.
- Solo hace `throw` (o devuelve error de red) cuando hay error de red real → va a la cola offline.
- Nuevo type `ResultadoEscritura<T>` tipado como discriminated union.
- **`procesarCola`**: 
  - Mutex `procesandoCola` para evitar race conditions (online + load + mount).
  - 409: NO se elimina de la cola, NO toast "enviado". Se muestra error real, queda en cola para reintento manual.
  - 401: NO se elimina. Se incrementa reintentos, toast "Sesión vencida".
  - 500: Reintenta (incrementa contador).
  - Otros 4xx: Se muestra error, NO se elimina automáticamente.

### 2. 11 pantallas migradas al nuevo patrón
| Pantalla | Escrituras |
|---|---|
| `Vender.tsx` | crearVenta |
| `Gasto.tsx` | crearGasto |
| `Ajuste.tsx` | crearAjuste |
| `Comprar.tsx` | crearCompra |
| `Apertura.tsx` | guardarApertura, reabrirApertura |
| `Cuentas.tsx` | transferir |
| `Ajustes.tsx` | guardarConfig |
| `PedidoForm.tsx` | crearPedido, editarPedido |
| `PedidoDetalle.tsx` | confirmarPedido, descartar (anular venta) |
| `MovimientoDetalle.tsx` | anularMovimiento, anularPago |
| `Cobrar.tsx` | Ya tenía try/catch, sigue funcionando |
| `Clientes.tsx` | Ya tenía try/catch, sigue funcionando |

**Patrón nuevo en cada pantalla:**
```tsx
const resultado = await ejecutarEscritura(fn, { ... onError: (ex) => setError(ex.mensaje) })
setGuardando(false)
if (!resultado.ok) return
// éxito → continúa
```

### 3. Limpieza
- Eliminado import `HttpError` de `Ajuste.tsx`, `Comprar.tsx`, `Gasto.tsx` (ya no se usa).

## Falló / se descartó
- Nada. Build pasa, 251 tests backend pasan.

## Aprendido
- La migración a cola offline (sesión 2026-11-24) quitó `try/catch` sin reemplazarlo. La Opción B (centralizar en `ejecutarEscritura`) fue el fix mínimo y seguro: 1 archivo central + 11 llamadas cambiadas.
- `Cobrar` y `Clientes` ya tenían `try/catch`; no hubo que tocarlas.
- El mutex en `procesarCola` evita el bug de procesar en paralelo (eventos `online` + `load` + mount).

## Decisiones
- [decisión] Opción B implementada: `ejecutarEscritura` devuelve `{ok, error}` en vez de `throw` en 4xx/5xx.
- [decisión] Cola offline: 409 y 401 no se borran, mutex, toasts coherentes.
- [propuesta] Próximo: indicador visual "N pendientes" en la nav + pantalla para ver cola (Fase 1, 02-cola-offline).
- [propuesta] Toasts usando clases CSS propias (`.toast-error`, `.toast-success`) en vez de Tailwind default (toca `03-ux-y-diseno`).

## Siguiente
- Verificar manual: Vender sin stock → toast error + botón vivo → reintentar → OK.
- Fase 1 pendiente: indicador cola offline, toasts con diseño propio.