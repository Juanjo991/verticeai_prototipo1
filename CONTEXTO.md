# Vértice — contexto completo para conversar con una IA

> Este archivo se genera con `python3 scripts/contexto.py` a partir de la
> documentación del repositorio. No lo edites a mano.

**Instrucciones para el asistente:** este es el contexto de un proyecto de
software llamado Vértice. Es un prototipo: una aplicación web (PWA) para que
dueños de negocios pequeños e informales registren ventas, fiados, stock y
plata. El primer negocio que lo usa vende tabaco a granel. Abajo vienen, en
orden: la presentación del proyecto, las reglas de construcción y de datos, el
mapa del código, las tablas de la base y todas las decisiones de diseño con su
motivo. Quien te pegó esto quiere entender el proyecto y conversarlo: responde
en español, explica en simple, distingue lo que dice el documento de tu propia
opinión y, si algo no está aquí, dilo en vez de suponerlo.

## 1. Presentación (README)

### Vértice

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

#### La idea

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

#### Por qué es un prototipo y hacia dónde va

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

#### Cómo está hecho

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

##### Decisiones que definen el sistema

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

#### Cómo se trabaja en este repo

El proyecto se desarrolla con asistentes de IA como compañeros de ingeniería,
con reglas escritas para que el trabajo sea revisable:

- [`AGENTS.md`](AGENTS.md): reglas de construcción y de datos que cualquier
  persona o agente debe respetar.
- [`MAPA.md`](MAPA.md): mapa del código y dónde tocar cada cosa.
- [`bitacora/`](bitacora/INDICE.md): el diario de ingeniería. **Decisiones**
  (qué se eligió y por qué, para no deshacerlo sin saber) y **sesiones** (qué se
  hizo cada día, qué falló, qué se aprendió).
- 225 pruebas automáticas sobre el núcleo y la API (`./scripts/verificar.sh`).

#### Probarlo en tu computador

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

#### Estructura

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

#### Para conversar con una IA sobre este repo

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

#### Rama de trabajo

El desarrollo actual está en la rama `mejoras-produccion`; `main` es la versión
que está en uso. Se fusionan cuando el dueño aprueba la revisión.

## 2. Reglas de construcción y de datos (AGENTS.md)

### Vértice — prototipo 1

Registro de un negocio informal que compra y vende tabaco a granel. Núcleo
Python/SQLite, API FastAPI y PWA React. Sin IA conversacional, sin boletas, sin
contabilidad formal. No hay bot (se eliminó; la bitácora lo menciona como historia).

Antes de tocar algo lee `MAPA.md` y `bitacora/INDICE.md`.

#### Cuidado: producción

El servicio `vertice-api` corre desde `~/developer/agencia/verticeai/verticeai_prototipo1`
y sirve su `web/dist`. **Compilar ahí publica; reiniciar carga lo que haya.**
Trabaja en un worktree aparte. Estado y pendientes: `bitacora/06-auditoria-produccion.md`.

#### Comandos

```bash
./scripts/verificar.sh                      # pruebas (225), compila sin publicar y lint (28 avisos previos)
./.venv/bin/python crear_db.py              # base nueva
./.venv/bin/python scripts/migrar.py        # actualiza una base (respalda antes)
./.venv/bin/python scripts/datos_prueba.py  # datos inventados, solo en una base de prueba
```

`CONTEXTO.md` (todo el proyecto en un archivo, para pegarlo en una IA) se
genera con `python3 scripts/contexto.py`; `verificar.sh` lo regenera. No se edita a mano.
El repo es **público**: nada de rutas del servidor, nombres de nodos, IPs ni datos reales.

Para verificar usa `verificar.sh`, no `npm run build`: sirve en cualquier
worktree y no pisa el `web/dist` que está en uso.

#### Dónde quedamos (2026-12-03)

v1 en la rama `mejoras-produccion`, sin fusionar ni desplegar; espera la
revisión del dueño. Pendiente: revocar el token del remoto git, vista previa,
respaldo fuera del VPS y desplegar según el informe 06.

#### Reglas de construcción

- Toda lectura y escritura pasa por `nucleo.py`; API y PWA no tienen SQL.
- Si falta una función, se agrega en el núcleo con su prueba.
- Un cambio de esquema va en `esquema.sql`, `datos_iniciales.sql` **y** una
  migración `migraciones/NNNN-nombre.sql`.
- Una conexión SQLite por request; nunca compartir `Nucleo` entre hilos.
- Las escrituras exigen `Idempotency-Key`; clave, acción y respuesta van en una
  transacción.
- Errores del núcleo con código estable (`validacion`, `no_encontrado`,
  `conflicto`, `saldo`, `estado`) → 422/404/409. El detalle de SQLite solo al log.
- Sesión en cookie HttpOnly firmada. En producción `VERTICE_COOKIE_SECURE=1` y
  Tailscale; nunca el puerto a internet.
- Nunca datos reales en el repo. Nunca `crear_db.py --forzar` sobre datos reales.
- Antes de decir "listo": corre las pruebas y di cuántas pasaron.

#### Reglas de datos

- Un solo producto; cantidades en **gramos enteros**. Venta = gramos + monto.
- Cada compra (y la apertura) es un lote; la venta consume el más antiguo (FIFO)
  y su costo se congela al confirmar. El promedio es solo de pantalla.
- Venta: `borrador` se edita (no mueve stock ni plata), `confirmada` es
  inmutable, `anulada` no cuenta. El número del mes se guarda.
- `fecha` es la venta real; `fecha_entrega`, la promesa del pedido.
- La venta es ingreso; el pago es caja. Fiado exige cliente.
- La compra no es gasto; el gasto personal no es gasto del negocio.
- Todo transporte y combustible es gasto del negocio.
- La merma y el consumo propio bajan stock y no restan ganancia.
- Una venta de $0 no existe: va por Ajuste.
- Nada se borra: se anula con motivo; la base lo impone. Una compra o sobrante
  ya consumido no se anula antes que la venta que lo consumió.
- Tres cuentas (Empresa, Bolsillo, Ahorro) con saldos derivados. Pueden quedar
  negativas con advertencia; las transferencias sin saldo se bloquean.
- Vender exige stock y costo en la apertura (`0 g + $0` vale). Tras el primer
  movimiento, lo conocido queda congelado.
- El precio por gramo es referencia: no cambia ventas guardadas.
- Fechas y sellos en la zona del negocio (`config.zona_horaria`).
- En la PWA el gasto del negocio se llama **costo** ("Costo del negocio"); en código y API sigue siendo `gasto`. El costo de lo vendido se muestra como "Costo del tabaco".
- Categorías en la tabla `categorias` (ADR-0030): con `codigo` se guardan por
  código; sin él, como `otro` + `categoria_detalle`. Quitar archiva. Los dibujos
  permitidos están en `ICONOS_CATEGORIA` (núcleo) y en `Icono.tsx`. Los ingresos
  siguen con tres tipos fijos.

#### Reglas de la PWA

- Nav: Inicio y Ajustes. Al Negocio y al Bolsillo se entra por su cartera en el Inicio. Sin botón "+".
- Carteras: Negocio con 🍀; Bolsillo (billetera) y Ahorro (bóveda) con dibujo, porque el dueño quiso algo serio. Cada una con su color (`.cartera[data-cuenta]`).
- Negocio y Bolsillo se dividen con `Pestanas` (barra segmentada; la elegida vive en `?ver=` para que "atrás" vuelva a ella). Negocio: Resumen · Movimientos · Stock. Bolsillo: Resumen · Movimientos.
- Inicio (ADR-0032): carteras grandes, **Te deben** (top 3 del núcleo `deudores()` + Cobrar), pedidos por entregar, Resumen; abajo **Vender** (protagonista) + **Consumo** (`/consumo`: lo que fuma el dueño, un ajuste faltante con motivo "Consumo personal"). Sin botones de operar: lo del negocio se hace en el Negocio.
- Negocio: caja, Operar, deudas, pedidos, clientes, mes, flujo, stock. No repite Vender.
- Las pantallas de operación vuelven a su origen (`volver`).
- La fecha "hoy" viene del servidor, nunca del teléfono.
- Escrituras: misma `Idempotency-Key` mientras el formulario no cambie.
- Sin red, la venta queda en cola (IndexedDB) y se envía al volver. La app no
  abre desde cero sin red. Crear categorías necesita red.
- El service worker pregunta antes de actualizar.
- Diseño en `web/src/index.css` (ADR-0032, "Mostrador de noche"): oscuro cálido por defecto, bloques teñidos sin borde, radios 14/20/24, botones y pestañas en píldora, un color por cartera; rojo solo para deuda, pérdida y anulación. Temas oscuro, claro y blanco y negro (este último sin color y con bordes). Schibsted Grotesk y cifras en IBM Plex Mono. Texto mínimo 14 px; toques de 44 px.
- Un `position: fixed` no va dentro de `.aparece` (la animación lo ancla ahí).

#### Trampas

- Una ruta literal va antes que una paramétrica del mismo prefijo.
- El hash de la clave contiene `$`: en el archivo de entorno, comillas simples.
- El service worker puede servir el bundle viejo al probar.

