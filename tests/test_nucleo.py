"""Pruebas del núcleo. No necesitan Telegram ni internet."""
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
        con.executescript((RAIZ / "esquema.sql").read_text(encoding="utf-8"))
        con.executescript((RAIZ / "datos_iniciales.sql").read_text(encoding="utf-8"))
        con.commit()
        con.close()
        self.n = Nucleo(self.ruta)

    def tearDown(self):
        self.n.cerrar()
        self.tmp.cleanup()


class Personas(Base):
    def test_no_duplica_por_alias(self):
        a = self.n.crear_persona("Cami", "universidad", "@cami")
        self.assertTrue(a["ok"])
        self.assertTrue(a["creada"])
        b = self.n.crear_persona("cami")
        self.assertTrue(b["ok"])
        self.assertFalse(b["creada"])
        self.assertEqual(a["persona"]["id"], b["persona"]["id"])

    def test_buscar_por_alias_y_contacto(self):
        self.n.crear_persona("Cami", "amigo", "Cami WhatsApp")
        self.assertEqual(len(self.n.buscar_persona("cami")), 1)
        self.assertEqual(len(self.n.buscar_persona("whatsapp")), 1)
        self.assertEqual(len(self.n.buscar_persona("nadie")), 0)


class Ventas(Base):
    def setUp(self):
        super().setUp()
        self.assertTrue(self.n.registrar_compra(
            gramos=1000, monto=8000, fecha="2026-11-01")["ok"])

    def test_venta_directa(self):
        r = self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-05")
        self.assertTrue(r["ok"])
        self.assertEqual(r["costo_total_clp"], 2400)
        self.assertEqual(r["margen_clp"], 3600)
        self.assertEqual(self.n.stock()["gramos"], 700)
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], 3600)
        self.assertEqual(self.n.caja("2026-11")["caja"], -2000)

    def test_venta_anonima(self):
        r = self.n.registrar_venta(gramos=100, monto=2000, fecha="2026-11-05")
        self.assertTrue(r["ok"])
        self.assertIsNone(self.n.venta(r["venta_id"])["persona_id"])

    def test_pedido_no_cuenta_hasta_confirmar(self):
        p = self.n.crear_pedido(gramos=150, monto=3000, fecha="2026-11-06")
        self.assertTrue(p["ok"])
        self.assertEqual(self.n.stock()["gramos"], 1000)
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], 0)
        self.assertEqual(len(self.n.ventas_pendientes()), 1)

        e = self.n.editar_pedido(p["venta_id"], gramos=200, monto=4000)
        self.assertTrue(e["ok"])
        self.assertEqual(e["costo_total_clp"], 1600)

        c = self.n.confirmar_pedido(p["venta_id"], forma_pago="efectivo")
        self.assertTrue(c["ok"])
        self.assertEqual(self.n.stock()["gramos"], 800)
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], 2400)
        self.assertEqual(self.n.venta(p["venta_id"])["pagado"], 4000)

    def test_venta_confirmada_no_se_edita(self):
        r = self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-05")
        with self.assertRaises(sqlite3.IntegrityError):
            self.n.c.execute("UPDATE ventas SET monto_clp = 7000 WHERE id = ?",
                             (r["venta_id"],))
        self.n.c.rollback()

    def test_fiado_no_es_caja(self):
        r = self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-05",
                                   forma_pago="fiado")
        self.assertTrue(r["ok"])
        self.assertEqual(self.n.caja("2026-11")["caja"], -8000)
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], 3600)
        pendientes = self.n.por_cobrar()
        self.assertEqual(len(pendientes), 1)
        self.assertEqual(pendientes[0]["saldo"], 6000)

    def test_pago_parcial(self):
        r = self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-05",
                                   forma_pago="fiado")
        p = self.n.registrar_pago(r["venta_id"], 2000, fecha="2026-11-10")
        self.assertTrue(p["ok"])
        self.assertEqual(p["saldo"], 4000)
        self.assertFalse(self.n.registrar_pago(r["venta_id"], 5000)["ok"])
        self.assertEqual(self.n.por_cobrar()[0]["saldo"], 4000)

    def test_anular_sin_pagos(self):
        r = self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-05",
                                   forma_pago="fiado")
        self.assertTrue(self.n.anular_venta(r["venta_id"], "se cayó")["ok"])
        self.assertEqual(self.n.stock()["gramos"], 1000)

    def test_no_se_anula_con_pagos(self):
        r = self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-05")
        self.assertFalse(self.n.anular_venta(r["venta_id"], "error")["ok"])

    def test_compra_mueve_el_promedio_sin_tocar_ventas_pasadas(self):
        v1 = self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-05")
        self.n.registrar_compra(gramos=1000, monto=12000, fecha="2026-11-10")
        self.assertEqual(self.n.costo_promedio(), 10)
        v2 = self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-11")
        self.assertEqual(self.n.venta(v1["venta_id"])["costo_total_clp"], 2400)
        self.assertEqual(self.n.venta(v2["venta_id"])["costo_total_clp"], 3000)

    def test_ajustes_de_inventario(self):
        self.assertTrue(self.n.registrar_ajuste("faltante", 200, "merma")["ok"])
        self.assertEqual(self.n.stock()["gramos"], 800)
        self.assertTrue(self.n.registrar_ajuste("sobrante", 50, "recuento")["ok"])
        self.assertEqual(self.n.stock()["gramos"], 850)


class Finanzas(Base):
    def setUp(self):
        super().setUp()
        self.n.registrar_compra(gramos=1000, monto=8000, fecha="2026-11-01")
        self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-05")

    def test_gasto_personal_no_afecta_la_ganancia(self):
        self.n.registrar_gasto("delivery", 1000, fecha="2026-11-06")
        antes = self.n.ganancia("2026-11")["ganancia"]
        self.assertEqual(antes, 2600)
        self.n.registrar_gasto_personal("ocio", 5000, fecha="2026-11-06")
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], antes)

    def test_ingreso_extra_no_afecta_la_ganancia(self):
        antes = self.n.ganancia("2026-11")["ganancia"]
        self.n.registrar_ingreso("trabajo", 50000, fecha="2026-11-07")
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], antes)

    def test_distribucion_baja_la_caja_no_la_ganancia(self):
        antes_caja = self.n.caja("2026-11")["caja"]
        self.n.distribuir("retiro", 1000, fecha="2026-11-08")
        self.n.distribuir("ahorro", 500, fecha="2026-11-08")
        self.assertEqual(self.n.caja("2026-11")["caja"], antes_caja - 1500)
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], 3600)
        self.assertEqual(self.n.donde_esta_la_plata()["ahorro"], 500)

    def test_donde_esta_la_plata(self):
        d = self.n.donde_esta_la_plata()
        self.assertEqual(d["caja"], -2000)
        self.assertEqual(d["stock"], 5600)
        self.assertEqual(d["por_cobrar"], 0)

    def test_caja_de_mes_sin_pagos(self):
        # La compra existe aunque no haya ventas ni pagos ese mes.
        c = self.n.caja("2026-10")
        self.assertEqual(c["compras"], 0)
        self.assertEqual(self.n.caja("2026-11")["compras"], 8000)


if __name__ == "__main__":
    unittest.main()
