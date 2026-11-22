---
id: 2026-11-22-p1-05-saldos-negativos
fecha: 2026-11-22
tipo: sesion
ambito: verticeai_prototipo1
tags: [saldos, cuentas, advertencias, pwa, politica]
resumen: Las salidas y anulaciones que dejan una cuenta en negativo se permiten con una advertencia estructurada; Inicio y Cuentas la muestran.
---

# 2026-11-22 — P1-05: saldos negativos con advertencia

**Objetivo:** no bloquear una operación real por falta de saldo anotado, pero
tampoco mostrarla como si el saldo fuera normal.

**Decisión**

- Se permite que una compra, un gasto, un gasto personal o una anulación deje
  una cuenta en negativo.
- La operación devuelve `advertencias`, con la cuenta y el saldo resultante.
- Las transferencias nuevas sin saldo siguen bloqueadas: mueven plata que debe
  existir.
- Inicio y Cuentas muestran un aviso visible si alguna cuenta queda negativa.

**Hecho**

- `nucleo.py`:
  - `_advertencias_saldo()` y `_con_advertencias()`.
  - Compras, gastos, gastos personales, anulación de ventas y anulaciones
    genéricas devuelven advertencias cuando empeoran una cuenta por debajo de
    cero.
  - La anulación de transferencia revisa las dos cuentas involucradas.
- `web/src/screens/Inicio.tsx`: aviso si alguna cuenta del panel está negativa.
- `web/src/screens/Cuentas.tsx`: aviso si alguna billetera está negativa.
- Pruebas de núcleo para compra, gasto, gasto personal, anulación de venta y
  anulación de transferencia. Prueba de API para compra sin caja.

**Verificado en Chrome**

- Base de prueba con empresa −1.000 y bolsillo −2.000.
- Inicio muestra “Hay una cuenta en negativo: Bolsillo $-2.000 · Empresa
  $-1.000”.
- Cuentas muestra “Hay saldo negativo en Empresa, Bolsillo”.

**Resultado**

- 182 pruebas en verde.
- `npm run build` OK; lint con los 4 warnings preexistentes.
- No se bloquean operaciones reales, pero el saldo negativo deja de ser
  silencioso.

**Siguiente**

- Apertura real y “cuadre no confiable”.
- Venta de $0.
- Clientes >20 en la venta.
- Caché de lectura de la PWA.
