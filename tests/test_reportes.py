"""Pruebas de formato, lectura de datos e informes."""
import sqlite3
import tempfile
import unittest
from pathlib import Path

import reportes as r
from nucleo import Nucleo

RAIZ = Path(__file__).resolve().parent.parent


class Formato(unittest.TestCase):
    def test_pesos(self):
        self.assertEqual(r.pesos(6000), "$6.000")
        self.assertEqual(r.pesos(-2000), "-$2.000")
        self.assertEqual(r.pesos(0), "$0")

    def test_gramos_y_fecha(self):
        self.assertEqual(r.gramos(2150), "2.150 g")
        self.assertEqual(r.fecha("2026-11-19"), "19/11/2026")
        self.assertEqual(r.fecha(None), "—")
        self.assertEqual(r.mes_largo("2026-11"), "noviembre de 2026")

    def test_parsear_fecha(self):
        self.assertEqual(r.parsear_fecha("22/08/2005"), "2005-08-22")
        self.assertEqual(r.parsear_fecha("22-08-2005"), "2005-08-22")
        self.assertEqual(r.parsear_fecha("22/8/2005"), "2005-08-22")
        self.assertIsNone(r.parsear_fecha("2005-08-22"))
        self.assertIsNone(r.parsear_fecha("32/01/2026"))
        self.assertIsNone(r.parsear_fecha("ayer"))

    def test_parsear_gramos(self):
        self.assertEqual(r.parsear_gramos("300"), 300)
        self.assertEqual(r.parsear_gramos("300 g"), 300)
        self.assertEqual(r.parsear_gramos("300g"), 300)
        self.assertEqual(r.parsear_gramos("300 gramos"), 300)
        self.assertEqual(r.parsear_gramos("0,3 kg"), 300)
        self.assertEqual(r.parsear_gramos("1,5kg"), 1500)
        self.assertIsNone(r.parsear_gramos("1.500"))
        self.assertIsNone(r.parsear_gramos("300,5 g"))
        self.assertIsNone(r.parsear_gramos("0"))

    def test_parsear_monto(self):
        self.assertEqual(r.parsear_monto("6000"), 6000)
        self.assertEqual(r.parsear_monto("6.000"), 6000)
        self.assertEqual(r.parsear_monto("$6.000"), 6000)
        self.assertEqual(r.parsear_monto("6k"), 6000)
        self.assertEqual(r.parsear_monto("6,5k"), 6500)
        self.assertIsNone(r.parsear_monto("6,000"))
        self.assertIsNone(r.parsear_monto("abc"))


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
        self.assertTrue(self.n.guardar_apertura(
            bolsillo_clp=0, ahorro_clp=0, stock_gramos=0,
            stock_costo_clp=0, cerrar=True)["ok"])

    def tearDown(self):
        self.n.cerrar()
        self.tmp.cleanup()

    def persona(self, alias="Cami"):
        res = self.n.crear_persona(alias)
        self.assertTrue(res["ok"], res)
        return res["persona"]["id"]


class Informes(Base):
    def setUp(self):
        super().setUp()
        self.pid = self.persona("Cami")
        self.n.registrar_compra(gramos=1000, monto=8000, fecha="2026-11-01")
        self.n.registrar_venta(persona_id=self.pid, gramos=300, monto=6000,
                               fecha="2026-11-05")
        self.n.registrar_gasto("transporte", 1000, fecha="2026-11-06")
        self.n.registrar_ajuste("faltante", 50, "me lo fumé", "2026-11-07")
        self.n.distribuir("retiro", 500, fecha="2026-11-08")

    def test_menu(self):
        hoy = self.n.hoy()
        self.n.registrar_venta(persona_id=self.pid, gramos=100, monto=2000, fecha=hoy)
        self.n.crear_pedido(persona_id=self.pid, gramos=100, monto=2000,
                            fecha_entrega=hoy, fecha=hoy)
        texto = r.menu(self.n)["texto"]
        self.assertIn("Hola Nico", texto)
        self.assertIn("1 venta", texto)
        self.assertIn("1 pedido", texto)

    def test_hoy(self):
        hoy = self.n.hoy()
        self.n.registrar_venta(persona_id=self.pid, gramos=100, monto=2000, fecha=hoy)
        texto = r.hoy(self.n)["texto"]
        self.assertIn(r.fecha(hoy), texto)
        self.assertIn("1 venta", texto)
        self.assertIn("Entraron $2.000", texto)

    def test_mes(self):
        texto = r.mes(self.n, "2026-11")["texto"]
        self.assertIn("Noviembre de 2026", texto)
        self.assertIn("Ganancia $2.600", texto)
        self.assertIn("Consumo personal 50 g · $400", texto)
        self.assertIn("Caja -$3.000", texto)

    def test_detalle_mes(self):
        texto = r.detalle_mes(self.n, "2026-11")["texto"]
        self.assertIn("De cada $100", texto)
        self.assertIn("Compras", texto)
        self.assertIn("Retiro", texto)

    def test_stock(self):
        texto = r.stock(self.n)["texto"]
        self.assertIn("650 g", texto)
        self.assertIn("Capital $5.200", texto)

    def test_plata(self):
        texto = r.plata(self.n)["texto"]
        self.assertIn("Negocio (caja) -$3.000", texto)
        self.assertIn("Bolsillo $0", texto)
        self.assertIn("Stock $5.200", texto)
        self.assertIn("Total $2.200", texto)
        self.assertIn("La ganancia no es la caja", texto)

    def test_pedidos(self):
        self.n.crear_pedido(persona_id=self.pid, gramos=200, monto=4000,
                            fecha_entrega="2026-11-30", fecha="2026-11-19")
        res = r.pedidos(self.n)
        self.assertIn("Pedidos pendientes: 1", res["texto"])
        self.assertIn("para el 30/11/2026", res["items"][0]["texto"])

    def test_deudas(self):
        self.n.registrar_venta(persona_id=self.pid, gramos=200, monto=4000,
                               forma_pago="fiado", fecha="2026-11-05")
        res = r.deudas(self.n)
        self.assertIn("Te deben $4.000", res["texto"])
        self.assertIn("Cami", res["items"][0]["texto"])

    def test_clientes_y_ficha(self):
        res = r.clientes(self.n)
        self.assertIn("Clientes: 1", res["texto"])
        self.assertIn("Cami", res["items"][0]["texto"])
        ficha = r.cliente(self.n, self.pid)["texto"]
        self.assertIn("Cami", ficha)
        self.assertIn("1 compra", ficha)
        self.assertIn("Debe: $0", ficha)

    def test_personal(self):
        self.n.registrar_venta(gramos=200, monto=4000, fecha="2026-11-08")
        self.n.registrar_ingreso("trabajo", 20000, fecha="2026-11-09")
        self.n.registrar_gasto_personal("comida", 3000, fecha="2026-11-10")
        self.assertTrue(self.n.distribuir("retiro", 500, fecha="2026-11-10")["ok"])
        texto = r.personal(self.n, "2026-11")["texto"]
        self.assertIn("Ingresos extra $20.000", texto)
        self.assertIn("Retiros $500", texto)
        self.assertIn("Gastos personales $3.000", texto)
        self.assertIn("Te queda en el bolsillo $17.500", texto)
        self.assertIn("Bolsillo acumulado $17.500", texto)


if __name__ == "__main__":
    unittest.main()
