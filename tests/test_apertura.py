"""Pruebas de la apertura simple: bolsillo, ahorro, stock y costo."""
import sqlite3
import tempfile
import unittest
from pathlib import Path

from nucleo import Nucleo

RAIZ = Path(__file__).resolve().parent.parent


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.ruta = Path(self.tmp.name) / "negocio.db"
        con = sqlite3.connect(self.ruta)
        con.execute("PRAGMA foreign_keys = ON")
        con.executescript((RAIZ / "esquema.sql").read_text(encoding="utf-8"))
        con.executescript((RAIZ / "datos_iniciales.sql").read_text(
            encoding="utf-8"))
        con.commit()
        con.close()
        self.n = Nucleo(self.ruta)

    def tearDown(self):
        self.n.cerrar()
        self.tmp.cleanup()

    def cerrar_apertura(self):
        return self.n.guardar_apertura(
            bolsillo_clp=50000,
            ahorro_clp=33000,
            stock_gramos=2000,
            stock_costo_clp=18000,
            cerrar=True,
        )


class AperturaNucleo(Base):
    def test_inicial_queda_pendiente_y_sin_datos(self):
        a = self.n.leer_apertura()
        self.assertEqual(a["estado"], "pendiente")
        self.assertFalse(a["puede_cerrar"])
        self.assertEqual(a["bolsillo_clp"], 0)
        self.assertEqual(a["stock_gramos"], 0)

    def test_guardado_parcial_conserva_lo_ingresado(self):
        r = self.n.guardar_apertura(bolsillo_clp=10000)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["estado"], "pendiente")
        self.assertEqual(r["bolsillo_clp"], 10000)
        self.assertIn("stock_gramos", r["faltantes"])

    def test_cerrar_con_datos_completos(self):
        r = self.cerrar_apertura()
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["estado"], "confirmada")
        self.assertTrue(r["puede_cerrar"])
        self.assertEqual(self.n.saldos()["bolsillo"], 50000)
        self.assertEqual(self.n.saldos()["ahorro"], 33000)
        self.assertEqual(self.n.stock()["gramos"], 2000)
        self.assertEqual(self.n.costo_promedio(), 9)

    def test_no_cierra_si_faltan_datos(self):
        r = self.n.guardar_apertura(
            bolsillo_clp=1000, ahorro_clp=None,
            stock_gramos=100, stock_costo_clp=None, cerrar=True)
        self.assertFalse(r["ok"])
        self.assertEqual(r["codigo"], "validacion")
        self.assertEqual(self.n.leer_apertura()["estado"], "pendiente")

    def test_no_se_edita_una_apertura_cerrada(self):
        self.assertTrue(self.cerrar_apertura()["ok"])
        r = self.n.guardar_apertura(bolsillo_clp=1)
        self.assertFalse(r["ok"])
        self.assertEqual(r["codigo"], "estado")

    def test_reabrir_sin_movimientos(self):
        self.assertTrue(self.cerrar_apertura()["ok"])
        r = self.n.reabrir_apertura()
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["estado"], "pendiente")
        self.assertTrue(r["puede_cerrar"])

    def test_no_reabre_con_movimientos(self):
        self.assertTrue(self.cerrar_apertura()["ok"])
        self.assertTrue(self.n.registrar_gasto("otro", 100)["ok"])
        r = self.n.reabrir_apertura()
        self.assertFalse(r["ok"])
        self.assertEqual(r["codigo"], "estado")

    def test_stock_y_costo_van_juntos(self):
        solo_gramos = self.n.guardar_apertura(stock_gramos=100)
        self.assertFalse(solo_gramos["ok"])
        self.assertEqual(solo_gramos["codigo"], "validacion")
        solo_costo = self.n.guardar_apertura(stock_costo_clp=1000)
        self.assertFalse(solo_costo["ok"])
        self.assertEqual(solo_costo["codigo"], "validacion")

    def test_gramos_con_costo_cero_falla(self):
        r = self.n.guardar_apertura(stock_gramos=100, stock_costo_clp=0)
        self.assertFalse(r["ok"])
        self.assertEqual(r["codigo"], "validacion")

    def test_cero_gramos_con_costo_falla(self):
        r = self.n.guardar_apertura(stock_gramos=0, stock_costo_clp=1000)
        self.assertFalse(r["ok"])
        self.assertEqual(r["codigo"], "validacion")

    def test_cero_gramos_y_cero_costo_es_valido(self):
        r = self.n.guardar_apertura(
            bolsillo_clp=0, ahorro_clp=0, stock_gramos=0,
            stock_costo_clp=0, cerrar=True)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["estado"], "confirmada")
        self.assertTrue(r["puede_vender"])

    def test_venta_bloqueada_sin_stock_y_costo(self):
        r = self.n.registrar_venta(gramos=100, monto=2000)
        self.assertFalse(r["ok"])
        self.assertEqual(r["codigo"], "estado")

    def test_venta_permitida_con_cero_gramos_y_cero_costo(self):
        self.assertTrue(self.n.guardar_apertura(
            bolsillo_clp=0, ahorro_clp=0, stock_gramos=0,
            stock_costo_clp=0, cerrar=True)["ok"])
        r = self.n.registrar_venta(gramos=100, monto=2000)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["stock_despues_gramos"], -100)
        self.assertFalse(r["hay_costo"])

    def test_venta_permitida_con_stock_y_costo(self):
        self.assertTrue(self.cerrar_apertura()["ok"])
        r = self.n.registrar_venta(gramos=100, monto=2000)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["costo_total_clp"], 900)
        self.assertEqual(r["stock_despues_gramos"], 1900)
        self.assertTrue(r["hay_costo"])

    def test_no_cambia_lo_conocido_despues_de_un_movimiento(self):
        self.assertTrue(self.n.guardar_apertura(
            bolsillo_clp=50000, stock_gramos=2000,
            stock_costo_clp=18000)["ok"])
        self.assertTrue(self.n.registrar_gasto("otro", 100)["ok"])

        cambio = self.n.guardar_apertura(bolsillo_clp=1)
        self.assertFalse(cambio["ok"])
        self.assertEqual(cambio["codigo"], "estado")

        completo = self.n.guardar_apertura(
            bolsillo_clp=50000, ahorro_clp=33000,
            stock_gramos=2000, stock_costo_clp=18000)
        self.assertTrue(completo["ok"], completo)
        self.assertEqual(completo["ahorro_clp"], 33000)

        cambio_stock = self.n.guardar_apertura(
            bolsillo_clp=50000, ahorro_clp=33000,
            stock_gramos=3000, stock_costo_clp=18000)
        self.assertFalse(cambio_stock["ok"])
        self.assertEqual(cambio_stock["codigo"], "estado")

        cierre = self.n.guardar_apertura(
            bolsillo_clp=50000, ahorro_clp=33000,
            stock_gramos=2000, stock_costo_clp=18000, cerrar=True)
        self.assertTrue(cierre["ok"], cierre)
        self.assertEqual(cierre["estado"], "confirmada")

    def test_pedido_borrador_no_congela_la_apertura(self):
        self.assertTrue(self.cerrar_apertura()["ok"])
        pid = self.n.crear_persona("Cami")["persona"]["id"]
        pedido = self.n.crear_pedido(pid, 100, 2000)
        self.assertTrue(pedido["ok"], pedido)
        r = self.n.reabrir_apertura()
        self.assertTrue(r["ok"], r)

    def test_pedido_descartado_no_cuenta_como_movimiento(self):
        self.assertTrue(self.cerrar_apertura()["ok"])
        pid = self.n.crear_persona("Cami")["persona"]["id"]
        pedido = self.n.crear_pedido(pid, 100, 2000)
        self.assertTrue(pedido["ok"], pedido)
        self.assertTrue(self.n.anular_venta(
            pedido["venta_id"], "pedido cancelado")["ok"])
        self.assertFalse(self.n.hay_movimientos())
        self.assertEqual(self.n.ultimos_movimientos()["total"], 0)
        r = self.n.reabrir_apertura()
        self.assertTrue(r["ok"], r)

    def test_confirmar_pedido_bloqueado_sin_stock_y_costo(self):
        pid = self.n.crear_persona("Cami")["persona"]["id"]
        pedido = self.n.crear_pedido(pid, 100, 2000)
        self.assertTrue(pedido["ok"], pedido)
        r = self.n.confirmar_pedido(pedido["venta_id"])
        self.assertFalse(r["ok"])
        self.assertEqual(r["codigo"], "estado")

        self.assertTrue(self.n.guardar_apertura(
            bolsillo_clp=0, ahorro_clp=0, stock_gramos=0,
            stock_costo_clp=0, cerrar=True)["ok"])
        r = self.n.confirmar_pedido(pedido["venta_id"])
        self.assertTrue(r["ok"], r)

    def test_cuadre_cierra_con_stock_inicial(self):
        self.assertTrue(self.cerrar_apertura()["ok"])
        cuadre = self.n.cuadre()
        self.assertEqual(cuadre["apertura"], 18000)
        self.assertEqual(cuadre["diferencia"], 0)

        self.assertTrue(self.n.registrar_venta(
            gramos=1000, monto=20000)["ok"])
        cuadre = self.n.cuadre()
        self.assertEqual(cuadre["diferencia"], 0)

    def test_fecha_y_notas_se_conservan(self):
        self.assertTrue(self.n.guardar_apertura(
            bolsillo_clp=10000)["ok"])
        self.n.c.execute(
            "UPDATE aperturas SET fecha = '2026-01-01', notas = 'nota vieja' "
            "WHERE id = 1")
        self.n.c.commit()
        r = self.n.guardar_apertura(
            bolsillo_clp=10000, ahorro_clp=5000)
        self.assertTrue(r["ok"], r)
        fila = self.n.c.execute(
            "SELECT fecha, notas FROM aperturas WHERE id = 1").fetchone()
        self.assertEqual(fila["fecha"], "2026-01-01")
        self.assertEqual(fila["notas"], "nota vieja")

        cierre = self.n.guardar_apertura(
            bolsillo_clp=10000, ahorro_clp=5000,
            stock_gramos=0, stock_costo_clp=0, cerrar=True)
        self.assertTrue(cierre["ok"], cierre)
        fila = self.n.c.execute(
            "SELECT fecha, notas FROM aperturas WHERE id = 1").fetchone()
        self.assertEqual(fila["fecha"], self.n.hoy())
        self.assertEqual(fila["notas"], "nota vieja")


if __name__ == "__main__":
    unittest.main()
