---
id: 2026-11-22-revision-post-cierre
fecha: 2026-11-22
tipo: sesion
ambito: verticeai_prototipo1
tags: [revision, auditoria, apertura, idempotencia, pwa, pendientes]
resumen: Revisión completa tras el cierre; 194 pruebas y build OK, con cinco hallazgos verificados sobre apertura, costo del stock, idempotencia vencida, huecos de la PWA y permisos del respaldo.
---

# 2026-11-22 — Revisión después del cierre

**Objetivo:** comprobar que lo corregido en la auditoría está bien y decidir el
siguiente bloque antes de entregar.

**Método**

- Lectura de bitácora, núcleo, API, PWA, esquema y pruebas.
- 194 pruebas en verde; `npm run build` OK; lint sin errores y con 5 warnings de
  `react(set-state-in-effect)`.
- `integrity_check` y `foreign_key_check` OK en la base de prueba.
- API real con Uvicorn y PWA en Chrome: login, Inicio, Vender, Movimientos,
  Cuentas, Clientes, Cobrar y Apertura.
- Pruebas puntuales en bases temporales para confirmar los hallazgos.

**Verificado y correcto**

- Archivos estáticos: no se sirve nada fuera de `web/dist`; las rutas de API
  desconocidas devuelven 404 JSON.
- SQLite entre hilos: conexión por request y prueba real con Uvicorn.
- Idempotencia atómica y numeración del mes: la misma clave no duplica y las
  ventas concurrentes no repiten número.
- Contrato de errores, salud, saldos negativos con advertencia, stock posterior
  y claves estables en Cuentas y Clientes.
- La documentación principal coincide con el estado real: AGENTS, README,
  README de agencia y encabezado de `esquema.sql`; 194 pruebas.

**Hallazgos verificados**

1. Una apertura pendiente se puede editar después de haber registrado
   movimientos, y se puede cerrar sin frase ni clave. Se cambió el bolsillo, el
   ahorro, el stock y el costo, y la apertura quedó confirmada. La protección de
   reabrir solo cubre el estado ya confirmado.
2. Se acepta un costo de stock mayor que cero con cero gramos. El stock queda en
   cero, el costo promedio en cero y `v_cuadre.diferencia` queda igual a ese
   costo: valor fantasma.
3. Si se vende antes de cargar el costo del stock, el margen se muestra como si
   el stock fuera gratis. El núcleo devuelve `hay_costo=false`, pero Vender no
   lo usa.
4. La idempotencia vence a los 7 días, pero la fila no se borra:
   `idempotencia_buscar` la ignora y el `INSERT` choca con la clave primaria.
   Reutilizar una clave vencida devuelve 409 en vez de tratarla como nueva.
5. La PWA no cubre la operación diaria: no hay compras, gastos, ajustes,
   anulación ni pedidos. El bot queda congelado y el panel muestra pedidos
   pendientes sin una pantalla que los abra.
6. Detalles: el respaldo de la migración 6 quedó con permisos 644; `--check` del
   bot no valida el token, solo su presencia; la API no carga el `.env` y el
   README no explica cómo generar `VERTICE_SESION_SECRET`; el tope de 20
   clientes también afecta la pantalla Clientes; los errores de red muestran $0
   o "no te deben nada"; el total de Inicio no coincide con la suma de las tres
   cuentas porque incluye stock y deudas; `anular_distribucion` es código muerto
   por el trigger que congela `distribuciones`.

**No se tocó**

- No se cambió código ni datos. La revisión usó una copia de la base en
  `/tmp/opencode/revision_vertice`.
- No se leyó `.env`.
- No se hizo commit ni push.

**Abierto / decisiones**

- ¿Se bloquea la edición de una apertura pendiente después de movimientos, o se
  permite completar solo los datos que faltan?
- ¿Se rechaza formalmente la venta de $0?
- ¿Se cargan deudas iniciales de clientes?
- ¿Primero las pantallas que faltan o primero el endurecimiento operativo?

**Siguiente propuesto**

1. Saneamiento corto: apertura, idempotencia vencida, aviso de `hay_costo` y
   permisos del respaldo.
2. Pantallas de Comprar, Gasto, Ajuste y Anular; después Pedidos.
3. systemd, Tailscale, respaldo y restauración probados; seguridad pendiente.
