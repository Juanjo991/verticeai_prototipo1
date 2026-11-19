---
id: 2026-11-18
fecha: 2026-11-18
tipo: sesion
ambito: verticeai_prototipo1
tags: [esquema, modelo-minimo, chocolate]
resumen: Primera definición del modelo mínimo para el cliente cero; quedan abiertos ajustes de inventario, gastos personales y anulación de ventas.
---

# 2026-11-18 — Modelo mínimo: primera definición

**Objetivo:** definir qué datos guarda la v1 para un negocio informal que compra y
vende chocolate a granel.

**Definido**

- Esquema nuevo, no poda (ADR-0001).
- La venta es gramos y monto, con costo congelado (ADR-0002).
- `personas`: alias como identificador visible, `origen` opcional, `contacto` con el
  nombre de WhatsApp o el usuario de Instagram. Sin teléfono.
- `productos`: una fila con precio de referencia por gramo y stock mínimo. El costo
  no se guarda ahí: sale del promedio de las compras.
- `pagos` separado de `ventas`: la venta es ingreso, el pago es caja.
- `compras` separado de `gastos`: la mercadería cambia de forma, el gasto se va.
- `config` y `_migraciones`.

**Propuesto, sin confirmar**

- `gastos_personales` en tabla aparte, para no contaminar la ganancia del negocio.
- `ajustes` de inventario: faltantes y sobrantes en gramos, sin dinero.
- Reemplazar `correcciones` por anulación de venta: se marca `anulada_en` con motivo
  y se registra de nuevo. La venta no se borra ni se edita.

**Abierto**

- Confirmar los tres puntos propuestos.
- Escribir el DDL y revisarlo antes de tocar `nucleo.py`.
- Decidir qué pasa con `notas`: existe la columna, pero solo la escribirá el agente.

**Aprendido**

- El esquema heredado no es solo grande: no puede representar una venta a trato sin
  perder pesos.
- La simplicidad del modelo no está en tener menos tablas, sino en que cada tabla
  corresponda a algo que el dueño dice en voz alta.

## Segunda pasada — finanzas y estado de venta

**Definido**

- Origen con tres botones: universidad, amigo, otro (texto libre). Sin marketplace ni
  Instagram como origen: el negocio no tiene presencia digital.
- `stock_minimo` es un umbral de aviso, opcional. No tiene relación con clientes
  frecuentes.
- El reparto de fin de mes se hace sobre la **ganancia**, no sobre la caja.
- `distribuciones` registra el reparto: reinversión (queda), retiro (sale al bolsillo)
  y ahorro (sale a una alcancía aparte).
- La política de porcentajes vive en `config` y la confirma el dueño cada mes.

**Propuesto, sin confirmar**

- `ventas.estado`: `borrador` (editable), `confirmada` (inmutable), `anulada`.
- El borrador no cuenta para stock ni ingreso; se confirma al entregar. Resuelve el
  caso de anotar 150 g y que el cliente cambie a 200 g antes de la entrega, sin
  tabla de correcciones.

**Abierto**

- Confirmar estado de venta y distribuciones.
- Escribir el DDL y revisarlo antes de tocar `nucleo.py`.
