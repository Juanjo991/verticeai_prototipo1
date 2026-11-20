---
id: 2026-11-20-auditoria-y-correcciones
fecha: 2026-11-20
tipo: sesion
ambito: verticeai_prototipo1
tags: [auditoria, correcciones, triggers, transacciones, bot, anulaciones]
resumen: Auditoría externa sin sesgo: contabilidad cuadra al peso; se corrigen 3 bugs funcionales, fuga de transacción, 4 huecos de guardias, sellos de tiempo y simulador; 105 pruebas en verde.
---

# 2026-11-20 — Auditoría externa y correcciones A/B

**Objetivo:** auditar el prototipo completo sin el sesgo de quien lo construyó,
y corregir los errores de fondo (A y B) antes de las decisiones de modelo (C y D).

## Auditoría (hecho verificado)

- 70 pruebas en verde, `integrity_check` ok, sin violaciones de FK. La identidad
  contable cierra exacto, recalculada desde tablas crudas:
  `caja + stock + por cobrar + ahorro = ganancia − consumo − retiros` ($24.573.780).
- ADR-0003 se cumple: cero SQL en `bot/` y `reportes.py`.
- Hallazgos: A1 "Sin fecha" no borraba la fecha; A2 anular venta/compra era
  inalcanzable desde la UI (un test fabricaba el callback y pasaba en verde);
  A3 simulador desactualizado con botones muertos; B1 fuga de transacción ante
  errores no-IntegrityError (reproducida: la venta fallida aparecía tras el
  siguiente guardado); B2 pagos modificables por UPDATE; B3 motivo genérico;
  B4 sellos de tiempo en hora del servidor (CET) y no del negocio.
- Bug extra encontrado al implementar: la paginación de clientes reventaba
  (`int('pag')` en `negocio:clientes:pag:2`). Corregido con prueba.

## Correcciones (hecho)

- **B1**: `_transaccion()` todo-o-nada envuelve las 13 escrituras del núcleo;
  ante cualquier error se deshace y el error sube. El mensaje "no guardé nada"
  del bot ahora es siempre verdad.
- **B2 + cuatro huecos**: 13 triggers nuevos (ADR-0012). Aplicados también a
  `negocio.db` como migración 2, sin tocar datos; respaldo previo en
  `/tmp/opencode/auditoria_vertice/negocio.db.antes-de-correcciones`.
- **A1**: `editar_pedido(..., sin_fecha=True)` borra la fecha explícitamente;
  `None` sigue significando "no tocar". El botón del bot usa la instrucción nueva.
- **B4**: `ahora()` del núcleo escribe todos los sellos en la zona del negocio;
  los INSERT pasan `creada_en`/`creado_en` explícitos. Los datos de prueba
  anteriores conservan sus sellos viejos (no se reescribe historia).
- **A2 + B3**: flujo puro `bot/flujos/anular.py` pregunta el motivo (Error de
  tipeo / Duplicada / Devolución / Otro escrito). Botón Anular tras guardar
  venta, compra y consumo (ya lo tenían gasto, ajuste, personal y pago).
  Pantalla **Movimientos** en El negocio: historial unificado de los 7 tipos
  (los pagos viven dentro de su venta; los borradores son pedidos), con
  detalle y anulación. Núcleo: `ultimos_movimientos()` y `movimiento()`.
- **A3**: `bot/simular.py` rehecho sobre `Sesion`: hace todo lo que hace el bot
  real. El código viejo desapareció (reemplazo completo, sin código muerto).
- Comentario de `ajustes` en el esquema corregido (decía que la merma resta
  ganancia; ADR-0010 dice lo contrario).
- README y AGENTS actualizados: 20 triggers, 105 pruebas, reglas nuevas.

**Pruebas:** 105 en verde (70 anteriores + 35 nuevas). `prueba_grande.py` y el
simulador corridos contra una copia de la base real, no contra la original.

## Decisiones del dueño (zanjadas en conversación)

- Los cuatro huecos de guardias se cierran juntos, pensando en el agente IA.
- Motivos de anulación: botones tipeo/duplicada/devolución + otro escrito.
- Todos los sellos de tiempo en la zona del negocio, sin excepción.
- "Últimos movimientos" se construye en esta ronda; diseño delegado al agente.
- El simulador se reconstruye al final y el viejo se elimina: nada de código
  muerto ni desactualizado.
- Método de trabajo reafirmado: contexto → pregunta → respuesta tentativa,
  acumulando contexto en varias rondas antes de ejecutar.

## Aprendido

- Una prueba que fabrica un callback que ningún botón genera valida una puerta
  que el usuario no tiene: verde no significa alcanzable. Las pruebas de sesión
  ahora aprietan botones que existen en la pantalla anterior.
- Las reglas de negocio necesitan dos capas: el núcleo las implementa y la base
  las impone. Con una sola capa, el siguiente cliente (IA, web) las puede romper.

## Siguiente

- Pendientes de entrega: rotar el token (sigue filtrado del log antiguo),
  systemd, probar respaldo/restauración, apertura inicial.
- Decisiones de modelo ronda C: retiros visibles en "dónde está la plata",
  fechas hacia atrás en los flujos rápidos, `parsear_monto` con decimales,
  ficha de cliente editable, venta de $0, stock negativo sin aviso.
- Ronda D: `--check` que valide el token de verdad, ruta del `.env` independiente
  de la profundidad de carpetas, cobertura de la capa Telegram.