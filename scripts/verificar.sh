#!/usr/bin/env bash
# Pruebas, compilación y lint SIN publicar nada: compila a una carpeta temporal.
# Sirve también en un worktree: toma .venv y node_modules del árbol principal.
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
cd "$RAIZ"
PRINCIPAL="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null || echo "$RAIZ/.git")")"

PY="$RAIZ/.venv/bin/python"
[[ -x $PY ]] || PY="$PRINCIPAL/.venv/bin/python"
[[ -x $PY ]] || { echo "Falta .venv: python3 -m venv .venv && .venv/bin/pip install -r requirements.lock" >&2; exit 1; }

TMP="$(mktemp -d)"
ENLACE=0
limpiar() { rm -rf "$TMP"; if [[ $ENLACE -eq 1 ]]; then rm -f "$RAIZ/web/node_modules"; fi; }
trap limpiar EXIT

echo "== Contexto para IA"
python3 scripts/contexto.py
git diff --quiet -- CONTEXTO.md 2>/dev/null || echo "CONTEXTO.md cambió: inclúyelo en el commit"

echo "== Pruebas"
"$PY" -m unittest discover -s tests -t . >"$TMP/pruebas.log" 2>&1 || { cat "$TMP/pruebas.log"; exit 1; }
grep -E "^(Ran|OK)" "$TMP/pruebas.log"

if [[ ! -e web/node_modules ]]; then
  [[ -d "$PRINCIPAL/web/node_modules" ]] || { echo "Falta web/node_modules: (cd web && npm install)" >&2; exit 1; }
  ln -s "$PRINCIPAL/web/node_modules" web/node_modules
  ENLACE=1
fi

echo "== Compilación (a carpeta temporal)"
cd web
npx tsc -b
npx vite build --outDir "$TMP/dist" --emptyOutDir >"$TMP/build.log" 2>&1 || { cat "$TMP/build.log"; exit 1; }
echo "OK"
echo "== Lint"
npm run -s lint >"$TMP/lint.log" 2>&1 || { cat "$TMP/lint.log"; exit 1; }
echo "Avisos: $(grep -c ': warning' "$TMP/lint.log" || true)"