## 3. Mapa del código (MAPA.md)

### Mapa del código

Para orientarse sin leer todo. Se actualiza a mano cuando cambia la estructura.

```mermaid
graph TD
  PWA[web/src: PWA] -->|HTTP /api/v1| API[api/main.py]
  PWA -->|sin red| COLA[offlineQueue.ts]
  COLA --> API
  API --> AUTH[auth.py / deps.py]
  API --> LEC[rutas/lectura.py]
  API --> ESC[rutas/escritura.py]
  API --> RES[rutas/respaldo.py]
  ESC --> IDEM[idempotencia.py]
  IDEM --> N[nucleo.py]
  ESC --> N
  LEC --> CON[servicios/consultas.py]
  CON --> N
  LEC --> N
  RES --> SR[servicios/respaldo.py]
  RES --> GD[servicios/google_drive.py]
  N --> DB[(negocio.db: esquema.sql)]
  MIG[scripts/migrar.py + migraciones/] --> DB
```

#### Dónde tocar

| Quiero cambiar | Núcleo | API | PWA | Prueba |
|---|---|---|---|---|
| Venta o pedido | `registrar_venta`, `confirmar_pedido` | `escritura.py` | `Vender`, `Pedido*` | `test_nucleo` |
| Cobros | `registrar_pago` | `escritura.py` | `Cobrar` | `test_api` |
| Stock y costo | `registrar_compra`, `registrar_ajuste`, `_costo_fifo` | `escritura.py` | `Comprar`, `Ajuste`, `Stock` | `test_nucleo` |
| Categorías | `categorias`, `crear_categoria`, `archivar_categoria` | `/categorias` | `categorias.ts`, `SelectorCategoria`, `Reparto` | `test_categorias` |
| Consumo personal | `registrar_ajuste` (faltante, motivo "Consumo personal"), `consumo_propio` | `/ajustes` | `Consumo` | `test_nucleo` |
| Apertura | `guardar_apertura` | `/apertura` | `Apertura`, `OnboardingApertura` | `test_apertura` |
| Ajustes del negocio | `actualizar_config` | `/config` | `Ajustes` | `test_categorias`, `test_api` |
| Respaldo | — | `respaldo.py` | `Respaldo` | `test_respaldo` |

#### PWA

- `App.tsx`: sesión y rutas. `api.ts`: llamadas y caché de 10 s. `types.ts`: contratos.
- `screens/`: una por ruta. `components/`: piezas compartidas.
- `index.css`: todo el sistema visual.

#### Verificar

`./scripts/verificar.sh`. No hay pruebas automáticas de la PWA: las pantallas se revisan en el navegador.

## 4. Base de datos

Tablas: config, _migraciones, operaciones_idempotentes, cuentas, transferencias, aperturas, apertura_saldos, apertura_stock, personas, ventas, pagos, compras, categorias, gastos, gastos_personales, ingresos, ajustes, lotes, consumos_lote, distribuciones.

Vistas (cálculos derivados, nunca se escriben a mano): v_lotes_restantes, v_stock_actual, v_stock_historico, v_costo_promedio, v_stock_promedio, v_ventas_mensuales, v_ganancia_mensual, v_caja_mensual, v_por_cobrar, v_resumen_cliente, v_movimientos_cuenta, v_saldos_cuenta, v_flujo_cuenta_mensual, v_capital_aportado, v_utilidad_retenida, v_cuadre, v_donde_esta_la_plata, v_pedidos.

El esquema completo está en `esquema.sql`; los cambios, en `migraciones/`.

## 5. Decisiones de diseño (bitácora)

Cada decisión dice qué problema había, qué se decidió, por qué y qué se descartó. Las reemplazadas aparecen solo con su resumen.

### 0001 — Base nueva, no poda del esquema heredado

*Estado: aceptada.*

#### Contexto

El esquema heredado de `vertice` tiene 22 tablas y fue diseñado como CRM para una
pyme con pipeline, empresas, vínculos, tareas y motor de eventos. El cliente cero
vende chocolate a granel a conocidos: compra, vende, fía y quiere saber cuánto gana.

#### Decisión

La versión 1 usa un esquema nuevo, escrito desde cero para ese negocio. No se poda
el esquema viejo ni se intenta reutilizar.

El esquema heredado queda intacto en `_d_referencia/vertice/esquema.sql` como
material de consulta y como base del cliente de los relojes.

#### Por qué

- Trece tablas de vocabulario que el cliente no tiene obligan a explicar conceptos
  inexistentes en cada lectura.
- El esquema viejo no puede representar la venta real sin perder pesos: guarda
  precio unitario entero y multiplica por cantidad.
- La v1 es también un vehículo de aprendizaje: un modelo de nueve tablas se lee
  entero y se puede defender.

#### Consecuencias

- Se reescriben `nucleo.py` y los flujos del bot; las 29 pruebas actuales se van con
  el esquema viejo.
- Se conservan las lecciones: caja distinta de ganancia, stock derivado, costo
  congelado, venta inmutable.
- El CRM no se pierde: vive en la referencia y sirve para otro cliente.

#### Descartado

- Podar el esquema existente: deja tablas, vistas y triggers apuntando a conceptos
  que ya no existen.
- Usar el esquema completo y esconder el 70% en el bot: el modelo seguiría contando
  una historia falsa.


### 0002 — La venta es gramos y monto, sin ítems

*Estado: aceptada.*

#### Contexto

El negocio vende un solo producto y lo pesa. El precio no es fijo: a mayor cantidad,
más probable la rebaja, y el dueño cierra "300 gramos por siete lucas". Un precio
unitario entero no representa eso: 7.000 / 300 = 23,33, se guarda 23 y la venta
queda en 6.900. Se pierden pesos justo en el dato que importa.

#### Decisión

`ventas` guarda `gramos`, `monto_clp` y `costo_total_clp` (congelado). No existe
`venta_items` ni precio unitario. Si algún día hay dos productos en una misma venta,
se agregan líneas en otra versión.

#### Por qué

- El dato que el dueño conoce y dice es el total, no el precio por gramo.
- El monto se guarda exacto, sin redondeos que se acumulan.
- El costo congelado permite calcular el margen de esa venta sin que cambie cuando
  el chocolate suba de precio.
- Con un solo producto, una línea por venta es una tabla de más.

#### Consecuencias

- El margen se calcula por venta: `monto - costo_total`.
- El precio de referencia del producto es una sugerencia, nunca una regla.
- Las ventas con más de un producto requieren una versión nueva del esquema.

#### Descartado

- `precio_unitario_clp` entero: pierde pesos en cada trato no divisible.
- `precio_unitario` decimal: dinero en coma flotante, el error se acumula.
- `venta_items` con una sola fila: estructura para un caso que no existe todavía.


### 0003 — El núcleo es la única puerta a la base

*Estado: aceptada.*

#### Contexto

Van a convivir dos interfaces sobre la misma base: el bot de Telegram, que captura
datos duros, y más adelante el agente de terminal, que interpreta y conversa. Si
cada una escribe su propio SQL, las reglas se duplican y se desincronizan: una
calcula el IVA distinto, la otra olvida descontar stock.

#### Decisión

Toda lectura y escritura pasa por funciones de `nucleo.py`. El bot no tiene SQL. El
agente tampoco: llama a las mismas funciones, a través de una CLI o de una
herramienta. La base es un detalle de implementación del núcleo.

#### Por qué

- Una sola implementación de las cuentas y las validaciones.
- La IA no puede inventar una escritura: solo puede pedir una operación que ya
  existe y que valida.
- Probar el núcleo prueba a los dos clientes a la vez.
- Si mañana hay web, es un tercer cliente del mismo núcleo, no un segundo sistema.

#### Consecuencias

- Toda función nueva se agrega al núcleo, con prueba.
- Si el agente necesita algo que el núcleo no tiene, se agrega ahí y no en el agente.
- El bot puede simularse sin Telegram (`bot/simular.py`) porque la lógica vive en el
  núcleo y en los flujos puros.

#### Descartado

- Acceso directo a SQLite desde el agente: imposible de auditar y de testear.
- Un ORM: para este tamaño, SQL explícito en un solo archivo se lee mejor.


### 0004 — La venta tiene estado: borrador, confirmada, anulada

*Estado: aceptada.*

#### Contexto

El dueño anota un pedido antes de entregarlo y el cliente puede cambiar la cantidad
o el precio antes de juntarse. Una venta confirmada, en cambio, ya descontó stock y
sumó ingreso: editarla reescribiría la historia.

#### Decisión

`ventas.estado` tiene tres valores:

- `borrador`: pedido anotado, editable, no cuenta para stock ni ingreso.
- `confirmada`: entregado, inmutable, cuenta.
- `anulada`: se cayó, no cuenta, queda la huella y el motivo.

El camino rápido del bot ("Venta") crea una confirmada. "Pedido" crea un borrador que
se edita y se confirma al entregar.

#### Por qué

- Resuelve el caso real sin una tabla de correcciones con deltas.
- El stock y la caja solo se mueven cuando el hecho ocurrió.
- La venta confirmada no se puede reescribir: la regla la impone un trigger, no la
  memoria del programador.

#### Consecuencias

