---
id: 2026-11-21-auditoria-pre-produccion
fecha: 2026-11-21
tipo: sesion
ambito: verticeai_prototipo1
tags: [auditoria, seguridad, api, pwa, contabilidad, despliegue]
resumen: Auditoría en dos fases antes de probar con datos reales; 2 P0 y 5 P1 confirmados en ejecución real, con la identidad contable sana solo en el dataset de prueba.
---

# 2026-11-21 — Auditoría antes de probar con datos reales

**Objetivo:** revisar todo el sistema (base, núcleo, bot, API, PWA, pruebas,
bitácora y documentación) antes de cargar datos reales o publicar por Tailscale.

**Método**

- Primera pasada completa del auditor principal: lectura de todos los archivos,
  138 pruebas, build, lint, API real con Uvicorn y PWA en Chrome móvil.
- Segunda pasada de un subagente con instrucciones explícitas, sobre copias en
  `/tmp/opencode/auditoria_vertice/`. No se tocó `negocio.db`; no se leyó el
  contenido de `.env`.
- Los hallazgos nuevos del subagente que cambian decisiones fueron reproducidos
  otra vez por el auditor principal antes de aceptarlos.

**Hecho (verificado)**

- 138 pruebas OK, `npm run build` OK, `integrity_check` y `foreign_key_check`
  OK; identidad contable con datos de prueba: diferencia 0.
- La base del repo tiene datos de prueba (43 ventas, 8 personas, 3 compras), no
  datos reales.
- P0-01: la ruta catch-all de la API sirve cualquier archivo sin sesión
  (`//etc/passwd`, `/%2fetc/passwd`, `.env`, `negocio.db`, `nucleo.py`).
- P0-02: la conexión SQLite se crea en un hilo y se usa en otro; con peticiones
  concurrentes reales aparecen 500 por `SQLite objects created in a thread`.
- P1-01: la idempotencia no es atómica; dos hilos con la misma clave y cuerpo
  crean dos gastos (y dos ventas si el intercalado lo permite).
- P1-02: `v_capital_aportado` ignora la apertura; con empresa 100.000, stock
  10.000 y capital 110.000, `v_cuadre.diferencia` da 110.000. El aviso de
  "cuadre no confiable" de ADR-0013 no existe en código.
- P1-03: la PWA muestra el stock anterior como "Stock después" (2.210 g en
  pantalla, 1.910 g reales tras vender 300 g).
- P1-04: "Otra venta" conserva formulario y `Idempotency-Key`; guardar de nuevo
  muestra "Guardado" pero no crea una venta (47 antes y 47 después).
- P1-05: anular una transferencia después de gastar deja el bolsillo en −1.000;
  anular una venta después de gastar deja la empresa en −5.000. Compras y
  gastos sin caja no tienen barrera.
- P1-06: el bot mueve el ahorro desde empresa; la PWA desde bolsillo.
- P1-07: `transferir` y `crearCliente` generan una clave nueva por llamada; un
  reintento puede duplicar una transferencia.
- P2: `/api/v1/no-existe` devuelve `index.html` 200; se acepta venta de $0 en
  núcleo, bot y API; `/salud` da 200 con tablas faltantes; `--check` no valida
  el token; copiar solo el `.db` con WAL perdió 3 ventas (46 vs 49);
  `parsear_monto("1.5")` devuelve 15 y `("6000.50")` devuelve 600.050.
- Documentación desactualizada: AGENTS/README dicen "no hay web"; `esquema.sql`
  dice 11 tablas; el README externo dice 70 pruebas.

**Falló / se descartó**

- Ningún hallazgo del auditor principal quedó refutado.
- Se matizó la idempotencia de ventas: según el intercalado puede dar dos filas
  o un 409 por `ux_ventas_numero_mes`.
- La venta de $0 no es solo de la API: también la aceptan el núcleo y el bot.
- El "healthcheck" existe, pero no prueba el esquema ni convierte configuración
  inválida en 503.

**Aprendido**

- `TestClient` no reproduce el threadpool de Uvicorn: 138 pruebas verdes no
  cubren concurrencia, seguridad de rutas ni apertura real.
- Una prueba que usa la base sin apertura no puede ver el bug de apertura.
- Las promesas de los ADR (cuadre no confiable, una conexión por hilo,
  idempotencia conservada, caché de lectura) hay que contrastarlas con código,
  no con la intención escrita.

**Decisiones**

- Ninguna decisión de corrección tomada todavía. El orden se conversa después
  de leer este informe.

**Siguiente**

- Decidir si se arranca por la Fase 0 (P0-01, P0-02 y rotar el token) antes de
  cualquier prueba con datos reales o exposición por Tailscale.
- Informe completo del subagente:
  `/tmp/opencode/auditoria_vertice/informe_subagente.md`.
