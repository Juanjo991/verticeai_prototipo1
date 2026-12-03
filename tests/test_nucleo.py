"""Pruebas del núcleo. No necesitan Telegram ni internet."""
import concurrent.futures
import sqlite3
import tempfile
import threading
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
        r = self.n.crear_persona(alias)
        self.assertTrue(r["ok"], r)
        return r["persona"]["id"]


class Personas(Base):
    def test_alias_con_tildes_es_la_misma_persona(self):
        a = self.n.crear_persona("María")
        b = self.n.crear_persona("maria")
        self.assertTrue(a["ok"] and b["ok"])
        self.assertFalse(b["creada"])
        self.assertEqual(a["persona"]["id"], b["persona"]["id"])

    def test_buscar_y_listar(self):
        self.n.crear_persona("Álvaro", "amigo", "Alvaro WhatsApp")
        self.n.crear_persona("Cami", "universidad")
        self.assertEqual(len(self.n.buscar_persona("alvaro")), 1)
        self.assertEqual(len(self.n.buscar_persona("whatsapp")), 1)
        lista = self.n.listar_personas(por_pagina=1)
        self.assertEqual(lista["total"], 2)
        self.assertEqual(lista["paginas"], 2)

    def test_alias_vacio_falla(self):
        self.assertFalse(self.n.crear_persona("   ")["ok"])


class Ventas(Base):
    def setUp(self):
        super().setUp()
        self.assertTrue(self.n.registrar_compra(
            gramos=1000, monto=8000, fecha="2026-11-01")["ok"])

    def test_venta_directa(self):
        r = self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-05")
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["costo_total_clp"], 2400)
        self.assertEqual(r["margen_clp"], 3600)
        self.assertEqual(r["numero_mes"], 1)
        self.assertEqual(r["stock_despues_gramos"], 700)
        self.assertEqual(self.n.stock()["gramos"], 700)
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], 3600)
        self.assertEqual(self.n.caja("2026-11")["caja"], -2000)

    def test_venta_anonima(self):
        r = self.n.registrar_venta(gramos=100, monto=2000, fecha="2026-11-05")
        self.assertTrue(r["ok"])
        self.assertIsNone(self.n.venta(r["venta_id"])["persona_id"])

    def test_numero_del_mes(self):
        a = self.n.registrar_venta(gramos=100, monto=2000, fecha="2026-11-05")
        b = self.n.registrar_venta(gramos=100, monto=2000, fecha="2026-11-06")
        c = self.n.registrar_venta(gramos=100, monto=2000, fecha="2026-12-01")
        self.assertEqual(a["numero_mes"], 1)
        self.assertEqual(b["numero_mes"], 2)
        self.assertEqual(c["numero_mes"], 1)

    def test_aviso_de_stock_y_costo(self):
        grande = self.n.calcular_venta(1500, 3000)
        self.assertTrue(grande["excede_stock"])
        chica = self.n.calcular_venta(500, 1000)
        self.assertFalse(chica["excede_stock"])
        self.assertTrue(chica["hay_costo"])
        self.assertEqual(chica["stock_despues_gramos"],
                         chica["stock_gramos"] - 500)
        self.n.anular_compra(1, "prueba")
        sin_compra = self.n.calcular_venta(100, 2000)
        self.assertFalse(sin_compra["hay_costo"])

    def test_deudores_suma_por_cliente(self):
        cami, nico = self.persona("Cami"), self.persona("Nico")
        for pid, monto, fecha in ((cami, 2000, "2026-11-03"),
                                  (cami, 3000, "2026-11-04"),
                                  (nico, 4000, "2026-11-05")):
            self.assertTrue(self.n.registrar_venta(
                persona_id=pid, gramos=100, monto=monto,
                forma_pago="fiado", fecha=fecha)["ok"])
        self.assertTrue(self.n.registrar_pago(1, 1500, medio="efectivo")["ok"])
        d = self.n.deudores()
        self.assertEqual([(x["alias"], x["deuda_clp"], x["ventas"]) for x in d],
                         [("Nico", 4000, 1), ("Cami", 3500, 2)])
        self.assertEqual(d[1]["desde"], "2026-11-03")
        self.assertEqual(len(self.n.deudores(limite=1)), 1)

    def test_fiado_exige_cliente(self):
        r = self.n.registrar_venta(gramos=300, monto=6000,
                                   forma_pago="fiado", fecha="2026-11-05")
        self.assertFalse(r["ok"])
        pid = self.persona()
        r = self.n.registrar_venta(persona_id=pid, gramos=300, monto=6000,
                                   forma_pago="fiado", fecha="2026-11-05")
        self.assertTrue(r["ok"])
        self.assertEqual(self.n.caja("2026-11")["caja"], -8000)
        self.assertEqual(self.n.deudas_total(), 6000)

    def test_pago_parcial_y_medio(self):
        pid = self.persona()
        r = self.n.registrar_venta(persona_id=pid, gramos=300, monto=6000,
                                   forma_pago="fiado", fecha="2026-11-05")
        p = self.n.registrar_pago(r["venta_id"], 2000, fecha="2026-11-10")
        self.assertTrue(p["ok"])
        self.assertEqual(p["saldo"], 4000)
        self.assertFalse(self.n.registrar_pago(r["venta_id"], 5000)["ok"])
        self.assertFalse(self.n.registrar_pago(r["venta_id"], 100, medio="fiado")["ok"])
        deuda = self.n.listar_deudas()["items"]
        self.assertEqual(len(deuda), 1)
        self.assertEqual(deuda[0]["saldo"], 4000)
        self.assertEqual(deuda[0]["persona_id"], pid)

    def test_venta_confirmada_no_se_edita(self):
        r = self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-05")
        with self.assertRaises(sqlite3.IntegrityError):
            self.n.c.execute("UPDATE ventas SET monto_clp = 7000 WHERE id = ?",
                             (r["venta_id"],))
        self.n.c.rollback()

    def test_anular_venta_con_pago_anula_el_pago(self):
        r = self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-05")
        a = self.n.anular_venta(r["venta_id"], "error de tipeo")
        self.assertTrue(a["ok"], a)
        self.assertEqual(self.n.stock()["gramos"], 1000)
        self.assertEqual(self.n.caja("2026-11")["caja"], -8000)
        self.assertEqual(self.n.deudas_total(), 0)
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], 0)
        self.assertFalse(self.n.anular_venta(r["venta_id"])["ok"])

    def test_compra_cambia_el_siguiente_lote_sin_tocar_ventas_pasadas(self):
        v1 = self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-05")
        self.n.registrar_compra(gramos=1000, monto=12000, fecha="2026-11-10")
        # El promedio de pantalla sube, pero el costo de la venta sigue
        # saliendo del lote más antiguo que todavía tiene gramos.
        self.assertEqual(self.n.costo_promedio(), 10)
        v2 = self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-11")
        v3 = self.n.registrar_venta(gramos=700, monto=14000, fecha="2026-11-12")
        self.assertEqual(self.n.venta(v1["venta_id"])["costo_total_clp"], 2400)
        self.assertEqual(self.n.venta(v2["venta_id"])["costo_total_clp"], 2400)
        self.assertEqual(self.n.venta(v3["venta_id"])["costo_total_clp"], 6800)
        self.assertEqual(self.n.stock()["gramos"], 700)
        self.assertEqual(self.n.stock_historico(), 8400)

    def test_anular_compra(self):
        self.n.anular_compra(1, "mala carga")
        self.assertEqual(self.n.stock()["gramos"], 0)
        self.assertEqual(self.n.costo_promedio(), 0)
        self.assertEqual(self.n.caja("2026-11")["caja"], 0)

    def test_fecha_invalida(self):
        self.assertFalse(self.n.registrar_venta(
            gramos=100, monto=2000, fecha="ayer")["ok"])
        self.assertFalse(self.n.registrar_compra(
            gramos=100, monto=2000, fecha="2026-13-01")["ok"])

    def test_ajustes_de_inventario_y_merma(self):
        self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-05")
        a = self.n.registrar_ajuste("faltante", 100, "me lo fumé", "2026-11-06")
        self.assertTrue(a["ok"])
        self.assertEqual(a["costo_total_clp"], 800)
        self.assertEqual(self.n.stock()["gramos"], 600)
        g = self.n.ganancia("2026-11")
        self.assertEqual(g["merma"], 800)
        self.assertEqual(g["ganancia"], 3600)
        self.assertTrue(self.n.anular_ajuste(a["id"], "era otro")["ok"])
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], 3600)

    def test_donde_esta_la_plata(self):
        self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-05")
        d = self.n.donde_esta_la_plata()
        self.assertEqual(d["caja"], -2000)
        self.assertEqual(d["stock"], 5600)
        self.assertEqual(d["por_cobrar"], 0)
        self.assertEqual(d["total"], 3600)