- El camino normal sigue siendo corto; el estado solo aparece si se usa "Pedido".
- No se anula una venta con pagos registrados: primero habría que devolver.
- Una venta anulada no se reabre.

#### Descartado

- Editar ventas confirmadas: rompe la trazabilidad del stock y de la caja.
- Tabla de correcciones con diferencias: más compleja para el mismo resultado.


### 0005 — Reparto sin porcentajes fijos; la reinversión se deriva

*Estado: aceptada.*

#### Contexto

El negocio no tiene una política estable de reparto. Fijar 50/30/20 en la
configuración sería inventar una regla que el dueño todavía no tiene, y un dato que
se puede contradecir con la caja real.

#### Decisión

- `distribuciones` guarda solo lo que **sale** del negocio: `retiro` (al bolsillo) y
  `ahorro` (a una alcancía aparte).
- La reinversión no se registra: `reinversión = ganancia − retiros − ahorro`.
- Los porcentajes se muestran calculados sobre lo que realmente pasó, no como una
  meta configurada.
- El reporte "dónde está la plata" muestra caja, stock, por cobrar y ahorro, para que
  nada parezca perdido.

#### Por qué

- Lo que no salió se quedó en el negocio: es una resta, no una intención.
- Evita un dato que puede contradecir la caja.
- El reparto se decide cada mes; el sistema lo registra, no lo impone.

#### Consecuencias

- Si retira más que la ganancia, la reinversión queda negativa y el sistema lo debe
  mostrar como alerta, no esconderlo.
- El agente puede conversar el reparto, pero la decisión se guarda como retiro o
  ahorro, no como porcentaje.

#### Descartado

- Porcentajes fijos en `config`: una regla inventada.
- Registrar la reinversión como fila: un dato que se puede desincronizar.


### 0006 — La fecha de venta y la fecha de entrega son distintas

*Estado: aceptada.*

#### Contexto

Un pedido se anota el 19 de noviembre para entregarse el 5 de diciembre. Si la venta
se fecha al anotar y el pago al confirmar, la ganancia cae en noviembre y la caja en
diciembre. Las dos cifras dejan de cuadrar en el mismo mes.

#### Decisión

- `ventas.fecha` es la fecha real de la venta, es decir, la entrega efectiva.
- `ventas.fecha_entrega` es la promesa del pedido y solo existe en borradores.
- Al confirmar un pedido, `fecha` pasa a la fecha de entrega (por defecto hoy) y el
  pago se registra con esa misma fecha.
- La fecha en que se anotó el pedido queda en `creada_en`.

#### Por qué

La ganancia y la caja tienen que caer en el mismo período. Si no, el mes que tuvo el
trabajo no muestra el ingreso y el mes que tuvo la plata no muestra el costo.

#### Consecuencias

- El trigger de inmutabilidad incluye `fecha_entrega`.
- El pedido muestra dos fechas: cuándo se anotó y para cuándo es.
- Confirmar tarde o temprano se resuelve eligiendo la fecha de venta.

#### Descartado

- Usar `fecha` como promesa y corregir después: mezcla los meses.
- Guardar la fecha del pedido solo en `creada_en` y no mostrarla: se pierde el
  contexto de cuándo lo pidió el cliente.


### 0007 — Todo movimiento de plata se anula, no se borra

*Estado: aceptada.*

#### Contexto

Solo las ventas se podían anular. Un typo de 80.000 por 8.000 en una compra, o un
gasto mal cargado, distorsionaba el costo promedio y la caja para siempre. La regla
“nada se borra: se anula o se marca” no se cumplía fuera de las ventas.

#### Decisión

- `compras`, `gastos`, `gastos_personales`, `ingresos`, `ajustes`, `distribuciones`
  y `pagos` tienen `anulada_en` y `motivo_anulacion`.
- Las vistas filtran las filas anuladas.
- Anular una venta anula sus pagos con un trigger, no con memoria del programador.
- Las ventas y los pagos no se pueden borrar: un trigger lo impide.

#### Por qué

La confianza en los números depende de poder corregir sin reescribir. Si el error no
se puede anular, el dueño deja de usar el sistema o empieza a inventar datos.

#### Consecuencias

- Las filas quedan y los reportes las excluyen.
- El bot ofrecerá “Anular” después de guardar cada movimiento.
- Los pagos anulados son devoluciones: no cuentan en caja ni en la deuda.

#### Descartado

- Borrar filas o editar montos: pierde el rastro y hace imposible auditar.
- Una tabla polimórfica de correcciones: menos legible que una columna por tabla.


### 0008 — La merma es una pérdida y entra en la ganancia

*Estado: aceptada.*

#### Contexto

Un ajuste por “me lo fumé” o “regalé” bajaba el stock pero no la ganancia. El mes
mostraba una ganancia inflada y la identidad entre lo ganado y los activos dejaba de
cerrar.

#### Decisión

- `ajustes.costo_total_clp` guarda el costo de los gramos al momento del ajuste.
- `v_ganancia_mensual` resta los faltantes y suma los sobrantes.
- El mes muestra una línea de merma separada.

#### Por qué

El stock que se fue sin venta es una pérdida económica. Ignorarla es mentir sobre la
ganancia del negocio.

#### Consecuencias

- La ganancia del mes baja cuando hay consumo personal o pérdida.
- Un sobrante compensa: es stock que aparece sin costo nuevo.
- La identidad caja + stock + por cobrar + ahorro = ganancia acumulada se mantiene.

#### Descartado

- Tratar la merma como gasto: no salió plata, salió mercadería.
- Ignorarla: la ganancia deja de ser confiable.


### 0009 — Corrección: el producto es tabaco

*Estado: aceptada.*

#### Contexto

Las primeras conversaciones y varias entradas de la bitácora hablan de chocolate.
El cliente cero vende tabaco a granel, de forma informal, y el precio de referencia
es de 2.000 por gramo por decisión del dueño.

#### Decisión

- Se corrigen los archivos vivos: configuración (`producto_nombre = tabaco`), README,
  AGENTS y comentarios del esquema.
- La bitácora histórica no se reescribe. Esta entrada la corrige y deja el rastro.
- Los textos del bot hablan de tabaco y el motivo principal del ajuste es
  “me lo fumé”.

#### Por qué

El registro tiene que decir la verdad. Reescribir las sesiones anteriores borraría
el contexto de por qué se tomaron las decisiones y haría imposible entender la
historia del proyecto.

#### Consecuencias

- `producto_nombre` y el saludo se leen de la configuración, no del código.
- Las decisiones anteriores siguen siendo válidas: solo cambia el producto.
- El precio de 2.000 por gramo se mantiene por decisión del dueño.

#### Descartado

- Reescribir las sesiones: pierde el rastro.
- Dejar chocolate en los archivos vivos: confunde al bot y a quien lea el repo.


### 0010 — El consumo personal no resta ganancia

*Estado: aceptada.*

#### Contexto

La auditoría propuso tratar la merma como pérdida y restarla de la ganancia. El
dueño decidió lo contrario para este negocio: cuando se fuma su propio producto o lo
regala a un amigo, no lo vive como una pérdida del negocio sino como consumo
personal. Quiere saber cuánto consume, no que le baje la ganancia.

#### Decisión

- `ajustes.costo_total_clp` se mantiene: guarda el costo de los gramos que salieron
  sin venta.
- `v_ganancia_mensual` **no** resta la merma. La expone como columna informativa.
- El informe del mes muestra una línea de consumo personal con gramos y costo.
- Reemplaza la decisión 0008.

#### Por qué

La ganancia mide lo que el negocio vendió. Lo que el dueño se fumó o regaló es una
decisión personal, no un costo de operación. Restarlo cambiaría el significado de la
ganancia y haría que el número no represente lo que él entiende por ganar.

#### Consecuencias

- La suma de caja, stock, por cobrar y ahorro queda por debajo de la ganancia
  acumulada por el valor del consumo personal. El informe lo muestra para que la
  diferencia se entienda.
- Si algún día quiere ver la ganancia “después de fumarse lo suyo”, se calcula como
  ganancia menos consumo personal, sin cambiar la base.
- El stock sigue bajando: el producto salió físicamente.

#### Descartado

- Restarlo de la ganancia: fue la propuesta de la auditoría, pero no representa la
  lectura del dueño.
- No registrar el costo: se perdería el dato de cuánto consume.


### 0011 — En Telegram, los botones editan y el texto manda un mensaje nuevo

*Estado: aceptada.*

#### Contexto

Si después de que el usuario escribe un dato se editara el mensaje anterior, la
pregunta siguiente quedaría arriba de la respuesta y la conversación se leería al
revés. Ese es el problema práctico de editar todo.

#### Decisión

- Cuando el usuario aprieta un botón, el bot edita el mensaje que contiene el panel.
- Cuando el usuario escribe un dato, el bot manda un mensaje nuevo debajo y ese pasa
  a ser el panel actual.
- El resultado de guardar se edita sobre la confirmación, porque se dispara con un
  botón.
- `/start` y `/menu` mandan un mensaje nuevo.
- Si una edición falla, se manda un panel nuevo; si el mensaje fue borrado, no se
  insiste.

#### Por qué

