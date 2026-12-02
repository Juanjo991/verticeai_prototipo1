# Vértice — prototipo 1

Registro de un negocio informal que compra y vende tabaco a granel: ventas,
compras, gastos, fiado, stock y ganancia. La interfaz principal es una PWA
React; el bot de Telegram queda como legado congelado. Todavía no hay IA
conversacional.

## Comandos

```bash
./.venv/bin/python crear_db.py                       # crea negocio.db
./.venv/bin/python -m unittest discover -s tests -t . -v  # 273 pruebas
./.venv/bin/python -m bot.simular                    # conversación sin Telegram
./.venv/bin/python scripts/datos_prueba.py           # datos de dos meses (una vez)
./.venv/bin/python scripts/respaldo.py               # copia local + sube a Drive si hay cuenta
./.venv/bin/python scripts/respaldo.py --lista       # respaldos disponibles
./scripts/instalar_vps.sh                            # instala la app en un VPS (sin Docker)
./.venv/bin/python scripts/migracion_8_lotes.py      # bases anteriores al costo FIFO
./.venv/bin/python scripts/migracion_9_categoria_gasto.py  # agrega categoria_detalle a gastos
./.venv/bin/python scripts/migracion_10_categoria_personal.py  # agrega categoria_detalle a personales
```

`crear_db.py` se niega a sobrescribir una base existente. Para recrearla:
`python3 crear_db.py --forzar`. La base queda con permisos 600. En producción,
define `VERTICE_DATOS` para que viva fuera del código.

## Instalación en un VPS (sin Docker)

`scripts/instalar_vps.sh` deja la app lista con el usuario actual, sin Docker y
sin abrir puertos a internet. Se puede correr sobre el repositorio ya copiado en
el VPS o indicarle otro destino con `--dir`.

Requisitos: Python 3.11 o superior y `python3-venv`. Si el VPS no tiene el
frontend compilado (`web/dist`), también necesita Node/npm; si ya está
compilado, no toca Node.

```bash
cd /ruta/al/verticeai_prototipo1
./scripts/instalar_vps.sh --duenio "Nombre del dueño"
```

Qué hace:

- Crea `.venv` e instala `requirements.lock`.
- Compila `web/` si falta `web/dist`.
- Crea `negocio.db` en `~/.local/share/vertice` (configurable con `--datos`),
  con permisos 700 para la carpeta y 600 para la base.
- Genera `~/.config/vertice/vertice.env` (600) con la clave de acceso y el
  secreto de sesión. No sobrescribe un entorno existente.
- Escribe y activa el servicio de usuario `vertice-api.service` en
  `127.0.0.1:8000` (configurable con `--puerto`).
- Agrega el respaldo cada 6 horas al crontab del usuario.
- Deja el nombre del dueño en `config.duenio_nombre`.

Opciones útiles:

```text
--dir DIR        Instala en otra carpeta (por defecto, este repo).
--datos DIR      Dónde vive negocio.db (por defecto ~/.local/share/vertice).
--env ARCHIVO    Archivo de entorno (por defecto ~/.config/vertice/vertice.env).
--puerto N       Puerto local de la API (por defecto 8000).
--duenio NOMBRE  Nombre del dueño del negocio.
--clave TEXTO    Clave de acceso; si no, se pide o se genera.
--base ARCHIVO   Copia una base existente (solo si no hay una).
--sin-servicio   No crea el servicio systemd.
--sin-respaldo   No agrega el cron de respaldo.
--sin-frontend   No compila el frontend; exige web/dist.
--no-interactivo No pregunta: genera la clave si falta.
```

Si `python3 -m venv` falla por `ensurepip`, instala el paquete del sistema
(`sudo apt install python3-venv`) o pasa `--python` con un intérprete que ya
tenga `venv`/`virtualenv`.

Para publicarlo por Tailscale (sin tocar el 443 que ya esté en uso):

