#!/usr/bin/env bash
# Instalador de Vértice para un VPS, sin Docker.
#
# Deja la app lista para usar con el usuario actual:
#   - entorno virtual y dependencias de Python
#   - frontend compilado (si falta)
#   - base de datos en un directorio de datos aparte del código
#   - archivo de entorno con la clave y el secreto de sesión
#   - servicio systemd de usuario (arranca solo y se reinicia)
#   - cron de respaldo cada 6 horas
#
# No toca Docker, no abre puertos a internet y no sobrescribe una base
# existente. Se puede volver a correr para actualizar: reutiliza el entorno,
# respeta el archivo de entorno y no duplica el cron.
#
# Uso:
#   scripts/instalar_vps.sh
#   scripts/instalar_vps.sh --puerto 8000 --sin-respaldo
#   scripts/instalar_vps.sh --dir /opt/vertice --datos /var/lib/vertice
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

APP_DIR="$RAIZ"
DATOS="${XDG_DATA_HOME:-$HOME/.local/share}/vertice"
ENV_FILE="${XDG_CONFIG_HOME:-$HOME/.config}/vertice/vertice.env"
PUERTO=8000
PYTHON_BASE="${PYTHON_BASE:-python3}"
CLAVE=""
DUENIO_ARG=""
BASE_ORIGEN=""
SIN_SERVICIO=0
SIN_RESPALDO=0
SIN_FRONTEND=0
NO_INTERACTIVO=0

info()  { printf '\n\033[1m%s\033[0m\n' "$*"; }
ok()    { printf '  ✓ %s\n' "$*"; }
aviso() { printf '  ! %s\n' "$*"; }
morir() { printf '\nERROR: %s\n' "$*" >&2; exit 1; }

ayuda() {
  cat <<'TXT'
Instalador de Vértice para VPS (sin Docker).

Opciones:
  --dir DIR            Dónde vive la app (por defecto, este repositorio).
  --datos DIR          Dónde vive negocio.db (por defecto ~/.local/share/vertice).
  --env ARCHIVO        Archivo de entorno (por defecto ~/.config/vertice/vertice.env).
  --puerto N           Puerto local de la API (por defecto 8000).
  --python RUTA        Intérprete para crear el entorno (por defecto python3).
  --duenio NOMBRE      Nombre del dueño del negocio (por defecto se pregunta).
  --clave TEXTO        Clave de acceso; si no se pasa, se pide o se genera.
  --base ARCHIVO       Copia una base existente al directorio de datos (solo si no hay una).
  --sin-servicio       No crea ni activa el servicio systemd.
  --sin-respaldo       No agrega la línea de cron del respaldo.
  --sin-frontend       No compila el frontend; exige que web/dist ya exista.
  --no-interactivo     No pregunta nada: genera una clave si falta.
  -h, --ayuda          Muestra esta ayuda.

Ejemplos:
  scripts/instalar_vps.sh
  scripts/instalar_vps.sh --puerto 8000 --base ~/negocio.db
TXT
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dir)          APP_DIR="$2"; shift 2 ;;
    --datos)        DATOS="$2"; shift 2 ;;
    --env)          ENV_FILE="$2"; shift 2 ;;
    --puerto)       PUERTO="$2"; shift 2 ;;
    --python)       PYTHON_BASE="$2"; shift 2 ;;
    --duenio)       DUENIO_ARG="$2"; shift 2 ;;
    --clave)        CLAVE="$2"; shift 2 ;;
    --base)         BASE_ORIGEN="$2"; shift 2 ;;
    --sin-servicio) SIN_SERVICIO=1; shift ;;
    --sin-respaldo) SIN_RESPALDO=1; shift ;;
    --sin-frontend) SIN_FRONTEND=1; shift ;;
    --no-interactivo) NO_INTERACTIVO=1; shift ;;
    -h|--ayuda)     ayuda; exit 0 ;;
    *) morir "Opción desconocida: $1 (usa --ayuda)" ;;
  esac
done

[[ "$PUERTO" =~ ^[0-9]+$ ]] || morir "El puerto debe ser un número."
[[ "$PUERTO" -ge 1 && "$PUERTO" -le 65535 ]] || morir "Puerto fuera de rango."

command -v "$PYTHON_BASE" >/dev/null \
  || morir "No encuentro el intérprete '$PYTHON_BASE'."
"$PYTHON_BASE" - <<'PY' || morir "Se necesita Python 3.11 o superior con zoneinfo."
import sys
if sys.version_info < (3, 11):
    raise SystemExit(1)
import zoneinfo  # noqa: F401
PY

