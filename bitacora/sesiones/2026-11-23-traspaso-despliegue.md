---
id: 2026-11-23-traspaso-despliegue
fecha: 2026-11-23
tipo: sesion
ambito: verticeai_prototipo1
tags: [traspaso, despliegue, tailscale, systemd, auditoria, pendientes]
resumen: Cierre de la etapa de correcciones; 216 pruebas, árbol limpio y traspaso para auditar el VPS y desplegar la PWA en el puerto 8443 sin tocar OpenCode.
---

# 2026-11-23 — Traspaso para auditar y desplegar

**Objetivo:** cerrar la etapa de correcciones y dejar el contexto mínimo para que
una sesión nueva audite el sistema y lo despliegue con Tailscale.

**Estado al cerrar**

- 216 pruebas en verde; `npm run build` OK; lint sin errores y con 10 warnings
  de `react(set-state-in-effect)`.
- Árbol git limpio. Commits de la etapa:
  - `6a5a721` — auditoría y venta con apertura.
  - `80b8519` — registro, anulaciones y pedidos en la PWA.
  - `c7185c7` — errores de red, clientes, pagos y cuadre.
- No se hizo push.
- La base del repo es de prueba: 43 ventas, 4 pedidos, 8 personas, apertura
  confirmada en cero. Está migrada a la versión 7. No tiene datos reales.

**Hecho en esta etapa**

- Vender exige el par stock/costo; `0 g + $0` es válido; la apertura conocida se
  congela después del primer movimiento real (ADR-0018).
- Pantallas de Comprar stock, Gasto, Ajuste, Pedidos y anulación de movimientos;
  anulación del pago reciente en Cobrar y de cualquier pago desde el detalle de
  la venta.
- Clientes: búsqueda en el servidor con debounce y paginación.
- PWA: timeout de 15 s, estados de error con reintento, distinción entre sesión
  vencida y fallo de red, refresco al volver a la app.
- API: `Cache-Control: no-store`, `X-Content-Type-Options`, `Referrer-Policy` y
  `X-Frame-Options`.
- `v_cuadre` con `apertura`; migración 7 aplicada, respaldo en `backups/`.
- Idempotencia vencida purgada; respaldo de migración con permisos 600.

**Datos del VPS verificados (sin leer `.env`)**

- Linux x86_64, systemd 255, usuario `benjamin` con `Linger=yes`.
- Tailscale instalado por snap: `/snap/bin/tailscale` (no está en `PATH`),
  versión 1.102.3. Nodo `vmi3740467`, IP `100.91.255.29`, tailnet
  `taila39a22.ts.net`. El teléfono antiguo aparece como `lenovo-yoga-tab-plus`;
  el teléfono nuevo todavía no está en la tailnet.
- Tailscale Serve ya publica **443** hacia `http://127.0.0.1:4096`, que es
  OpenCode. No tocar, no reiniciar, no hacer `serve reset`.
- Vértice debe ir en **8443**:
  `tailscale serve --bg --https=8443 http://127.0.0.1:8000`.
- La API debe escuchar en `127.0.0.1:8000`; el puerto está libre.
- `/var/lib/vertice` no existe. Para no depender de sudo, usar
  `~/.local/share/vertice` con permisos 700 y el archivo 600.
- Hay 140 GB libres. No hay cliente `sqlite3`; sí el módulo de Python.
- `sudo -n` no está disponible. El servicio de usuario no necesita sudo; el
  comando de Tailscale Serve puede requerir que el usuario lo ejecute.
- OpenCode tiene manifest y service worker; se puede instalar como PWA en
  `https://vmi3740467.taila39a22.ts.net`. Vértice quedará como otra PWA en
  `https://vmi3740467.taila39a22.ts.net:8443`.

**Plan de despliegue**

1. Crear `~/.local/share/vertice` y copiar la base de prueba para la revisión.
2. Crear un servicio de usuario `vertice-api.service` con `EnvironmentFile` a
   `~/developer/.env`, `VERTICE_DATOS` a `~/.local/share/vertice`,
   `VERTICE_COOKIE_SECURE=1`, Uvicorn en `127.0.0.1:8000`, `Restart=on-failure`.
3. Publicar con Tailscale Serve en 8443, verificando que 443 siga intacto.
4. Respaldo diario con `sqlite3.Connection.backup`, permisos 600, retención de
   dos semanas y una restauración probada en una base temporal.
5. Probar desde el teléfono: login, Inicio, Vender, Registrar, Movimientos,
   Cobrar, Pedidos y Apertura.
6. Cuando se apruebe la revisión, crear una base nueva para producción y cargar
   la apertura real desde el teléfono. No mezclar con la base de prueba.

**Pendiente**

- systemd, Tailscale 8443, respaldo/restauración y prueba en el teléfono.
- Venta de $0 y deudas iniciales de clientes: decisiones de producto.
- Caché de lectura, pruebas automatizadas del frontend y runner general de
  migraciones.
- Procedimiento aparte para corregir un dato conocido de la apertura.
- Endurecimiento restante: rate limit, revocación de sesión, docs de API
  cerradas en producción e `Idempotency-Key` declarada como requerida.
- Bot de Telegram: queda apagado; el token no se verificó en esta etapa.
- No se leyó `.env`; no se usaron datos reales.
