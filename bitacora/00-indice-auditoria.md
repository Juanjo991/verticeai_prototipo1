# Índice de Auditoría — Vértice Prototipo 1

Orden de prioridad y fases sugeridas para el agente. Cada archivo es una decisión o un hallazgo que puede tacharse independientemente.

## Fase 1 — Bugs críticos (bloquean uso real)

| Archivo | Tema | Estado |
|---|---|---|
| [01-bugs-criticos-frontend.md](01-bugs-criticos-frontend.md) | Manejo de errores roto en escrituras offline; botón Guardar muere en 4xx/5xx | ✅ **HECHO** (Opción B implementada) |
| [02-cola-offline.md](02-cola-offline.md) | Pérdida silenciosa de datos: 409, 401, toasts contradictorios, sin visibilidad de cola | 🟡 Parcial (409/401/mutex, indicador + pantalla y reenvío por api.ts hechos; falta centralizar rutas/cuerpos y ADR offline) |

## Fase 2 — UX y diseño (se siente "fome")

| Archivo | Tema | Estado |
|---|---|---|
| [03-ux-y-diseno.md](03-ux-y-diseno.md) | Home entierra Vender, tipografía ilegible, info repetida, tokens duplicados, toasts rotos, sin microinteracciones | 🟡 Parcial (Home centro de mando con Vender fijo, nav por áreas, tema blanco y negro, tokens, toasts y piso 12px hechos; faltan Bolsillo/Negocio CRM, Etapa 2 de tipografía y microinteracciones) |

## Fase 3 — Arquitectura frontend (deuda técnica)

| Archivo | Tema | Estado |
|---|---|---|
| [04-arquitectura-frontend.md](04-arquitectura-frontend.md) | Sin code splitting, sin ErrorBoundary, sin tests, useEffect repetido, pantallas de 400-600 líneas, código muerto, tsconfig sin strict | ☐ pendiente |

## Fase 4 — Backend y operaciones (sólido, con matices)

| Archivo | Tema | Estado |
|---|---|---|
| [05-backend-y-ops.md](05-backend-y-ops.md) | Respaldos automáticos, CI/Docker/migraciones, dependencias sin lock, CSP, sesión sin revocación, nucleo.py monolítico, validación en Pydantic, WAL, código legado, README desactualizado | 🟡 Parcial (WAL, httpx/lock, CSP/docs/HSTS, respaldos local + Google Drive e instalador de VPS/systemd hechos; falta CI/Docker (Docker pospuesto), revocación, Pydantic y legacy) |

---

**Cómo usarlo:** el agente abre el archivo de la fase actual, resuelve un ítem, lo tacha aquí y en el archivo correspondiente, y avanza. No hay que resolver todo de una vez.