if [[ "$APP_DIR" != "$RAIZ" ]]; then
  case "$APP_DIR/" in
    "$RAIZ/"*) morir "El destino no puede estar dentro del repositorio de origen." ;;
  esac
  if [[ -e "$APP_DIR" && ! -f "$APP_DIR/nucleo.py" ]]; then
    sobrantes="$(ls -A "$APP_DIR" 2>/dev/null | grep -vx '.venv' || true)"
    [[ -z "$sobrantes" ]] \
      || morir "$APP_DIR no está vacío y no parece una instalación de Vértice."
  fi
  info "Copiando la aplicación a $APP_DIR"
  mkdir -p "$APP_DIR"
  (cd "$RAIZ" && tar \
      --exclude=.git --exclude=.venv --exclude=node_modules \
      --exclude=__pycache__ --exclude='*.pyc' \
      --exclude=backups --exclude='*.db' --exclude='*.db-wal' \
      --exclude='*.db-shm' --exclude=.env --exclude=respaldo_google.json \
      -cf - .) | (cd "$APP_DIR" && tar -xf -)
  ok "Aplicación copiada."
fi

[[ -f "$APP_DIR/nucleo.py" && -f "$APP_DIR/api/main.py" ]] \
  || morir "$APP_DIR no parece el repositorio de Vértice."

# ----------------------------------------------------------------------
# Dependencias de Python
# ----------------------------------------------------------------------
info "Preparando el entorno de Python"
crear_venv() {
  rm -rf "$APP_DIR/.venv"
  if "$PYTHON_BASE" -m venv "$APP_DIR/.venv" 2>/dev/null \
     && [[ -x "$APP_DIR/.venv/bin/pip" ]]; then
    return 0
  fi
  rm -rf "$APP_DIR/.venv"
  if "$PYTHON_BASE" -m virtualenv "$APP_DIR/.venv" 2>/dev/null \
     && [[ -x "$APP_DIR/.venv/bin/pip" ]]; then
    return 0
  fi
  rm -rf "$APP_DIR/.venv"
  return 1
}

if [[ ! -x "$APP_DIR/.venv/bin/python" || ! -x "$APP_DIR/.venv/bin/pip" ]]; then
  crear_venv || morir "No pude crear el entorno. En Debian/Ubuntu: sudo apt install python3-venv (o usa --python con un intérprete que tenga venv/virtualenv)."
  ok "Entorno virtual creado."
else
  ok "Entorno virtual existente."
fi

REQ="$APP_DIR/requirements.lock"
[[ -f "$REQ" ]] || REQ="$APP_DIR/requirements.txt"
[[ -f "$REQ" ]] || morir "No encuentro requirements.lock ni requirements.txt."
"$APP_DIR/.venv/bin/pip" install --disable-pip-version-check --quiet -r "$REQ" \
  || morir "Falló la instalación de dependencias."
ok "Dependencias instaladas desde $(basename "$REQ")."

# ----------------------------------------------------------------------
# Frontend
# ----------------------------------------------------------------------
if [[ ! -f "$APP_DIR/web/dist/index.html" ]]; then
  [[ $SIN_FRONTEND -eq 0 ]] \
    || morir "Falta web/dist y pediste no compilar el frontend."
  command -v npm >/dev/null \
    || morir "Falta npm para compilar el frontend. Instala Node o copia web/dist."
  info "Compilando el frontend"
  if [[ ! -d "$APP_DIR/web/node_modules" ]]; then
    (cd "$APP_DIR/web" && npm ci --no-audit --no-fund) \
      || morir "Falló npm ci."
  fi
  (cd "$APP_DIR/web" && npm run build) \
    || morir "Falló la compilación del frontend."
  ok "Frontend compilado."
else
  ok "Frontend ya compilado."
fi

