---
id: 2026-11-20-ronda-c-cuentas
fecha: 2026-11-20
tipo: sesion
ambito: verticeai_prototipo1
tags: [cuentas, transferencias, cuadre, apertura, migracion]
resumen: Ronda C: tres cuentas, transferencias, apertura, capital y cuadre; migración 4 aplicada, 118 pruebas y diferencia de cuadre cero.
---

# 2026-11-20 — Ronda C: cuentas y transferencias

**Objetivo:** cerrar el modelo de dinero que la API y la PWA van a exponer.

**Hecho**

- `cuentas`, `transferencias`, `aperturas`, `apertura_saldos` y
  `apertura_stock`; `distribuciones` queda congelada.
- Vistas: `v_movimientos_cuenta`, `v_saldos_cuenta`,
  `v_flujo_cuenta_mensual`, `v_capital_aportado`, `v_utilidad_retenida`,
  `v_stock_historico`, `v_stock_promedio`, `v_cuadre` y la nueva
  `v_donde_esta_la_plata` con empresa, bolsillo, ahorro y total.
- Núcleo: `saldos()`, `saldo_cuenta()`, `transferir()`,
  `anular_transferencia()`, `stock_historico()`, `cuadre()` y
  `capital_neto()`. `distribuir()` ahora es un envoltorio de `transferir()`.
- El ahorro es personal; la inversión es capital; el stock va a costo histórico
  en el cuadre y a promedio en la pantalla.
- Migración 4 aplicada a `negocio.db`: 6 distribuciones convertidas en 6
  transferencias, apertura confirmada al 2026-08-31, 17 vistas y 25 triggers.
  Respaldo previo en `/tmp/opencode/auditoria_vertice/negocio.db.ronda_c`.
- El bot sigue funcionando: retiro, ahorro, historial y anulación usan
  transferencias. `reportes.mes` ya no calcula "reinvertiste".
- 118 pruebas en verde. `prueba_grande` y el simulador corren sobre copias.

**Verificación de la base real**

- Empresa 21.553.333 · Bolsillo 146.000 · Ahorro 33.000.
- Stock histórico 21.780 · Por cobrar 2.965.667.
- Total 24.719.780; activos 24.540.780; capital 0; utilidad 24.540.780;
  diferencia 0.
- Datos originales intactos; `integrity_check` ok y sin violaciones de FK.

**Pendiente**

- Script de migración reproducible para instalaciones nuevas (hoy la migración
  se aplicó con un script de una vez).
- API FastAPI y PWA.
- Rotar el token de Telegram, que sigue expuesto.
- Apertura real de Nico: saldos, stock y deudas que ya tiene.

**Siguiente**

- API de lectura y escritura sobre el núcleo, con autenticación de un usuario e
  idempotencia; después la PWA y el retiro gradual de Telegram.