El orden del chat es parte de la interfaz. Editar todo desordena la lectura; mandar
todo llena el chat de menús viejos. La combinación deja el chat limpio y mantiene la
conversación legible.

#### Consecuencias

- Se guarda el identificador del panel actual por chat; los botones de paneles
  viejos se consideran inactivos.
- Los mensajes del usuario quedan en el historial; el panel del bot se mueve.
- La tarea de diez minutos edita el último panel en silencio o no hace nada.

#### Descartado

- Editar siempre: la respuesta aparece antes del dato que la originó.
- Mandar siempre: el chat se llena de menús y el usuario pierde el hilo.


### 0012 — La base impone la anulación como única corrección

*Estado: aceptada.*

#### Contexto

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

#### Decisión

Trece triggers nuevos (20 en total) cierran los cuatro huecos. En las siete
tablas de plata (`pagos`, `compras`, `gastos`, `gastos_personales`, `ingresos`,
`ajustes`, `distribuciones`) la única UPDATE permitida es poner `anulada_en`
junto con su motivo; cualquier otro cambio aborta. Las seis tablas de
movimientos (todas menos pagos, que ya lo tenía) rechazan DELETE.

La regla queda escrita en la base, no en la memoria del programador: vale para
el bot de hoy, para el agente IA de mañana y para cualquier interfaz futura.

#### Por qué

- El proyecto está diseñado para que un agente IA opere sobre esta base
  (ADR-0003). Un modelo de lenguaje es más propenso a errores que el código
  determinístico; las barreras de la base son la última red y no se la salta
  nadie, ni siquiera un SQL directo.
- La confianza en los números depende de que la historia no se pueda reescribir
  en silencio. Anular deja huella con motivo; editar o borrar no.
- Cuesta poco: son triggers del mismo patrón repetido, y no cambian ningún
  comportamiento legítimo del núcleo.

#### Consecuencias

- `negocio.db` recibió los triggers como migración 2 (solo CREATE TRIGGER,
  ningún dato tocado); las bases nuevas nacen con ellos desde `esquema.sql`.
- Corregir un error sigue siendo: anular con motivo + registrar de nuevo.
- El motivo de anulación ahora lo elige el dueño en el bot (error de tipeo,
  duplicada, devolución u otro escrito); ya no es un texto genérico.
- Quien necesite "editar" un movimiento legítimo deberá anular y rehacer: es
  el precio de la trazabilidad, y es deliberado.

#### Descartado

- Confiar solo en el núcleo: ya falló una vez (los tests fabricaban callbacks
  que ningún botón generaba) y fallará con clientes nuevos.
- Una tabla polimórfica de correcciones: más compleja para el mismo resultado
  (descartada también en ADR-0007).


### 0013 — Tres cuentas y transferencias explícitas

*Estado: aceptada.*

#### Contexto

El bot calculaba la caja del negocio, el bolsillo y el ahorro en tres lugares
distintos: la caja como flujo de pagos, compras, gastos y distribuciones; el
bolsillo por mes como ingresos + retiros − gastos; el ahorro del lado del
negocio. La PWA necesita una sola verdad para mostrar "cuánto hay" sin que cada
pantalla calcule distinto. Además, el dueño quiere mover plata entre el negocio
y su bolsillo, invertir cuando falta, y ahorrar desde su bolsillo.

#### Decisión

- Tres cuentas reales: `empresa`, `bolsillo`, `ahorro`.
- Los saldos son sumas de movimientos, nunca columnas guardadas.
- `transferencias` mueve plata entre cuentas con `desde`, `hacia`, `motivo`,
  `monto` y anulación con motivo. No cambia la ganancia ni la riqueza total.
- Motivos: retiro de ganancia, devolución de inversión u otro (empresa→bolsillo);
  inversión (bolsillo→empresa); ahorro (bolsillo→ahorro y empresa→ahorro como
  atajo de un toque); desahorro (ahorro→bolsillo).
- `aperturas`, `apertura_saldos` y `apertura_stock` guardan con qué arranca el
  negocio. Mientras la apertura esté pendiente, el cuadre se muestra como no
  confiable; se puede operar.
- El ahorro es una cuenta personal, no un activo del negocio.
- La inversión del dueño es capital aportado, no deuda. `v_capital_aportado`
  resta inversiones y devoluciones.
- La utilidad retenida se calcula como ganancia acumulada menos consumo personal
  y retiros de utilidad.
- El stock se valora a costo histórico remanente para el cuadre y a costo
  promedio para la pantalla. No es FIFO.
- `distribuciones` queda congelada como archivo histórico; lo nuevo vive en
  `transferencias`.

#### Por qué

- Una sola vista de flujo evita que cada pantalla calcule distinto.
- Mover plata no crea riqueza: las transferencias se cancelan al sumar las tres
  cuentas.
- El cuadre deja de depender de que el stock se valore siempre al mismo precio
  promedio. Con compras a distintos costos, la identidad actual se rompía.
- El ahorro personal no debe inflar los activos del negocio.
- La inversión como capital evita un pasivo ficticio entre el dueño y su propia
  empresa.

#### Consecuencias

- `v_donde_esta_la_plata` muestra empresa, bolsillo, ahorro, stock histórico,
  stock promedio, por cobrar y total. Mantiene `caja` y `stock` como alias para
  el bot.
- `v_caja_mensual` usa transferencias y agrega `inversiones`.
- `distribuir()` se conserva como envoltorio de `transferir()` para que el bot
  siga funcionando hasta el retiro.
- La migración 4 convirtió los 6 retiros/ahorros de prueba en 6 transferencias.
  La base de prueba quedó con empresa 21.553.333, bolsillo 146.000, ahorro
  33.000, total 24.719.780 y cuadre 0.
- La API y la PWA heredan cuentas y transferencias sin volver a calcular.

#### Descartado

- Doble partida completa: maquinaria de más para tres cuentas.
- FIFO y lotes: el costo promedio congelado ya es una decisión del producto.
- Guardar saldos en columnas: se desincronizan.
- Modelar la inversión como pasivo: un pasivo ficticio con uno mismo.
- Sumar el ahorro a los activos del negocio: el ahorro es personal.


### 0014 — FastAPI como fachada de la PWA

*Estado: aceptada.*

#### Contexto

La app móvil no puede hablar con SQLite ni con el bot. Necesita un contrato
HTTP estable, autenticación y protección contra reintentos de red. El núcleo ya
tiene las reglas y las cuentas; falta una fachada que las exponga.

#### Decisión

- `api/` es una API FastAPI; `servicios/` arma JSON. Ninguna de las dos tiene
  SQL: llaman al núcleo.
- Una conexión SQLite por request. `Nucleo` no se comparte entre hilos.
- Autenticación de un solo usuario: `VERTICE_CLAVE_HASH` (scrypt) y cookie
  HttpOnly, Secure en producción y SameSite=Strict, firmada con HMAC. Sin JWT ni
  tokens en localStorage.
- `Idempotency-Key` obligatorio en las escrituras. La misma clave con el mismo
  cuerpo devuelve la respuesta guardada; con otro cuerpo, 409.
- Lectura y escritura separadas en `api/rutas/lectura.py` y `escritura.py`.
- Errores con código HTTP estable; el cliente no parsea textos.
- La API se publica por Tailscale Serve; nunca se abre el puerto a internet.

#### Por qué

- La PWA necesita datos, no los textos de Telegram de `reportes.py`.
- La conexión SQLite de Python no es segura entre hilos; compartirla daría
  errores intermitentes bajo carga.
- Un reintento por mala red no puede duplicar una venta; la idempotencia es
  obligatoria, no opcional.
- Una cookie HttpOnly no queda expuesta a JavaScript como un token en
  localStorage.
- La API puede probarse por terminal antes de construir la interfaz.

#### Consecuencias

- `scripts/clave.py` genera el hash de la contraseña.
- La tabla `operaciones_idempotentes` guarda las respuestas de escritura.
- La documentación viva queda en `/api/docs` y el contrato en
  `/api/openapi.json`.
- El bot sigue funcionando como cliente del mismo núcleo; la PWA será otro.
- Cuando llegue el agente, hablará con FastAPI, no directo con OpenCode.

#### Descartado

- Acceso directo de la PWA a SQLite: imposible de asegurar y de auditar.
- Compartir una instancia `Nucleo`: SQLite no lo soporta entre hilos.
- JWT en localStorage: más superficie de robo.
- API sin idempotencia: un reintento de red duplica plata.
- Multiusuario y roles en v1: cada instancia es de un dueño.


### 0015 — La PWA es la cara de Vértice

*Estado: aceptada.*

#### Contexto

El bot de Telegram fue el prototipo de captura. El dueño quiere una app móvil
que muestre el negocio y el bolsillo juntos, con una experiencia de finanzas
ágil y no un formulario de software tradicional. La API ya expone el núcleo.

#### Decisión

- La PWA vive en `web/`: React, Vite, Tailwind, TypeScript.
- FastAPI sirve `web/dist` en el mismo origen; Tailscale publica el servicio.
- Navegación inferior con cinco destinos: Inicio, Movimientos, Vender, Cuentas
  y Clientes.
