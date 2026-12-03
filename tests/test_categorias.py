"""Categorías propias y migración de una base anterior."""
import re
import sqlite3
import tempfile
import unittest
from pathlib import Path

from nucleo import Nucleo
from scripts.migrar import migrar

RAIZ = Path(__file__).resolve().parent.parent


def base(ruta, esquema, datos):
    con = sqlite3.connect(ruta)
    con.executescript(esquema)
    con.executescript(datos)
    con.commit()
    con.close()


class Categorias(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.ruta = Path(self.tmp.name) / "negocio.db"
        base(self.ruta, (RAIZ / "esquema.sql").read_text(),
             (RAIZ / "datos_iniciales.sql").read_text())
        self.n = Nucleo(self.ruta)

    def tearDown(self):
        self.n.cerrar()
        self.tmp.cleanup()

    def nombres(self, ambito="negocio"):
        return [c["nombre"] for c in self.n.categorias()
                if c["ambito"] == ambito]

    def test_crear_archivar_y_recuperar(self):
        r = self.n.crear_categoria("negocio", "  Papelillos ", "hoja")
        self.assertTrue(r["ok"], r)
        self.assertIn("Papelillos", self.nombres())
        self.assertNotIn("Papelillos", self.nombres("personal"))
        self.assertFalse(
            self.n.crear_categoria("negocio", "papelillos", "hoja")["ok"])
        self.assertTrue(self.n.archivar_categoria(r["id"])["ok"])
        self.assertNotIn("Papelillos", self.nombres())
        self.assertEqual(
            self.n.crear_categoria("negocio", "Papelillos", "bolsa")["id"],
            r["id"])

    def test_rechaza_datos_invalidos(self):
        for args in (("otra", "X", "hoja"), ("negocio", "X", "nada"),
                     ("negocio", " ", "hoja"), ("negocio", "Otro", "hoja"),
                     ("negocio", "x" * 41, "hoja")):
            self.assertFalse(self.n.crear_categoria(*args)["ok"], args)

    def test_toda_categoria_inicial_se_puede_usar(self):
        for c in self.n.categorias():
            registrar = (self.n.registrar_gasto if c["ambito"] == "negocio"
                         else self.n.registrar_gasto_personal)
            r = registrar(c["codigo"] or "otro", 100,
                          categoria_detalle=None if c["codigo"] else c["nombre"])
            self.assertTrue(r["ok"], (c, r))

    def test_nombre_del_negocio(self):
        r = self.n.actualizar_config({"nombre_negocio": " La Hoja "})
        self.assertEqual(r["config"]["nombre_negocio"], "La Hoja")
        self.assertFalse(
            self.n.actualizar_config({"nombre_negocio": "x" * 41})["ok"])


class Migracion(unittest.TestCase):
    def test_base_anterior_queda_igual_que_una_nueva(self):
        esquema = (RAIZ / "esquema.sql").read_text()
        datos = (RAIZ / "datos_iniciales.sql").read_text()
        viejo = re.sub(r"-- -+\n-- categorias .*?(?=CREATE TABLE gastos )", "",
                       esquema, flags=re.S)
        datos_viejos = datos[:datos.index(
            "INSERT INTO _migraciones (version, nombre) VALUES (11")]
        datos_viejos = datos_viejos.replace("  ('nombre_negocio',          ''),\n", "")
        with tempfile.TemporaryDirectory() as tmp:
            ruta = Path(tmp) / "negocio.db"
            base(ruta, viejo, datos_viejos)
            self.assertEqual(migrar(ruta), ["0011-categorias.sql"])
            self.assertEqual(migrar(ruta), [])
            nueva = Path(tmp) / "nueva.db"
            base(nueva, esquema, datos)
            consulta = ("SELECT ambito, codigo, nombre, icono, orden "
                        "FROM categorias ORDER BY ambito, orden")
            filas = [sqlite3.connect(r).execute(consulta).fetchall()
                     for r in (ruta, nueva)]
            self.assertEqual(filas[0], filas[1])
            self.assertTrue(list((Path(tmp) / "backups").glob("pre-migracion-*")))
            n = Nucleo(ruta)
            self.assertTrue(n.salud()["ok"])
            n.cerrar()