```bash
tailscale serve --bg --https=8443 http://127.0.0.1:8000
```

Para actualizar, se vuelve a correr el mismo comando: reutiliza el entorno,
respeta el archivo de entorno y la base, y reinicia el servicio.

## Bot de Telegram

Queda como legado congelado; la interfaz principal es la PWA. El entorno virtual
`.venv` ya está creado. El token y el chat autorizado viven en
`~/developer/.env`, fuera del repositorio.

```bash
./.venv/bin/python -m bot.app --check    # valida configuración y base
./.venv/bin/python -m bot.app            # arranca el bot; ahí se valida el token
```

Solo el chat de `TELEGRAM_CHAT_ID` puede usarlo. Después de diez minutos sin
actividad, el bot vuelve al menú principal, esté donde esté. Si el token se expone,
revócalo en BotFather y actualiza el `.env`.

## API

La API es la fachada para la PWA. Usa la misma base y el mismo núcleo.

```bash
./.venv/bin/python scripts/clave.py       # genera VERTICE_CLAVE_HASH
./.venv/bin/python -c "import secrets; print(secrets.token_hex(32))"  # VERTICE_SESION_SECRET
# La API no lee ~/developer/.env sola: carga los secretos en la shell.
set -a; source ~/developer/.env; set +a
./.venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8000
```

La documentación viva queda en `/api/docs` y el contrato en
`/api/openapi.json`. `/api/v1/salud` es público y de solo lectura: comprueba
base, configuración y esquema, e informa si falta el build de la PWA.
Los errores del núcleo llevan código (`validacion`, `no_encontrado`,
`conflicto`, `saldo`, `estado`) y la API los traduce a 422/404/409; el detalle
de SQLite solo queda en el log. Las escrituras exigen `Idempotency-Key` y
confirman la clave, la acción y la respuesta en una sola transacción.
`/api/v1/apertura` permite cargar la apertura desde la PWA; reabrirla exige
frase exacta y clave, y se rechaza si ya hay movimientos. `/api/v1/config`
permite leer y editar el precio de venta por gramo y el stock mínimo; el precio
nuevo no reescribe ventas. Una venta confirmada
exige el par stock/costo de la apertura; si falta, la API responde 409 con
código `estado`. La sesión es una cookie HttpOnly firmada; no hay tokens en
localStorage. En producción, `VERTICE_COOKIE_SECURE=1` y el servicio se publica
por Tailscale, nunca abierto a internet. En producción también se envían CSP y
HSTS, y `/api/docs` exige sesión. `/api/v1/respaldo` (copia local, descarga y
Google Drive) exige sesión: expone rutas del servidor.

## Respaldos

La base vive en un solo archivo SQLite. El respaldo se hace con la API de
backup de SQLite (copia consistente aunque el servidor esté escribiendo) y se
verifica con `PRAGMA integrity_check` antes de darlo por bueno. Si la copia no
pasa la verificación, se borra y no se sube.

**Copia automática (cron).** El script crea la copia, rota las viejas (7 días,
mínimo 8 archivos) y, si hay una cuenta de Google conectada, la sube:

```bash
# cada 6 horas; ajusta la ruta al repo
0 */6 * * * cd /ruta/verticeai_prototipo1 && ./.venv/bin/python scripts/respaldo.py >> backups/respaldo.log 2>&1
```

Las copias quedan en `VERTICE_RESPALDOS` (por defecto `backups/`). La rotación
solo borra archivos `negocio-AAAA-MM-DD_HHMMSS.db`; nunca toca las copias
`.antes-migracion-*`.

**Google Drive.** Se conecta desde la PWA: Ajustes → Respaldo. Pasos previos en
Google Cloud Console:

1. Crear un proyecto y habilitar **Google Drive API**.
2. Configurar la pantalla de consentimiento (externa) y agregar el correo del
   dueño como usuario de prueba mientras la app esté en “Testing”.