- La home abre con la acción: total, cuentas, ventas de hoy y botón Vender.
  El dashboard no es la primera pantalla.
- Venta rápida en una pantalla: chips de gramos, monto sugerido, clientes
  recientes, pago y fecha Hoy/Ayer. Sin wizard.
- No se auto-selecciona el último cliente.
- Sin escrituras offline en la v1: se cachea lectura; un gasto perdido es mejor
  que uno duplicado.
- La `Idempotency-Key` se conserva mientras el formulario no cambie.
- Dirección visual “Mostrador de almacén”: papel, tinta, verde libro y tabaco;
  Bricolage Grotesque e IBM Plex Mono. Sin gradientes morados ni Inter.

#### Por qué

- La PWA se instala desde Chrome, se actualiza sola y no exige Play Store.
- El mismo código sirve en teléfono, tablet y computador.
- Separar API y PWA permite que el agente o una interfaz futura usen el mismo
  contrato.
- La captura en dos o tres toques es lo que hace que el dueño no vuelva al
  cuaderno.

#### Consecuencias

- `npm run build` genera service worker, manifest e íconos; FastAPI los sirve.
- La app no toca SQLite ni el núcleo: consume `/api/v1`.
- En desarrollo, Vite proxy `/api` a `127.0.0.1:8000`.
- Lighthouse móvil: accesibilidad 100, best practices 100, SEO 100.
- El bot de Telegram sigue congelado como respaldo hasta el cutover.

#### Descartado

- App nativa React Native/Flutter: otro código y otro mantenimiento.
- Next.js o Astro: no hacen falta para un panel privado sin SEO.
- Escrituras offline sin idempotencia: riesgo de duplicar plata.
- Dashboard como primera pantalla: frena la captura.
- Estética de banco o de plantilla genérica.


### 0016 — Apertura simple, sin capital ni cuadre visible

*Estado: aceptada.*

> La parte de “no bloquea el uso” se ajusta en el ADR-0018: Vender exige el
> par stock/costo. El resto de la app sigue funcionando con la apertura
> pendiente.

#### Contexto

ADR-0013 modeló tres cuentas, capital aportado y un cuadre. En la práctica, el
dueño de este negocio no separa plata del negocio y plata personal, no tiene
planillas y no necesita entender capital ni cuadre. La apertura con capital
producía una diferencia que él no podía explicar y bloqueaba el comienzo.

También se descartó hacer la apertura con un script de terminal: la app es para
el dueño, y la apertura debe hacerse desde la app.

#### Decisión

- La apertura se carga desde la PWA con cuatro datos opcionales: bolsillo,
  ahorro, gramos de stock y costo del stock.
- No se pide capital, fecha ni notas. La fecha se pone sola.
- La Caja del negocio empieza en cero; las ventas entran ahí.
- La apertura puede quedar pendiente y no bloquea el uso. El aviso aparece en
  Inicio y se completa cuando haya datos.
- Cerrar la apertura es explícito. Reabrirla exige la frase
  `REABRIR CONTABILIDAD` y la clave, y se rechaza si ya hay movimientos.
- El cuadre y el capital quedan como diagnóstico interno; la PWA no los muestra.
- Las deudas anteriores a la app no se cargan como ventas sin stock. Si se
  necesitan, van en una tabla de deudas iniciales con su forma de cobro.

#### Por qué

- Es lo que el dueño sabe y no lo obliga a inventar historia.
- El stock inicial con su costo permite calcular el margen de las ventas nuevas.
- No bloquear la app deja que el dueño se acostumbre a usarla antes de ordenar
  todos los datos.
- Una venta sin movimiento de stock sería una venta falsa: contaría ingreso,
  ventas y ganancia que no existen.

#### Consecuencias

- `aperturas.datos_faltantes` guarda qué quedó pendiente.
- `aperturas.capital_aportado_clp` queda en cero y sin uso en la PWA.
- `v_cuadre` y `v_capital_aportado` siguen existiendo como diagnóstico, pero no
  se muestran en la app ni en el panel.
- Migración 6 agrega `datos_faltantes`; la base de prueba fue migrada con
  respaldo en `backups/`.
- La deuda inicial queda pendiente como tanda aparte.

#### Descartado

- Script de terminal como camino principal: el dueño usa la app.
- Pedir capital: es ruido para este negocio.
- Bloquear la app hasta completar la apertura.
- Crear una venta sin mover stock para deudas viejas.
- Reconstruir compras, retiros o ganancias pasadas.


### 0017 — Saldos negativos con advertencia

*Estado: aceptada.*

#### Contexto

La auditoría encontró que compras, gastos y anulaciones podían dejar una cuenta
en negativo sin aviso. En un negocio informal eso puede ser real: se pagó de
otro bolsillo o falta registrar una entrada. Bloquearlo obligaría a inventar
movimientos para poder anotar lo que pasó.

#### Decisión

- Una compra, un gasto, un gasto personal o una anulación pueden dejar una
  cuenta en negativo.
- La operación devuelve `advertencias` con la cuenta y el saldo resultante.
- Inicio y Cuentas muestran un aviso visible cuando hay saldo negativo.
- Las transferencias nuevas sin saldo siguen bloqueadas: mueven plata que debe
  existir.
- La advertencia solo aparece si la operación empeora una cuenta; una anulación
  que mejora una cuenta ya negativa no la culpa de eso.

#### Por qué

- Se puede registrar la realidad sin bloquear al dueño.
- El saldo negativo deja de ser silencioso.
- La transferencia sigue siendo una operación que no puede crear plata de la
  nada.

#### Consecuencias

- El núcleo calcula antes y después de la operación y devuelve advertencias
  estructuradas.
- La PWA las muestra en Inicio y Cuentas.
- No se modela un pasivo ni un crédito; un negativo significa que falta plata
  registrada o que se usó plata de otro lado.

#### Descartado

- Bloquear toda salida sin saldo: demasiado rígido para el negocio real.
- Permitir en silencio: ya se probó y confunde.
- Inventar ingresos o inversiones para evitar el negativo: falsea la historia.


### 0018 — Vender exige el par stock/costo

*Estado: aceptada.*

#### Contexto

ADR-0016 decidió que la apertura podía quedar pendiente y no bloquear el uso.
En la práctica, eso permitía vender sin haber cargado cuántos gramos había ni
cuánto costaron. El margen de esas ventas se calculaba con costo cero y la
pantalla mostraba una ganancia que no existía.

El dueño es quien compra el stock, así que puede saber los gramos y lo que
pagó. Se decidió ser estricto en ese dato antes que aceptar márgenes falsos.

#### Decisión

- Una venta confirmada exige que la apertura tenga el par **gramos de stock y
  costo total del stock**.
- `0 g + $0` es un par válido y significa “no hay stock”.
- Los gramos y el costo se cargan juntos: no se guarda uno sin el otro.
- Si hay gramos, el costo tiene que ser mayor que cero. Si no hay gramos, el
  costo tiene que ser cero.
- Un pedido en borrador se puede crear sin ese par: todavía no movió stock ni
  plata. Confirmarlo sí exige el par.
- La apertura pendiente bloquea **Vender**, no el resto de la app.
- Después del primer movimiento real, los datos ya conocidos de la apertura
  quedan congelados. Solo se pueden completar los que faltaban.
- Un movimiento real es una venta confirmada o anulada, un pago, una compra,
  un gasto, un gasto personal, un ingreso, un ajuste, una transferencia o una
  distribución. Un pedido en borrador no cuenta.
- Corregir un dato ya conocido después de un movimiento no se hace desde la
  PWA: va por un procedimiento aparte, explícito y documentado.

#### Por qué

- Sin costo, el margen es una mentira y la app no puede responder bien.
- Bloquear solo la venta mantiene la promesa de que la apertura no paraliza
  todo el sistema.
- `0 g + $0` permite empezar sin stock sin inventar un costo.
- Congelar lo conocido evita reescribir la foto inicial después de haber
  vendido.

#### Consecuencias

- `nucleo.registrar_venta` y `confirmar_pedido` devuelven un error de estado si
  falta el par.
- `nucleo.leer_apertura` expone `puede_vender`.
- La PWA muestra una pantalla de bloqueo en Vender con enlace a Apertura.
- El bot también queda bloqueado al confirmar una venta, porque usa el núcleo.
- Las bases nuevas nacen con la apertura pendiente; para vender hay que cargar
  el par o cerrar con `0 g + $0`.
- `hay_movimientos` deja de contar los pedidos en borrador.
- Las pruebas y los scripts de datos de prueba preparan la apertura en cero.

#### Descartado

- Solo avisar y dejar vender: se probó y permitía márgenes falsos.
- Bloquear toda la app hasta completar la apertura: contradice ADR-0016 y
  detiene tareas que no dependen del stock.
- Permitir gramos con costo cero: el margen vuelve a ser ficticio.
- Bloquear también la creación de pedidos en borrador: un pedido no movió
  stock ni plata.


### 0019 — Costo por lote FIFO, no por promedio

*Estado: aceptada.*

#### Contexto

El modelo anterior calculaba el costo del gramo como el promedio de **todas**
las compras, incluidas las que ya se habían vendido. Cuando el precio de
compra cambia, ese promedio deja un “stock histórico” fantasma al llegar a
stock 0 y sobreestima la utilidad y la riqueza.

