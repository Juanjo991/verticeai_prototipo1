# Vértice — prototipo 1

Registro de un negocio informal que compra y vende chocolate a granel: ventas,
compras, gastos, fiado, stock y ganancia. La interfaz será un bot de Telegram
determinístico. Todavía no hay IA ni web.

## Comandos

```bash
python3 crear_db.py                                  # crea negocio.db
python3 -m unittest discover -s tests -t . -v         # pruebas del núcleo
```

`crear_db.py` se niega a sobrescribir una base existente. Para recrearla:
`python3 crear_db.py --forzar`. En producción, define `VERTICE_DATOS` para que la
base viva fuera del código.

## Estructura

```
esquema.sql         11 tablas, 8 vistas, 5 triggers
datos_iniciales.sql configuración de arranque
crear_db.py         crea la base desde cero
nucleo.py           la única puerta de lectura y escritura
tests/              pruebas del núcleo (sin Telegram ni internet)
bitacora/           por qué está así
AGENTS.md           reglas para trabajar en este repo
```

## Reglas del modelo

- Un solo producto: las cantidades van en gramos enteros.
- Una venta es gramos + monto; el costo se congela al confirmar.
- Venta: `borrador` editable, `confirmada` inmutable, `anulada` no cuenta.
- La venta es ingreso; el pago es caja. Fiado = venta sin pago.
- El stock es una suma: compras − ventas confirmadas ± ajustes.
- El reparto es sobre la ganancia; la reinversión se deriva.

## Estado

Núcleo terminado y probado. El siguiente paso son los flujos y el bot de Telegram.
