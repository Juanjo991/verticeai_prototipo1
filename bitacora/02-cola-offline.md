# 02 — Cola offline: pérdida silenciosa de datos

**Estado:** 🟡 parcial (queda centralizar rutas/cuerpos y decidir estrategia offline) | **Prioridad:** 🔴 bloquea uso real  
**Fuente:** Auditoría de Claude (lectura de `web/src/offlineQueue.ts`)

---

## 2.1 Problemas hallados en `procesarCola`

| Problema | Qué pasa | Consecuencia |
|---|---|---|
| **409 tratado como "ya procesado"** | El backend ante clave repetida devuelve 200 original. Un 409 real (sin stock, saldo, conflicto) se descarta y el toast dice "Pendiente enviado". | La venta se pierde sin que el usuario lo sepa. |
| **401 elimina de la cola** | Sesión vencida mientras estabas sin red → "4xx → eliminar de la cola". | Pierdes la venta que estaba pendiente. |
| **Toasts contradictorios offline** | `ejecutarEscritura` muestra toast "se guardó" Y llama `onError` → la pantalla muestra error rojo. | Usuario ve dos mensajes opuestos y reintenta (duplica). |
| **Sin visibilidad de cola** | ~~No hay indicador "N pendientes" ni forma de ver qué quedó en cola.~~ **Resuelto:** aviso fijo + pantalla `/pendientes`. | El usuario sabe si su acción se guardó o no. |
| **`fetch` directo salta 401 global** | ~~No usa `api.ts` → no invalida caché, no refresca token, no maneja sesión vencida centralizado.~~ **Resuelto:** `procesarCola` reenvía con `reenviarPendiente` (misma pila que `pedir`). | Consistencia con el resto de la app. |
| **Race condition en `procesarCola`** | Se dispara al montar, evento `online`, evento `load` — pueden correr en paralelo. | Doble procesamiento, orden indeterminado. |
| **Rutas y cuerpos duplicados** | Cada pantalla repite `/api/v1/...` y el cuerpo dos veces (en la función y en `cuerpo`). | Pueden divergir sin que nadie lo note. |

---

## 2.2 Service Worker: `NetworkOnly` en `/api`

**Qué pasa:** `NetworkOnly` a `/api` → sin red puedes abrir la app pero no ves nada, y estarías vendiendo a ciegas.

**Opciones:**
- [ ] Hacer offline de verdad: cachear lecturas (GET) con `StaleWhileRevalidate`, mostrar dato "stale" con badge "sin conexión".
- [ ] Bajar la ambición: quitar promesa offline, documentar que necesita red, y que el SW solo cachee el shell (HTML/JS/CSS).

---

## 2.3 Qué arreglar (mínimo viable)

### Prioridad inmediata (no perder datos) — **HECHO**
- [x] **409:** No descartar. Ahora NO se elimina de la cola, se muestra error real, queda en cola para reintento manual.
- [x] **401:** No eliminar. Se incrementa reintentos, toast "Sesión vencida. Inicia sesión para reenviar pendientes."
- [x] **Toasts contradictorios:** `ejecutarEscritura` ya no muestra toast "se guardó" en errores. Solo la pantalla decide (usa `onError` callback).
- [x] **Mutex:** `procesandoCola` flag evita procesar en paralelo (online + load + mount).

### Prioridad usabilidad — **HECHO**
- [x] Indicador visible: aviso fijo "N pendientes por enviar — revisar" arriba de toda la app (vive en `Marco`, se ve también sin nav) + pantalla `/pendientes` con lista, reenvío individual o total y descarte en dos toques.
- [x] Usar `api.ts` en lugar de `fetch` crudo en `procesarCola`: nueva `reenviarPendiente` reusa `pedir` (timeout 15 s, errores legibles, evento 401 global, invalidación de caché al escribir).

### Prioridad arquitectura — **PENDIENTE**
- [ ] Centralizar rutas y cuerpos: un registro de "acciones escriturables" con `{endpoint, buildBody(formData)}` para que no se repitan.
- [ ] Decidir: offline real (lecturas cacheadas) vs. solo shell. Documentar en ADR.

---

## 2.4 Archivos a tocar

| Archivo | Qué cambiar |
|---|---|
| `web/src/offlineQueue.ts` | Lógica de 409, 401, mutex, toasts, visibilidad |
| `web/src/api.ts` | Exponer función que use la cola offline internamente (para Opción C del bug 1.1) |
| `web/src/screens/*.tsx` | Quitar `fetch` directo, usar la función centralizada |
| `web/public/sw.js` | Cambiar estrategia `/api` o documentar limitación |
| `web/src/components/Navegacion.tsx` | Badge "N pendientes" |

---

## 2.5 Decisiones abiertas

- [abierto] ¿Offline real (lecturas cacheadas) o solo shell? (ADR pendiente)
- [abierto] ¿La cola persiste en IndexedDB o solo en memoria? (Hoy: memoria, se pierde al cerrar pestaña)
- [abierto] ¿Reintento automático con backoff o solo manual desde UI?

---

## Lo que queda zanjado

- [decisión] Este archivo documenta los 7 problemas de la cola offline.
- [abierto] Priorizar y asignar cada fix.
- [abierto] ADR sobre estrategia offline (lecturas vs solo shell).

---

> **Nota:** La migración a cola offline fue en sesión `2026-11-24-frontend-offline-chips-tema.md`. Los bugs nacieron ahí.