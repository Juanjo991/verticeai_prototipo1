---
id: 2026-11-18-costos
fecha: 2026-11-18
tipo: sesion
ambito: verticeai_prototipo1
tags: [costos, finanzas, ingresos, reparto]
resumen: Se aclara el costo congelado, se agregan ingresos extra, se elimina la política fija de porcentajes y la reinversión pasa a ser un valor derivado.
---

# 2026-11-18 — Costos, ingresos y reparto

**Contexto:** continúa la definición del modelo mínimo del cliente cero.

**Definido**

- El costo por gramo es el promedio ponderado de las compras (total gastado ÷ total
  gramos comprados). Cada venta guarda una copia de ese promedio: el costo congelado.
- No se usa FIFO: no se rastrean lotes. Se elige promedio por simplicidad.
- El stock sin vender es capital, no ganancia ni pérdida.
- Ganancia = ventas confirmadas − costo congelado − gastos del negocio.
- Caja = pagos − compras − gastos − retiros − ahorro.
- `ingresos` para trabajo o ingresos ajenos a la venta de chocolate; quedan fuera de
  la ganancia del negocio.
- `stock_minimo` lo define el dueño junto al agente. Por defecto, 0 (sin aviso).
- `config` es un cajón clave-valor para parámetros que cambian sin tocar código.
- No hay porcentajes fijos de reparto: el sistema muestra el reparto real.
- `distribuciones` guarda solo `retiro` y `ahorro`. La reinversión se deriva:
  ganancia − retiros − ahorro.
- El reporte de "dónde está la plata" muestra caja, stock, por cobrar, ahorro y
  bolsillo, para que nada parezca perdido.

**Propuesto, sin confirmar**

- `ventas.estado`: `borrador` (editable, no cuenta), `confirmada` (inmutable),
  `anulada` (no cuenta).

**Abierto**

- Confirmar el estado de venta.
- Escribir el DDL y revisarlo antes de tocar `nucleo.py`.

**Aprendido**

- La plata no desaparece: cambia de lugar. El reporte tiene que mostrarlo.
- Para este cliente, el agente es una interfaz para pensar y consultar; la memoria es
  un extra, no un requisito.
