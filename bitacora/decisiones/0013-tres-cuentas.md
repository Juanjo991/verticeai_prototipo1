---
id: 0013
fecha: 2026-11-20
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [cuentas, transferencias, finanzas, esquema, pwa]
resumen: Tres cuentas derivadas (empresa, bolsillo, ahorro), transferencias con motivo, apertura y capital; el ahorro es personal y el stock se valora a costo histórico en el cuadre.
---

# Tres cuentas y transferencias explícitas

## Contexto

El bot calculaba la caja del negocio, el bolsillo y el ahorro en tres lugares
distintos: la caja como flujo de pagos, compras, gastos y distribuciones; el
bolsillo por mes como ingresos + retiros − gastos; el ahorro del lado del
negocio. La PWA necesita una sola verdad para mostrar "cuánto hay" sin que cada
pantalla calcule distinto. Además, el dueño quiere mover plata entre el negocio
y su bolsillo, invertir cuando falta, y ahorrar desde su bolsillo.

## Decisión

- Tres cuentas reales: `empresa`, `bolsillo`, `ahorro`.
- Los saldos son sumas de movimientos, nunca columnas guardadas.
- `transferencias` mueve plata entre cuentas con `desde`, `hacia`, `motivo`,
  `monto` y anulación con motivo. No cambia la ganancia ni la riqueza total.
- Motivos: retiro de ganancia, devolución de inversión u otro (empresa→bolsillo);
  inversión (bolsillo→empresa); ahorro (bolsillo→ahorro y empresa→ahorro como
  atajo de un toque); desahorro (ahorro→bolsillo).
- `aperturas`, `apertura_saldos` y `apertura_stock` guardan con qué arranca el
  negocio. Mientras la apertura esté pendiente, el cuadre se muestra como no
  confiable; se puede operar.
- El ahorro es una cuenta personal, no un activo del negocio.
- La inversión del dueño es capital aportado, no deuda. `v_capital_aportado`
  resta inversiones y devoluciones.
- La utilidad retenida se calcula como ganancia acumulada menos consumo personal
  y retiros de utilidad.
- El stock se valora a costo histórico remanente para el cuadre y a costo
  promedio para la pantalla. No es FIFO.
- `distribuciones` queda congelada como archivo histórico; lo nuevo vive en
  `transferencias`.

## Por qué

- Una sola vista de flujo evita que cada pantalla calcule distinto.
- Mover plata no crea riqueza: las transferencias se cancelan al sumar las tres
  cuentas.
- El cuadre deja de depender de que el stock se valore siempre al mismo precio
  promedio. Con compras a distintos costos, la identidad actual se rompía.
- El ahorro personal no debe inflar los activos del negocio.
- La inversión como capital evita un pasivo ficticio entre el dueño y su propia
  empresa.

## Consecuencias

- `v_donde_esta_la_plata` muestra empresa, bolsillo, ahorro, stock histórico,
  stock promedio, por cobrar y total. Mantiene `caja` y `stock` como alias para
  el bot.
- `v_caja_mensual` usa transferencias y agrega `inversiones`.
- `distribuir()` se conserva como envoltorio de `transferir()` para que el bot
  siga funcionando hasta el retiro.
- La migración 4 convirtió los 6 retiros/ahorros de prueba en 6 transferencias.
  La base de prueba quedó con empresa 21.553.333, bolsillo 146.000, ahorro
  33.000, total 24.719.780 y cuadre 0.
- La API y la PWA heredan cuentas y transferencias sin volver a calcular.

## Descartado

- Doble partida completa: maquinaria de más para tres cuentas.
- FIFO y lotes: el costo promedio congelado ya es una decisión del producto.
- Guardar saldos en columnas: se desincronizan.
- Modelar la inversión como pasivo: un pasivo ficticio con uno mismo.
- Sumar el ahorro a los activos del negocio: el ahorro es personal.