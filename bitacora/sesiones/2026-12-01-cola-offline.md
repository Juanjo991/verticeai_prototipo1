---
id: 2026-12-01
fecha: 2026-12-01
tipo: sesion
ambito: verticeai_prototipo1
tags: [offline, cola, frontend, pruebas, deuda-css]
resumen: Cierre de la cola offline: aviso fijo de pendientes + pantalla /pendientes y reenvío por api.ts. Corregida la prueba frágil del mes. Descubierta la desconexión de clases CSS (boton/tarjeta/titulo huérfanas desde el rewrite del design system).
---

# 2026-12-01 — Cierre de la cola offline y hallazgo del CSS desconectado

**Objetivo:** cerrar la Fase 1 de la auditoría (cola offline) después de releer
la bitácora y verificar el estado real del código.

## Hecho

- **Prueba frágil corregida** (`tests/test_sesion.py`): `test_pantallas_del_negocio`
  esperaba "Noviembre" hardcodeado y rompió al cambiar el mes. Ahora deriva el
  nombre del mes de `mes_largo(self.n.hoy()[:7])`. 251 pruebas pasan.
- **Trabajo pendiente de la sesión anterior commiteado** en 3 commits (prueba,
  fix de escrituras, bitácora de auditoría).
- **Cola offline — visibilidad:**
  - `offlineQueue.ts`: suscripción al tamaño de la cola (`suscribirCola`),
    notificación al guardar/eliminar, etiquetas legibles por ruta
    (`etiquetaPendiente`) y `procesarCola(soloId?)` para reenviar un pendiente.
  - `api.ts`: `reenviarPendiente(metodo, ruta, cuerpo, clave)` reusa la pila de
    `pedir` (timeout 15 s, errores legibles, evento 401 global, invalida caché
    al escribir). `procesarCola` ya no usa `fetch` crudo.
  - `IndicadorPendientes` (nuevo): aviso fijo "N pendientes por enviar — revisar"
    dentro de `Marco`, visible también en pantallas sin nav.
  - `ColaPendientes` (nueva, ruta `/pendientes`): lista con etiqueta, hora,
    reintentos, botón Enviar por item, Enviar todo y Descartar en dos toques.
    Reacciona a eventos online/offline. Al entrar de nuevo a la app se reintenta
    la cola (sesión vencida).
- **CSS:** la nav inferior pasó de `repeat(3, 1fr)` a `repeat(4, 1fr)`: el
  cuarto tab (Ajustes) caía a una segunda fila desde que la nav tiene 4 tabs.
- **Build y lint:** `npm run build` pasa; oxlint sigue en 28 warnings, ninguno
  nuevo.

## Falló / se descartó

- No se centralizaron rutas y cuerpos de las escrituras (quedó como pendiente
  de la fase: toca las 11 pantallas otra vez y conviene confirmar diseño).

## Aprendido

- **El rewrite del design system dejó clases huérfanas.** El commit `a095c82`
  reemplazó `.boton`/`.tarjeta`/`.titulo` por `.btn`/`.card`/`.text-h*` en
  `index.css` pero migró solo algunas pantallas. Hoy: `titulo` se usa 66 veces
  y no existe, `tarjeta` 11, `boton`+variantes 34, `dona`/`barra` 6. La app se
  ve degradada desde el 25-nov sin que ninguna prueba lo note (no hay tests
  frontend). Ver `03-ux-y-diseno.md` §3.4.
- La cola ya persistía en IndexedDB; el dato "vive en memoria" de la auditoría
  estaba desactualizado.
- Solo un test depende de la fecha de pared; los demás usan períodos fijos.

## Decisiones

- [decisión] Indicador de pendientes como aviso fijo arriba (en `Marco`), no
  como quinto tab de la nav: se ve también en las pantallas de operación sin
  nav y no mueve los tabs fijos.
- [abierto] Centralizar rutas/cuerpos de escrituras en un registro único.
- [abierto] Estrategia offline del service worker (lecturas cacheadas vs. solo
  shell) — ADR pendiente.
- [abierto] Cómo arreglar las clases CSS huérfanas: alias en el CSS o migrar
  los usos al sistema nuevo.

## Siguiente

- Decidir el arreglo del CSS desconectado (propuesto: migrar usos al sistema
  nuevo, pantalla por pantalla, dentro de Fase 4).
- Fases 2-4 de la auditoría según prioridad.
