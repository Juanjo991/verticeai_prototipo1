# 03 — UX y diseño: por qué se siente "fome"

**Estado:** 🟡 parcial (Home, nav, tres temas, tipografía, movimiento, Bolsillo, Negocio CRM y Ahorro hechos; faltan categorías propias y pulido de Stock) | **Prioridad:** 🟠 usabilidad diaria  
**Fuente:** Auditoría de Claude (lectura de código, CSS, AGENTS.md)

---

## 3.1 Home entierra la acción principal

**Estado:** ✅ HECHO (2026-12-02, sesión `2026-12-02-home-temas-mono.md`).

**Qué pasaba:** "Vender" estaba al final de la página, debajo del Resumen. El
`AGENTS.md` decía que debía ser la única entrada a la venta y ocupar el ancho
completo.

**Qué se hizo:**
- [x] Vender fijo sobre la nav, ancho completo, en **tinta sólida** (ya no verde).
- [x] La entrada a Cobrar es la fila "Te deben"; Clientes es una fila del Home.
- [x] El Resumen 2×2 se reemplazó por la tira "Hoy" y las filas de pendientes
  (Te deben, Pedidos, Stock, Clientes).
- [x] Verificado en navegador a 390×844: Vender visible sin scroll y sin
  solaparse con la nav.

---

## 3.2 Tipografía diminuta (ilegible al sol / una mano)

**Estado:** ✅ Etapa 1 hecha (2026-12-01). Piso de 12px.

**Qué se hizo:**
- [x] Eliminados los 25 usos por debajo de 12px (`0.56/0.62/0.66/0.68rem`).
  Los que ya tenían `.etiqueta` (12px) recuperaron su tamaño al quitar el
  override; el resto pasó a `.text-micro` (12px).
- [x] Nav inferior (`nav-boton`) de 10.9px → 12px.
- [x] `.bar-label` de 10px → 12px.
- [x] Verificado en el CSS compilado: ningún `font-size` bajo 0.75rem (12px).
- [ ] **Etapa 2 (en curso):** la escala v1.2 ya usa 12/14/16/18/22/32/44 y
  elimina los `text-[...]`; quedan 60 `text-xs`, a revisar pantalla por pantalla
  para subir a 14 px los datos accionables.
- [ ] Probar en móvil real al sol (lo juzga el dueño; el agente no ve píxeles).

---

## 3.3 Información repetida en Home

**Estado:** ✅ HECHO (2026-12-02). El Home ya no repite "por cobrar": aparece
una sola fila "Te deben", con el desglose de pedidos en su sublínea. El Resumen
2×2 se eliminó.

**Qué pasaba:** "por cobrar" aparecía 3 veces:
1. Total por cobrar (tarjeta grande)
2. Texto "De pedidos" dentro de esa tarjeta
3. Tarjeta "Por cobrar" en el Resumen 2×2

---

## 3.4 Tokens duplicados y `style={{}}` inline

**Estado:** ✅ HECHO (2026-12-01, sesión `2026-12-01-css-sistema-unico.md`)

**Qué se hizo:**
- [x] **Clases huérfanas migradas al sistema nuevo:** el rewrite del 25-nov dejó
  `titulo` (66 usos), `boton`+variantes (34), `tarjeta` (11), `dona`/`barra` (6)
  sin definición en `index.css`. Migradas a `.text-h*`, `.btn*`, `.card`,
  `.donut*` y `.progress-*`. Cero clases usadas sin definir.
- [x] **Tokens unificados:** se eligió el nombre canónico del Contrato v1.0
  (inglés: `--ink`, `--signal`, `--destructive`, `--action-secondary`…) y se
  borraron los alias `--tinta`, `--tinta-suave`, `--verde`, `--oxido`,
  `--tabaco`, `--sello`, `--ocre`, `--paper`, `--linea`. Cero tokens usados sin
  definir. Los alias apuntaban a los mismos valores: sin cambio visual.
- [x] Los 14 `style={{}}` restantes son **valores dinámicos** (ancho de barra,
  conic-gradient con stops calculados, color por índice de datos): se mantienen
  como excepción justificada, no se pueden declarar como clase estática.

## 3.5 Toast ignora el sistema de diseño

**Estado:** ✅ HECHO (2026-12-01)

- [x] `ToastContext` usa ahora `.toast-container`/`.toast`/`.toast-success|error|info`
  del CSS (posición sobre la nav, animación `toast-slide-in` real, borde de
  color por tipo).
- [x] `role="alert"` solo para error; `role="status"` para éxito e info.
- [x] Ícono por tipo (listo / cerrar / reloj).

---

## 3.6 Sin microinteracciones / transiciones

**Qué pasa:** Todo éxito es pantalla completa nueva (`if (resultado) return ...`). No hay:
- Transiciones entre rutas
- Confirmación ligera (toast + stay en pantalla)
- Feedback táctil al tocar botones (active state, ripple)

**Qué arreglar:**
- [ ] Definir patrón: escrituras → toast + stay (no navegar), solo navegar en flujos multi-paso
- [ ] Añadir `transition-colors`, `active:scale-[0.98]` en botones
- [ ] Evaluar `framer-motion` o CSS puro para transiciones de ruta (layout shift mínimo)

---

## 3.7 Nav dice "Negocio" pero apunta a `/stock`

**Qué pasa:** Documentación dice que Negocio es la billetera de la empresa (tablero + back office). El código apunta a `/stock`.

**Qué arreglar:**
- [ ] Cambiar nav: "Negocio" → `/negocio` (billetera completa según ADR-0023)
- [ ] `/stock` queda como pestaña dentro de Negocio o pantalla separada desde "Operar"
- [x] (2026-12-01) Corregida la grilla de la nav: tenía `repeat(3, 1fr)` con 4
  tabs y Ajustes caía a una segunda fila. Ahora `repeat(4, 1fr)`.

---

## 3.8 Checklist de archivos a tocar

| Archivo | Qué |
|---|---|
| `web/src/screens/Inicio.tsx` | Reordenar: Vender arriba, Resumen abajo |
| `web/src/index.css` | Tokens únicos, clases toast, tipografía, animaciones |
| `web/src/ToastContext.tsx` | Usar clases CSS, role correcto, posición |
| `web/src/components/Navegacion.tsx` | Link Negocio → /negocio, badge pendientes |
| `web/src/screens/*.tsx` | Migrar `style={{}}` a clases, tipografía a tokens |
| `web/src/components/BilleteraTabs.tsx` | Verificar que coincida con ADR-0023 |

---

## Lo que queda zanjado

- [decisión] Este archivo documenta 7 problemas de UX/diseño con referencias a AGENTS.md.
- [abierto] Priorizar: Home + Tipografía + Toast son los 3 que más impactan al usuario hoy.
- [abierto] ¿Hacer todo en una rama o por PRs pequeños?

---

> **Nota:** El AGENTS.md del proyecto es la fuente de verdad del diseño intencionado. El código se desvió.