class Pedidos(Base):
    def setUp(self):
        super().setUp()
        self.n.registrar_compra(gramos=1000, monto=8000, fecha="2026-11-01")
        self.pid = self.persona()

    def test_pedido_necesita_cliente(self):
        r = self.n.crear_pedido(gramos=100, monto=2000)
        self.assertFalse(r["ok"])

    def test_pedido_no_cuenta_hasta_confirmar(self):
        p = self.n.crear_pedido(persona_id=self.pid, gramos=150, monto=3000,
                                fecha_entrega="2026-12-05", fecha="2026-11-19")
        self.assertTrue(p["ok"], p)
        self.assertEqual(self.n.stock()["gramos"], 1000)
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], 0)
        self.assertEqual(self.n.pedidos()["total"], 1)

        e = self.n.editar_pedido(p["venta_id"], gramos=200, monto=4000,
                                 fecha_entrega="2026-12-06")
        self.assertTrue(e["ok"])
        c = self.n.confirmar_pedido(p["venta_id"], "efectivo",
                                    fecha_venta="2026-12-05")
        self.assertTrue(c["ok"], c)

        v = self.n.venta(p["venta_id"])
        self.assertEqual(v["fecha"], "2026-12-05")
        self.assertEqual(v["fecha_entrega"], "2026-12-06")
        self.assertEqual(v["costo_total_clp"], 1600)
        self.assertEqual(self.n.stock()["gramos"], 800)
        self.assertEqual(self.n.ganancia("2026-12")["ganancia"], 2400)
        self.assertEqual(self.n.caja("2026-12")["caja"], 4000)
        self.assertEqual(self.n.caja("2026-11")["caja"], -8000)
        self.assertEqual(self.n.pedidos()["total"], 0)

    def test_concretar_fiado(self):
        p = self.n.crear_pedido(persona_id=self.pid, gramos=100, monto=2000,
                                fecha_entrega="2026-11-20", fecha="2026-11-19")
        c = self.n.confirmar_pedido(p["venta_id"], "fiado",
                                    fecha_venta="2026-11-19")
        self.assertTrue(c["ok"])
        self.assertEqual(self.n.deudas_total(), 2000)
        self.assertEqual(self.n.caja("2026-11")["caja"], -8000)


