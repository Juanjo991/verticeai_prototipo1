---
id: 0017
fecha: 2026-11-22
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [saldos, cuentas, advertencias, producto]
resumen: Una salida o anulación puede dejar una cuenta en negativo; se permite con advertencia visible, mientras las transferencias nuevas sin saldo siguen bloqueadas.
---

# Saldos negativos con advertencia

## Contexto

La auditoría encontró que compras, gastos y anulaciones podían dejar una cuenta
en negativo sin aviso. En un negocio informal eso puede ser real: se pagó de
otro bolsillo o falta registrar una entrada. Bloquearlo obligaría a inventar
movimientos para poder anotar lo que pasó.

## Decisión

- Una compra, un gasto, un gasto personal o una anulación pueden dejar una
  cuenta en negativo.
- La operación devuelve `advertencias` con la cuenta y el saldo resultante.
- Inicio y Cuentas muestran un aviso visible cuando hay saldo negativo.
- Las transferencias nuevas sin saldo siguen bloqueadas: mueven plata que debe
  existir.
- La advertencia solo aparece si la operación empeora una cuenta; una anulación
  que mejora una cuenta ya negativa no la culpa de eso.

## Por qué

- Se puede registrar la realidad sin bloquear al dueño.
- El saldo negativo deja de ser silencioso.
- La transferencia sigue siendo una operación que no puede crear plata de la
  nada.

## Consecuencias

- El núcleo calcula antes y después de la operación y devuelve advertencias
  estructuradas.
- La PWA las muestra en Inicio y Cuentas.
- No se modela un pasivo ni un crédito; un negativo significa que falta plata
  registrada o que se usó plata de otro lado.

## Descartado

- Bloquear toda salida sin saldo: demasiado rígido para el negocio real.
- Permitir en silencio: ya se probó y confunde.
- Inventar ingresos o inversiones para evitar el negativo: falsea la historia.
