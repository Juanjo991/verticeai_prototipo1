---
id: 0022
fecha: 2026-11-23
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [configuracion, precio, stock, alertas, pwa]
resumen: El precio de venta por gramo y el stock mínimo se editan desde Ajustes con una lista blanca de config; el precio no reescribe ventas y el mínimo dispara un aviso en el Home.
---

# Precio de venta y stock mínimo editables desde Ajustes

## Contexto

`config` ya tenía `precio_referencia_gramo = 2000` y `stock_minimo_g = 0`, y el
núcleo ya usaba el precio para sugerir el monto de una venta y valorizar el
stock. También existía `alerta_stock()`, pero no se mostraba en ninguna pantalla.
Cambiar esos valores exigía un `UPDATE` a mano en la base.

El dueño necesita dos cosas operativas: ajustar el precio cuando cambie el
mercado y que la app le avise cuando el stock esté por acabarse. Ninguna de las
dos justifica una tabla nueva; son configuración del negocio.

## Decisión

- `GET /api/v1/config` lee `precio_referencia_gramo` y `stock_minimo_g`.
- `PATCH /api/v1/config` los edita con `Idempotency-Key`. La lista de claves
  editables es cerrada (`CLAVES_CONFIG_EDITABLES`): el resto de la configuración
  sigue cambiándose con la base o una migración.
- El precio es una **referencia**: sugiere el monto de las próximas ventas y
  valoriza el stock actual. No reescribe ventas ya guardadas; en Vender se puede
  cobrar otro monto.
- El stock mínimo es un umbral de aviso. `0` significa sin aviso. Si el stock
  queda en el mínimo o debajo, el Home muestra una alerta con enlace a Comprar.
- El panel del Home devuelve también `alerta_stock`, `consumo_propio_mes` y
  `dias_stock` para el resumen.

## Por qué

- La configuración ya existía y ya era la fuente de verdad del precio. Faltaba
  la puerta, no el modelo.
- Editar desde Ajustes evita tocar SQL a mano y deja un camino repetible.
- El precio no debe reescribir la historia: la venta confirmada es inmutable y
  su costo y margen ya quedaron congelados.
- El aviso de stock convierte un cálculo que ya existía en una acción concreta:
  comprar antes de quedarse sin mercadería.

## Consecuencias

- `Ajustes` suma una sección “Precios y stock” con dos campos y un botón de
  guardar; el Home suma el aviso y un resumen con stock (y días estimados) y
  consumo propio.
- Cambiar el precio mueve la valorización del stock y el monto sugerido, no las
  ventas ni la ganancia histórica.
- El consumo propio se calcula por el motivo del ajuste, que es texto libre; se
  compara normalizado (“Consumo personal” / “consumo personal”). Si se agrega
  una categoría al ajuste, esa consulta se reemplaza por la categoría.
- Toda clave nueva editable necesita entrar en la lista blanca y tener prueba.

## Descartado

- **Dejar el precio fijo en 2.000 y cambiarlo con SQL**: no es una opción para
  el dueño y se presta a errores.
- **Crear una tabla `precios` o `preferencias`**: la configuración ya existe;
  una tabla nueva agrega migración sin resolver nada.
- **Recalcular las ventas históricas al cambiar el precio**: rompería la
  inmutabilidad de la venta confirmada y su margen.
- **Exponer toda la configuración**: `zona_horaria`, `moneda` y otras claves
  pueden romper fechas o formatos; solo se editan las dos que el negocio usa.
