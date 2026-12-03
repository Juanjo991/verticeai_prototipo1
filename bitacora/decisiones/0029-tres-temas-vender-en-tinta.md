---
id: 0029
fecha: 2026-12-02
tipo: decision
estado: reemplazada por 0032
ambito: verticeai_prototipo1
tags: [tema, color, tipografia, accesibilidad, pwa]
resumen: Tres temas (Papel, Pizarra y Fotocopia blanco y negro); Vender pasa a tinta sólida y el verde desaparece. El rojo queda solo para deuda, pérdida y anulación.
---

# Tres temas y Vender en tinta

## Contexto

El ADR-0025 fijó dos temas (Claro y Oscuro) y un único relleno verde para
Vender. Con el tiempo el verde se usó también para comprar, guardar, entrar y
ahorrar; la auditoría encontró cinco colores compitiendo y un contraste menor
al de la tinta. El dueño pidió además un tercer tema minimalista blanco y negro
al que había que dedicarle más diseño.

## Decisión

- **Tres temas:** `claro` (Papel), `oscuro` (Pizarra) y `mono` (Fotocopia).
  El selector vive en Ajustes y la preferencia es local.
- **Vender deja de ser verde:** `--signal` apunta a `--ink`. La acción principal
  es el bloque de tinta de mayor contraste; el fiado usa contorno doble.
- **El rojo queda reservado** a deuda, pérdida, atraso y anulación. En `mono`
  no hay color: el estado se marca con signo, doble subrayado, trama o texto.
- **Tipografía:** Schibsted Grotesk para la interfaz e IBM Plex Mono para las
  cifras. La cifra manda; el `$` es una marca pequeña.
- **El tema blanco y negro es canónico:** si la jerarquía funciona sin color,
  funciona con color. Las carteras se distinguen por marca (llena, doble,
  punteada) y por el tipo de regla, no por el color.

## Por qué

- Un solo color para todas las acciones no jerarquiza nada. La tinta tiene más
  contraste que el verde y se lee mejor al sol.
- El tema blanco y negro obliga a resolver la información con estructura, no
  con decoración; por eso ordena también los temas con color.
- El dueño pidió explícitamente el tercer tema y aprobó lanzar con Vender en
  tinta.

## Consecuencias

- `--signal` ya no es verde; `btn-primary` es tinta y `btn-secondary` es
  contorno doble.
- `theme-color` y el manifest se sincronizan con los tres fondos.
- El ADR-0025 queda reemplazado en la cantidad de temas y en el color de
  Vender; se mantiene la preferencia local y el seguimiento del sistema para
  claro/oscuro.

## Descartado

- Mantener el verde: competía con la tinta y perdía contraste al sol.
- Hacer el tema blanco y negro como una escala de grises del claro: no tenía
  identidad propia ni resolvía la diferencia entre carteras.
- Una librería de movimiento o de gráficos: CSS, `<dialog>`, View Transitions
  y SVG propio alcanzan y no suman peso.
