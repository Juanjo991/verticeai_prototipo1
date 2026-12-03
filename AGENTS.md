# Vértice — prototipo 1

Registro de un negocio informal que compra y vende tabaco a granel. Núcleo
Python/SQLite, API FastAPI y PWA React. Sin IA conversacional, sin boletas, sin
contabilidad formal. No hay bot (se eliminó; la bitácora lo menciona como historia).

Antes de tocar algo lee `MAPA.md` y `bitacora/INDICE.md`.

## Cuidado: producción

El servicio `vertice-api` corre desde `~/developer/agencia/verticeai/verticeai_prototipo1`
y sirve su `web/dist`. **Compilar ahí publica; reiniciar carga lo que haya.**
Trabaja en un worktree aparte. Estado y pendientes: `bitacora/06-auditoria-produccion.md`.

## Comandos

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

## Dónde quedamos (2026-12-03)

v1 en la rama `mejoras-produccion`, sin fusionar ni desplegar; espera la
revisión del dueño. Pendiente: revocar el token del remoto git, vista previa,
respaldo fuera del VPS y desplegar según el informe 06.

## Reglas de construcción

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

## Reglas de datos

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

## Reglas de la PWA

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

## Trampas

- Una ruta literal va antes que una paramétrica del mismo prefijo.
- El hash de la clave contiene `$`: en el archivo de entorno, comillas simples.
- El service worker puede servir el bundle viejo al probar.
