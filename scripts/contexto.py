#!/usr/bin/env python3
"""Genera CONTEXTO.md: todo el proyecto en un archivo para pegarlo en una IA.

Uso:
    python3 scripts/contexto.py

Junta el README, las reglas (AGENTS.md), el mapa del código, la lista de tablas
y todas las decisiones de la bitácora. Las decisiones vigentes van completas;
las reemplazadas, solo con su resumen. No lee datos ni secretos: solo archivos
de documentación que ya están en el repositorio.
"""
import re
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "CONTEXTO.md"

INTRO = """# Vértice — contexto completo para conversar con una IA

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

"""


def sin_frontmatter(texto):
    if texto.startswith("---\n"):
        fin = texto.find("\n---\n", 4)
        if fin != -1:
            return texto[fin + 5:].lstrip()
    return texto


def campo(texto, nombre):
    m = re.search(rf"^{nombre}:\s*(.+)$", texto, re.M)
    return m.group(1).strip() if m else ""


def bajar_titulos(texto, niveles=1):
    """Baja los títulos para que cada documento quede dentro de su sección."""
    salida, en_codigo = [], False
    for linea in texto.splitlines():
        if linea.startswith("```"):
            en_codigo = not en_codigo
        elif not en_codigo and re.match(r"#+ ", linea):
            linea = "#" * niveles + linea
        salida.append(linea)
    return "\n".join(salida) + "\n"


def tablas():
    esquema = (RAIZ / "esquema.sql").read_text(encoding="utf-8")
    nombres = re.findall(r"^CREATE (TABLE|VIEW) (\w+)", esquema, re.M)
    t = [n for k, n in nombres if k == "TABLE"]
    v = [n for k, n in nombres if k == "VIEW"]
    return (f"Tablas: {', '.join(t)}.\n\nVistas (cálculos derivados, nunca se "
            f"escriben a mano): {', '.join(v)}.\n\nEl esquema completo está en "
            "`esquema.sql`; los cambios, en `migraciones/`.\n")


def decisiones():
    partes = []
    for ruta in sorted((RAIZ / "bitacora" / "decisiones").glob("*.md")):
        texto = ruta.read_text(encoding="utf-8")
        estado = campo(texto, "estado")
        cuerpo = sin_frontmatter(texto)
        titulo = cuerpo.splitlines()[0].lstrip("# ").strip() if cuerpo else ruta.stem
        cabeza = f"### {ruta.stem[:4]} — {titulo}\n\n*Estado: {estado}.*\n\n"
        if estado.startswith("reemplazada"):
            partes.append(cabeza + f"Resumen: {campo(texto, 'resumen')}\n")
        else:
            resto = "\n".join(cuerpo.splitlines()[1:]).strip()
            partes.append(cabeza + bajar_titulos(resto, 2) + "\n")
    return "\n".join(partes)


def main():
    leer = lambda nombre: (RAIZ / nombre).read_text(encoding="utf-8")
    secciones = [
        INTRO,
        "## 1. Presentación (README)\n\n" + bajar_titulos(leer("README.md"), 2),
        "## 2. Reglas de construcción y de datos (AGENTS.md)\n\n"
        + bajar_titulos(leer("AGENTS.md"), 2),
        "## 3. Mapa del código (MAPA.md)\n\n" + bajar_titulos(leer("MAPA.md"), 2),
        "## 4. Base de datos\n\n" + tablas(),
        "## 5. Decisiones de diseño (bitácora)\n\n"
        "Cada decisión dice qué problema había, qué se decidió, por qué y qué "
        "se descartó. Las reemplazadas aparecen solo con su resumen.\n\n"
        + decisiones(),
    ]
    SALIDA.write_text("\n".join(s.rstrip() + "\n" for s in secciones),
                      encoding="utf-8")
    print(f"{SALIDA.name}: {SALIDA.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