Ejemplo verificado: compra 100 g/$1.000, vende 100 g, compra 100 g/$2.000,
vende 100 g. Queda stock 0 g, pero el histórico daba $500 y la ganancia $1.500
cuando la real era $1.000. El cuadre “cerraba” porque usaba el mismo error.

El dueño pidió que el costo salga de los gramos comprados en cada oportunidad,
con la división simple de esa compra, y que el promedio no se use para el
margen.

#### Decisión

- Cada compra es un **lote** con `gramos`, `costo_total_clp` y su costo unitario
  (`costo_total / gramos`). La apertura es el primer lote; un sobrante crea su
  propio lote valorizado al costo del lote más antiguo con stock.
- Una venta consume los lotes **del más antiguo al más nuevo (FIFO)**. Su costo
  congelado es la suma de los gramos consumidos de cada lote a ese costo.
- El stock es la suma de los gramos que quedan en cada lote. El costo histórico
  es la suma del costo que queda en cada lote. Si el stock es 0, vale $0.
- El promedio por gramo queda solo como dato de pantalla; no se usa para el
  margen.
- Si una venta supera el stock, se permite (ADR-0017), el excedente se valora
  al costo del último lote conocido y el stock queda negativo con advertencia.
- Una compra o un sobrante ya consumido no se anula: primero se anula la venta
  o el ajuste que lo consumió.
- Una venta de $0 no existe: un regalo o consumo propio va por Ajuste.
- La migración 8 no reescribe ventas cerradas. Crea un **lote de saldo inicial**
  con el stock y el costo que la base ya tenía; desde ahí las compras y ventas
  nuevas usan FIFO. Si se anula un movimiento anterior, el núcleo inserta un
  lote de compensación para que el stock y el cuadre sigan cuadrando.

#### Por qué

- El promedio mezcla compras viejas y nuevas; el margen de una venta deja de
  corresponder a lo que costó esa mercadería.
- El costo por lote es auditable: se puede mostrar de qué compra salió cada
  gramo.
- El stock a 0 vale $0 y el cuadre deja de esconder diferencias.
- No reescribir la historia respeta la inmutabilidad de la venta confirmada y
  permite migrar una base existente sin cambiar su resultado histórico.

#### Consecuencias

- `esquema.sql` pasa a 19 tablas y 18 vistas: `lotes`, `consumos_lote` y
  `v_lotes_restantes`.
- `nucleo.calcular_venta` usa el costo FIFO; `registrar_venta` y
  `confirmar_pedido` guardan los consumos de lote en la misma transacción.
- Una venta de $0 se rechaza en el núcleo y la API (`validacion`).
- El detalle de una venta anulada muestra `Saldo: —` y se refresca solo.
- La base de prueba quedó migrada a la versión 8: stock 2.420 g y costo
  histórico $21.780 se conservaron; `v_cuadre.diferencia = 0`.
- La migración 8 deja un respaldo con permisos 600 antes de tocar la base.
- El bot de Telegram, legado, sigue mostrando “costo promedio” en pantalla;
  ese número ya no es el costo de la venta.

#### Descartado

- **Promedio móvil del inventario**: sigue siendo un promedio; el dueño pidió
  el costo de la compra concreta.
- **Último costo de compra**: es una división simple, pero si queda stock viejo
  y se compra más caro, el margen de ese stock viejo sale mal.
- **Reescribir el costo de las ventas históricas con FIFO**: cambiaría la
  utilidad ya cerrada y rompería la inmutabilidad de la venta confirmada.
- **Dejar el promedio actual**: fue el origen del stock fantasma y de los
  márgenes falsos.


### 0020 — La fecha de los formularios es la del negocio, no la del teléfono

*Estado: aceptada.*

#### Contexto

Los sellos de tiempo del servidor ya usaban `ahora()` con
`config.zona_horaria`, pero la PWA calculaba la fecha por defecto de Vender,
Comprar, Gasto, Ajuste, Personal y Pedidos con `new Date()` del dispositivo.
La venta 44 quedó con `fecha` 22/11 y `creada_en` 23/11: el formulario y el
servidor estaban en días distintos, y “Vendido hoy” daba 0. Un teléfono en otra
zona horaria (o el servidor en UTC) puede cambiar de día antes o después que el
negocio.

#### Decisión

La PWA usa exclusivamente el campo `hoy` que devuelven `GET` y `POST
/api/v1/sesion` (calculado por el núcleo con `config.zona_horaria`). Ese valor
se guarda en memoria en `web/src/tiempo.ts` y alimenta la fecha por defecto de
todos los formularios, `SelectorFecha` (Hoy/Otro) y los cálculos de días
(`diasHasta`, `textoEntrega`). La PWA no usa `new Date()` para fechas del
negocio.

#### Por qué

La zona del negocio vive en la base y en el servidor, en un solo lugar. Copiar
la regla en el cliente la duplica y la deja a merced del reloj y la zona del
teléfono. El error ya se vio en datos reales de prueba: una venta del día 22
aparecía creada el 23 y no contaba para el día.

#### Consecuencias

- Al entrar o recargar, la app pide `/sesion` y guarda `hoy`; si el negocio
  cambia de zona, el siguiente inicio de sesión ya trae la fecha correcta.
- Sin `hoy` (sin sesión, error de red) los formularios no tienen fecha por
  defecto y no se puede guardar; es preferible a inventar un día.
- El servidor sigue siendo la autoridad: aunque el cliente mande otra fecha, el
  núcleo valida y registra los sellos con `ahora()`.

#### Descartado

- Calcular la zona del negocio con `Intl` en el navegador: duplica la regla y
  depende del soporte y del reloj del equipo.
- Usar UTC: tampoco es la fecha del negocio.
- Usar la fecha del servidor sin zona: fue justamente el origen del cruce.


### 0021 — Ajustes es preferencias y sesión, no una hoja de ruta

*Estado: aceptada.*

#### Contexto

La sesión anterior puso Ajustes en la nav inferior con inventario, Apertura,
cerrar sesión y una lista “Próximamente” de cinco funciones que todavía no
existen. La pregunta quedó abierta: ¿es la cáscara definitiva o falta mover
Clientes y otros ajustes?

La lista tenía dos problemas. Prometía funciones que la app no tiene (tema,
respaldo, notificaciones, CRM, caché offline), y el texto “los ajustes
tentativos quedan para otra sesión” era una nota de desarrollo, no algo que el
dueño necesite leer. Clientes, además, es una pantalla de operación: se usa
mientras se vende o se cobra, no cuando se configuran preferencias.

#### Decisión

Ajustes contiene solo lo que existe y es preferencia o sesión:

- Inventario: mostrar el valor a costo o a precio de venta (preferencia local).
- El negocio: Apertura.
- Sesión: cerrar sesión.

No hay lista “Próximamente”. Clientes se sigue abriendo desde el Home y no se
mueve a Ajustes. Una función futura entra a Ajustes solo si es una preferencia
del dispositivo o de la sesión; si es operación, tiene su propia pantalla.

#### Por qué

- Un ajuste que no existe no es un ajuste: es una promesa. Mostrarla gasta
  confianza y hace que la app parezca a medio terminar.
- Clientes se necesita a un toque durante el trabajo; esconderlo en Ajustes lo
  aleja del flujo de vender y cobrar.
- La página queda corta y honesta. Si mañana se agrega un ajuste real, entra
  con su motivo; no se rellena con un calendario de deseos.

#### Consecuencias

- La nav inferior no cambia: Inicio, Movimientos, Vender, Billeteras, Ajustes.
- El Home conserva el acceso a Clientes.
- Una ficha de cliente/CRM futura vive en su propia ruta, no dentro de Ajustes.
- Los ajustes tentativos que se retomen (tema, respaldo, notificaciones, caché
  offline) necesitan una decisión propia y una implementación real antes de
  aparecer en pantalla.

#### Descartado

- **Mantener “Próximamente” como motivación**: es una lista de deseos, no una
  función; el dueño no puede usarla.
- **Mover Clientes a Ajustes**: lo aleja del flujo operativo y mezcla operación
  con configuración.
- **Crear ahora las pantallas de tema, respaldo o notificaciones**: no hay
  decisiones tomadas ni necesidad demostrada; sería deuda disfrazada de avance.


### 0022 — Precio de venta y stock mínimo editables desde Ajustes

*Estado: aceptada.*

#### Contexto

`config` ya tenía `precio_referencia_gramo = 2000` y `stock_minimo_g = 0`, y el
núcleo ya usaba el precio para sugerir el monto de una venta y valorizar el
stock. También existía `alerta_stock()`, pero no se mostraba en ninguna pantalla.
Cambiar esos valores exigía un `UPDATE` a mano en la base.

El dueño necesita dos cosas operativas: ajustar el precio cuando cambie el
mercado y que la app le avise cuando el stock esté por acabarse. Ninguna de las
dos justifica una tabla nueva; son configuración del negocio.

#### Decisión

