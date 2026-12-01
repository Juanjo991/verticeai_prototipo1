---
id: 2026-12-01
fecha: 2026-12-01
tipo: sesion
ambito: verticeai_prototipo1
tags: [auditoria, frontend, backend, arquitectura, ux]
resumen: Resumen completo de la auditoría y de los cambios realizados (Fase 1) + roadmap de Fases 2‑5.
---

# 2026‑12‑01 — Auditoría completa y plan de acción

## Contexto
Se ejecutó la auditoría completa de Claude (251 pruebas backend, compilación PWA, revisión de código). Se detectaron **10 áreas críticas** divididas en 4 fases:
1. **Bugs críticos** (bloquean uso real).  
2. **Operaciones / Backend** (respaldos, CI, seguridad, etc.).
3. **Arquitectura frontend** (code‑splitting, error boundaries, tests). 
4. **UX / Diseño** (Home, tipografía, toasts, navegación).

## Lo que se hizo (Fase 1 – Bugs críticos)
- **`offlineQueue.ts`**: `ejecutarEscritura` ahora devuelve `ResultadoEscritura<T>` en vez de lanzar excepciones 4xx/5xx; solo lanza en errores de red.
- **`procesarCola`**: mutex `procesandoCola`, manejo correcto de 409 (no se elimina, se muestra error), 401 (no se elimina, reintento tras login), 5xx (reintentos), y toasts coherentes.
- **11 pantallas** (`Vender`, `Gasto`, `Ajuste`, `Comprar`, `Apertura`, `Cuentas`, `Ajustes`, `PedidoForm`, `PedidoDetalle`, `MovimientoDetalle`, `Cobrar`/`Clientes` ya tenían manejo) migradas al nuevo patrón `const r = await ejecutarEscritura(...); if (!r.ok) { setError(r.error.mensaje); setGuardando(false); return }`.
- Eliminado import `HttpError` innecesario de varias pantallas.
- **Build**: `npm run build` pasa sin errores. 
- **Tests**: 251 tests backend siguen pasando (`OK`).
- **Bitácora**: creado `2026-11-30-fix-errores-escrituras.md` y actualizado `01-bugs-criticos-frontend.md`, `02-cola-offline.md`, `00-indice-auditoria.md` con estados.

## Road‑map posterior (Fases 2‑5)
### Fase 2 – Operaciones & Backend
- **Respaldos automáticos** (cron + retención 30 d). 
- **CI / Docker / systemd** (GitHub Actions, multi‑stage Dockerfile, service unit). 
- **Lockfile** (`requirements‑lock.txt` con `uv`). 
- **CSP** y proteger `/docs`. 
- **Sesión revocable** y **rate‑limit persistente** (tabla SQLite o Redis). 
- **Refactor `nucleo.py`** por dominio (paquete `nucleo/`). 
- **Validación Pydantic** con `Field`. 
- **Activar `WAL`** en SQLite. 
- **Mover código legado** (`bot/`, `reportes.py`) a `legacy/`. 
- **Sincronizar `README.md` y `AGENTS.md`**.

### Fase 3 – Arquitectura Frontend
- **Code‑splitting** con `React.lazy` + `vite` manual chunks. 
- **ErrorBoundary** global. 
- **Tests**: Vitest + Playwright (smoke + caso crítico Vender). 
- **TanStack Query** piloto. 
- **Refactor pantallas gigantes** a hooks y sub‑componentes. 
- **Eliminar código muerto** (`FABVender.tsx`, `useApi*`). 
- **Activar `strict`** en `tsconfig.app.json`.

### Fase 4 – UX / Diseño
- **Home**: mover “Vender” al top, ancho completo. 
- **Tipografía**: escala mínima 14 px (`text-sm`). 
- **Eliminar duplicados** de “por cobrar”. 
- **Unificar tokens** (`--tinta`, `--verde`, etc.) y eliminar `style={{}}`. 
- **Toast**: usar clases `.toast-success/.toast-error`, posición arriba, `role="status"` para éxitos. 
- **Nav**: corregir enlace “Negocio” → `/negocio`. 
- **Micro‑interacciones**: transiciones suaves, `whileTap` en botones. 
- **Indicador de cola** (badge “N pendientes”) y pantalla de revisión. 
- **Decidir arquitectura de cola offline** (solo shell vs. lecturas cacheadas).

### Fase 5 – Pulido y Animaciones (opcional)
- Evaluar **Framer Motion** vs. **React Spring** vs. Tailwind‑only. 
- Prototipo de **PageTransition** con `AnimatePresence`. 
- Botones con `whileTap={{scale:0.95}}`. 
- Animaciones de toast (fade‑in/out). 
- Medir impacto en bundle (objetivo < 500 KB gzipped).

## Decisiones abiertas (necesitan tu aprobación)
- **Indicador visual de cola offline** (badge + pantalla). 
- **Script único de migraciones** vs. scripts sueltos. 
- **Método de backup** (cron vs. Litestream). 
- **Persistencia de sesiones** (tabla revocación). 
- **Tecnología de animaciones** (Framer Motion recomendado). 
- **Hook de escritura (`useEscritura`)** – posponer o implementar ahora.

## Próximos pasos sugeridos
1. Aprobar la **Fase 2** (respaldos, CI, Docker, seguridad). 
2. Crear rama `fase-2-ops` y subir los cambios de backup + CI. 
3. Aprobar **indicador de cola** y crear la UI correspondiente (Fase 4). 
4. Iniciar **Fase 3** con code‑splitting y ErrorBoundary. 
5. Cuando todo sea estable, decidir sobre **animaciones** (Fase 5).

---

> **Nota:** Todos los archivos modificados están versionados en el repositorio y los cambios ya aparecen en la bitácora (`01‑bugs‑criticos‑frontend.md`, `02‑cola‑offline.md`, `00‑indice‑auditoria.md`).
