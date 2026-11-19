"""Pruebas de los flujos, sin Telegram."""
import sqlite3
import tempfile
import unittest
from pathlib import Path

from bot.flujos import consumo, venta
from nucleo import Nucleo

RAIZ = Path(__file__).resolve().parent.parent


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.ruta = Path(self.tmp.name) / "negocio.db"
        con = sqlite3.connect(self.ruta)
        con.execute("PRAGMA foreign_keys = ON")
        con.executescript((RAIZ / "esquema.sql").read_text(encoding="utf-8"))
        con.executescript((RAIZ / "datos_iniciales.sql").read_text(encoding="utf-8"))
        con.commit()
        con.close()
        self.n = Nucleo(self.ruta)
        self.n.registrar_compra(gramos=1000, monto=8000)

    def tearDown(self):
        self.n.cerrar()
        self.tmp.cleanup()


class Venta(Base):
    def test_venta_completa_anonima(self):
        r = venta.iniciar()
        self.assertEqual(r["estado"]["paso"], "gramos")
        r = venta.texto(self.n, r["estado"], "300")
        self.assertEqual(r["estado"]["paso"], "monto")
        r = venta.boton(self.n, r["estado"], "venta:usar")
        self.assertEqual(r["estado"]["paso"], "cliente")
        r = venta.boton(self.n, r["estado"], "venta:anonimo")
        self.assertEqual(r["estado"]["paso"], "pago")
        r = venta.boton(self.n, r["estado"], "venta:pago:efectivo")
        self.assertEqual(r["estado"]["paso"], "confirmar")
        r = venta.boton(self.n, r["estado"], "venta:guardar")
        self.assertIsNone(r["estado"])
        self.assertIn("Venta 1 de", r["texto"])
        self.assertEqual(self.n.stock()["gramos"], 700)
        self.assertEqual(self.n.ventas_hoy()["ventas"], 1)

    def test_gramos_invalidos_no_avanzan(self):
        r = venta.iniciar()
        r = venta.texto(self.n, r["estado"], "un poco")
        self.assertEqual(r["estado"]["paso"], "gramos")
        self.assertIn("No entendí", r["texto"])

    def test_fiado_no_se_ofrece_sin_cliente(self):
        r = venta.iniciar()
        r = venta.texto(self.n, r["estado"], "300")
        r = venta.boton(self.n, r["estado"], "venta:usar")
        r = venta.boton(self.n, r["estado"], "venta:anonimo")
        callbacks = [cb for cb, _ in r["botones"]]
        self.assertNotIn("venta:pago:fiado", callbacks)

    def test_cliente_nuevo_y_venta(self):
        r = venta.iniciar()
        r = venta.texto(self.n, r["estado"], "1")
        r = venta.boton(self.n, r["estado"], "venta:usar")
        r = venta.boton(self.n, r["estado"], "venta:nuevo")
        r = venta.texto(self.n, r["estado"], "Cami")
        self.assertEqual(r["estado"]["paso"], "pago")
        self.assertEqual(len(self.n.buscar_persona("cami")), 1)
        r = venta.boton(self.n, r["estado"], "venta:pago:fiado")
        r = venta.boton(self.n, r["estado"], "venta:guardar")
        self.assertIsNone(r["estado"])
        self.assertEqual(self.n.deudas_total(), 2000)

    def test_corregir_monto(self):
        r = venta.iniciar()
        r = venta.texto(self.n, r["estado"], "300")
        r = venta.boton(self.n, r["estado"], "venta:usar")
        r = venta.boton(self.n, r["estado"], "venta:anonimo")
        r = venta.boton(self.n, r["estado"], "venta:pago:efectivo")
        r = venta.boton(self.n, r["estado"], "venta:corregir")
        r = venta.boton(self.n, r["estado"], "venta:corregir:monto")
        r = venta.texto(self.n, r["estado"], "5.500")
        self.assertEqual(r["estado"]["paso"], "confirmar")
        self.assertIn("$5.500", r["texto"])

    def test_stock_bajo_avisa(self):
        r = venta.iniciar()
        r = venta.texto(self.n, r["estado"], "1500")
        self.assertEqual(r["estado"]["paso"], "confirmar_stock")
        self.assertIn("Tienes 1.000 g", r["texto"])
        r = venta.boton(self.n, r["estado"], "venta:si_stock")
        self.assertEqual(r["estado"]["paso"], "monto")


class Consumo(Base):
    def test_consumo_con_boton(self):
        r = consumo.iniciar()
        r = consumo.boton(self.n, r["estado"], "consumo:g:2")
        self.assertEqual(r["estado"]["paso"], "confirmar")
        self.assertIn("Stock 1.000 g → 998 g", r["texto"])
        r = consumo.boton(self.n, r["estado"], "consumo:guardar")
        self.assertIsNone(r["estado"])
        self.assertEqual(self.n.stock()["gramos"], 998)
        self.assertEqual(self.n.consumo_personal()["gramos"], 2)

    def test_consumo_escrito(self):
        r = consumo.iniciar()
        r = consumo.boton(self.n, r["estado"], "consumo:otro")
        r = consumo.texto(self.n, r["estado"], "5")
        self.assertEqual(r["estado"]["datos"]["gramos"], 5)


if __name__ == "__main__":
    unittest.main()