3. Crear credenciales → ID de cliente OAuth → tipo **TV y dispositivos de
   entrada limitada** (es el que permite el flujo de dispositivo; el tipo
   “Escritorio” no sirve).
4. Pegar el ID y el secreto en la PWA y pulsar **Conectar con Google**. La
   pantalla muestra un código para ingresar en `google.com/device` desde
   cualquier teléfono; el VPS hace el resto.

El alcance pedido es `drive.file`: la app solo puede ver y tocar los archivos
que ella misma crea. Las credenciales (`client_secret` y `refresh_token`) se
guardan en `respaldo_google.json` con permisos 600, **fuera** de `negocio.db`,
para que un respaldo de la base no las arrastre. Para desconectar, el botón de
la misma pantalla borra ese archivo; las copias que ya están en Drive no se
tocan.

**Restaurar.** Nunca se sobrescribe la base en caliente. El script verifica el
archivo y deja una copia lista:

```bash
./.venv/bin/python scripts/respaldo.py --restaurar backups/negocio-2026-12-01_060000.db
```

Luego, con el servidor detenido, se mueve la base actual a un lado y se pone la
copia en su lugar (el script imprime los comandos exactos). Al arrancar, revisar
`/api/v1/salud`.

## PWA

La interfaz vive en `web/` y consume la API. No tiene SQL. La nav inferior es
Inicio, Negocio, Bolsillo y Ajustes; Movimientos se abre desde el Home y desde
cada cartera. El Home concentra el día a día: “Total en tus carteras” (suma de
las tres), las carteras en filas con su monto completo y una marca por cuenta,
la tira “Hoy” (Vendido, Cobrado, Gramos), los pendientes (Te deben, Pedidos por
entregar, Stock, Clientes) y **Vender fijo sobre la nav**. Vender es el único
bloque de tinta primaria; el verde desapareció. Los pedidos se muestran con
monto y cuántos son para hoy; si hay deuda que viene de pedidos, “Te deben” lo
desglosa.
La billetera del Negocio es el tablero y el back office: gráfico de ventas y
gramos de 6 meses con el monto de cada mes, Operar (Comprar, Gasto, Ajuste,
Mover plata), Este mes en tarjetas (Ventas, Ganancia, Gastos y compras, Margen),
flujo, stock con barra contra el mínimo, tarjetas de Por cobrar y Pedidos,
gastos por categoría y movimientos cortos. Registrar dejó de ser una pantalla;
su ruta redirige a Negocio. Las pantallas de operación vuelven a su origen
(Home, Negocio, Bolsillo o Ahorro).
“Cobrar” agrupa las deudas por cliente en tarjetas expandibles; cada venta
fiada tiene su botón Cobrar y el pago reciente se puede anular con motivo.
Clientes busca mientras se escribe y cada cliente abre su ficha con compras,
ticket promedio, deuda, última compra, historial y acciones Cobrar/Vender.
La apertura se carga desde la PWA con bolsillo, ahorro, stock y costo; no pide
capital ni muestra cuadre. Vender queda bloqueado hasta que el par stock/costo
esté cargado; `0 g + $0` es válido como “no hay stock”. Gasto distingue
Transporte, Packaging y Otro; “Otro” pide un nombre libre separado de la nota.
Lo mismo aplica a gasto personal e ingreso. Todo transporte y combustible es
gasto del negocio. El Bolsillo permite gasto e ingreso personal y muestra su
composición por categoría; Ahorro solo mover plata. Mover plata marca la opción
elegida y “Retirar ganancia” reemplaza a “Retirar a mi bolsillo”. Ajustes permite
elegir apariencia Claro, Oscuro o Blanco y negro (preferencia local). Las
lecturas se cachean en memoria 10 s y la API comprime con gzip.

```bash
cd web
npm install
npm run dev      # http://127.0.0.1:5173 con proxy a la API
npm run build    # genera dist/; FastAPI lo sirve en producción
```

## Estructura

