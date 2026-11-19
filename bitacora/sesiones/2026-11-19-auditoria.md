---
id: 2026-11-19-auditoria
fecha: 2026-11-19
tipo: sesion
ambito: verticeai_prototipo1
tags: [auditoria, esquema, nucleo, pruebas]
resumen: Auditoría interna y externa; se corrigen fechas, anulaciones, merma, fiado, medio de pago, alias y se amplía el núcleo a 27 pruebas.
---

# 2026-11-19 — Auditoría y correcciones de fondo

**Objetivo:** revisar el esquema, el núcleo y el plan del bot antes de cablear
Telegram.

**Hecho**

- Un subagente hizo la auditoría interna (esquema, núcleo, pruebas, plan) y la
  externa (python-telegram-bot 22.8, límites de Telegram, competencia, UX).
- Se separó `ventas.fecha` (entrega real) de `ventas.fecha_entrega` (promesa). Al
  confirmar un pedido, la venta y el pago usan la misma fecha (ADR-0006).
- Se agregó anulación con motivo a compras, gastos, gastos personales, ingresos,
  ajustes, distribuciones y pagos. Las vistas filtran; anular una venta anula sus
  pagos con un trigger (ADR-0007).
- La merma guarda su costo y se muestra como consumo personal; **no** se resta de la
  ganancia (ADR-0010 reemplaza a ADR-0008).
- Se corrigió chocolate por tabaco en los archivos vivos, sin reescribir la
  bitácora (ADR-0009).
- Fiado exige cliente; el pago usa efectivo o transferencia, nunca “fiado”.
- Alias normalizado sin tildes para buscar y comparar.
- Validación de fechas ISO y de la configuración al arrancar.
- Se agregaron las consultas que el bot necesita: personas paginadas, deuda y
  ticket por cliente, ventas y pagos de hoy, deudas, resumen personal, proveedores
  recientes, pedidos y total en “dónde está la plata”.
- Se reescribieron las pruebas: 27 en verde.
- `crear_db.py` deja la base en 600 y limpia `-wal`/`-shm` al recrear.

**No se cambió**

- El precio de referencia queda en 2.000 por gramo, por decisión del dueño.
- El esquema sigue sin tabla de productos, de proveedores ni de estados del bot.

**Pendiente**

- La apertura arranca en cero (`apertura_desde` en config); falta decidir si se
  cargan stock, caja y deudas iniciales en la v1.1.
- Compras a crédito y pagos parciales al entregar: v1.1.
- En el bot: autorización por chat, token de estado en los callbacks, paginación de
  pedidos y deudas, escape de HTML, `/help` y `/cancel`, y la tarea de 10 minutos.

**Aprendido**

- Las dos cosas que más rompían el modelo no eran de código: la fecha de la venta y
  la corrección de los movimientos.
- El auditor confirmó que `python-telegram-bot[job-queue]==22.8` existe y que la
  edición híbrida y la tarea de inactividad son viables.
