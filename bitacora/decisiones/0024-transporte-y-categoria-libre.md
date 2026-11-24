---
id: 0024
fecha: 2026-11-23
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [gastos, transporte, categorias, migracion]
resumen: Todo el transporte y combustible es gasto del negocio; "Otro" guarda un nombre libre en categoria_detalle sin mezclarlo con la nota.
---

# El transporte es del negocio y “Otro” tiene nombre

## Contexto

El gasto de transporte no se puede trackear por viaje: no hay forma de saber si
Nico iba a entregar tabaco, a la casa o a la universidad. Si una parte se carga
al Bolsillo y otra al Negocio, el número queda inventado y se cuenta dos veces.

Además, “Otro” era un cajón sin nombre. La pantalla solo ofrecía una nota, y la
nota no sirve como categoría: “pesas”, “pocillos” o “bolsas” son gastos
distintos que el dueño quiere ver agrupados.

## Decisión

- **Transporte:** todo el transporte y combustible del vehículo se registra
  como **Gasto del negocio → Transporte**, aunque el viaje sea personal. Se
  quita “Transporte” de las categorías de gasto personal. El vehículo está al
  servicio del negocio y el costo lo asume el negocio.
- **“Otro”:** la categoría base sigue siendo `otro`; se agrega
  `categoria_detalle` (texto, máximo 40 caracteres) para el nombre libre. La
  interfaz exige el nombre cuando se elige “Otro”. La nota sigue separada y es
  opcional.
- **Reportes:** agrupan por `COALESCE(categoria_detalle, categoria)`, así
  “Pesas” aparece como su propia categoría.
- **Migración 9:** agrega la columna a las bases existentes. Las bases nuevas
  la traen desde `esquema.sql`.

## Por qué

- El transporte no es un dato que el sistema pueda calcular; es una política
  del negocio. Si el vehículo es del negocio, todo su costo es del negocio.
- Separar transporte personal y del negocio sin un registro por viaje produce
  números falsos. Es mejor una regla explícita y honesta.
- El nombre libre hace que “Otro” sea útil sin abrir una tabla de categorías
  para un negocio de un solo producto.
- La columna nueva evita pelear con el `CHECK` de `categoria` y conserva las
  tres categorías base para los reportes viejos.

## Consecuencias

- `gastos.categoria_detalle` existe desde la migración 9. Las filas históricas
  quedan con `NULL` y siguen mostrando su categoría base.
- `registrar_gasto` acepta `categoria_detalle` solo cuando la categoría es
  `otro`; el resto de las categorías lo ignora.
- Los gastos personales históricos con “transporte” no se reescriben; dejan de
  ofrecerse para nuevos registros.
- La billetera del Negocio suma “Gastos del mes” agrupados por ese nombre.
- El bot de Telegram, legado, puede seguir guardando `otro` sin detalle; la
  pantalla mostrará “Otro”.

## Descartado

- **Guardar el nombre directamente en `categoria`:** el `CHECK` de la tabla lo
  impide y cambiarlo exige reconstruir la tabla y sus triggers.
- **Usar la nota como categoría:** la nota es para el detalle, no para agrupar.
- **Una tabla de categorías:** demasiado para un negocio de un solo producto.
- **Repartir transporte entre Negocio y Bolsillo por estimación:** inventa un
  dato que no existe.