```
esquema.sql         19 tablas, 18 vistas, 25 triggers
datos_iniciales.sql configuración de arranque (Nico, tabaco, 2.000/g)
crear_db.py         crea la base desde cero
nucleo.py           la única puerta de lectura y escritura
reportes.py         respuestas para el bot (sin SQL)
api/                FastAPI: auth, lectura y escritura; sin SQL
servicios/          respuestas JSON para la API
bot/app.py          cableado de Telegram: autorización, edición y reinicio
bot/sesion.py       estado por chat y enrutamiento
bot/navegar.py      menús, listas y pantallas de resultados
bot/flujos/         venta, pedido, consumo, stock, gasto, ajuste, personal,
                    cobrar, gestión de pedidos y anular
bot/simular.py      el bot completo en la terminal, sin Telegram
web/                PWA React/Vite/Tailwind; consume la API, sin SQL
scripts/            datos de prueba, clave de API y prueba grande
tests/              núcleo, apertura, informes, flujos, menú, sesión, API,
                    estáticos y concurrencia
bitacora/           por qué está así
AGENTS.md           reglas para trabajar en este repo
```

## Datos de prueba

`scripts/datos_prueba.py` llena la base con septiembre, octubre y noviembre de 2026:
38 ventas confirmadas, 3 pedidos, compras, gastos, consumo personal, ingresos,
retiros y ahorro. Es idempotente: si ya hay ventas, no agrega nada.

`scripts/prueba_grande.py` recorre todas las pantallas y flujos contra la base real,
agrega unos datos del día y deja la base con 43 filas de ventas (39 confirmadas y
4 pedidos).

## Reglas del modelo

- Un solo producto: las cantidades van en gramos enteros.
- Una venta es gramos + monto; el costo se congela al confirmar.
- `fecha` es la fecha real de la venta; `fecha_entrega` es la promesa del pedido.
- Venta: `borrador` editable, `confirmada` inmutable, `anulada` no cuenta.
- La venta es ingreso; el pago es caja. Fiado exige cliente.
- La compra no es gasto; el gasto personal no es gasto del negocio.
- Todo transporte y combustible del vehículo es gasto del negocio, aunque el
  viaje sea personal; no se ofrece Transporte en gastos personales.
- `gastos.categoria` es transporte, packaging u otro; el nombre libre de “Otro”
  vive en `gastos.categoria_detalle` y no se mezcla con la nota.
- En gastos personales e ingresos, el nombre libre de “Otro” vive en
  `categoria_detalle` (migración 10); la nota es aparte.
- La merma y el consumo personal bajan el stock y se muestran aparte; no restan la
  ganancia.
- Todo movimiento de plata se anula con motivo; nada se borra. La base lo
  impone: los movimientos no se editan, no se resucitan y no se borran.
- La venta confirmada es inmutable también en identidad y auditoría; el número
  de venta del mes se guarda y no cambia al anular otra.
- Tres cuentas: Empresa, Bolsillo y Ahorro. Los saldos se derivan de
  movimientos, nunca se guardan. Mover plata entre cuentas es una transferencia
  que no crea ni destruye riqueza.
- Una salida o una anulación puede dejar una cuenta en negativo: se permite,
  pero devuelve una advertencia visible. Las transferencias nuevas sin saldo
  siguen bloqueadas.
- La apertura se carga desde la PWA con bolsillo, ahorro, stock y costo del
  stock. No pide capital ni muestra cuadre. Puede quedar pendiente, pero
  Vender exige el par stock/costo; `0 g + $0` es válido. Después del primer
  movimiento real, los datos conocidos quedan congelados y solo se completan
  los que faltaban.
- El ahorro es personal. La inversión del dueño es capital aportado, no deuda.
- El cuadre y el capital son diagnóstico interno: la PWA no los muestra ni los
  pide en la apertura.
