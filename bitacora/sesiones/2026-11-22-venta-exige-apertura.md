---
id: 2026-11-22-venta-exige-apertura
fecha: 2026-11-22
tipo: sesion
ambito: verticeai_prototipo1
tags: [apertura, venta, stock, costo, pwa, idempotencia, respaldo]
resumen: Vender exige el par stock/costo; la apertura congela lo conocido después de movimientos, la idempotencia vencida se purga y el respaldo queda con permisos privados.
---

# 2026-11-22 — Vender exige stock y costo

**Objetivo:** cerrar los huecos de la Tanda 1 antes de agregar pantallas: que una
venta no se registre sin costo, que la apertura no se pueda reescribir después
de un movimiento y que una clave de idempotencia vencida no bloquee una
operación nueva.

**Decisión**

- ADR-0018: una venta confirmada exige el par stock/costo de la apertura.
- `0 g + $0` es válido y significa “no hay stock”.
- Los gramos y el costo se cargan juntos; si hay gramos, el costo tiene que ser
  mayor que cero.
- Después del primer movimiento real, los datos conocidos de la apertura quedan
  congelados; solo se completan los que faltaban.
- Un pedido en borrador no cuenta como movimiento y no congela la apertura.

**Hecho**

- `nucleo.py`:
  - `leer_apertura()` expone `puede_vender`.
  - `guardar_apertura()` valida el par, congela lo conocido después de
    movimientos, conserva `notas` y `capital_aportado_clp`, mantiene la fecha en
    los guardados parciales y la actualiza al cerrar, y calcula los faltantes
    sobre el estado final.
  - `hay_movimientos()` deja de contar los pedidos en borrador.
  - `registrar_venta()` y `confirmar_pedido()` se bloquean si falta el par.
  - `idempotencia_guardar()` borra las claves vencidas antes de insertar.
- API: la venta bloqueada devuelve 409 con código `estado`; no se agregaron
  rutas.
- PWA:
  - Apertura: un solo bloque de stock y costo, un solo check “No lo sé
    todavía”, validación local y clave de idempotencia estable.
  - Vender: pantalla de bloqueo con enlace a Apertura, aviso cuando no hay
    costo y aviso en el resultado de la venta.
  - Inicio: el banner distingue “falta stock y costo” de “apertura pendiente
    por bolsillo/ahorro”.
  - Tipos: `Apertura.puede_vender` y `VentaCreada.hay_costo`.
- `scripts/migracion_6_apertura.py`: el respaldo queda 600 y su carpeta 700.
- `scripts/datos_prueba.py` y `scripts/prueba_grande.py`: preparan la apertura
  en cero si está pendiente.
- Documentación: ADR-0018, nota en ADR-0016, AGENTS, README y README de
  agencia.

**Verificado en Chrome**

- Base nueva pendiente: Inicio avisa “Falta stock y costo”; Vender muestra la
  pantalla de bloqueo; Apertura muestra el par como un solo dato.
- Cerrar con `0 g + $0` funciona; Vender se abre y avisa que el margen no es
  confiable.
- Base con costo cargado: Vender no muestra el aviso de costo.
- Resultado de la venta sin costo: muestra el aviso de margen.

**Pruebas**

- 209 pruebas en verde.
- `npm run build` OK.
- Lint sin errores; quedan los 5 warnings de `react(set-state-in-effect)`.
- Migración 6 probada sobre una copia sin `datos_faltantes`: respaldo 600 y
  carpeta 700.

**Pendiente**

- Procedimiento aparte para corregir un dato conocido de la apertura después de
  movimientos.
- Pantallas de compras, gastos, ajustes, anulación y pedidos.
- El resto de la lista de cierre: sistema, Tailscale, respaldo/restauración,
  seguridad y caché de lectura.
- No se hizo commit ni push.