class Finanzas(Base):
    def setUp(self):
        super().setUp()
        self.n.registrar_compra(gramos=1000, monto=8000, fecha="2026-11-01")

    def test_gasto_personal_no_afecta_la_ganancia(self):
        self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-05")
        self.n.registrar_gasto("transporte", 1000, fecha="2026-11-06")
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], 2600)
        self.n.registrar_gasto_personal("ocio", 5000, fecha="2026-11-06")
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], 2600)

    def test_ingreso_extra_no_afecta_la_ganancia(self):
        self.n.registrar_venta(gramos=300, monto=6000, fecha="2026-11-05")
        self.n.registrar_ingreso("trabajo", 50000, fecha="2026-11-07")
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], 3600)

    def test_resumen_personal(self):
        self.n.registrar_venta(gramos=800, monto=20000, fecha="2026-11-05")
        self.n.registrar_gasto_personal("comida", 3000, fecha="2026-11-06")
        self.n.registrar_ingreso("trabajo", 20000, fecha="2026-11-07")
        self.assertTrue(self.n.distribuir("retiro", 5000, fecha="2026-11-08")["ok"])
        self.assertTrue(self.n.distribuir("ahorro", 2000, fecha="2026-11-08")["ok"])
        r = self.n.resumen_personal("2026-11")
        self.assertEqual(r["ingresos"], 20000)
        self.assertEqual(r["retiros"], 5000)
        self.assertEqual(r["ahorro"], 2000)
        self.assertEqual(r["gastos"], 3000)
        self.assertEqual(r["bolsillo_clp"], 22000)
        self.assertEqual(r["bolsillo_saldo_clp"], 22000)

    def test_distribucion_y_caja(self):
        self.n.registrar_venta(gramos=800, monto=20000, fecha="2026-11-05")
        d = self.n.distribuir("retiro", 1000, fecha="2026-11-08")
        self.assertTrue(d["ok"])
        self.assertFalse(d["excede_caja"])
        self.assertTrue(self.n.distribuir("ahorro", 500, fecha="2026-11-08")["ok"])
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], 13600)
        self.assertEqual(self.n.donde_esta_la_plata()["ahorro"], 500)

    def test_anular_gasto_y_distribucion(self):
        self.n.registrar_venta(gramos=800, monto=20000, fecha="2026-11-05")
        g = self.n.registrar_gasto("transporte", 1000, fecha="2026-11-06")
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], 12600)
        self.assertTrue(self.n.anular_gasto(g["id"], "no era")["ok"])
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], 13600)

    def test_caja_de_mes_sin_pagos(self):
        self.assertEqual(self.n.caja("2026-11")["compras"], 8000)
        self.assertEqual(self.n.caja("2026-11")["caja"], -8000)
        self.assertEqual(self.n.caja("2026-10")["caja"], 0)

    def test_resumen_menu(self):
        hoy = self.n.hoy()
        pid = self.persona()
        self.n.registrar_venta(gramos=300, monto=6000, fecha=hoy)
        self.n.crear_pedido(persona_id=pid, gramos=100, monto=2000,
                            fecha_entrega=hoy, fecha=hoy)
        r = self.n.resumen_menu()
        self.assertEqual(r["ventas_hoy"], 1)
        self.assertEqual(r["pedidos_hoy"], 1)
        self.assertEqual(r["pedidos_pendientes"], 1)

    def test_foreign_keys_activas(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.n.c.execute(
                "INSERT INTO pagos (venta_id, fecha, monto_clp, medio) "
                "VALUES (999, '2026-11-05', 1000, 'efectivo')")
        self.n.c.rollback()


class Transaccion(Base):
    """B1: un error a medias no deja residuo que el próximo guardado arrastre."""

    def _forzar_error_no_de_reglas(self):
        # Un trigger que consulta una tabla inexistente produce OperationalError,
        # que no es de la familia IntegrityError: simula disco lleno / base bloqueada.
        self.n.c.execute(
            "CREATE TRIGGER falla_pago BEFORE INSERT ON pagos "
            "BEGIN SELECT * FROM tabla_inexistente; END")
        self.n.c.commit()

    def test_venta_a_medias_se_deshace(self):
        self._forzar_error_no_de_reglas()
        with self.assertRaises(sqlite3.OperationalError):
            self.n.registrar_venta(gramos=100, monto=2000, fecha="2026-11-05")
        self.assertEqual(
            self.n.c.execute("SELECT COUNT(*) FROM ventas").fetchone()[0], 0)
        self.assertEqual(
            self.n.c.execute("SELECT COUNT(*) FROM pagos").fetchone()[0], 0)

    def test_el_siguiente_guardado_no_arrastra_lo_fallido(self):
        self._forzar_error_no_de_reglas()
        with self.assertRaises(sqlite3.OperationalError):
            self.n.registrar_venta(gramos=100, monto=2000, fecha="2026-11-05")
        self.n.c.execute("DROP TRIGGER falla_pago")
        self.n.c.commit()
        self.n.registrar_compra(100, 1000, fecha="2026-11-05")
        self.assertEqual(
            self.n.c.execute("SELECT COUNT(*) FROM ventas").fetchone()[0], 0)

    def test_concretar_a_medias_deja_el_pedido_en_borrador(self):
        pid = self.persona()
        p = self.n.crear_pedido(persona_id=pid, gramos=100, monto=2000)
        self._forzar_error_no_de_reglas()
        with self.assertRaises(sqlite3.OperationalError):
            self.n.confirmar_pedido(p["venta_id"], "efectivo")
        self.assertEqual(self.n.venta(p["venta_id"])["estado"], "borrador")
        self.assertEqual(
            self.n.c.execute("SELECT COUNT(*) FROM pagos").fetchone()[0], 0)

    def test_transaccion_escritura_deshace_todo(self):
        with self.assertRaises(RuntimeError):
            with self.n.transaccion_escritura():
                self.assertTrue(self.n.registrar_venta(
                    gramos=100, monto=2000)["ok"])
                raise RuntimeError("falla después de escribir")

        self.assertEqual(
            self.n.c.execute("SELECT COUNT(*) FROM ventas").fetchone()[0], 0)
        self.assertEqual(
            self.n.c.execute("SELECT COUNT(*) FROM pagos").fetchone()[0], 0)


class SellosDeTiempo(Base):
    """B4: todo sello de tiempo va en la zona del negocio, no la del servidor."""

    def _assert_sello_del_negocio(self, sello):
        from datetime import datetime
        from zoneinfo import ZoneInfo
        marca = datetime.fromisoformat(sello)
        esperado = datetime.now(ZoneInfo("America/Santiago"))
        self.assertIsNotNone(marca.utcoffset(), "el sello debe traer zona horaria")
        self.assertEqual(marca.utcoffset(), esperado.utcoffset())
        self.assertLess(abs((esperado - marca).total_seconds()), 5)

    def test_creacion_y_anulacion_en_zona_del_negocio(self):
        self.n.registrar_compra(1000, 8000, fecha="2026-11-01")
        compra = self.n.c.execute("SELECT creado_en FROM compras").fetchone()[0]
        self._assert_sello_del_negocio(compra)

        r = self.n.registrar_venta(gramos=100, monto=2000, fecha="2026-11-05")
        v = self.n.venta(r["venta_id"])
        self._assert_sello_del_negocio(v["creada_en"])
        pago = self.n.c.execute("SELECT creado_en FROM pagos").fetchone()[0]
        self._assert_sello_del_negocio(pago)

        self.n.anular_venta(r["venta_id"], "prueba")
        v = self.n.venta(r["venta_id"])
        self._assert_sello_del_negocio(v["actualizada_en"])
        anul = self.n.c.execute(
            "SELECT anulada_en FROM pagos WHERE venta_id = ?", (r["venta_id"],)
        ).fetchone()[0]
        self._assert_sello_del_negocio(anul)


class SinFecha(Base):
    """A1: 'sin fecha' borra la fecha; None sigue significando 'no tocar'."""

    def setUp(self):
        super().setUp()
        self.pid = self.persona()
        self.p = self.n.crear_pedido(persona_id=self.pid, gramos=100, monto=2000,
                                     fecha_entrega="2026-12-05")

    def test_sin_fecha_borra_la_fecha(self):
        r = self.n.editar_pedido(self.p["venta_id"], sin_fecha=True)
        self.assertTrue(r["ok"], r)
        self.assertIsNone(self.n.venta(self.p["venta_id"])["fecha_entrega"])

    def test_editar_gramos_conserva_la_fecha(self):
        r = self.n.editar_pedido(self.p["venta_id"], gramos=200)
        self.assertTrue(r["ok"], r)
        self.assertEqual(self.n.venta(self.p["venta_id"])["fecha_entrega"], "2026-12-05")

    def test_cambiar_fecha_sigue_funcionando(self):
        r = self.n.editar_pedido(self.p["venta_id"], fecha_entrega="2026-12-10")
        self.assertTrue(r["ok"], r)
        self.assertEqual(self.n.venta(self.p["venta_id"])["fecha_entrega"], "2026-12-10")


class Guardias(Base):
    """B2 y los cuatro huecos: la base rechaza editar, resucitar y borrar."""

    def setUp(self):
        super().setUp()
        self.n.registrar_compra(1000, 8000, fecha="2026-11-01")
        self.n.registrar_venta(gramos=500, monto=10000, fecha="2026-11-05")
        self.pid = self.persona()
        self.v = self.n.registrar_venta(persona_id=self.pid, gramos=300,
                                        monto=6000, forma_pago="fiado",
                                        fecha="2026-11-05")
        self.p = self.n.registrar_pago(self.v["venta_id"], 2000, fecha="2026-11-06")
        self.g = self.n.registrar_gasto("transporte", 1000, fecha="2026-11-06")
        self.gp = self.n.registrar_gasto_personal("comida", 2000, fecha="2026-11-06")
        self.i = self.n.registrar_ingreso("trabajo", 5000, fecha="2026-11-06")
        self.a = self.n.registrar_ajuste("faltante", 10, "prueba", "2026-11-06")
        self.d = self.n.distribuir("retiro", 500, fecha="2026-11-06")

    def _rechaza(self, sql, params=()):
        with self.assertRaises(sqlite3.IntegrityError):
            self.n.c.execute(sql, params)
        self.n.c.rollback()

    def test_pago_no_se_edita(self):
        self._rechaza("UPDATE pagos SET monto_clp = 999999 WHERE id = ?",
                      (self.p["pago_id"],))
        self.assertEqual(self.n.venta(self.v["venta_id"])["pagado"], 2000)

    def test_pago_no_cambia_de_venta(self):
        self._rechaza("UPDATE pagos SET venta_id = 999 WHERE id = ?",
                      (self.p["pago_id"],))

    def test_pago_no_cambia_de_id(self):
        self._rechaza("UPDATE pagos SET id = 999 WHERE id = ?",
                      (self.p["pago_id"],))

    def test_pago_anulado_no_resucita(self):
        self.assertTrue(self.n.anular_pago(self.p["pago_id"], "devolución")["ok"])
        self._rechaza("UPDATE pagos SET anulada_en = NULL WHERE id = ?",
                      (self.p["pago_id"],))

    def test_pago_anulado_no_se_edita_ni_el_motivo(self):
        self.n.anular_pago(self.p["pago_id"], "devolución")
        self._rechaza("UPDATE pagos SET motivo_anulacion = 'otra cosa' WHERE id = ?",
                      (self.p["pago_id"],))

    def test_compra_no_se_edita(self):
        self._rechaza("UPDATE compras SET monto_clp = 1 WHERE id = 1")
        self.assertEqual(self.n.costo_promedio(), 8)

    def test_gasto_no_se_edita(self):
        self._rechaza("UPDATE gastos SET monto_clp = 1 WHERE id = ?", (self.g["id"],))

    def test_gasto_personal_no_se_edita(self):
        self._rechaza("UPDATE gastos_personales SET monto_clp = 1 WHERE id = ?",
                      (self.gp["id"],))

    def test_ingreso_no_se_edita(self):
        self._rechaza("UPDATE ingresos SET monto_clp = 1 WHERE id = ?", (self.i["id"],))

    def test_ajuste_no_se_edita(self):
        self._rechaza("UPDATE ajustes SET gramos = 999 WHERE id = ?", (self.a["id"],))

    def test_transferencia_no_se_edita(self):
        self._rechaza("UPDATE transferencias SET monto_clp = 1 WHERE id = ?",
                      (self.d["id"],))

    def test_compra_anulada_no_resucita(self):
        nueva = self.n.registrar_compra(100, 800, fecha="2026-11-07")
        self.assertTrue(self.n.anular_compra(nueva["compra_id"], "prueba")["ok"])
        self._rechaza("UPDATE compras SET anulada_en = NULL WHERE id = ?",
                      (nueva["compra_id"],))

    def test_compra_consumida_no_se_anula(self):
        r = self.n.anular_compra(1, "m")
        self.assertFalse(r["ok"])
        self.assertEqual(r["codigo"], "estado")

    def test_nada_se_borra(self):
        self._rechaza("DELETE FROM compras WHERE id = 1")
        self._rechaza("DELETE FROM gastos WHERE id = ?", (self.g["id"],))
        self._rechaza("DELETE FROM gastos_personales WHERE id = ?", (self.gp["id"],))
        self._rechaza("DELETE FROM ingresos WHERE id = ?", (self.i["id"],))
        self._rechaza("DELETE FROM ajustes WHERE id = ?", (self.a["id"],))
        self._rechaza("DELETE FROM transferencias WHERE id = ?", (self.d["id"],))

    def test_anular_sigue_funcionando_en_todas_las_tablas(self):
        nueva = self.n.registrar_compra(100, 800, fecha="2026-11-07")
        self.assertTrue(self.n.anular_pago(self.p["pago_id"], "m")["ok"])
        self.assertTrue(self.n.anular_compra(nueva["compra_id"], "m")["ok"])
        self.assertTrue(self.n.anular_gasto(self.g["id"], "m")["ok"])
        self.assertTrue(self.n.anular_gasto_personal(self.gp["id"], "m")["ok"])
        self.assertTrue(self.n.anular_ingreso(self.i["id"], "m")["ok"])
        self.assertTrue(self.n.anular_ajuste(self.a["id"], "m")["ok"])
        self.assertTrue(self.n.anular_transferencia(self.d["id"], "m")["ok"])

    def test_anular_venta_en_cascada_pasa_el_guardia_de_pagos(self):
        self.assertTrue(self.n.anular_venta(self.v["venta_id"], "m")["ok"])
        anulados = self.n.c.execute(
            "SELECT COUNT(*) FROM pagos WHERE venta_id = ? AND anulada_en IS NOT NULL",
            (self.v["venta_id"],)).fetchone()[0]
        self.assertEqual(anulados, 1)


class Cuentas(Base):
    """Ronda C: tres cuentas, transferencias, cuadre y ahorro personal."""

    def setUp(self):
        super().setUp()
        self.n.registrar_compra(1000, 8000, fecha="2026-11-01")
        self.n.registrar_venta(gramos=500, monto=10000, fecha="2026-11-05")

    def test_saldos_iniciales(self):
        self.assertEqual(self.n.saldos(),
                         {"empresa": 2000, "bolsillo": 0, "ahorro": 0})
        self.assertEqual(self.n.donde_esta_la_plata()["total"], 6000)

    def test_transferencia_mueve_saldos_sin_cambiar_total(self):
        r = self.n.transferir("empresa", "bolsillo", "retiro_ganancia", 1000,
                               fecha="2026-11-06")
        self.assertTrue(r["ok"], r)
        self.assertEqual(self.n.saldo_cuenta("empresa"), 1000)
        self.assertEqual(self.n.saldo_cuenta("bolsillo"), 1000)
        self.assertEqual(self.n.donde_esta_la_plata()["total"], 6000)

    def test_transferencia_bloquea_sin_saldo(self):
        r = self.n.transferir("empresa", "bolsillo", "retiro_ganancia", 99999,
                               fecha="2026-11-06")
        self.assertFalse(r["ok"])
        self.assertEqual(self.n.saldo_cuenta("empresa"), 2000)

    def test_ahorro_y_desahorro(self):
        self.assertTrue(self.n.transferir("empresa", "bolsillo", "retiro_ganancia",
                                           1000, fecha="2026-11-06")["ok"])
        self.assertTrue(self.n.transferir("bolsillo", "ahorro", "ahorro", 500,
                                           fecha="2026-11-06")["ok"])
        self.assertEqual(self.n.saldo_cuenta("ahorro"), 500)
        self.assertTrue(self.n.transferir("ahorro", "bolsillo", "desahorro", 200,
                                           fecha="2026-11-07")["ok"])
        self.assertEqual(self.n.saldo_cuenta("ahorro"), 300)
        self.assertEqual(self.n.saldo_cuenta("bolsillo"), 700)

    def test_anular_transferencia_vuelve_los_saldos(self):
        r = self.n.transferir("empresa", "bolsillo", "retiro_ganancia", 1000,
                               fecha="2026-11-06")
        self.assertTrue(self.n.anular_transferencia(r["id"], "prueba")["ok"])
        self.assertEqual(self.n.saldos(),
                         {"empresa": 2000, "bolsillo": 0, "ahorro": 0})

    def test_inversion_es_capital_y_no_ganancia(self):
        self.n.registrar_ingreso("trabajo", 5000, fecha="2026-11-06")
        self.assertTrue(self.n.transferir("bolsillo", "empresa", "inversion", 5000,
                                           fecha="2026-11-06")["ok"])
        self.assertEqual(self.n.capital_neto(), 5000)
        self.assertEqual(self.n.ganancia("2026-11")["ganancia"], 6000)
        self.assertEqual(self.n.cuadre()["diferencia"], 0)
        self.assertEqual(self.n.cuadre()["activos"], 11000)

    def test_cuadre_cierra(self):
        c = self.n.cuadre()
        self.assertEqual(c["capital"], 0)
        self.assertEqual(c["utilidad"], 6000)
        self.assertEqual(c["activos"], 6000)
        self.assertEqual(c["diferencia"], 0)

    def test_ahorro_desde_empresa_descuenta_utilidad_retenida(self):
        self.assertTrue(self.n.distribuir("ahorro", 1000, fecha="2026-11-06")["ok"])
        self.assertEqual(self.n.saldo_cuenta("ahorro"), 1000)
        self.assertEqual(self.n.cuadre()["utilidad"], 5000)
        self.assertEqual(self.n.cuadre()["diferencia"], 0)


class Fase0(Base):
    """Guardias que la web necesita: motivo obligatorio, venta inmutable y número estable."""

    def test_anular_sin_motivo_falla_en_todas_las_tablas(self):
        self.n.registrar_compra(1000, 8000, fecha="2026-11-01")
        v = self.n.registrar_venta(gramos=100, monto=2000, fecha="2026-11-05")
        g = self.n.registrar_gasto("transporte", 1000, fecha="2026-11-06")
        self.assertFalse(self.n.anular_venta(v["venta_id"])["ok"])
        self.assertFalse(self.n.anular_venta(v["venta_id"], "   ")["ok"])
        self.assertFalse(self.n.anular_compra(1, None)["ok"])
        self.assertFalse(self.n.anular_gasto(g["id"], "")["ok"])
        self.assertEqual(self.n.venta(v["venta_id"])["estado"], "confirmada")
        self.assertIsNone(self.n.venta(v["venta_id"])["motivo_anulacion"])

    def test_venta_inmutable_incluye_identidad_y_auditoria(self):
        v = self.n.registrar_venta(gramos=100, monto=2000, fecha="2026-11-05")
        for sql in (
            "UPDATE ventas SET id = 90000 WHERE id = ?",
            "UPDATE ventas SET creada_en = '1999-01-01' WHERE id = ?",
            "UPDATE ventas SET actualizada_en = '1999-01-01' WHERE id = ?",
            "UPDATE ventas SET numero_mes = 99 WHERE id = ?",
        ):
            with self.assertRaises(sqlite3.IntegrityError):
                self.n.c.execute(sql, (v["venta_id"],))
            self.n.c.rollback()

    def test_venta_anulada_no_se_reescribe(self):
        v = self.n.registrar_venta(gramos=100, monto=2000, fecha="2026-11-05")
        self.assertTrue(self.n.anular_venta(v["venta_id"], "error de tipeo")["ok"])
        with self.assertRaises(sqlite3.IntegrityError):
            self.n.c.execute(
                "UPDATE ventas SET motivo_anulacion = 'otra cosa' WHERE id = ?",
                (v["venta_id"],))
        self.n.c.rollback()

    def test_numero_de_mes_no_baila_al_anular(self):
        a = self.n.registrar_venta(gramos=10, monto=2000, fecha="2026-11-05")
        b = self.n.registrar_venta(gramos=10, monto=2000, fecha="2026-11-06")
        c = self.n.registrar_venta(gramos=10, monto=2000, fecha="2026-11-07")
        self.assertEqual((a["numero_mes"], b["numero_mes"], c["numero_mes"]), (1, 2, 3))
        self.assertTrue(self.n.anular_venta(a["venta_id"], "duplicada")["ok"])
        self.assertEqual(self.n.numero_mes(b["venta_id"]), 2)
        self.assertEqual(self.n.numero_mes(c["venta_id"]), 3)
        d = self.n.registrar_venta(gramos=10, monto=2000, fecha="2026-11-08")
        self.assertEqual(d["numero_mes"], 4)

    def test_confirmar_pedido_asigna_numero(self):
        pid = self.persona()
        p = self.n.crear_pedido(persona_id=pid, gramos=100, monto=2000,
                                fecha_entrega="2026-12-05")
        self.assertIsNone(self.n.numero_mes(p["venta_id"]))
        c = self.n.confirmar_pedido(p["venta_id"], "efectivo",
                                    fecha_venta="2026-12-05")
        self.assertEqual(c["numero_mes"], 1)
        self.assertEqual(self.n.numero_mes(p["venta_id"]), 1)


class SaldosNegativos(Base):
    """La operación se permite, pero devuelve una advertencia visible."""

    def test_compra_sin_caja_avisa(self):
        r = self.n.registrar_compra(1000, 8000)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["advertencias"][0]["cuenta"], "empresa")
        self.assertLess(r["advertencias"][0]["saldo_clp"], 0)

    def test_gasto_sin_caja_avisa(self):
        r = self.n.registrar_gasto("otro", 500)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["advertencias"][0]["cuenta"], "empresa")
        self.assertLess(r["advertencias"][0]["saldo_clp"], 0)

    def test_gasto_personal_sin_bolsillo_avisa(self):
        r = self.n.registrar_gasto_personal("comida", 1000)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["advertencias"][0]["cuenta"], "bolsillo")
        self.assertLess(r["advertencias"][0]["saldo_clp"], 0)

    def test_anular_venta_tras_gastar_avisa(self):
        v = self.n.registrar_venta(gramos=100, monto=10000)
        self.assertTrue(v["ok"], v)
        self.assertTrue(self.n.registrar_gasto("otro", 5000)["ok"])
        r = self.n.anular_venta(v["venta_id"], "prueba")
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["advertencias"][0]["cuenta"], "empresa")
        self.assertLess(r["advertencias"][0]["saldo_clp"], 0)

    def test_anular_transferencia_tras_gastar_avisa(self):
        v = self.n.registrar_venta(gramos=100, monto=10000)
        self.assertTrue(v["ok"], v)
        t = self.n.transferir("empresa", "bolsillo", "retiro_ganancia", 1000)
        self.assertTrue(t["ok"], t)
        self.assertTrue(self.n.registrar_gasto_personal("comida", 1000)["ok"])
        r = self.n.anular_transferencia(t["id"], "prueba")
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["advertencias"][0]["cuenta"], "bolsillo")
        self.assertLess(r["advertencias"][0]["saldo_clp"], 0)