- Cada compra (y la apertura) es un lote con sus gramos y su costo. Una venta
  consume el lote más antiguo primero (FIFO); su costo es la suma de los lotes
  consumidos. El stock es la suma de los lotes restantes. El promedio por gramo
  solo se muestra en pantalla; no se usa para el margen.
- Una venta de $0 no existe: un regalo o consumo propio va por Ajuste.
- Una compra o un sobrante ya consumido no se anula: primero se anula la venta
  o el ajuste que lo consumió.
- Los sellos de tiempo (creación, edición, anulación) van en la zona horaria
  del negocio, nunca en la del servidor.
- El reparto es sobre la ganancia; la reinversión se deriva.

## Estado

273 pruebas en verde. La PWA tiene login, Home, Vender, Movimientos con detalle
y anulación, la billetera del Negocio con tablero y “Operar” (Comprar stock,
Gasto, Ajuste, Mover plata), Bolsillo, Ahorro, Clientes con ficha, Cobrar
agrupado por cliente, Pedidos (lista, alta, edición, confirmación y descarte),
Apertura y Ajustes; el service worker y el manifest están generados. El ADR-0023
fijó la navegación en cuatro destinos (Inicio, Movimientos, Negocio, Ajustes),
sacó el “+” y la pantalla Registrar, y dejó Vender solo en el Home. El ADR-0024
fijó que todo transporte y combustible es gasto del negocio y que “Otro” guarda
un nombre libre en `categoria_detalle` (migraciones 9 y 10). El Home muestra un
Resumen 2×2 con Por cobrar, Pedidos por entregar, Stock y Consumo propio. La
billetera del Negocio muestra ventas y gramos de 6 meses con el monto de cada
mes, Operar, Este mes en tarjetas (sin comparación), flujo, stock con barra,
Por cobrar/Pedidos y gastos por categoría. Cobrar agrupa por cliente en tarjetas
expandibles y el cobro desde una ficha filtra ese cliente. Clientes busca
mientras se escribe y abre una ficha con resumen e historial. El Bolsillo separa
Gasto e Ingreso y muestra la composición por categoría. Ajustes centraliza
inventario, apariencia Claro/Oscuro/Blanco y negro, precio por gramo, stock
mínimo, Apertura y
cerrar sesión (ADR-0021, ADR-0022, ADR-0025). La PWA comprime, cachea lecturas
10 s, usa esqueletos y avisa cuando el service worker tiene una versión nueva en
vez de recargar sola.

El bot de Telegram queda como legado congelado. El token anterior fue revocado;
falta confirmar que el token nuevo esté en `~/developer/.env` y que el bot
arranque.

Pendiente antes de entregar:

- Instalador de VPS (`scripts/instalar_vps.sh`) probado en un directorio limpio:
  entorno, frontend, base, entorno de secretos, systemd de usuario y cron. Falta
  probarlo en un VPS real y publicar con Tailscale 8443. La subida a Google
  Drive está implementada y probada con respuestas simuladas; falta crear el
  cliente OAuth real y conectar la cuenta desde la PWA.
- Migraciones reproducibles para otras bases.
- Verificar el arranque con el token nuevo.
- Decidir si se cargan deudas iniciales de clientes; hoy no existen.
- Caché de lectura en disco/offline (hoy hay caché en memoria de 10 s y el
  service worker cachea el shell).
- Pruebas automatizadas del frontend.
- Procedimiento aparte para corregir un dato conocido de la apertura.
- Endurecimiento pendiente: rate limit, revocación de sesión, docs de API y
  `Idempotency-Key` declarada como requerida. Las cabeceras de seguridad y
  `Cache-Control: no-store` ya están.

La base de prueba del repo tiene la apertura confirmada en cero y puede vender.
Para probar el bloqueo de Vender hay que usar una base nueva o una copia con la
apertura pendiente.

El contexto para la siguiente etapa, auditoría y despliegue con systemd y
Tailscale, está en
`bitacora/sesiones/2026-11-23-traspaso-despliegue.md`.
