---
id: 2026-12-01
fecha: 2026-12-01
tipo: sesion
ambito: verticeai_prototipo1
tags: [css, design-system, frontend, tokens, ux]
resumen: Un solo sistema de diseño: migradas las clases huérfanas (titulo/boton/tarjeta/dona/barra) al Contrato v1.0, unificados los tokens borrando los alias españoles, toast con diseño propio y grilla de nav corregida. Cero clases y cero tokens usados sin definir.
---

# 2026-12-01 — Un solo sistema de diseño

**Objetivo:** arreglar la desconexión entre el CSS reescrito ("Design System
Contract v1.0") y los componentes, que dejó clases usadas sin definición desde
el commit `a095c82` (25-nov). Decisión del dueño: **migrar todo al sistema
nuevo**, no reintroducir las clases viejas.

## Hecho

- **Clases huérfanas migradas** (37 archivos, ~180 reemplazos):
  - `titulo` (66 usos) → `.text-h2` (títulos de página) / `.text-h3` (secciones)
    / `num font-bold` (números grandes de éxito) / `.text-hero` (portada de
    Entrar). Se quitaron los tamaños Tailwind redundantes.
  - `boton`/`boton-ghost`/`boton-sm` (34) → `.btn btn-md|btn-sm` +
    `btn-outline`/`btn-ghost` según contexto. `BotonVolver` quedó con el nuevo
    sistema por defecto.
  - `tarjeta` (11) → `.card` (sin cambios de padding: `.tarjeta` tampoco lo tenía).
  - `dona`/`dona-centro` → `.donut`/`.donut-center`; `barra`/`barra-marca` →
    `.progress-bar`/`.progress-fill(-primary|-danger)`/`.progress-mark`.
  - Verificación: **cero clases usadas sin definir** en `src/`.
- **Tokens unificados:** canon = nombres del Contrato v1.0 (`--ink`, `--signal`,
  `--destructive`, `--action-secondary`, `--accent-neutral`, `--pending`,
  `--surface-raised`, `--border`). Borrados los 9 alias españoles de `index.css`
  y reemplazados sus ~340 usos en TSX. Los alias apuntaban a los mismos valores:
  sin cambio visual. **Cero tokens usados sin definir.**
- **Toast con diseño propio** (auditoría 3.5): `.toast-container`/`.toast` con
  animación real, borde por tipo, ícono, `role="alert"` solo para error y
  `role="status"` para el resto. Ya no tapa la nav (el CSS nuevo lo posiciona
  sobre ella).
- **Grilla de la nav:** `repeat(3, 1fr)` → `repeat(4, 1fr)`; Ajustes caía a una
  segunda fila.
- **Excepción documentada:** los 14 `style={{}}` restantes son valores dinámicos
  (anchos, conic-gradient calculado, colores por índice); no se declaran como
  clase estática.
- **Pruebas:** `npm run build` pasa; oxlint en 28 warnings (ninguno nuevo);
  251 pruebas backend pasan; humo real: API + salud + dist servido + bundle 200.

## Hecho después (misma fecha)

- **Home:** fuera el saludo "Hola {nombre}"; "Vendido hoy / Cobrado hoy" suben a
  dos tarjetas `.metrica` justo debajo de "Total disponible" (monto grande en
  `num` + sublínea con cantidad); fuera el footer gris que las escondía.
- **Tipografía, Etapa 1:** eliminados los 25 textos bajo 12px
  (`0.56/0.62/0.66/0.68rem`): los que tenían `.etiqueta` recuperaron sus 12px al
  quitar el override, el resto pasó a `.text-micro`; nav y `.bar-label` a 12px.
  Verificado en el CSS compilado: ningún `font-size` bajo 0.75rem.

## Falló / se descartó

- Descartado reintroducir las clases viejas como alias (decisión del dueño):
  deja el sistema partido y contradice la auditoría 3.4.

## Aprendido

- El rewrite del 25-nov migró el CSS pero no los componentes; el daño se veía
  solo al usar la app (títulos sin tipografía, botones como texto plano) y ni
  la auditoría ni las pruebas lo detectaron. Un diff de clases usadas vs
  definidas lo detecta en segundos.
- Los 6 tokens sin uso restantes (`--dur-slow`, `--radius-full`, `--radius-none`,
  `--space-0`, `--space-8`) son la escala declarada del contrato, no restos:
  se dejan.

## Decisiones

- [decisión] Un solo sistema: el Contrato v1.0 de `index.css` es el canon de
  clases y tokens; los nombres en inglés son los definitivos.
- [decisión] Los `style={{}}` con valores dinámicos se mantienen como excepción
  legítima.

## Siguiente

- Resto de Fase 4: Home (Vender arriba), tipografía mínima legible, duplicados
  de "por cobrar", enlace Negocio → `/negocio`, microinteracciones.
- Fases 2 y 3 de la auditoría.
