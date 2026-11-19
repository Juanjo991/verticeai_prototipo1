# Vértice — prototipo 1

Registro de un negocio informal que compra y vende tabaco a granel: ventas,
compras, gastos, fiado, stock y ganancia. La interfaz será un bot de Telegram
determinístico. Todavía no hay IA ni web.

## Comandos

```bash
python3 crear_db.py                                  # crea negocio.db
python3 -m unittest discover -s tests -t . -v         # 42 pruebas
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
reportes.py         respuestas para el bot (sin SQL)
tests/              pruebas del núcleo y de los informes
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
- La merma y el consumo personal bajan el stock y se muestran aparte; no restan la
  ganancia.
- Todo movimiento de plata se anula con motivo; nada se borra.
- El stock es una suma: compras − ventas confirmadas ± ajustes.
- El reparto es sobre la ganancia; la reinversión se deriva.

## Estado

Núcleo y capa de informes terminados, con 42 pruebas. El siguiente paso es el bot de
Telegram.