# ----------------------------------------------------------------------
# Archivo de entorno (secretos)
# ----------------------------------------------------------------------
GENERADA=0
crear_env() {
  mkdir -p "$(dirname "$ENV_FILE")"
  chmod 700 "$(dirname "$ENV_FILE")" 2>/dev/null || true

  if [[ -f "$ENV_FILE" ]]; then
    for clave_requerida in VERTICE_DATOS VERTICE_CLAVE_HASH VERTICE_SESION_SECRET; do
      grep -q "^${clave_requerida}=" "$ENV_FILE" \
        || morir "$ENV_FILE existe pero no tiene ${clave_requerida}."
    done
    ok "Archivo de entorno existente: $ENV_FILE"
    return
  fi

  if [[ -z "$CLAVE" ]]; then
    if [[ $NO_INTERACTIVO -eq 1 || ! -t 0 ]]; then
      CLAVE="$("$APP_DIR/.venv/bin/python" -c 'import secrets; print(secrets.token_urlsafe(12))')"
      GENERADA=1
    else
      read -rsp "Clave de acceso (mínimo 12 caracteres): " CLAVE
      printf '\n'
      read -rsp "Repite la clave: " CLAVE2
      printf '\n'
      [[ "$CLAVE" == "$CLAVE2" ]] || morir "Las claves no coinciden."
    fi
  fi
  [[ ${#CLAVE} -ge 12 ]] || morir "La clave debe tener al menos 12 caracteres."

  local hash secreto
  hash="$(cd "$APP_DIR" && printf '%s' "$CLAVE" \
    | ./.venv/bin/python -c 'import sys; from api.auth import hash_clave; print(hash_clave(sys.stdin.read()))')"
  secreto="$("$APP_DIR/.venv/bin/python" -c 'import secrets; print(secrets.token_hex(32))')"

  cat > "$ENV_FILE" <<EOF
# Generado por scripts/instalar_vps.sh. No lo subas al repositorio.
VERTICE_DATOS="$DATOS"
VERTICE_RESPALDOS="$DATOS/respaldos"
VERTICE_GOOGLE_CRED="$DATOS/respaldo_google.json"
VERTICE_COOKIE_SECURE=1
# El hash lleva '$': entre comillas simples para que 'source' no lo expanda.
VERTICE_CLAVE_HASH='$hash'
VERTICE_SESION_SECRET='$secreto'
EOF
  chmod 600 "$ENV_FILE"
  ok "Archivo de entorno creado: $ENV_FILE"
}

info "Configurando secretos"
crear_env

# Si el entorno ya existía, respeta sus rutas de datos.
leer_env() {
  local valor
  valor="$(sed -n 's/^VERTICE_DATOS="\{0,1\}\([^"]*\)"\{0,1\}$/\1/p' "$ENV_FILE" | head -1)"
  [[ -n "$valor" ]] && DATOS="$valor"
  valor="$(sed -n 's/^VERTICE_RESPALDOS="\{0,1\}\([^"]*\)"\{0,1\}$/\1/p' "$ENV_FILE" | head -1)"
  [[ -n "$valor" ]] && RESPALDOS="$valor"
}
RESPALDOS="$DATOS/respaldos"
leer_env

# ----------------------------------------------------------------------
# Datos y base
# ----------------------------------------------------------------------
info "Preparando los datos"
mkdir -p "$DATOS" "$RESPALDOS"
chmod 700 "$DATOS" "$RESPALDOS" 2>/dev/null || true
ok "Datos en $DATOS"

BASE_NUEVA=0
if [[ -f "$DATOS/negocio.db" ]]; then
  ok "Base existente; no la toco."
else
  BASE_NUEVA=1
  if [[ -n "$BASE_ORIGEN" ]]; then
    [[ -f "$BASE_ORIGEN" ]] || morir "No existe la base de origen: $BASE_ORIGEN"
    cp "$BASE_ORIGEN" "$DATOS/negocio.db"
    chmod 600 "$DATOS/negocio.db"
    ok "Base copiada desde $BASE_ORIGEN."
  else
    VERTICE_DATOS="$DATOS" "$APP_DIR/.venv/bin/python" "$APP_DIR/crear_db.py" \
      || morir "No pude crear la base."
    ok "Base nueva creada."
  fi
fi

VERTICE_DATOS="$DATOS" "$APP_DIR/.venv/bin/python" "$APP_DIR/scripts/migrar.py" \
  || morir "No pude migrar la base. Quedó como estaba."
ok "Esquema al día."

fijar_duenio() {
  local nombre="$1"
  [[ -n "$nombre" ]] || return 0
  "$APP_DIR/.venv/bin/python" - "$DATOS/negocio.db" "$nombre" <<'PY'
import sqlite3, sys
con = sqlite3.connect(sys.argv[1])
con.execute(
    "UPDATE config SET valor = ? WHERE clave = 'duenio_nombre'",
    (sys.argv[2],),
)
con.commit()
con.close()
PY
}

if [[ $BASE_NUEVA -eq 1 ]]; then
  if [[ -z "$DUENIO_ARG" && $NO_INTERACTIVO -eq 0 && -t 0 ]]; then
    read -rp "Nombre del dueño: " DUENIO_ARG
  fi
  if [[ -n "$DUENIO_ARG" ]]; then
    fijar_duenio "$DUENIO_ARG"
    ok "Dueño del negocio: $DUENIO_ARG"
  else
    aviso "Sin nombre de dueño. Usa --duenio para ponerlo."
  fi
elif [[ -n "$DUENIO_ARG" ]]; then
  fijar_duenio "$DUENIO_ARG"
  ok "Dueño del negocio actualizado: $DUENIO_ARG"
fi

# ----------------------------------------------------------------------
# Servicio systemd de usuario
# ----------------------------------------------------------------------
SERVICIO_ACTIVO=0
if [[ $SIN_SERVICIO -eq 0 ]]; then
  info "Configurando el servicio systemd"
  UNIT_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
  mkdir -p "$UNIT_DIR"
  UNIT="$UNIT_DIR/vertice-api.service"
  cat > "$UNIT" <<EOF
[Unit]
Description=Vértice API
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory="$APP_DIR"
EnvironmentFile="$ENV_FILE"
ExecStart="$APP_DIR/.venv/bin/uvicorn" api.main:app --host 127.0.0.1 --port $PUERTO
Restart=on-failure
RestartSec=3
UMask=0077
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ReadWritePaths="$DATOS"

[Install]
WantedBy=default.target
EOF
  ok "Servicio escrito en $UNIT"

  if command -v systemctl >/dev/null 2>&1 && systemctl --user daemon-reload 2>/dev/null; then
    if systemctl --user enable vertice-api.service 2>/dev/null \
       && systemctl --user restart vertice-api.service 2>/dev/null; then
      SERVICIO_ACTIVO=1
      ok "Servicio activo: vertice-api.service"
    else
      aviso "No pude activar el servicio; arráncalo con: systemctl --user start vertice-api"
    fi
    USUARIO_SERVICIO="${USER:-$(id -un)}"
    command -v loginctl >/dev/null 2>&1 \
      && loginctl enable-linger "$USUARIO_SERVICIO" 2>/dev/null \
      && ok "Linger activado (sobrevive al cerrar sesión)." || true
  else
    aviso "systemctl --user no está disponible en esta sesión."
    aviso "Arranca a mano: $APP_DIR/.venv/bin/uvicorn api.main:app --host 127.0.0.1 --port $PUERTO"
  fi
else
  aviso "Servicio omitido por --sin-servicio."
fi

# ----------------------------------------------------------------------
# Respaldo por cron
# ----------------------------------------------------------------------
if [[ $SIN_RESPALDO -eq 0 ]] && command -v crontab >/dev/null 2>&1; then
  info "Programando el respaldo"
  LINEA="0 */6 * * * cd \"$APP_DIR\" && set -a; . \"$ENV_FILE\"; set +a; \"$APP_DIR/.venv/bin/python\" scripts/respaldo.py >> \"$RESPALDOS/respaldo.log\" 2>&1"
  ACTUAL="$(crontab -l 2>/dev/null || true)"
  if grep -Fq "scripts/respaldo.py" <<<"$ACTUAL"; then
    ok "Ya hay un respaldo programado; no lo duplico."
  else
    { printf '%s\n' "$ACTUAL"; printf '%s\n' "$LINEA"; } | sed '/^$/d' | crontab -
    ok "Respaldo cada 6 horas agregado al crontab."
  fi
else
  aviso "Respaldo por cron omitido."
fi

# ----------------------------------------------------------------------
# Comprobación
# ----------------------------------------------------------------------
URL="http://127.0.0.1:$PUERTO/api/v1/salud"
SALUD=0
if [[ $SERVICIO_ACTIVO -eq 1 ]]; then
  for _ in $(seq 1 20); do
    if "$APP_DIR/.venv/bin/python" - "$URL" <<'PY' 2>/dev/null
import json, sys, urllib.request
try:
    with urllib.request.urlopen(sys.argv[1], timeout=2) as r:
        raise SystemExit(0 if json.load(r).get("estado") == "ok" else 1)
except Exception:
    raise SystemExit(1)
PY
    then
      SALUD=1
      break
    fi
    sleep 1
  done
fi

info "Resumen"
cat <<EOF
  App:        $APP_DIR
  Datos:      $DATOS
  Entorno:    $ENV_FILE
  Puerto:     127.0.0.1:$PUERTO
  Servicio:   vertice-api.service (systemd de usuario)
  Respaldo:   cada 6 h en $RESPALDOS
EOF

if [[ $SERVICIO_ACTIVO -eq 1 ]]; then
  if [[ $SALUD -eq 1 ]]; then
    ok "La API responde en $URL"
  else
    aviso "La API todavía no responde. Revisa: journalctl --user -u vertice-api -n 50"
  fi
else
  aviso "Servicio no iniciado. Arranca a mano cuando quieras:"
  aviso "  \"$APP_DIR/.venv/bin/uvicorn\" api.main:app --host 127.0.0.1 --port $PUERTO"
fi

if [[ $GENERADA -eq 1 ]]; then
  printf '\n\033[1mClave de acceso generada: %s\033[0m\n' "$CLAVE"
  printf 'Guárdala: no se vuelve a mostrar.\n'
fi

cat <<EOF

Abrir desde el teléfono:
  tailscale serve --bg --https=8443 http://127.0.0.1:$PUERTO
  (si Tailscale no está en PATH: /snap/bin/tailscale ...)

Primera vez:
  1. Abre https://<tu-nodo>.ts.net:8443
  2. Entra con la clave.
  3. Carga la apertura (stock y costo) antes de vender.

Logs:  journalctl --user -u vertice-api -f
Parar: systemctl --user stop vertice-api
EOF
