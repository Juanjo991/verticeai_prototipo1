---
id: 2026-11-22-apertura-simple
fecha: 2026-11-22
tipo: sesion
ambito: verticeai_prototipo1
tags: [apertura, pwa, stock, bolsillo, ahorro, migracion]
resumen: La apertura se carga desde la PWA con bolsillo, ahorro, stock y costo, sin capital ni cuadre; puede quedar pendiente y no bloquea el uso.
---

# 2026-11-22 — Apertura simple desde la PWA

**Objetivo:** que Nico pueda empezar a usar la app con lo que sabe, sin
planillas, sin capital y sin un cuadre que no entiende.

**Decisión**

- La apertura pide solo cuatro datos, todos opcionales:
  - bolsillo,
  - ahorro,
  - gramos de stock,
  - costo de ese stock.
- No se pide capital, fecha ni notas. La fecha se pone sola.
- No se muestra cuadre en la PWA ni en el panel.
- La Caja del negocio empieza en cero; las ventas entran ahí.
- La apertura puede guardarse incompleta y seguir usando la app. El aviso
  “Apertura pendiente” aparece en Inicio y se puede completar después.
- Cerrar la apertura es una acción explícita. Después, reabrirla exige la
  frase `REABRIR CONTABILIDAD` y la clave, y se rechaza si ya hay movimientos.

**Hecho**

- `esquema.sql`: `aperturas.datos_faltantes`.
- `datos_iniciales.sql`: la apertura nace pendiente con los cuatro datos
  faltantes.
- `nucleo.py`: `leer_apertura`, `guardar_apertura`, `reabrir_apertura` y
  `hay_movimientos`.
- API: `GET /api/v1/apertura`, `POST /api/v1/apertura` y
  `POST /api/v1/apertura/reabrir`.
- PWA: pantalla `Apertura`, banner en Inicio, enlace en Cuentas.
- Panel: se quitaron `cuadre` y `capital_neto_clp`; el endpoint `/cuadre`
  queda solo como diagnóstico interno.
- `scripts/migracion_6_apertura.py`: agrega la columna a bases existentes y
  deja respaldo en `backups/`.
- Migración 6 aplicada a `negocio.db`; respaldo en
  `backups/negocio.db.antes-migracion-6`.

**Verificado en Chrome** (base nueva, 390×844)

- Inicio muestra “Apertura pendiente”.
- La pantalla muestra los cuatro campos y el aviso de que se puede completar
  después.
- Se cargaron bolsillo $50.000, ahorro $33.000, stock 2.000 g y costo $18.000.
- Al cerrar: apertura confirmada, total $101.000, stock 2.000 g y costo
  promedio $9/g.
- La vista `v_saldos_cuenta` y `v_stock_actual` reflejan los valores.
- Reabrir con frase y clave funcionó, sin movimientos.

**Pruebas**

- 193 pruebas en verde.
- `npm run build` OK.
- Lint con los 4 warnings preexistentes de `react(set-state-in-effect)`.
- No se tocó la lógica de ventas, stock ni transferencias.

**Pendiente**

- Deudas iniciales de clientes, con su forma de cobro.
- Venta de $0.
- Clientes >20 en la venta.
- Caché de lectura de la PWA.
- La base de prueba actual quedó con una apertura confirmada en cero; para
  probar la pantalla de apertura hay que usar una base nueva o reabrirla antes
  de cargar movimientos.
