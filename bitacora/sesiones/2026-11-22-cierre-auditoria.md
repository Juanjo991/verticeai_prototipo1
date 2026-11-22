---
id: 2026-11-22-cierre-auditoria
fecha: 2026-11-22
tipo: sesion
ambito: verticeai_prototipo1
tags: [cierre, auditoria, api, pwa, pendientes]
resumen: Cierre de la sesión de auditoría y correcciones; 194 pruebas, PWA con apertura y cobrar, y lista completa de pendientes antes de entregar.
---

# 2026-11-22 — Cierre de la sesión de auditoría

**Objetivo:** dejar el sistema en un estado coherente después de la auditoría y
documentar todo lo que falta antes de entregarlo a Nico.

## Hecho

### Seguridad y estabilidad de la API

- P0-01: la PWA ya no sirve archivos fuera de `web/dist`; rutas absolutas,
  `..`, `.env`, bases y código quedan en 404. Las rutas de API desconocidas
  devuelven 404 JSON.
- P0-02: SQLite ya no falla entre hilos; conexión por request con
  `check_same_thread=False` y prueba real con Uvicorn.
- P2-06: healthcheck real; comprueba base, configuración, tablas y vistas, y
  responde 200/503 sin filtrar detalles.
- P2-12: contrato de errores con códigos (`validacion`, `no_encontrado`,
  `conflicto`, `saldo`, `estado`), sin mensajes internos de SQLite.
- P1-01: la idempotencia, la acción y la respuesta se confirman en una sola
  transacción; la numeración del mes también queda protegida.
- P1-03/P1-04: “Stock después” muestra el stock real y “Otra venta” reinicia
  formulario, cálculo y clave.
- P1-05: los saldos negativos se permiten con advertencia visible; las
  transferencias nuevas sin saldo siguen bloqueadas.
- P1-07: Cuentas y Clientes conservan la `Idempotency-Key` mientras el
  formulario no cambie.

### Apertura y cobrar

- Apertura simple desde la PWA: bolsillo, ahorro, stock y costo del stock.
  Sin capital, sin cuadre, sin fecha manual y sin notas.
- La apertura puede quedar pendiente y no bloquea el uso.
- Se cierra explícitamente; reabrir exige frase y clave, y se rechaza si hay
  movimientos.
- Pantalla Cobrar para ventas fiadas, con pagos totales o parciales.
- Migración 6 y respaldo en `backups/negocio.db.antes-migracion-6`.

### Documentación

- `AGENTS.md`, `README.md`, el README de `agencia/verticeai` y el encabezado
  de `esquema.sql` actualizados.
- ADR-0016: apertura simple.
- ADR-0017: saldos negativos con advertencia.
- 194 pruebas en verde; `npm run build` OK; lint con los warnings preexistentes
  de `react(set-state-in-effect)`.

## Estado actual

- PWA: login, Inicio, Vender, Movimientos, Cuentas, Clientes, Cobrar y
  Apertura.
- API: autenticación, lectura, escritura, idempotencia, errores, salud y
  apertura.
- Base de prueba migrada hasta la versión 6. Su apertura está confirmada en
  cero; para probar la pantalla de apertura hay que usar una base nueva o
  reabrirla antes de cargar movimientos.
- El bot de Telegram queda congelado como legado. El token anterior fue
  revocado; falta verificar que el token nuevo esté en `~/developer/.env` y que
  el bot arranque.
- No se hizo commit ni push.

## Falló / se descartó

- Script de terminal como camino principal de la apertura: se descartó; la
  apertura se hace desde la PWA.
- Pedir capital o mostrar cuadre en la app: se descartó. Queda como diagnóstico
  interno en la base.
- Cargar deudas viejas como una venta sin movimiento de stock: se descartó.
  Contaminaría ventas, stock y ganancia.
- Bloquear la app hasta completar la apertura: se descartó; el aviso no impide
  usar el sistema.

## Pendiente antes de entregar

### Producto

- Definir si se cargan deudas iniciales de clientes. Si sí, necesitan tabla
  propia y una forma de cobrarlas; no se resuelven como venta sin stock.
- Decidir si se rechaza formalmente la venta de $0. Hoy el núcleo y la API la
  aceptan; la PWA la bloquea.
- Cargar más de 20 clientes en la pantalla de venta; hoy Vender filtra solo los
  primeros 20.
- Implementar la caché de lectura de la PWA; el service worker hoy solo cachea
  el shell.
- Revisar la semántica de “Ahorro” entre Telegram y PWA. Telegram queda legado;
  la PWA usa `bolsillo → ahorro`.

### Operación

- systemd para API y bot, con `EnvironmentFile` y reinicio controlado.
- Publicar por Tailscale Serve con HTTPS y `VERTICE_COOKIE_SECURE=1`.
- Respaldos con `sqlite3 .backup` o `VACUUM INTO` y una restauración probada.
- Migraciones reproducibles para otras bases; hoy la migración 6 es un script
  puntual.
- Single-instance y logs con rotación.
- Verificar el bot con el token nuevo.

### Seguridad

- Rate limit de login más robusto y con cota.
- Revocación de sesión o expiración más corta; hoy el logout solo borra la
  cookie.
- Proteger o deshabilitar `/api/docs` y `/api/openapi.json` en producción.
- Cabeceras de seguridad y `Cache-Control: no-store`.
- Declarar `Idempotency-Key` como requerida en OpenAPI; hoy falta la clave da
  400 y el contrato la muestra opcional.

### Calidad

- Pruebas automatizadas del frontend y `strict` en TypeScript.
- CI, cobertura y auditoría de dependencias.
- Revisar el endpoint interno `/cuadre`: la PWA ya no lo usa y puede no cerrar
  con la apertura simplificada.
- Actualizar el `.gitignore` para logs y archivos temporales si aparecen.

## Siguiente

1. Probar la PWA en el teléfono con una base nueva y el token nuevo.
2. Cerrar systemd, respaldo/restauración y Tailscale.
3. Decidir deudas iniciales y venta de $0.
4. Recién después, sumar pantallas que faltan o endurecer la seguridad.
