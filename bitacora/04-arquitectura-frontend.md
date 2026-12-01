# 04 — Arquitectura frontend: deuda técnica

**Estado:** ☐ pendiente | **Prioridad:** 🟡 mantenibilidad  
**Fuente:** Auditoría de Claude (lectura de estructura, package.json, tsconfig, oxlint)

---

## 4.1 Sin code splitting

**Qué pasa:** Un solo bundle de 433 KB (121 KB gzip). Todo se carga al inicio.

**Qué arreglar:**
- [ ] `React.lazy` + `Suspense` en rutas (`App.tsx`)
- [ ] Chunks por pantalla: Vender, Negocio, Billetera, Ajustes, Clientes, etc.
- [ ] Verificar que `vite.config.ts` no lo impida (build.rollupOptions.output.manualChunks)

---

## 4.2 Sin ErrorBoundary

**Qué pasa:** Un error en cualquier componente rompe toda la app (pantalla blanca).

**Qué arreglar:**
- [ ] `ErrorBoundary` en `App.tsx` envolviendo cada ruta o el `<Routes>`
- [ ] UI de fallback: "Algo falló", botón "Recargar", botón "Reportar"
- [ ] Log a consola + opcional a servicio de errores (Sentry, etc.)

---

## 4.3 Cero tests de frontend

**Qué pasa:** Ni unitarios, ni integración, ni e2e. Backend tiene 251 tests.

**Qué arreglar:**
- [ ] Elegir: Vitest (unitario) + Playwright (e2e) o similar
- [ ] Test smoke: la app arranca, login, Home renderiza
- [ ] Test crítico: Vender guarda, maneja error 409, botón no muere
- [ ] CI: `npm run test` en pipeline

---

## 4.4 `useEffect + fetch + catch + loading` repetido en cada pantalla

**Qué pasa:** Cada pantalla reimplementa la misma lógica de lectura.

**Qué arreglar:**
- [ ] Introducir **TanStack Query** (React Query): resuelve caché, reintentos, refresco al volver, estados de carga, invalidación
- [ ] Migrar lecturas una por una (bajo riesgo) o en bloque
- [ ] Beneficio inmediato: dedup de requests, loading states consistentes, `staleWhileRevalidate` gratis

---

## 4.5 Pantallas de 400–600 líneas mezclando lógica y UI

**Ejemplos:** `Billetera.tsx`, `Vender.tsx`, `Apertura.tsx`, `Cobrar.tsx`

**Qué arreglar:**
- [ ] Extraer lógica a hooks: `useVender`, `useBilletera`, `useApertura`, `useCobrar`
- [ ] Extraer UI a componentes: `VenderForm`, `BilleteraResumen`, `BilleteraGraficos`, `AperturaForm`
- [ ] Regla: pantalla < 200 líneas, solo compone hooks + componentes

---

## 4.6 Código muerto

| Archivo / Export | Estado |
|---|---|
| `FABVender.tsx` | No se importa en ningún lado |
| `useApi.ts` | No se usa (solo `mostrarToastGlobal` desde ahí) |
| `useApiSimple.ts` | No se usa |
| 28 warnings de oxlint | Pendientes de revisar |

**Qué arreglar:**
- [ ] Borrar `FABVender.tsx` si no se usa
- [ ] Borrar `useApi.ts` y `useApiSimple.ts` si no se usan (verificar imports)
- [ ] Corregir o deshabilitar warnings de oxlint con justificación

---

## 4.7 `tsconfig.app.json` sin `"strict": true`

**Qué pasa:** Hoy pasa, pero declara la intención. Sin strict, se cuelan `any`, `null` no chequeados, etc.

**Qué arreglar:**
- [ ] Poner `"strict": true` en `tsconfig.app.json`
- [ ] Corregir errores que aparezcan (deben ser pocos si el código ya compila)

---

## 4.8 Checklist de archivos a tocar

| Archivo | Qué |
|---|---|
| `web/src/App.tsx` | Lazy routes, ErrorBoundary |
| `web/vite.config.ts` | manualChunks para code splitting |
| `web/package.json` | Agregar vitest, @testing-library/react, playwright |
| `web/src/hooks/` | Nuevos hooks: `useVender`, `useBilletera`, etc. |
| `web/src/screens/*.tsx` | Extraer lógica a hooks, UI a componentes |
| `web/src/api.ts` | Preparar para TanStack Query (query keys, invalidación) |
| `web/tsconfig.app.json` | `"strict": true` |
| `web/src/components/FABVender.tsx` | Borrar si confirmado no usado |
| `web/src/useApi.ts`, `useApiSimple.ts` | Borrar si confirmado no usados |

---

## 4.9 Decisiones abiertas

- [abierto] ¿TanStack Query v4 o v5? (v5 es actual, breaking changes en API)
- [abierto] ¿Tests unitarios de hooks o solo e2e de flujos críticos?
- [abierto] ¿Migrar todo a TanStack Query de golpe o pantalla por pantalla?

---

## Lo que queda zanjado

- [decisión] Este archivo documenta 7 puntos de deuda técnica con checklist accionable.
- [abierto] Priorizar: ErrorBoundary + strict + code splitting son bajo riesgo y alto valor.
- [abierto] TanStack Query es el cambio grande; decidir si entra en esta fase o en la siguiente.

---

> **Nota:** La auditoría de Claude vio esto en una pasada de código. No hay tests frontend hoy.