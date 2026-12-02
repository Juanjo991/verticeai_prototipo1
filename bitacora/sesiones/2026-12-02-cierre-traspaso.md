---
id: 2026-12-02-cierre
fecha: 2026-12-02
tipo: sesion
ambito: verticeai_prototipo1
tags: [traspaso, cierre, estado, pendientes, claude-code]
resumen: Cierre y traspaso para el próximo agente. El rediseño frontend está commiteado y verificado (274 pruebas), con el instalador de VPS y los respaldos listos. Quedan categorías propias, Stock, CI y la prueba en el VPS real.
---

# 2026-12-02 — Cierre y traspaso al próximo agente

**Objetivo:** dejar el repositorio en un estado estable, documentado y
reproducible para continuar con otro agente (Claude Code) sin reconstruir
contexto.

## Estado al cerrar

- **Repo:** `/home/benjamin/developer/agencia/verticeai/verticeai_prototipo1`
- **Stack:** Python 3.12 + SQLite + FastAPI + React 19 + Vite 8 + Tailwind 4.
- **Pruebas:** **274 en verde**.
- **Build:** `npm run build` OK.
- **Lint:** 28 warnings, todos preexistentes; no se agregaron nuevos.
- **Git:** árbol limpio. Sin push.
- **Servidor de desarrollo:** `127.0.0.1:8011` con el build nuevo y el entorno
  de `~/developer/.env` (no se leyó su contenido). En producción va detrás de
  Tailscale en 8443.
- **Base de desarrollo:** la del entorno actual. El instalador usa
  `~/.local/share/vertice` y no toca la base existente.

## Lo que se hizo en esta sesión (2026-12-01 y 2026-12-02)

Detalle completo en las sesiones:

| Sesión | Qué |
|---|---|
| `2026-12-01-cola-offline.md` | Cola offline con indicador, pantalla `/pendientes` y reenvío por `api.ts`. |
| `2026-12-01-css-sistema-unico.md` | Migración de clases huérfanas y tokens al Contrato v1.0. |
| `2026-12-01-backend-bloque1.md` | WAL, `httpx` + lockfile, CSP/HSTS y docs protegidas. |
| `2026-12-01-respaldos-google.md` | Respaldo local verificado + subida a Google Drive por flujo de dispositivo. |
| `2026-12-01-instalador-vps.md` | Instalador de VPS sin Docker: entorno, base, secretos, systemd y cron. |
| `2026-12-02-home-temas-mono.md` | Home centro de mando, nav por áreas y tema blanco y negro. |
| `2026-12-02-rediseno-completo.md` | Schibsted Grotesk, movimiento, Bolsillo, Negocio CRM y Ahorro. |

**Commits de esta sesión (del más viejo al más nuevo):**

```
a51675e Tipografia: piso minimo de 12px en toda la app
4533032 Backend Bloque 1: WAL, httpx/lock y CSP/HSTS/docs protegidas
89a2435 Documenta el Bloque 1 de backend y actualiza estados de auditoria
456a9c5 Respaldo: copia local verificada y subida a Google Drive
c7a4341 Documenta los respaldos y actualiza estados de auditoria
3654eac Agrega instalador de VPS sin Docker
bd40628 Documenta el instalador y actualiza estados de auditoria
5795274 Home centro de mando y tema blanco y negro
bf7bda9 Documenta el Home centro de mando y el tema blanco y negro
3c4317f Corrige /ventas/historial capturado por /ventas/{venta_id}
377f4b2 Rediseño frontend: Libreta de mostrador, Bolsillo y Negocio
f9a6900 Documenta el rediseño y registra las decisiones 0028 y 0029
```

## Decisiones vigentes

- **ADR-0028** — Tres áreas: Home, Negocio (CRM) y Bolsillo; nav Inicio ·
  Negocio · Bolsillo · Ajustes; Movimientos es transversal. Reemplaza la
  navegación de 0023.
- **ADR-0029** — Tres temas (Papel, Pizarra, Fotocopia B/N); Vender en tinta;
  rojo solo para deuda/pérdida/anulación. Reemplaza los dos modos de 0025.
- **Respaldo** — copia local cada 6 h + Google Drive por flujo de dispositivo.
  Sin Litestream. Credenciales en `respaldo_google.json` (600), fuera de la base.
- **Instalador** — `scripts/instalar_vps.sh`, sin Docker, systemd de usuario,
  datos fuera del código, cron de respaldo y `--duenio`.

## Pendientes priorizados