class ConcurrenciaNucleo(Base):
    """La protección de escritura vale para cualquier entrada, no solo la API."""

    def test_dos_entradas_concurrentes_no_repiten_numero(self):
        barrera = threading.Barrier(8)

        def vender(i):
            n = Nucleo(self.ruta)
            try:
                barrera.wait()
                return n.registrar_venta(gramos=10 + i, monto=1000)
            finally:
                n.cerrar()

        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            resultados = list(pool.map(vender, range(8)))

        self.assertTrue(all(r["ok"] for r in resultados), resultados)
        numeros = sorted(r["numero_mes"] for r in resultados)
        self.assertEqual(numeros, list(range(1, 9)), numeros)
        self.assertEqual(
            self.n.c.execute("SELECT COUNT(*) FROM ventas").fetchone()[0], 8)


class CodigosDeError(Base):
    """Los errores llevan un código estable además del mensaje."""

    def test_calcular_venta_invalida_es_validacion(self):
        r = self.n.calcular_venta(0)
        self.assertFalse(r["ok"])
        self.assertEqual(r["codigo"], "validacion")

    def test_persona_inexistente_es_no_encontrado(self):
        r = self.n.registrar_venta(persona_id=99999, gramos=10, monto=1000,
                                   forma_pago="fiado")
        self.assertFalse(r["ok"])
        self.assertEqual(r["codigo"], "no_encontrado")

    def test_anular_dos_veces_es_estado(self):
        vid = self.n.registrar_venta(gramos=10, monto=1000)["venta_id"]
        self.assertTrue(self.n.anular_venta(vid, "prueba")["ok"])
        r = self.n.anular_venta(vid, "prueba")
        self.assertFalse(r["ok"])
        self.assertEqual(r["codigo"], "estado")

    def test_anular_inexistente_es_no_encontrado(self):
        r = self.n.anular_venta(99999, "prueba")
        self.assertFalse(r["ok"])
        self.assertEqual(r["codigo"], "no_encontrado")

    def test_transferencia_sin_saldo_es_saldo(self):
        r = self.n.transferir("empresa", "bolsillo", "retiro_ganancia", 1000)
        self.assertFalse(r["ok"])
        self.assertEqual(r["codigo"], "saldo")

    def test_error_sql_no_filtra_detalle(self):
        r = self.n._error_sql(sqlite3.IntegrityError(
            "UNIQUE constraint failed: index 'ux_ventas_numero_mes'"))
        self.assertFalse(r["ok"])
        self.assertEqual(r["codigo"], "conflicto")
        self.assertNotIn("UNIQUE", r["error"])
        self.assertNotIn("ux_ventas", r["error"])


