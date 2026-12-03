# Vértice — prototipo 1

Registro de ventas, stock, gastos y plata para quien vende tabaco a granel.
PWA para el teléfono, API FastAPI y una base SQLite.

- Cómo se construye y reglas: `AGENTS.md`
- Mapa del código: `MAPA.md`
- Por qué está así y qué falta: `bitacora/INDICE.md`

## Arrancar en local

```bash
python3 -m venv .venv && ./.venv/bin/pip install -r requirements.lock
./.venv/bin/python crear_db.py
(cd web && npm install && npm run build)
export VERTICE_CLAVE_HASH="$(...)"      # sale de: ./.venv/bin/python scripts/clave.py
export VERTICE_SESION_SECRET=...        # secrets.token_hex(32)
export VERTICE_COOKIE_SECURE=0          # solo en local
./.venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8000
```

Datos inventados: `./.venv/bin/python scripts/datos_prueba.py`.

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
