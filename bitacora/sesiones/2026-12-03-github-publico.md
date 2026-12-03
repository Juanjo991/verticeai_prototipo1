---
id: 2026-12-03-github-publico
fecha: 2026-12-03
tipo: sesion
ambito: verticeai_prototipo1
tags: [github, documentacion, seguridad, ia]
resumen: El repo pasa a GitHub con llave SSH propia (sin token en la URL); como es público, el README pasa a ser técnico (para un ingeniero que lo revise) y se quitan de la bitácora los datos del servidor.
---

# 2026-12-03 — GitHub público y contexto para IA

**Objetivo:** que un conocido del dueño pueda entender el proyecto desde GitHub,
idealmente pegándoselo a una IA.

**Hecho**
- Remoto por SSH con una *deploy key* solo de este repo; el token salió de la
  configuración. `main` (20 commits) y `mejoras-produccion` subidos.
- README reescrito para lectores externos: la idea, por qué es prototipo, el
  plan de IA (después de tener datos), la arquitectura y las decisiones clave.
- `CONTEXTO.md`: README + AGENTS + MAPA + tablas + todas las decisiones en un
  archivo, generado por `scripts/contexto.py` (lo corre `verificar.sh`).
- La instalación y los respaldos pasan a `docs/OPERACION.md`.
- Bitácora: nodo, tailnet, IP de Tailscale, usuario y rutas del servidor
  reemplazados por marcadores.

**Aprendido**
- El repo resultó **público**. No había secretos en la historia (se revisó:
  tokens, hashes, llaves, correos), pero sí detalles del servidor; quedan en
  commits antiguos. Su riesgo es bajo porque solo se alcanzan dentro del tailnet.

**Cambio de rumbo (mismo día)**
- El dueño no quiere el enfoque "pégalo en una IA" ni la historia del problema:
  el README es para un ingeniero de software que juzgue lo construido (stack,
  arquitectura, núcleo, modelo de datos, API, pruebas, limitaciones).
  `CONTEXTO.md` y `scripts/contexto.py` se retiraron.
- `main` en GitHub se adelanta a esta rama para que el link del repo muestre el
  README nuevo. El `main` local del árbol de producción no se tocó.

**Siguiente**
- El dueño revoca el token viejo en GitHub.
- Ojo: un `git pull` en el árbol de producción traería todo esto a disco.