class Idempotencia(Base):
    """Una clave vencida se trata como nueva, no como un conflicto."""

    def test_clave_vencida_se_puede_reutilizar(self):
        self.n.c.execute(
            "INSERT INTO operaciones_idempotentes "
            "(clave, endpoint, huella, estado_http, respuesta_json, "
            "creada_en, expira_en) VALUES "
            "('vieja', 'POST /ventas', 'huella', 201, '{}', "
            "'2020-01-01T00:00:00', '2020-01-02T00:00:00')")
        self.n.c.commit()
        self.assertIsNone(self.n.idempotencia_buscar("vieja"))

        self.assertTrue(self.n.idempotencia_guardar(
            "vieja", "POST /ventas", "huella-nueva", 201, '{"ok": true}'))
        guardada = self.n.idempotencia_buscar("vieja")
        self.assertIsNotNone(guardada)
        self.assertEqual(guardada["huella"], "huella-nueva")


class CostoFifoLotes(Base):
    """El costo de una venta sale de los lotes, del más antiguo al más nuevo."""

    def test_venta_consume_el_lote_mas_antiguo(self):
        self.n.registrar_compra(100, 1000, fecha="2026-11-01")
        self.n.registrar_compra(100, 2000, fecha="2026-11-02")
        a = self.n.registrar_venta(gramos=100, monto=1500, fecha="2026-11-03")
        b = self.n.registrar_venta(gramos=100, monto=2500, fecha="2026-11-04")
        self.assertEqual(a["costo_total_clp"], 1000)
        self.assertEqual(b["costo_total_clp"], 2000)
        self.assertEqual(self.n.stock()["gramos"], 0)
        self.assertEqual(self.n.stock_historico(), 0)

    def test_venta_parcial_no_deja_residuo(self):
        self.n.registrar_compra(3, 10, fecha="2026-11-01")
        a = self.n.registrar_venta(gramos=1, monto=10, fecha="2026-11-02")
        self.assertEqual(a["costo_total_clp"], 3)
        b = self.n.registrar_venta(gramos=2, monto=20, fecha="2026-11-03")
        self.assertEqual(b["costo_total_clp"], 7)
        self.assertEqual(self.n.stock()["gramos"], 0)
        self.assertEqual(self.n.stock_historico(), 0)

    def test_anular_venta_devuelve_el_lote(self):
        self.n.registrar_compra(100, 1000, fecha="2026-11-01")
        v = self.n.registrar_venta(gramos=100, monto=1500, fecha="2026-11-02")
        self.assertEqual(v["costo_total_clp"], 1000)
        self.assertTrue(self.n.anular_venta(v["venta_id"], "error")["ok"])
        self.assertEqual(self.n.stock()["gramos"], 100)
        self.assertEqual(self.n.stock_historico(), 1000)
        v2 = self.n.registrar_venta(gramos=100, monto=1500, fecha="2026-11-03")
        self.assertEqual(v2["costo_total_clp"], 1000)

    def test_faltante_consume_fifo(self):
        self.n.registrar_compra(100, 1000, fecha="2026-11-01")
        self.n.registrar_compra(100, 2000, fecha="2026-11-02")
        a = self.n.registrar_ajuste("faltante", 150, "merma", "2026-11-03")
        self.assertEqual(a["costo_total_clp"], 2000)
        self.assertEqual(self.n.stock()["gramos"], 50)
        self.assertEqual(self.n.stock_historico(), 1000)
        self.assertTrue(self.n.anular_ajuste(a["id"], "error")["ok"])
        self.assertEqual(self.n.stock()["gramos"], 200)
        self.assertEqual(self.n.stock_historico(), 3000)

    def test_sobrante_crea_lote_al_costo_del_siguiente(self):
        self.n.registrar_compra(100, 1000, fecha="2026-11-01")
        s = self.n.registrar_ajuste("sobrante", 50, "conteo", "2026-11-02")
        self.assertEqual(s["costo_total_clp"], 500)
        self.assertEqual(self.n.stock()["gramos"], 150)
        self.assertEqual(self.n.stock_historico(), 1500)
        v = self.n.registrar_venta(gramos=100, monto=2000, fecha="2026-11-03")
        self.assertEqual(v["costo_total_clp"], 1000)
        self.assertEqual(self.n.stock_historico(), 500)

    def test_sobreventa_deja_stock_negativo(self):
        self.n.registrar_compra(100, 1000, fecha="2026-11-01")
        v = self.n.registrar_venta(gramos=150, monto=3000, fecha="2026-11-02")
        self.assertTrue(v["excede_stock"])
        self.assertEqual(v["costo_total_clp"], 1500)
        self.assertEqual(self.n.stock()["gramos"], -50)
        self.assertEqual(self.n.stock_historico(), -500)

    def test_compra_consumida_no_se_anula(self):
        self.n.registrar_compra(100, 1000, fecha="2026-11-01")
        self.n.registrar_venta(gramos=50, monto=1000, fecha="2026-11-02")
        r = self.n.anular_compra(1, "error")
        self.assertFalse(r["ok"])
        self.assertEqual(r["codigo"], "estado")
        self.assertEqual(self.n.stock()["gramos"], 50)

    def test_compra_sin_consumo_se_anula(self):
        self.n.registrar_compra(100, 1000, fecha="2026-11-01")
        self.assertTrue(self.n.anular_compra(1, "error")["ok"])
        self.assertEqual(self.n.stock()["gramos"], 0)
        self.assertEqual(self.n.stock_historico(), 0)

    def test_venta_de_cero_se_rechaza(self):
        self.n.registrar_compra(100, 1000, fecha="2026-11-01")
        r = self.n.registrar_venta(gramos=10, monto=0)
        self.assertFalse(r["ok"])
        self.assertEqual(r["codigo"], "validacion")

    def test_venta_anulada_no_tiene_saldo(self):
        self.n.registrar_compra(100, 1000, fecha="2026-11-01")
        v = self.n.registrar_venta(gramos=10, monto=200)
        self.assertTrue(self.n.anular_venta(v["venta_id"], "error")["ok"])
        self.assertEqual(self.n.venta(v["venta_id"])["saldo"], 0)


