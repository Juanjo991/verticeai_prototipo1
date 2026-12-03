---
id: 2026-12-03
fecha: 2026-12-03
tipo: sesion
ambito: verticeai_prototipo1
tags: [auditoria, produccion, frontend, limpieza]
resumen: Auditoría para producción; producción está desfasada y sin respaldo externo. Mejoras de Vender y limpieza en la rama mejoras-produccion, sin desplegar.
---

# 2026-12-03 — Auditoría para producción y mejoras

**Objetivo:** llevar Vértice tabaco a punto de producción sin código muerto.

**Hecho**
- Informe en `../06-auditoria-produccion.md`.
- Rama `mejoras-produccion` en `../verticeai_mejoras`. 275 pruebas OK, build OK.
- Pantallas vistas en navegador con datos inventados; la venta sin red se envió una sola vez.

**Falló**
- Se corrió `npm run build` en el árbol que sirve producción (desde HEAD sin cambios).

**Aprendido**
- Ese árbol es producción: trabajar siempre en un worktree.

**Siguiente**
- Plan a producción del informe. `[propuesta]` hasta que el dueño lo confirme.

## Segunda parte — v1 para revisión
- Ver decisiones 0030 y 0031 y la actualización del informe 06. Nada desplegado.
- Se reescribieron `AGENTS.md` y `README.md` sin lo antiguo y se creó `MAPA.md`.

**Siguiente**
- El dueño revisa la v1. Pendientes: vista previa, revocar token, fusionar y desplegar.
