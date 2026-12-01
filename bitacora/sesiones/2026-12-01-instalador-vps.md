---
id: 2026-12-01
fecha: 2026-12-01
tipo: sesion
ambito: verticeai_prototipo1
tags: [instalador, vps, systemd, despliegue, producto]
resumen: Instalador de VPS sin Docker (entorno, frontend, base, secretos, systemd de usuario y cron) probado en un directorio limpio. Se descartó Docker por ahora.
---

# 2026-12-01 — Instalador de VPS sin Docker

**Objetivo:** que la app se pueda instalar rápido en un VPS para venderla a
varios clientes, sin Docker y sin pasos manuales frágiles.

## Hecho

- **`scripts/instalar_vps.sh`**:
  - Copia la app a `--dir` (o instala sobre el repo) sin arrastrar `.git`,
    `.venv`, `node_modules`, `backups`, bases ni secretos.
  - Crea `.venv` e instala `requirements.lock`; si falta `web/dist`, compila el
    frontend con `npm ci && npm run build`.
  - Crea `negocio.db` en `~/.local/share/vertice` (o `--datos`), con carpeta
    700 y base 600. No sobrescribe una base existente; `--base` permite copiar
    una.
  - Genera `~/.config/vertice/vertice.env` (600) con `VERTICE_CLAVE_HASH` y
    `VERTICE_SESION_SECRET`; no toca un entorno existente.
  - Escribe y activa `vertice-api.service` (systemd de usuario) en
    `127.0.0.1:8000`, con `Restart=on-failure` y `ReadWritePaths` a los datos.
  - Agrega el respaldo cada 6 h al crontab del usuario, sin duplicar.
  - `--duenio` fija `config.duenio_nombre` (por defecto pregunta; en
    `--no-interactivo` genera una clave y la imprime).
- **Pruebas manuales** en `/tmp/opencode`:
  - Instalación sobre el repo: salud, login y respaldo manual OK.
  - Instalación con `--dir` distinto: copia, base, entorno, salud, login y
    panel OK.
  - Segunda corrida: reutiliza entorno, respeta base y entorno, no duplica.
  - `--no-interactivo` generó clave y el login funcionó.
- Documentación en README (`Instalación en un VPS`) y AGENTS.

## Falló / se descartó

- **Docker:** pospuesto por decisión del dueño. Se prefiere un instalador
  directo en el VPS.
- **`python3 -m venv` en este equipo:** falla por `ensurepip` ausente. El
  instalador lo detecta y sugiere `sudo apt install python3-venv` o `--python`.
  En las pruebas se reutilizó el `.venv` existente.
- **Hash con `$` en el archivo de entorno:** al escribirlo entre comillas
  dobles, `source` expandía `$1`/`$8` y lo corrompía. Se guarda entre comillas
  simples; systemd y `sh` lo leen literal.

## Aprendido

- El servicio de usuario + `loginctl enable-linger` basta en el VPS actual, que
  no tiene `sudo`; no hace falta systemd de sistema.
- `EnvironmentFile` de systemd no expande variables, pero un `source` de shell
  sí: el formato del archivo tiene que servir para ambos.
- El instalador debe ser idempotente: reutilizar `.venv`, no tocar la base ni
  el entorno, y reiniciar el servicio para tomar código nuevo.

## Decisiones

- [decisión] Instalador de VPS sin Docker, con systemd de usuario y datos fuera
  del código.
- [decisión] Docker queda pospuesto; no se usa en el VPS.
- [propuesta] Dirección de producto que describió el dueño, pendiente de bajar
  a plan: el Home como vista general (plata total y carteras en tarjetas,
  Vender centralizado), el Bolsillo como app clásica de gastos personales y el
  Negocio como CRM (clientes, deudas, pedidos, flujo de caja y métricas).

## Siguiente

- Probar el instalador en un VPS real y publicar con Tailscale 8443.
- Crear el cliente OAuth real y conectar Google Drive desde la PWA.
- Bajar a plan la separación Home / Bolsillo / Negocio antes de tocar pantallas.
- Resto de Fase 2: CI, runner de migraciones, revocación de sesión, rate limit
  persistente y validación Pydantic.
