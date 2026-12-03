# Vértice

**Una libreta de mostrador en el teléfono para negocios pequeños e informales.**
Registra ventas, fiados, stock y plata, y separa la caja del negocio de la plata
personal del dueño.

> **Estado: prototipo.** Este repositorio contiene solo la aplicación web
> (PWA + API + base de datos) y se prueba con un primer negocio real. No es un
> producto terminado ni un servicio abierto al público.

> **¿Quieres entenderlo rápido?** Copia el archivo [`CONTEXTO.md`](CONTEXTO.md)
> completo en tu asistente de IA favorito (Claude, ChatGPT, Gemini…) y
> conversa con él sobre el proyecto. Ese archivo junta en un solo lugar la idea,
> la arquitectura, las reglas y todas las decisiones con su motivo. Al final de
> este README hay preguntas para empezar.

---

## La idea

Muchos negocios chicos se llevan de memoria, en un cuaderno o en el chat de
WhatsApp: quién compró, quién quedó debiendo, cuánto queda en bodega, cuánto de
la plata del día es del negocio y cuánto es del dueño. Ese desorden cuesta
plata: fiados que se olvidan, stock que se acaba sin aviso, ganancias que se
confunden con el sueldo.

Vértice parte de un caso concreto, el **cliente cero**: una persona que compra
tabaco a granel y lo revende por gramos a conocidos. El negocio es simple
(un solo producto, ventas por gramo, mucho fiado), y por eso sirve para
aprender qué necesita de verdad alguien que vende al detalle sin contador ni
sistema.

Lo que la app resuelve hoy:

- **Vender en segundos.** Gramos y monto, cliente opcional, efectivo,
  transferencia o fiado. Funciona sin señal: la venta queda en el teléfono y se
  envía cuando vuelve la red.
- **Saber quién debe.** El Inicio muestra primero a quién hay que cobrar, con
  su ficha y su historial.
- **Saber cuánto queda.** Stock en gramos, costo real de cada compra y cuántos
  días alcanza al ritmo actual.
- **Separar las platas.** Tres carteras: **Negocio** (la caja), **Bolsillo**
  (lo personal) y **Ahorro**. Retirar ganancia o guardar plata es un movimiento
  explícito, no un número que se pierde.
- **Saber si se gana.** Ventas, costo del tabaco vendido (FIFO, por lote),
  costos del negocio, ganancia y margen del mes.

Lo que **no** hace, a propósito: boletas, contabilidad formal, inventario de
muchos productos ni inteligencia artificial. Cada cosa que se agrega es algo
más que el dueño tiene que entender, y el objetivo del prototipo es que lo use
todos los días sin ayuda.

## Por qué es un prototipo y hacia dónde va

Este repositorio es **la primera pieza**: la aplicación donde se registra todo.
Es deliberadamente chica, para validar con un negocio real que:

1. el dueño la usa todos los días (si no, no hay datos);
2. los números que muestra son correctos y en los que confía;
3. el diseño de datos aguanta casos reales: fiados parciales, anulaciones,
   compras a distinto precio, consumo propio, días sin señal.

**La inteligencia artificial viene después, y depende de esta base.** Un
asistente que responda "¿a quién le cobro primero?", "¿me conviene subir el
precio?" o "¿cuándo tengo que comprar?" solo sirve si tiene detrás datos
limpios, completos y confiables. Con un solo negocio chico todavía no hay
volumen ni flujo de caja suficiente para que eso valga la pena. El plan es:

- **Ahora:** registrar bien. Una app que se use, con reglas de datos estrictas.
- **Después, en estos mismos primeros negocios:** cuando haya meses de
  historia, sumar un asistente que lea esos datos y converse con el dueño:
  resúmenes, alertas de cobro y de stock, proyecciones.
- **Con negocios más grandes:** más datos y más flujo de caja hacen que la IA
  sea rentable de verdad (pronóstico de demanda, precios, crédito a clientes).

La arquitectura ya está pensada para eso (ver la decisión
[0003](bitacora/decisiones/0003-nucleo-unica-puerta.md)): **toda lectura y
escritura pasa por un único núcleo con reglas y pruebas**. Un agente de IA
futuro será un cliente más de ese núcleo, igual que la app: podrá pedir
operaciones que ya existen y se validan, pero nunca escribir directo en la base
ni inventar un movimiento de plata.

## Cómo está hecho

```mermaid
graph LR
  T[Teléfono: PWA React] -->|HTTPS privado| A[API FastAPI]
  T -.->|sin señal| C[Cola en el teléfono]
  C -.-> A
  A --> N[nucleo.py: reglas de negocio]
  N --> D[(SQLite)]
  F[Futuro: asistente IA] -.-> N
```

| Pieza | Tecnología | Por qué |
|---|---|---|
| App | PWA con React 19, Vite y Tailwind | Se instala desde el navegador, sin tienda de apps; un solo código para Android y iPhone. |
| API | Python 3.12 + FastAPI | Simple, rápida y con validación de datos; el núcleo ya estaba en Python. |
| Núcleo | `nucleo.py` | Única puerta a la base: las reglas viven en un solo lugar y se prueban una vez. |
| Base | SQLite (modo WAL) | Un archivo, cero administración, fácil de respaldar; sobra para un negocio. |
| Acceso | Tailscale | Red privada: la app no queda expuesta a internet. |
| Servidor | Un VPS con systemd | Barato y sin Docker; un script lo instala todo. |

