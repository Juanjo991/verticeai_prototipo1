# 06 — Auditoría para salir a producción (2026-12-03)

## Veredicto
El motor está sólido (275 pruebas, núcleo como única puerta, escrituras
idempotentes). **No está listo para datos reales** por la operación, no por el
código de negocio.

Alcance: revisados API, ventas, pagos, compras, ajustes, anulación de ventas,
cola offline, Vender e Inicio. No se revisaron línea a línea informes, apertura,
respaldo a Drive ni el resto de las pantallas.

## Bloqueantes (verificados)
| # | Hallazgo | Arreglo |
|---|---|---|
| B1 | El remoto git lleva un token de GitHub en la URL | Revocarlo y reconfigurar el remoto sin token |
| B2 | `vertice-api` arrancó el 25-nov; el código es del 2-dic. `/api/v1/respaldo` da 404, no hay CSP y `/api/docs` abre sin sesión | Redesplegar |
| B3 | El servicio corre desde el árbol de trabajo: `npm run build` publica al instante y un reinicio carga lo que haya | Instalar en carpeta aparte: `scripts/instalar_vps.sh --dir ~/apps/vertice` |
| B4 | Respaldos solo en el mismo disco (timer diario) | Conectar Google Drive o copiar fuera del VPS, y probar una restauración |
| B5 | La base de producción tiene 25 ventas; no está confirmado si son de prueba | El dueño decide; si son de prueba, base nueva y apertura real |
| B6 | El servicio lee `~/developer/.env`, compartido con otras cosas | Archivo propio `~/.config/vertice/vertice.env` (lo crea el instalador; cambia la clave si no se le pasa la actual) |

Ojo con B3 y B6: ya existe una unidad y un `vertice-respaldo.timer` hechos a
mano. El instalador reescribe la unidad y agrega cron; revisar antes de correrlo
para no dejar dos respaldos.

## Corregido en la rama `mejoras-produccion`
- Vender: el botón Guardar queda fijo (antes quedaba bajo "Ventas recientes").
- Vender: tocar el chip ya elegido borraba el monto.
- Vender: no se puede guardar con el monto de los gramos anteriores mientras llega el nuevo.
- Vender sin red: pantalla "Venta por enviar" en vez de dejar el formulario abierto.
- Avisos de éxito sin estilo (`.toast-success` → `.toast-exito`).
- Un error de pantalla ya no deja la app en blanco (`Falla.tsx`).
- API: un número absurdo en dinero o gramos da 422.
- Código muerto: `useApi.ts`, `GraficoNegocio.tsx`, 34 selectores CSS, funciones e importaciones sin uso.
- `npm audit fix`: cae la vulnerabilidad crítica (era de compilación, en Windows).

## Pendiente, no bloqueante
- Sin red, la app no abre desde cero: pide la sesión y muestra error. La cola solo sirve con la app ya abierta.
- Las otras pantallas de escritura no tienen la pantalla "por enviar" que tiene Vender.
- La venta acepta fechas futuras.
- 28 avisos de lint; 4 vulnerabilidades moderadas en herramientas de compilación.
- Sin CI ni pruebas de frontend. Sin revocación de sesión.
- Límite de login en memoria; detrás de Tailscale probablemente todos comparten IP (no verificado).
- `scripts/prueba_grande.py` escribe datos falsos en la base que encuentre: no correrlo en producción.
- `bot/` y `reportes.py` siguen: borrarlos es decisión del dueño.

## Comparación con Catalina
| Tema | Vértice | Catalina |
|---|---|---|
| Pruebas | 275 unitarias | e2e (84 según su bitácora; no corridas hoy) |
| Venta sin red | Cola offline | No revisado |
| Despliegue | Servicio desfasado | Al día según su bitácora; mismo problema de árbol de trabajo |
| Migraciones | Scripts sueltos | `scripts/migrar.py` con respaldo y registro: **copiarlo** |
| Login | Límite por IP | Límite global |
| Docs de API | Con sesión en producción | Solo con variable explícita |
| Git | Historia ordenada | Sin ningún commit |

Traer de Catalina: el runner de migraciones y el ensayo sobre una copia de la
base antes de desplegar.

## Plan a producción (propuesta)
1. Revocar el token (B1).
2. Revisar y aprobar la rama; fusionar a `main`.
3. Respaldo verificado y ensayo del código nuevo sobre una copia de la base.
4. Instalar en carpeta aparte con entorno propio (B3, B6); verificar salud, CSP y `/api/docs` en 401.
5. Respaldo fuera del VPS y restauración probada (B4).
6. Decidir datos (B5), cargar apertura real y usar una semana en paralelo con el cuaderno.

## Actualización (v1 para revisión, mismo día)
- El dueño confirmó que los datos de producción son de prueba (cierra B5).
- Bug no visto en la primera pasada: 5 de 8 categorías de Gasto fallaban al guardar. Corregido.
- Hecho: categorías con dibujo, acciones en el Inicio, nombre del negocio, `scripts/migrar.py`, bot y migraciones viejas eliminados. 224 pruebas (bajan por borrar las del bot).
- Ensayo de la migración 11 en una copia de producción: mismos saldos, stock y deuda.
- No se probó `scripts/instalar_vps.sh` con estos cambios.
- Para vender a otros faltaría: un asistente de primera puesta en marcha, instalación por cliente (una base y un puerto por negocio), precio por tramos de gramos y revisar el marco legal del rubro en Chile antes de comercializar.
