# Vértice — prototipo 1

Registro de un negocio informal que compra y vende tabaco a granel: ventas,
compras, gastos, fiado, stock y ganancia. La interfaz será un bot de Telegram
determinístico. Todavía no hay IA ni web.

## Comandos

```bash
python3 crear_db.py                                  # crea negocio.db
python3 -m unittest discover -s tests -t . -v         # 27 pruebas del núcleo
```

`crear_db.py` se niega a sobrescribir una base existente. Para recrearla:
`python3 crear_db.py --forzar`. La base queda con permisos 600. En producción,
define `VERTICE_DATOS` para que viva fuera del código.

## Estructura

```
esquema.sql         11 tablas, 9 vistas, 7 triggers
datos_iniciales.sql configuración de arranque (Nico, tabaco, 2.000/g)
crear_db.py         crea la base desde cero
nucleo.py           la única puerta de lectura y escritura
tests/              pruebas del núcleo (sin Telegram ni internet)
bitacora/           por qué está así
AGENTS.md           reglas para trabajar en este repo
```

## Reglas del modelo

- Un solo producto: las cantidades van en gramos enteros.
- Una venta es gramos + monto; el costo se congela al confirmar.
- `fecha` es la fecha real de la venta; `fecha_entrega` es la promesa del pedido.
- Venta: `borrador` editable, `confirmada` inmutable, `anulada` no cuenta.
- La venta es ingreso; el pago es caja. Fiado exige cliente.
- La compra no es gasto; el gasto personal no es gasto del negocio.
- La merma es una pérdida y se resta de la ganancia.
- Todo movimiento de plata se anula con motivo; nada se borra.
- El stock es una suma: compras − ventas confirmadas ± ajustes.
- El reparto es sobre la ganancia; la reinversión se deriva.

## Estado

Núcleo terminado y probado con 27 pruebas. La base está vacía y arranca desde la
fecha de apertura. El siguiente paso son los reportes y el bot de Telegram.