### Decisiones que definen el sistema

Cada decisión importante está escrita en [`bitacora/decisiones/`](bitacora/decisiones/)
con su contexto, su motivo y lo que se descartó. Las más importantes:

- **Una venta es gramos + monto**, sin líneas ni precio unitario
  ([0002](bitacora/decisiones/0002-venta-gramos-monto.md)). Así vende el
  dueño: "50 lucas, 25 gramos". El precio por gramo es solo una referencia.
- **Nada se borra: se anula con motivo**, y la base de datos lo impone con
  triggers, no la app ([0007](bitacora/decisiones/0007-anulaciones.md),
  [0012](bitacora/decisiones/0012-base-impone-anulacion.md)). La historia de
  la plata no se puede reescribir.
- **El costo es por lote (FIFO)** ([0019](bitacora/decisiones/0019-costo-por-lote-fifo.md)).
  Cada compra es un lote y la venta consume el más antiguo; el costo queda
  congelado al vender. La ganancia es real, no un promedio.
- **Tres carteras derivadas** ([0013](bitacora/decisiones/0013-tres-cuentas.md)).
  Los saldos se calculan desde los movimientos, nunca se escriben a mano.
- **Toda escritura es idempotente**
  ([0014](bitacora/decisiones/0014-api-fastapi.md)). Si la señal se corta y el
  teléfono reintenta, la venta no se duplica.
- **La fecha la pone el servidor**, no el teléfono
  ([0020](bitacora/decisiones/0020-fecha-del-negocio-en-la-pwa.md)).
- **El consumo propio baja el stock pero no la ganancia**
  ([0010](bitacora/decisiones/0010-consumo-personal.md)). El dueño también
  fuma; eso no es una pérdida del negocio, pero tiene que verse.
- **Diseño "Mostrador de noche"** ([0032](bitacora/decisiones/0032-mostrador-de-noche.md)):
  oscuro, cálido, con un color por cartera y el Inicio ordenado por lo que hay
  que hacer.

## Cómo se trabaja en este repo

El proyecto se desarrolla con asistentes de IA como compañeros de ingeniería,
con reglas escritas para que el trabajo sea revisable:

- [`AGENTS.md`](AGENTS.md): reglas de construcción y de datos que cualquier
  persona o agente debe respetar.
- [`MAPA.md`](MAPA.md): mapa del código y dónde tocar cada cosa.
- [`bitacora/`](bitacora/INDICE.md): el diario de ingeniería. **Decisiones**
  (qué se eligió y por qué, para no deshacerlo sin saber) y **sesiones** (qué se
  hizo cada día, qué falló, qué se aprendió).
- 225 pruebas automáticas sobre el núcleo y la API (`./scripts/verificar.sh`).

## Probarlo en tu computador

```bash
python3 -m venv .venv && ./.venv/bin/pip install -r requirements.lock
./.venv/bin/python crear_db.py
./.venv/bin/python scripts/datos_prueba.py        # datos inventados
(cd web && npm install && npm run build)
export VERTICE_CLAVE_HASH="$(./.venv/bin/python scripts/clave.py)"   # pide una clave de 12+ caracteres
export VERTICE_SESION_SECRET="$(python3 -c 'import secrets;print(secrets.token_hex(32))')"
export VERTICE_COOKIE_SECURE=0
./.venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8000
```

Abre `http://127.0.0.1:8000` en el navegador (mejor en vista de teléfono).
Instalación en servidor, publicación por Tailscale y respaldos:
[`docs/OPERACION.md`](docs/OPERACION.md).

## Estructura

```text
nucleo.py            reglas de negocio; única puerta a la base
esquema.sql          tablas, vistas y triggers
migraciones/         cambios de esquema numerados
api/                 FastAPI: sesión, lectura, escritura, respaldo
servicios/           consultas compuestas y respaldo
web/                 PWA (React + Vite + Tailwind)
tests/               pruebas del núcleo y la API
scripts/             instalar, migrar, respaldar, verificar, generar CONTEXTO.md
bitacora/            decisiones y sesiones
docs/                operación
```

## Para conversar con una IA sobre este repo

1. Abre [`CONTEXTO.md`](CONTEXTO.md), copia todo y pégalo en el asistente.
2. Pregúntale lo que quieras. Algunas ideas:
   - "Explícame en simple qué hace esta app y para quién es."
   - "¿Qué decisiones de diseño te parecen más acertadas y cuáles cambiarías?"
   - "¿Qué riesgos ves para llevarlo a más negocios?"
   - "¿Cómo encajaría un asistente de IA sobre este núcleo sin romper sus reglas?"
   - "Si tuviera que adaptarlo a otro rubro (una botillería, una manicurista),
     ¿qué cambiaría?"

Si el asistente puede leer repositorios, también le puedes pasar el link
directo. `CONTEXTO.md` se regenera con `python3 scripts/contexto.py`.

## Rama de trabajo

El desarrollo actual está en la rama `mejoras-produccion`; `main` es la versión
que está en uso. Se fusionan cuando el dueño aprueba la revisión.
