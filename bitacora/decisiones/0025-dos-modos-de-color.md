---
id: 0025
fecha: 2026-11-23
tipo: decision
estado: reemplazada por 0029
ambito: verticeai_prototipo1
tags: [tema, color, accesibilidad, pwa, billeteras]
resumen: Dos modos de color (Papel de libro claro y Mostrador de noche oscuro), con Vender como único relleno verde, billeteras de papel con acento y selector local en Ajustes.
---

# Dos modos de color y billeteras de papel

> Reemplazada por [0029](0029-tres-temas-vender-en-tinta.md) en la
> cantidad de temas y en el color de Vender. Se mantiene la preferencia local.

## Contexto

El dueño solo estaba conforme con el verde de Vender (`#1e4d3a`). El fondo
crema (`#f4f0e6`) y las tres billeteras de color completo (tinta, tabaco y
azul sello) no le convencían. Además, la app no tenía modo oscuro y el tema no
se podía cambiar desde Ajustes.

Una investigación externa de referencias de POS y finanzas informales recomendó
separar dos cosas que estaban mezcladas: **el color de la marca** y **el color
de la superficie**. También recomendó no usar tres bloques saturados para las
billeteras, porque compiten con la acción principal y en oscuro terminan casi
invisibles.

## Decisión

- La app tiene dos modos, **Claro** y **Oscuro**, con selector en Ajustes. La
  preferencia es local (`localStorage['vertice.tema']`), por defecto sigue al
  sistema. `html[data-tema]` cambia los tokens de `index.css`.
- **Claro — “Papel de libro”:** fondo verde-gris `#E8EBE3`, superficie
  `#F2F4EE`, tinta `#131A15`, Vender `#1E4D3A`. Se va el crema.
- **Oscuro — “Mostrador de noche”:** fondo `#141A17`, superficie `#1D2521`,
  tinta `#E9EDE6`. Vender sube a `#2E6F54` con borde `#3F8666` para no hundirse;
  el verde de texto sube a `#8CC7A6`. Los primarios y chips oscuros no se
  invierten a crema.
- **Un solo relleno verde:** Vender. Los primarios de otras pantallas usan
  `--accion-fondo` (tinta en claro, verde en oscuro) y los chips activos usan
  tinte verde en oscuro, no tinta invertida.
- **Billeteras:** dejan de ser bloques de color completo. Son pestañas de papel
  (`--superficie`) con borde de control y una regla superior de 3 px del acento:
  Negocio tinta, Bolsillo tabaco, Ahorro sello. El monto va en tinta; el nombre
  lleva el acento. El verde queda libre para Vender.
- **Superficies y controles:** las tarjetas usan `--superficie` sólida; los
  controles (campos, chips, botones) usan `--linea-control` con 3:1, no la línea
  decorativa de 1,3:1.
- **Tema sin destello:** un script inline en `index.html` aplica el tema antes
  del CSS/módulo; `meta theme-color` cambia con el tema.

## Por qué

- El color de las billeteras era decorativo y ambiguo: tabaco significaba
  Bolsillo, fiado y ventas del gráfico. Sacarlo del relleno y dejarlo como acento
  devuelve el verde a la acción.
- En oscuro, un relleno verde `#1E4D3A` sobre `#141A17` tiene 1,9:1 de borde: el
  botón se ve como un agujero. Subirlo +10 de luminosidad conserva el tono y le
  devuelve silueta.
- El crema y el terracota son el cliché “tasteful AI”; el papel verde-gris se
  siente libro de caja sin ser otro beige.
- Los controles necesitan 3:1 para distinguirse; los separadores pueden seguir
  suaves.

## Consecuencias

- `index.css` gana tokens `--superficie`, `--superficie-alta`, `--linea-control`,
  `--foco`, `--accion-fondo`, `--accion-texto`, `--verde-borde` y acentos
  `--tab-*` que ya no son fondos.
- `preferencias.ts` guarda y aplica el tema; `main.tsx` lo aplica antes de
  renderizar; `index.html` evita el destello claro.
- El modo oscuro se prueba con Lighthouse: Accesibilidad 100.
- La elección de tema no viaja al servidor ni a la cuenta; es de este teléfono.
- Las capturas y la percepción cambian; si el papel verde-gris no convence, se
  ajustan tokens, no componentes.

## Descartado

- **Mantener las billeteras de color completo:** tres bloques saturados compiten
  con Vender y en oscuro no pasan.
- **Crema + terracota:** es el cliché que la app ya intentaba evitar.
- **Near-black + verde ácido:** no es el libro de mostrador; es otra estética.
- **Primarios crema en oscuro:** el bug visual más grande del primer intento.
- **Tema automático sin selector:** el dueño pidió poder variarlo en Ajustes.
