# 03 — UX y diseño: por qué se siente "fome"

**Estado:** ☐ pendiente | **Prioridad:** 🟠 usabilidad diaria  
**Fuente:** Auditoría de Claude (lectura de código, CSS, AGENTS.md)

---

## 3.1 Home entierra la acción principal

**Qué pasa:** "Vender" está al final de la página, debajo del Resumen. El `AGENTS.md` dice: *"Vender es la única entrada a la venta y ocupa el ancho completo; debajo van Cobrar y Clientes. El Home abre con Total disponible y debajo por cobrar y en inventario."*

**Código actual (`Inicio.tsx`):** Vender está al final, no a ancho completo arriba.

**Qué arreglar:**
- [ ] Mover Vender al top, ancho completo, verde (único relleno verde del sistema)
- [ ] Debajo: Cobrar y Clientes (según ADR-0023)
- [ ] Resumen 2×2 (Por cobrar, Pedidos por entregar, Stock, Consumo propio) **debajo** de las acciones principales
- [ ] Verificar que en móvil Vender se vea sin scroll

---

## 3.2 Tipografía diminuta (ilegible al sol / una mano)

**Qué pasa:** ~27 usos de `text-[0.56rem]` a `0.68rem` (9–11 px).

**Dónde buscar:** grep `text-\[0\.\d+rem\]` en `web/src/**/*.tsx`

**Qué arreglar:**
- [ ] Definir escala tipográfica mínima legible: base 16px (1rem), mínimo 14px (0.875rem) para datos densos
- [ ] Reemplazar todos los `text-[0.XXrem]` por clases semánticas: `text-sm`, `text-xs`, `text-base` de Tailwind o tokens propios
- [ ] Probar en móvil real al sol

---

## 3.3 Información repetida en Home

**Qué pasa:** "por cobrar" aparece 3 veces:
1. Total por cobrar (tarjeta grande)
2. Texto "De pedidos" dentro de esa tarjeta
3. Tarjeta "Por cobrar" en el Resumen 2×2

**Qué arreglar:**
- [ ] Unificar: una sola tarjeta "Por cobrar" con desglose interno (clientes / de pedidos)
- [ ] Eliminar duplicados visuales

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