class AperturaComoLote(unittest.TestCase):
    """La apertura es el primer lote y se consume antes que las compras."""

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
        self.assertTrue(self.n.guardar_apertura(
            bolsillo_clp=0, ahorro_clp=0, stock_gramos=10,
            stock_costo_clp=100, cerrar=True)["ok"])

    def tearDown(self):
        self.n.cerrar()
        self.tmp.cleanup()

    def test_apertura_se_consume_antes_que_la_compra(self):
        # Misma fecha que la apertura: la prioridad 0 la pone primero.
        self.n.registrar_compra(10, 300, fecha=self.n.hoy())
        a = self.n.registrar_venta(gramos=10, monto=500, fecha=self.n.hoy())
        b = self.n.registrar_venta(gramos=10, monto=500, fecha=self.n.hoy())
        self.assertEqual(a["costo_total_clp"], 100)
        self.assertEqual(b["costo_total_clp"], 300)


class ConfiguracionYResumen(Base):
    def test_config_editable(self):
        r = self.n.actualizar_config({
            "precio_referencia_gramo": 2500,
            "stock_minimo_g": 100,
        })
        self.assertTrue(r["ok"], r)
        self.assertEqual(self.n.config("precio_referencia_gramo"), "2500")
        self.assertEqual(self.n.config("stock_minimo_g"), "100")
        self.assertEqual(self.n.calcular_venta(1)["monto_clp"], 2500)

    def test_config_rechaza_clave_y_valores(self):
        self.assertFalse(
            self.n.actualizar_config({"zona_horaria": "UTC"})["ok"])
        self.assertFalse(
            self.n.actualizar_config({"precio_referencia_gramo": 0})["ok"])
        self.assertFalse(
            self.n.actualizar_config({"stock_minimo_g": -1})["ok"])
        self.assertFalse(
            self.n.actualizar_config({"precio_referencia_gramo": True})["ok"])
        self.assertFalse(self.n.actualizar_config({})["ok"])

    def test_consumo_propio_solo_por_motivo(self):
        self.n.registrar_compra(gramos=100, monto=1000, fecha=self.n.hoy())
        self.n.registrar_ajuste("faltante", 2, "Consumo personal")
        self.n.registrar_ajuste("faltante", 3, "Se perdió")
        self.n.registrar_ajuste("faltante", 4, "consumo personal")
        self.assertEqual(self.n.consumo_propio(), 6)

    def test_dias_stock(self):
        self.assertIsNone(self.n.dias_stock())
        self.n.registrar_compra(gramos=1000, monto=10000,
                                fecha=self.n.hoy())
        self.assertIsNone(self.n.dias_stock())
        self.n.registrar_venta(gramos=300, monto=6000, fecha=self.n.hoy())
        # Stock 700 g y ritmo 300 g / 30 días = 10 g/día.
        self.assertEqual(self.n.dias_stock(), 70)

    def test_alerta_de_stock(self):
        self.n.actualizar_config({"stock_minimo_g": 100})
        self.n.registrar_compra(gramos=1000, monto=10000,
                                fecha=self.n.hoy())
        self.assertFalse(self.n.alerta_stock()["bajo"])
        self.n.registrar_venta(gramos=950, monto=19000, fecha=self.n.hoy())
        alerta = self.n.alerta_stock()
        self.assertTrue(alerta["bajo"])
        self.assertEqual(alerta["minimo"], 100)

    def test_gasto_con_categoria_libre(self):
        r = self.n.registrar_gasto(
            "otro", 3000, fecha=self.n.hoy(), categoria_detalle="Pesas")
        self.assertTrue(r["ok"], r)
        self.assertEqual(self.n.gastos_categoria()[0]["categoria"], "Pesas")
        self.assertFalse(
            self.n.registrar_gasto("otro", 1000, fecha=self.n.hoy(),
                                   categoria_detalle="x" * 41)["ok"])
        self.assertFalse(
            self.n.registrar_gasto("Pesas", 1000, fecha=self.n.hoy())["ok"])

    def test_transporte_no_es_gasto_personal(self):
        self.assertFalse(self.n.registrar_gasto_personal(
            "transporte", 1000, fecha=self.n.hoy())["ok"])

    def test_personal_categoria_libre_y_composicion(self):
        self.assertTrue(self.n.registrar_gasto_personal(
            "otro", 1000, fecha=self.n.hoy(),
            categoria_detalle="Once")["ok"])
        self.assertTrue(self.n.registrar_ingreso(
            "otro", 2000, fecha=self.n.hoy(),
            categoria_detalle="Devolución")["ok"])
        categorias = self.n.personal_categorias()
        self.assertEqual(categorias["gastos"][0]["categoria"], "Once")
        self.assertEqual(categorias["ingresos"][0]["categoria"], "Devolución")
        historial = self.n.ultimos_movimientos()["items"]
        self.assertTrue(any(m["detalle"] == "Once" for m in historial))
        self.assertTrue(any(m["detalle"] == "Devolución" for m in historial))
        self.assertFalse(self.n.registrar_gasto_personal(
            "otro", 1000, fecha=self.n.hoy(),
            categoria_detalle="x" * 41)["ok"])

    def test_historial_y_deudas_por_cliente(self):
        self.n.registrar_compra(gramos=1000, monto=10000,
                                fecha=self.n.hoy())
        persona = self.persona("Historial")
        venta = self.n.registrar_venta(
            persona_id=persona, gramos=10, monto=2000,
            forma_pago="fiado", fecha=self.n.hoy())
        self.assertTrue(venta["ok"], venta)
        pedido = self.n.crear_pedido(
            persona_id=persona, gramos=5, monto=1000,
            fecha_entrega=self.n.hoy())
        self.assertTrue(pedido["ok"], pedido)

        historial = self.n.historial_cliente(persona)
        self.assertEqual(len(historial), 2)
        self.assertEqual(
            {item["estado"] for item in historial},
            {"confirmada", "borrador"},
        )

        deudas = self.n.listar_deudas(persona_id=persona)
        self.assertEqual(deudas["total"], 1)
        self.assertEqual(deudas["total_deuda_clp"], 2000)
        self.assertEqual(deudas["items"][0]["persona_id"], persona)

    def test_resumen_del_negocio(self):
        self.n.registrar_compra(gramos=1000, monto=10000,
                                fecha=self.n.hoy())
        self.n.registrar_venta(gramos=100, monto=5000, fecha=self.n.hoy())
        self.n.registrar_gasto("packaging", 1000, fecha=self.n.hoy())
        persona = self.persona("Pedido")
        uno = self.n.crear_pedido(
            persona_id=persona, gramos=10, monto=2000,
            fecha_entrega=self.n.hoy())
        self.assertTrue(uno["ok"], uno)
        dos = self.n.crear_pedido(
            persona_id=persona, gramos=20, monto=3000,
            fecha_entrega=self.n.hoy())
        self.assertTrue(dos["ok"], dos)
        self.assertEqual(self.n.pedidos_pendientes_clp(), 5000)
        self.assertEqual(self.n.pedidos_pendientes(), 2)
        self.assertEqual(self.n.resumen_menu()["pedidos_hoy"], 2)

        confirmado = self.n.confirmar_pedido(uno["venta_id"], "fiado")
        self.assertTrue(confirmado["ok"], confirmado)
        self.assertEqual(self.n.pedidos_pendientes_clp(), 3000)
        self.assertEqual(self.n.por_cobrar_pedidos_clp(), 2000)

        datos = self.n.billetera_resumen("empresa")
        empresa = datos["empresa"]
        self.assertEqual(len(empresa["serie_negocio"]), 6)
        self.assertEqual(empresa["serie_negocio"][-1]["monto"], 7000)
        self.assertEqual(empresa["gastos_categoria"][0]["categoria"], "packaging")
        self.assertEqual(empresa["pedidos_pendientes"], 1)
        self.assertEqual(empresa["pedidos_pendientes_clp"], 3000)
        self.assertEqual(empresa["pedidos_hoy"], 1)
        self.assertEqual(empresa["por_cobrar_pedidos_clp"], 2000)
        self.assertEqual(empresa["clientes_con_deuda"], 1)
        self.assertIn("dias_stock", empresa)
        self.assertIn("alerta_stock", empresa)


if __name__ == "__main__":
    unittest.main()
