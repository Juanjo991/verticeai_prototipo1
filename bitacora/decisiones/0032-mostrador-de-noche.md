---
id: 0032
fecha: 2026-12-03
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [diseno, tema, color, inicio, pwa]
resumen: La PWA pasa a un diseño oscuro cálido por defecto, con bloques teñidos y redondeados, botones en píldora y un color por cartera; el Inicio queda en carteras, quién debe y resumen, sin botones de operar. Reemplaza a 0029 y deja sin efecto las acciones del Inicio de 0031.
---

# Mostrador de noche: diseño v2 e Inicio por carteras

## Contexto
El dueño revisó la v1 en su teléfono y la encontró "barata" y "fome":
esquinas rectas, cajas con borde en todas partes, letra chica y el mismo patrón
repetido en todas las pantallas. Le gusta más Catalina (bloques redondeados,
pestañas en píldora, color con significado), pero pidió tonos oscuros y no rosado.

## Decisión
- Tema **oscuro** por defecto, sin seguir al sistema: carbón cálido `#13110f`,
  nunca negro puro. Claro y blanco y negro siguen disponibles en Ajustes.
- Bloques **sin borde**, separados por fondo teñido; radios 14 (controles),
  20 (bloques), 24 (hojas); botones, chips y pestañas en **píldora**.
- **Un color por cartera**: Negocio salvia, Bolsillo miel, Ahorro azul. El rojo
  sigue reservado a deuda, pérdida y anulación. El botón principal es crema.
- En el tema blanco y negro no hay color y los bloques recuperan el borde
  (`--card-border`).
- Títulos más grandes (36 / 26 / 20). La letra de máquina queda para las cifras.
- **Inicio**: carteras grandes (Negocio protagonista; Bolsillo y Ahorro lado a
  lado), después lo accionable (**Te deben**: los tres clientes que más deben,
  con acceso a su ficha y a Cobrar; pedidos por entregar) y al final el
  **Resumen** (vendido y cobrado hoy, stock, consumo del mes). Abajo, Vender y
  Consumo. Sin los botones Cobrar, Costo, Comprar y Pedido: lo del negocio se
  hace en el Negocio.

## Por qué
Lo pidió el dueño tras usarla. Lo que hacen las apps de finanzas con modo
oscuro (fondo no negro, acentos desaturados) y las herramientas de cobranza
(lista de a quién cobrar primero, ordenada por monto, a un toque de la ficha)
coincide con lo que pidió.

## Consecuencias
- El estilo vive en los tokens de `web/src/index.css`; una pantalla nueva hereda
  el diseño si usa `.card`, `.metrica`, `.cartera`, `.lista-bloque`, `.btn`, `.chip`.
- El panel trae `deudores` (núcleo `deudores()`).
- Queda pendiente: Negocio como CRM con fichas de clientes y Cobrar adentro.

## Descartado
- Copiar la paleta de Catalina (rosado): el dueño la descartó.
- Seguir el tema del sistema del teléfono: el dueño pidió oscuro.
- Negro con verde ácido: es la estética genérica de las apps hechas por IA.