### 1. Categorías propias del Bolsillo (backend)
El dueño pidió categorías creadas por él. Hoy `gastos_personales.categoria`
tiene un `CHECK` fijo (`comida`, `ocio`, `salud`, `ropa`, `otro`) y “Otro”
guarda un nombre libre en `categoria_detalle` (migraciones 9 y 10). La UI de
Bolsillo ya lo explica y usa las categorías actuales.

Propuesta: tabla `categorias_personales` (`id`, `nombre`, `archivada`) y usar
`categoria='otro'` + `categoria_detalle` para las nuevas, o relajar el `CHECK`
con una migración que recree la tabla. Requiere decisión y respaldo previo. No
inventar endpoints: primero el núcleo (`nucleo.py`), después API y PWA.

### 2. Stock histórico
`Stock.tsx` se adaptó a los tokens nuevos, pero no se rediseñó. Revisar la
pantalla y el gráfico con el lenguaje de la libreta.

### 3. Tipografía fina
Quedan **60 `text-xs`**. Revisar cuáles muestran datos accionables y subirlos a
14 px (`text-sm`/`text-mono-sm`), pantalla por pantalla, sin desbordes.

### 4. VPS real y Google Drive
- Probar `scripts/instalar_vps.sh` en el VPS (Python 3.11+, `python3-venv`).
- Publicar con `tailscale serve --bg --https=8443 http://127.0.0.1:8000`.
- Crear el cliente OAuth real (tipo **TV y dispositivos de entrada limitada**)
  y conectar la cuenta desde Ajustes → Respaldo. Las pruebas actuales simulan
  Google.

### 5. Fase 2 backend restante
CI, runner de migraciones, revocación de sesión, rate limit persistente,
validación Pydantic (`Field(gt/le)`), limpieza de legado. Docker queda
pospuesto por decisión del dueño.

### 6. Pruebas de frontend
No hay Vitest/Playwright. Como mínimo: Home renderiza, Vender guarda, los tres
temas conmutan, y un `<dialog>` cierra con Escape.

## Cómo correr y verificar

```bash
cd ~/developer/agencia/verticeai/verticeai_prototipo1

# Pruebas
./.venv/bin/python -m unittest discover -s tests -t .

# Frontend
cd web
npm run build
npm run lint

# API de desarrollo (no lee .env sola)
cd ..
set -a; source ~/developer/.env; set +a
./.venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8011
```

## Trampas conocidas (no repetir)

1. **Orden de rutas en FastAPI:** una ruta literal debe ir antes que una
   paramétrica del mismo prefijo. `/ventas/historial` estaba siendo capturada
   por `/ventas/{venta_id}`; ya está corregido y con prueba.
2. **Service worker:** puede servir el bundle viejo. Al verificar, recargar con
   `ignoreCache` o aceptar “Versión nueva”.
3. **`position: fixed` dentro de un ancestro animado:** un `transform` de una
   animación con `fill-mode: both` crea un bloque contenedor. La barra de
   Vender vive fuera de `.aparece`.
4. **Hash de la clave en el archivo de entorno:** contiene `$`; debe ir entre
   comillas simples para que `source` no lo expanda.
5. **`python3 -m venv`:** si falta `ensurepip`, instalar `python3-venv` o usar
   `--python`. El instalador lo detecta.
6. **Secretos:** no leer `~/developer/.env` ni imprimir tokens. El repo no
   commitea `.env`, bases ni `respaldo_google.json`.
7. **Nunca** `crear_db.py --forzar` sobre una base con datos reales.

## Archivos clave

- `AGENTS.md` — reglas del producto y de la PWA (leer primero).
- `README.md` — comandos, instalación en VPS, respaldos y PWA.
- `bitacora/INDICE.md` — índice de sesiones, decisiones y auditorías.
- `bitacora/decisiones/0028-*.md` y `0029-*.md`.
- `web/src/index.css` — Contrato v1.2 (tokens, tema mono, movimiento).
- `web/src/screens/Inicio.tsx`, `Negocio.tsx`, `Bolsillo.tsx`, `Billetera.tsx`.
- `web/src/components/Monto.tsx`, `Seccion.tsx`, `Hoja.tsx`, `Reparto.tsx`.
- `api/rutas/lectura.py` — orden de rutas.
- `servicios/respaldo.py`, `servicios/google_drive.py`.
- `scripts/instalar_vps.sh`, `scripts/respaldo.py`.

## Primer paso sugerido para el próximo agente

1. Leer `AGENTS.md`, `README.md`, `bitacora/INDICE.md` y esta sesión.
2. Correr las 274 pruebas y el build para confirmar el estado.
3. Elegir **una** de las prioridades y conversar la decisión antes de tocar
   código. La más valiosa para el producto es **categorías propias del
   Bolsillo**; la más urgente para producción es **probar el instalador en el
   VPS real y conectar Google Drive**.
