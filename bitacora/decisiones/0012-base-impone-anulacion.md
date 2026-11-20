---
id: 0012
fecha: 2026-11-20
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [esquema, triggers, anulaciones, agente-ia]
resumen: La base impone que los movimientos de plata solo nazcan o se anulen: 13 triggers nuevos prohíben editarlos, resucitarlos y borrarlos, sin importar qué programa escriba.
---

# La base impone la anulación como única corrección

## Contexto

ADR-0007 decidió que todo movimiento de plata se anula con motivo y nada se
borra, pero solo lo implementó a medias: las columnas `anulada_en` existían en
todas las tablas y solo `ventas` y `pagos` tenían triggers que protegían algo.
La auditoría externa del 2026-11-20 verificó cuatro huecos:

1. Un pago existente se podía modificar por UPDATE (monto mayor que la venta,
   o resucitar un pago anulado): el guardia solo vigilaba INSERT.
2. Compras, gastos, gastos personales, ingresos, ajustes y distribuciones se
   podían editar completos: la regla "no se edita, se anula" era solo una
   convención del código.
3. Cualquier movimiento anulado se podía resucitar poniendo `anulada_en` en NULL.
4. Esas seis tablas se podían borrar con DELETE.

## Decisión

Trece triggers nuevos (20 en total) cierran los cuatro huecos. En las siete
tablas de plata (`pagos`, `compras`, `gastos`, `gastos_personales`, `ingresos`,
`ajustes`, `distribuciones`) la única UPDATE permitida es poner `anulada_en`
junto con su motivo; cualquier otro cambio aborta. Las seis tablas de
movimientos (todas menos pagos, que ya lo tenía) rechazan DELETE.

La regla queda escrita en la base, no en la memoria del programador: vale para
el bot de hoy, para el agente IA de mañana y para cualquier interfaz futura.

## Por qué

- El proyecto está diseñado para que un agente IA opere sobre esta base
  (ADR-0003). Un modelo de lenguaje es más propenso a errores que el código
  determinístico; las barreras de la base son la última red y no se la salta
  nadie, ni siquiera un SQL directo.
- La confianza en los números depende de que la historia no se pueda reescribir
  en silencio. Anular deja huella con motivo; editar o borrar no.
- Cuesta poco: son triggers del mismo patrón repetido, y no cambian ningún
  comportamiento legítimo del núcleo.

## Consecuencias

- `negocio.db` recibió los triggers como migración 2 (solo CREATE TRIGGER,
  ningún dato tocado); las bases nuevas nacen con ellos desde `esquema.sql`.
- Corregir un error sigue siendo: anular con motivo + registrar de nuevo.
- El motivo de anulación ahora lo elige el dueño en el bot (error de tipeo,
  duplicada, devolución u otro escrito); ya no es un texto genérico.
- Quien necesite "editar" un movimiento legítimo deberá anular y rehacer: es
  el precio de la trazabilidad, y es deliberado.

## Descartado

- Confiar solo en el núcleo: ya falló una vez (los tests fabricaban callbacks
  que ningún botón generaba) y fallará con clientes nuevos.
- Una tabla polimórfica de correcciones: más compleja para el mismo resultado
  (descartada también en ADR-0007).