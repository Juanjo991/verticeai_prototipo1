---
id: 2026-11-20-fase0-guardias
fecha: 2026-11-20
tipo: sesion
ambito: verticeai_prototipo1
tags: [guardias, inmutabilidad, numero-venta, migracion]
resumen: Fase 0 cerrada: motivo obligatorio, venta inmutable completa, id protegido, número de venta estable y caja real en gasto; migración 3 aplicada con respaldo.
---

# 2026-11-20 — Fase 0: guardias para la web

**Objetivo:** cerrar los huecos de A/B que la API y la PWA no pueden heredar.

**Hecho**

- `_anular()` y `anular_venta()` exigen motivo no vacío. La base también lo
  exige en los triggers de anulación.
- `trg_venta_inmutable` ahora protege `id`, `creada_en`, `actualizada_en`,
  `numero_mes` y `motivo_anulacion`; solo permite editar borradores o anular
  una confirmada con motivo.
- Los siete triggers de inmutabilidad de plata exigen `NEW.id IS OLD.id` y
  motivo de anulación no vacío.
- `ventas.numero_mes` se guarda y se calcula dentro de la transacción; el
  número no cambia al anular una venta anterior. Índice único por mes.
- El flujo de gasto muestra la caja real del negocio, no el flujo del mes.
- Migración 3 aplicada a `negocio.db`: columna, backfill de 39 ventas, índice y
  20 triggers recreados. Respaldo previo en
  `/tmp/opencode/auditoria_vertice/negocio.db.fase0`.
- 111 pruebas en verde. Datos intactos fila por fila.

**Decisiones**

- El número de venta se persiste y no se reutiliza; una anulada conserva su
  número. Es la única forma de que un comprobante no cambie solo.
- La venta confirmada es inmutable incluso en identidad y auditoría.

**Siguiente**

- Ronda C: cuentas, transferencias, apertura, capital, cuadre y vistas.
- Rotar el token de Telegram, que sigue pendiente y es seguridad.
- Después: API FastAPI, PWA y retiro gradual de Telegram.