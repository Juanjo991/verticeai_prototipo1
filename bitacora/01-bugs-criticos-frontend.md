# 01 — Bugs críticos del frontend

**Estado:** ☐ pendiente | **Prioridad:** 🔴 bloquea uso real  
**Fuente:** Auditoría de Claude (clone, 251 tests backend pass, PWA compila strict)

---

## 1.1 Manejo de errores roto en escrituras offline

**Qué pasa:** Antes, `Vender.guardar()` tenía `try/catch/finally`. Al migrar a la cola offline, ahora llama a `ejecutarEscritura` sin nada de eso. Esa función relanza errores 4xx/5xx. Resultado: si el servidor responde "no hay stock" (409) o un 422, la promesa queda sin capturar, no se muestra el error y `guardandoRef` queda en `true` para siempre. **El botón Guardar queda muerto hasta recargar la app.**

**Dónde:** `web/src/screens/Vender.tsx`, `web/src/screens/Gasto.tsx`  
**Evidencia:** grep muestra que ni `Ajuste`, `Comprar`, `Apertura`, `Cuentas`, `Ajustes`, `PedidoForm`, `PedidoDetalle` ni `MovimientoDetalle` tienen `try/catch` alrededor de la escritura. Solo `Cobrar` y `Clientes` lo tienen.

**Por qué es crítico:** En un negocio de mostrador, si se queda el botón sin respuesta, el operador no puede vender. No hay feedback visual, no hay forma de recuperar salvo recargar (y perder el formulario).

---

## 1.2 Qué arreglar (mínimo viable) — **HECHO**

- [x] **Opción B implementada:** `ejecutarEscritura` ya NO hace `throw` en 4xx/5xx. Devuelve `{ ok: false, error, status }`.
- [x] 11 pantallas migradas al patrón `const r = await ejecutarEscritura(...); if (!r.ok) { setError(r.error.mensaje); setGuardando(false); return }`
- [x] `finally` implícito: `setGuardando(false)` SIEMPRE corre porque no hay excepción.

---

## 1.3 Archivos a tocar (lista de verificación) — **COMPLETADO**

| Pantalla | Estado |
|---|---|
| `Vender.tsx` | ✅ Migrada |
| `Gasto.tsx` | ✅ Migrada |
| `Ajuste.tsx` | ✅ Migrada |
| `Comprar.tsx` | ✅ Migrada |
| `Apertura.tsx` | ✅ Migrada (2 escrituras) |
| `Cuentas.tsx` | ✅ Migrada |
| `Ajustes.tsx` | ✅ Migrada |
| `PedidoForm.tsx` | ✅ Migrada (2 escrituras) |
| `PedidoDetalle.tsx` | ✅ Migrada (2 escrituras) |
| `MovimientoDetalle.tsx` | ✅ Migrada (2 escrituras) |
| `Cobrar.tsx` | ✅ Ya tenía try/catch, no tocada |
| `Clientes.tsx` | ✅ Ya tenía try/catch, no tocada |

---

## 1.4 Decisión de diseño: ¿dónde vive el try/catch? — **ZANJADO**

**Elegida: Opción B** — Centralizado en `ejecutarEscritura` / `offlineQueue.ts`.

**Por qué:** 
- Cambio mínimo (1 archivo central + 11 llamadas)
- No hay excepción → el botón NUNCA muere, aunque la pantalla olvide el `if (!r.ok)`
- Centraliza la política: errores de red → cola offline; 4xx/5xx → objeto con error
- `Cobrar` y `Clientes` siguen funcionando (su try/catch captura... nada, porque ya no hay throw)

---

## Lo que queda zanjado

- [decisión] **Opción B implementada** en sesión `2026-11-30-fix-errores-escrituras.md`.
- [decisión] `ejecutarEscritura` devuelve `{ok, error}` en vez de `throw` en 4xx/5xx.
- [hecho] 11 pantallas migradas, build pasa, 251 tests backend pasan.
- [abierto] Indicador visual "N pendientes" en la nav + pantalla para ver cola (ver `02-cola-offline.md`).
- [abierto] Toasts usando clases CSS propias (`.toast-error`, `.toast-success`) en vez de Tailwind default (ver `03-ux-y-diseno.md`).

---

> **Nota:** Este bug nació en la sesión `2026-11-24-frontend-offline-chips-tema.md` ("13 escrituras migradas"). La migración quitó el `try/catch` sin reemplazarlo. Fix aplicado en `2026-11-30`.