- `GET /api/v1/config` lee `precio_referencia_gramo` y `stock_minimo_g`.
- `PATCH /api/v1/config` los edita con `Idempotency-Key`. La lista de claves
  editables es cerrada (`CLAVES_CONFIG_EDITABLES`): el resto de la configuración
  sigue cambiándose con la base o una migración.
- El precio es una **referencia**: sugiere el monto de las próximas ventas y
  valoriza el stock actual. No reescribe ventas ya guardadas; en Vender se puede
  cobrar otro monto.
- El stock mínimo es un umbral de aviso. `0` significa sin aviso. Si el stock
  queda en el mínimo o debajo, el Home muestra una alerta con enlace a Comprar.
- El panel del Home devuelve también `alerta_stock`, `consumo_propio_mes` y
  `dias_stock` para el resumen.

#### Por qué

- La configuración ya existía y ya era la fuente de verdad del precio. Faltaba
  la puerta, no el modelo.
- Editar desde Ajustes evita tocar SQL a mano y deja un camino repetible.
- El precio no debe reescribir la historia: la venta confirmada es inmutable y
  su costo y margen ya quedaron congelados.
- El aviso de stock convierte un cálculo que ya existía en una acción concreta:
  comprar antes de quedarse sin mercadería.

#### Consecuencias

- `Ajustes` suma una sección “Precios y stock” con dos campos y un botón de
  guardar; el Home suma el aviso y un resumen con stock (y días estimados) y
  consumo propio.
- Cambiar el precio mueve la valorización del stock y el monto sugerido, no las
  ventas ni la ganancia histórica.
- El consumo propio se calcula por el motivo del ajuste, que es texto libre; se
  compara normalizado (“Consumo personal” / “consumo personal”). Si se agrega
  una categoría al ajuste, esa consulta se reemplaza por la categoría.
- Toda clave nueva editable necesita entrar en la lista blanca y tener prueba.

#### Descartado

- **Dejar el precio fijo en 2.000 y cambiarlo con SQL**: no es una opción para
  el dueño y se presta a errores.
- **Crear una tabla `precios` o `preferencias`**: la configuración ya existe;
  una tabla nueva agrega migración sin resolver nada.
- **Recalcular las ventas históricas al cambiar el precio**: rompería la
  inmutabilidad de la venta confirmada y su margen.
- **Exponer toda la configuración**: `zona_horaria`, `moneda` y otras claves
  pueden romper fechas o formatos; solo se editan las dos que el negocio usa.


### 0023 — Una acción, un lugar: Home + Negocio

*Estado: reemplazada por 0028.*

Resumen: Vender vive solo en el Home; Negocio es el tablero y el back office; la nav queda en cuatro destinos y Registrar desaparece como pantalla separada.

### 0024 — El transporte es del negocio y “Otro” tiene nombre

*Estado: aceptada.*

#### Contexto

El gasto de transporte no se puede trackear por viaje: no hay forma de saber si
Nico iba a entregar tabaco, a la casa o a la universidad. Si una parte se carga
al Bolsillo y otra al Negocio, el número queda inventado y se cuenta dos veces.

Además, “Otro” era un cajón sin nombre. La pantalla solo ofrecía una nota, y la
nota no sirve como categoría: “pesas”, “pocillos” o “bolsas” son gastos
distintos que el dueño quiere ver agrupados.

#### Decisión

- **Transporte:** todo el transporte y combustible del vehículo se registra
  como **Gasto del negocio → Transporte**, aunque el viaje sea personal. Se
  quita “Transporte” de las categorías de gasto personal. El vehículo está al
  servicio del negocio y el costo lo asume el negocio.
- **“Otro”:** la categoría base sigue siendo `otro`; se agrega
  `categoria_detalle` (texto, máximo 40 caracteres) para el nombre libre. La
  interfaz exige el nombre cuando se elige “Otro”. La nota sigue separada y es
  opcional.
- **Reportes:** agrupan por `COALESCE(categoria_detalle, categoria)`, así
  “Pesas” aparece como su propia categoría.
- **Migración 9:** agrega la columna a las bases existentes. Las bases nuevas
  la traen desde `esquema.sql`.

#### Por qué

- El transporte no es un dato que el sistema pueda calcular; es una política
  del negocio. Si el vehículo es del negocio, todo su costo es del negocio.
- Separar transporte personal y del negocio sin un registro por viaje produce
  números falsos. Es mejor una regla explícita y honesta.
- El nombre libre hace que “Otro” sea útil sin abrir una tabla de categorías
  para un negocio de un solo producto.
- La columna nueva evita pelear con el `CHECK` de `categoria` y conserva las
  tres categorías base para los reportes viejos.

#### Consecuencias

- `gastos.categoria_detalle` existe desde la migración 9. Las filas históricas
  quedan con `NULL` y siguen mostrando su categoría base.
- `registrar_gasto` acepta `categoria_detalle` solo cuando la categoría es
  `otro`; el resto de las categorías lo ignora.
- Los gastos personales históricos con “transporte” no se reescriben; dejan de
  ofrecerse para nuevos registros.
- La billetera del Negocio suma “Gastos del mes” agrupados por ese nombre.
- El bot de Telegram, legado, puede seguir guardando `otro` sin detalle; la
  pantalla mostrará “Otro”.

#### Descartado

- **Guardar el nombre directamente en `categoria`:** el `CHECK` de la tabla lo
  impide y cambiarlo exige reconstruir la tabla y sus triggers.
- **Usar la nota como categoría:** la nota es para el detalle, no para agrupar.
- **Una tabla de categorías:** demasiado para un negocio de un solo producto.
- **Repartir transporte entre Negocio y Bolsillo por estimación:** inventa un
  dato que no existe.


### 0025 — Dos modos de color y billeteras de papel

*Estado: reemplazada por 0029.*

Resumen: Dos modos de color (Papel de libro claro y Mostrador de noche oscuro), con Vender como único relleno verde, billeteras de papel con acento y selector local en Ajustes.

### 0026 — Pedidos por entregar no son pedidos por cobrar

*Estado: aceptada.*

#### Contexto

El Home mostraba “4 pedidos pendientes” como un conteo. El dueño preguntó si
eran pedidos no entregados y pidió cambiarlo por “pedidos por cobrar”, que le
parecía más útil.

En el modelo hay dos cosas distintas:

- Un **pedido** es una venta en `borrador`: tiene cliente, gramos, monto y una
  fecha de entrega prometida, pero no mueve stock ni plata. “Pendiente” significa
  no confirmado/entregado.
- Una **venta fiada** es una venta confirmada con forma de pago `fiado` y saldo
  pendiente. Ya movió stock y aparece en Cobrar. Si nació de un pedido, conserva
  su `fecha_entrega`.

Llamar “por cobrar” a todos los pedidos mezclaría un compromiso con una deuda.

#### Decisión

- **Pedidos por entregar:** cuenta y suma los borradores
  (`pedidos_pendientes`, `pedidos_pendientes_clp`), e informa cuántos son para
  hoy (`pedidos_hoy`). No son deuda.
- **Por cobrar de pedidos:** es la parte de `v_por_cobrar` cuya venta tiene
  `fecha_entrega` (`por_cobrar_pedidos_clp`). Es deuda real y ya está incluida
  en el total de “Por cobrar”.
- El Home muestra “X pedidos por entregar · $Y” y, si hay deuda de pedidos, el
  “por cobrar” agrega “De pedidos $Z”.
- La billetera del Negocio muestra dos tarjetas: Por cobrar (con el desglose) y
  Pedidos por entregar (con monto y “para hoy”).

#### Por qué

- El dueño necesita dos decisiones distintas: **qué tengo que entregar** y
  **qué plata me deben**. Mezclarlas da una falsa sensación de caja.
- Un borrador puede cancelarse sin mover nada; una venta fiada ya movió stock y
  es una deuda que se cobra o se anula con motivo.
- El desglose “de pedidos” da la información que el dueño pedía sin duplicar el
  total de deuda.

#### Consecuencias

- `panel` y `billetera_resumen` devuelven `pedidos_pendientes_clp`,
  `pedidos_hoy` y `por_cobrar_pedidos_clp`.
- La alerta del Home ya no dice “pedidos pendientes”; dice “pedidos por
  entregar” con monto.
- Si un pedido se confirma como fiado, deja de ser “por entregar” y su saldo
  aparece en “por cobrar de pedidos”.
- Un pedido confirmado como efectivo/transferencia no queda en ninguna de las
  dos métricas de deuda.

#### Descartado

- **Llamar “por cobrar” a todos los borradores:** no son deuda y confunden la
  caja.
- **Mostrar solo el conteo de pedidos:** no dice cuánto compromiso hay.
- **Sumar los pedidos al total de por cobrar:** duplicaría deuda cuando se
  confirmen como fiado.


### 0027 — “Otro” también tiene nombre en el Bolsillo

*Estado: aceptada.*

#### Contexto

En Gasto del negocio, “Otro” ya pedía un nombre libre y lo guardaba en
`gastos.categoria_detalle` (ADR-0024). En cambio, en el Bolsillo, elegir “Otro”
solo guardaba `categoria='otro'`; no aparecía ningún campo para escribir el
nombre y el historial mostraba “otro”. Lo mismo pasaba con los ingresos
personales de tipo “otro”.

