---
id: 0021
fecha: 2026-11-23
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [pwa, ajustes, navegacion, alcance]
resumen: Ajustes queda como cáscara definitiva de preferencias y sesión (inventario, Apertura, cerrar sesión); no aloja Clientes ni una lista de funciones futuras.
---

# Ajustes es preferencias y sesión, no una hoja de ruta

## Contexto

La sesión anterior puso Ajustes en la nav inferior con inventario, Apertura,
cerrar sesión y una lista “Próximamente” de cinco funciones que todavía no
existen. La pregunta quedó abierta: ¿es la cáscara definitiva o falta mover
Clientes y otros ajustes?

La lista tenía dos problemas. Prometía funciones que la app no tiene (tema,
respaldo, notificaciones, CRM, caché offline), y el texto “los ajustes
tentativos quedan para otra sesión” era una nota de desarrollo, no algo que el
dueño necesite leer. Clientes, además, es una pantalla de operación: se usa
mientras se vende o se cobra, no cuando se configuran preferencias.

## Decisión

Ajustes contiene solo lo que existe y es preferencia o sesión:

- Inventario: mostrar el valor a costo o a precio de venta (preferencia local).
- El negocio: Apertura.
- Sesión: cerrar sesión.

No hay lista “Próximamente”. Clientes se sigue abriendo desde el Home y no se
mueve a Ajustes. Una función futura entra a Ajustes solo si es una preferencia
del dispositivo o de la sesión; si es operación, tiene su propia pantalla.

## Por qué

- Un ajuste que no existe no es un ajuste: es una promesa. Mostrarla gasta
  confianza y hace que la app parezca a medio terminar.
- Clientes se necesita a un toque durante el trabajo; esconderlo en Ajustes lo
  aleja del flujo de vender y cobrar.
- La página queda corta y honesta. Si mañana se agrega un ajuste real, entra
  con su motivo; no se rellena con un calendario de deseos.

## Consecuencias

- La nav inferior no cambia: Inicio, Movimientos, Vender, Billeteras, Ajustes.
- El Home conserva el acceso a Clientes.
- Una ficha de cliente/CRM futura vive en su propia ruta, no dentro de Ajustes.
- Los ajustes tentativos que se retomen (tema, respaldo, notificaciones, caché
  offline) necesitan una decisión propia y una implementación real antes de
  aparecer en pantalla.

## Descartado

- **Mantener “Próximamente” como motivación**: es una lista de deseos, no una
  función; el dueño no puede usarla.
- **Mover Clientes a Ajustes**: lo aleja del flujo operativo y mezcla operación
  con configuración.
- **Crear ahora las pantallas de tema, respaldo o notificaciones**: no hay
  decisiones tomadas ni necesidad demostrada; sería deuda disfrazada de avance.
