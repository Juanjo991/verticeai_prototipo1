---
id: 0020
fecha: 2026-11-23
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [pwa, fecha, zona-horaria, formularios, api]
resumen: La PWA toma la fecha del negocio desde `/api/v1/sesion` (campo `hoy`) y no usa la del teléfono; los formularios y los cálculos de días dependen de ese valor.
---

# La fecha de los formularios es la del negocio, no la del teléfono

## Contexto

Los sellos de tiempo del servidor ya usaban `ahora()` con
`config.zona_horaria`, pero la PWA calculaba la fecha por defecto de Vender,
Comprar, Gasto, Ajuste, Personal y Pedidos con `new Date()` del dispositivo.
La venta 44 quedó con `fecha` 22/11 y `creada_en` 23/11: el formulario y el
servidor estaban en días distintos, y “Vendido hoy” daba 0. Un teléfono en otra
zona horaria (o el servidor en UTC) puede cambiar de día antes o después que el
negocio.

## Decisión

La PWA usa exclusivamente el campo `hoy` que devuelven `GET` y `POST
/api/v1/sesion` (calculado por el núcleo con `config.zona_horaria`). Ese valor
se guarda en memoria en `web/src/tiempo.ts` y alimenta la fecha por defecto de
todos los formularios, `SelectorFecha` (Hoy/Otro) y los cálculos de días
(`diasHasta`, `textoEntrega`). La PWA no usa `new Date()` para fechas del
negocio.

## Por qué

La zona del negocio vive en la base y en el servidor, en un solo lugar. Copiar
la regla en el cliente la duplica y la deja a merced del reloj y la zona del
teléfono. El error ya se vio en datos reales de prueba: una venta del día 22
aparecía creada el 23 y no contaba para el día.

## Consecuencias

- Al entrar o recargar, la app pide `/sesion` y guarda `hoy`; si el negocio
  cambia de zona, el siguiente inicio de sesión ya trae la fecha correcta.
- Sin `hoy` (sin sesión, error de red) los formularios no tienen fecha por
  defecto y no se puede guardar; es preferible a inventar un día.
- El servidor sigue siendo la autoridad: aunque el cliente mande otra fecha, el
  núcleo valida y registra los sellos con `ahora()`.

## Descartado

- Calcular la zona del negocio con `Intl` en el navegador: duplica la regla y
  depende del soporte y del reloj del equipo.
- Usar UTC: tampoco es la fecha del negocio.
- Usar la fecha del servidor sin zona: fue justamente el origen del cruce.