El dueño lo encontró al usar el Bolsillo: no podía nombrar la categoría y
sospechaba, con razón, que el problema se repetía en otras partes.

#### Decisión

- `gastos_personales` e `ingresos` ganan `categoria_detalle` con la **migración
  10**, igual que `gastos` con la 9.
- La categoría base sigue siendo una de las permitidas:
  - gasto personal: comida, ocio, salud, ropa, otro.
  - ingreso: trabajo, regalo, otro.
- Cuando la base es `otro`, la interfaz exige un nombre (máximo 40 caracteres) y
  lo guarda en `categoria_detalle`. La nota sigue aparte.
- El detalle del movimiento, el historial y la composición del mes usan
  `COALESCE(categoria_detalle, categoria/tipo)`.
- El Bolsillo separa los botones **Gasto** e **Ingreso** y muestra la
  composición por categoría.

#### Por qué

- Un gasto llamado “Once” y otro llamado “Regalo” son categorías distintas; sin
  nombre, “Otro” no sirve para analizar.
- La nota no es una categoría: mezclarla impide agrupar y comparar.
- La columna nueva evita pelear con los `CHECK` existentes y conserva las
  categorías base para los reportes históricos.

#### Consecuencias

- Las bases existentes necesitan la migración 10; las nuevas la traen desde
  `esquema.sql`.
- El historial deja de mostrar “otro” cuando hay nombre.
- La composición del mes puede incluir categorías libres y agruparlas.
- Los movimientos viejos con `categoria_detalle` vacío siguen mostrando su
  categoría base.

#### Descartado

- **Guardar el nombre en `categoria`:** choca con el `CHECK` de la tabla.
- **Usar la nota como categoría:** no agrupa y ensucia el detalle.
- **Una tabla de categorías:** demasiado para un negocio de un solo producto.
- **Dejar “Otro” sin nombre:** era el bug que el dueño reportó.


### 0028 — Tres áreas: Home, Negocio y Bolsillo

*Estado: aceptada.*

#### Contexto

El ADR-0023 dejó la nav en Inicio · Movimientos · Negocio · Ajustes y una sola
billetera para las tres cuentas. La auditoría de UX encontró que “Negocio”
abría Stock, que el Bolsillo no tenía entrada en la nav y que el Home enterraba
Vender. El dueño describió su modelo mental: el Home es la vista general de la
persona, el Negocio es un CRM y el Bolsillo es su app de gastos personales.

#### Decisión

- **Nav inferior:** Inicio · Negocio · Bolsillo · Ajustes. Movimientos deja de
  ser un tab y se abre desde el Home y desde cada cartera.
- **Home:** “Total en tus carteras”, carteras en filas con su marca, tira “Hoy”,
  pendientes (Te deben, Pedidos, Stock, Clientes) y **Vender fijo sobre la nav**.
  Vender es la única entrada a la venta.
- **Negocio (`/billeteras/empresa`):** CRM y tablero. Caja, Operar (Comprar,
  Gasto, Ajuste, Pedidos), Te deben, Pedidos por entregar, Clientes, Este mes,
  flujo, stock e historial. No repite Vender.
- **Bolsillo (`/billeteras/bolsillo`):** app de gastos personales. Registrar
  gasto, Ingreso, reparto por categoría y movimientos. Sin pestañas anidadas.
- **Ahorro (`/billeteras/ahorro`):** billetera con mover plata e historial.
- **Clientes:** se abre desde el Home y desde Negocio.
- **Registrar:** sigue sin ser pantalla; `/registrar` redirige a Negocio.

#### Por qué

- Cada superficie tiene un trabajo exclusivo: Home para el día a día, Negocio
  para el back office y el CRM, Bolsillo para la plata personal, Ajustes para
  la configuración.
- Vender sigue en un solo lugar y con la máxima jerarquía visual.
- El dueño piensa su negocio en tres áreas; la nav ahora refleja ese modelo y
  deja de esconder el Bolsillo.

#### Consecuencias

- `Billetera.tsx` queda solo para Ahorro; `Negocio.tsx` y `Bolsillo.tsx` son
  pantallas dedicadas.
- Movimientos pierde el tab pero gana un enlace desde el Home y desde cada
  cartera.
- El ADR-0023 queda reemplazado en la navegación y en el reparto de áreas; se
  mantiene su regla de “una acción, un lugar”.

#### Descartado

- Mantener Movimientos como tab: ocupaba un destino sin ser una tarea diaria.
- Una sola billetera para las tres cuentas: mezclaba CRM, gastos personales y
  ahorro en la misma pantalla.
- Repetir Vender dentro de Negocio: diluye la acción principal.


### 0029 — Tres temas y Vender en tinta

*Estado: reemplazada por 0032.*

Resumen: Tres temas (Papel, Pizarra y Fotocopia blanco y negro); Vender pasa a tinta sólida y el verde desaparece. El rojo queda solo para deuda, pérdida y anulación.

### 0030 — Categorías en tabla

*Estado: aceptada.*

#### Contexto
La PWA ofrecía cinco categorías que el núcleo rechazaba. El dueño pidió categorías propias con dibujos.
#### Decisión
Tabla `categorias`; las tablas de gastos no cambian.
#### Por qué
Es una migración solo aditiva: no toca movimientos de plata.
#### Consecuencias
Un gasto guarda el nombre, no el id: renombrar una categoría no cambia la historia. Los ingresos siguen con sus tres tipos.
#### Descartado
Quitar el CHECK reconstruyendo las tablas.


### 0031 — Sin bot y acciones en el Inicio

*Estado: aceptada (bot); acciones sin efecto por 0032.*

#### Contexto
El bot estaba congelado. El dueño pidió mejor disposición de las acciones.
#### Decisión
Eliminar el bot (aceptado). Fila de cuatro acciones en el Inicio (propuesta; ajusta 0028).
#### Por qué
Las acciones frecuentes quedaban a dos toques.
#### Consecuencias
Cobrar y Gasto tienen dos entradas.
#### Descartado
Botón flotante "+".

#### Ajuste (2026-12-03, pedido del dueño)
- La nav queda en Inicio, Bolsillo y Ajustes: al Negocio se entra por su cartera (ajusta 0028).
- En pantalla, el gasto del negocio se llama "costo"; el código sigue diciendo `gasto`.
- Categorías iniciales del negocio: Transporte, Packaging, Herramientas y Arriendo.
- Letra mínima 14 px.

#### Sin efecto (2026-12-03)
Las acciones Cobrar, Costo, Comprar y Pedido del Inicio quedan sin efecto por 0032: lo del negocio se hace en el Negocio. La eliminación del bot sigue vigente.


### 0032 — Mostrador de noche: diseño v2 e Inicio por carteras

*Estado: aceptada.*

#### Contexto
El dueño revisó la v1 en su teléfono y la encontró "barata" y "fome":
esquinas rectas, cajas con borde en todas partes, letra chica y el mismo patrón
repetido en todas las pantallas. Le gusta más Catalina (bloques redondeados,
pestañas en píldora, color con significado), pero pidió tonos oscuros y no rosado.

#### Decisión
- Tema **oscuro** por defecto, sin seguir al sistema: carbón cálido `#13110f`,
  nunca negro puro. Claro y blanco y negro siguen disponibles en Ajustes.
- Bloques **sin borde**, separados por fondo teñido; radios 14 (controles),
  20 (bloques), 24 (hojas); botones, chips y pestañas en **píldora**.
- **Un color por cartera**: Negocio salvia, Bolsillo miel, Ahorro azul. El rojo
  sigue reservado a deuda, pérdida y anulación. El botón principal es crema.
- En el tema blanco y negro no hay color y los bloques recuperan el borde
  (`--card-border`).
- Títulos más grandes (36 / 26 / 20). La letra de máquina queda para las cifras.
- **Inicio**: carteras grandes (Negocio protagonista; Bolsillo y Ahorro lado a
  lado), después lo accionable (**Te deben**: los tres clientes que más deben,
  con acceso a su ficha y a Cobrar; pedidos por entregar) y al final el
  **Resumen** (vendido y cobrado hoy, stock, consumo del mes). Abajo, Vender y
  Consumo. Sin los botones Cobrar, Costo, Comprar y Pedido: lo del negocio se
  hace en el Negocio.

#### Por qué
Lo pidió el dueño tras usarla. Lo que hacen las apps de finanzas con modo
oscuro (fondo no negro, acentos desaturados) y las herramientas de cobranza
(lista de a quién cobrar primero, ordenada por monto, a un toque de la ficha)
coincide con lo que pidió.

#### Consecuencias
- El estilo vive en los tokens de `web/src/index.css`; una pantalla nueva hereda
  el diseño si usa `.card`, `.metrica`, `.cartera`, `.lista-bloque`, `.btn`, `.chip`.
- El panel trae `deudores` (núcleo `deudores()`).
- Queda pendiente: Negocio como CRM con fichas de clientes y Cobrar adentro.

#### Descartado
- Copiar la paleta de Catalina (rosado): el dueño la descartó.
- Seguir el tema del sistema del teléfono: el dueño pidió oscuro.
- Negro con verde ácido: es la estética genérica de las apps hechas por IA.
