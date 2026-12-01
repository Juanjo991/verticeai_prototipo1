"""Pruebas de la sesión completa: como si se apretaran los botones de Telegram."""
import sqlite3
import tempfile
import unittest
from pathlib import Path

from bot.sesion import Sesion
from nucleo import Nucleo
from reportes import mes_largo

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
        self.n.registrar_compra(gramos=1000, monto=8000)
        self.s = Sesion(self.n)

    def tearDown(self):
        self.n.cerrar()
        self.tmp.cleanup()

    def boton(self, cb):
        r = self.s.callback(cb)
        self.assertIn("texto", r)
        return r

    def texto(self, t):
        r = self.s.texto(t)
        self.assertIn("texto", r)
        return r

    def persona(self, alias="Cami"):
        return self.n.crear_persona(alias)["persona"]["id"]


class Inicio(Base):
    def test_menu_principal(self):
        r = self.s.inicio()
        self.assertIn("Hola Nico", r["texto"])
        callbacks = [cb for cb, _ in r["botones"]]
        self.assertIn("ir:anotar", callbacks)
        self.assertIn("ir:pedidos", callbacks)


class Ventas(Base):
    def test_venta_completa_por_la_sesion(self):
        self.boton("ir:anotar")
        self.boton("a:venta")
        self.texto("300")
        self.boton("venta:usar")
        self.boton("venta:anonimo")
        self.boton("venta:pago:efectivo")
        r = self.boton("venta:guardar")
        self.assertIn("Listo. Venta", r["texto"])
        self.assertIsNone(self.s.estado)
        self.assertEqual(self.n.ventas_hoy()["ventas"], 1)
        self.assertEqual(self.n.stock()["gramos"], 700)

    def test_anular_desde_el_resultado(self):
        self.boton("a:venta")
        self.texto("100")
        self.boton("venta:usar")
        self.boton("venta:anonimo")
        self.boton("venta:pago:efectivo")
        r = self.boton("venta:guardar")
        cb = [c for c, _ in r["botones"] if c.startswith("anular:venta:")][0]
        self.boton(cb)
        r = self.boton("anular:motivo:tipeo")
        self.assertIn("Anulado", r["texto"])
        self.assertEqual(self.n.stock()["gramos"], 1000)
        self.assertEqual(self.n.venta(1)["motivo_anulacion"], "error de tipeo")


class OtrosCaptura(Base):
    def test_gasto(self):
        self.boton("a:gasto")
        self.boton("gasto:cat:transporte")
        r = self.texto("1000")
        self.assertIn("Caja del negocio", r["texto"])
        r = self.boton("gasto:guardar")
        self.assertIn("Gastos del mes", r["texto"])
        self.assertEqual(self.n.ganancia()["gastos"], 1000)

    def test_ajuste(self):
        self.boton("a:ajuste")
        self.boton("ajuste:sale")
        self.boton("ajuste:motivo:regalé")
        self.texto("100")
        r = self.boton("ajuste:guardar")
        self.assertIn("Stock 900 g", r["texto"])
        self.assertEqual(self.n.stock()["gramos"], 900)

    def test_consumo(self):
        self.boton("a:consumo")
        self.boton("consumo:g:2")
        self.boton("consumo:guardar")
        self.assertEqual(self.n.consumo_personal()["gramos"], 2)

    def test_stock(self):
        self.boton("a:stock")
        self.texto("500")
        self.texto("4000")
        self.boton("stock:prov:saltar")
        self.boton("stock:guardar")
        self.assertEqual(self.n.stock()["gramos"], 1500)


class Pedidos(Base):
    def _crear(self):
        self.boton("a:pedido")
        self.texto("200")
        self.boton("pedido:usar")
        self.boton("pedido:nuevo")
        self.texto("Cami")
        self.boton("pedido:fecha:manana")
        self.boton("pedido:guardar")
        return self.n.pedidos()["items"][0]["id"]

    def test_lista_detalle_y_concretar(self):
        pedido_id = self._crear()
        r = self.boton("ir:pedidos")
        self.assertIn("Pedidos pendientes: 1", r["texto"])
        r = self.boton(f"pedidos:ver:{pedido_id}")
        self.assertIn("Cami", r["texto"])
        self.boton(f"pedidos:concretar:{pedido_id}")
        r = self.boton(f"pedidos:pago:efectivo:{pedido_id}")
        self.assertIn("Listo. Venta", r["texto"])
        self.assertEqual(self.n.pedidos()["total"], 0)
        self.assertEqual(self.n.stock()["gramos"], 800)

    def test_editar_gramos(self):
        pedido_id = self._crear()
        self.boton(f"pedidos:editar:gramos:{pedido_id}")
        self.texto("300")
        v = self.n.venta(pedido_id)
        self.assertEqual(v["gramos"], 300)

    def test_anular_pedido(self):
        pedido_id = self._crear()
        r = self.boton(f"pedidos:ver:{pedido_id}")
        cb = [c for c, _ in r["botones"] if c.startswith("anular:venta:")][0]
        self.boton(cb)
        self.boton("anular:motivo:devolucion")
        self.assertEqual(self.n.pedidos()["total"], 0)

    def test_sin_fecha_borra_la_fecha(self):
        pedido_id = self._crear()
        self.boton(f"pedidos:editar:fecha:{pedido_id}")
        r = self.boton(f"pedidos:fecha:sin:{pedido_id}")
        self.assertIn("Actualizado", r["texto"])
        self.assertIsNone(self.n.venta(pedido_id)["fecha_entrega"])


class Cobrar(Base):
    def test_cobro_total(self):
        pid = self.persona()
        r = self.n.registrar_venta(persona_id=pid, gramos=200, monto=4000,
                                   forma_pago="fiado")
        vid = r["venta_id"]
        self.boton("ir:cobrar")
        self.boton(f"cobrar:ver:{vid}")
        self.boton(f"cobrar:pagar:{vid}")
        self.boton("cobrar:todo")
        self.boton("cobrar:medio:efectivo")
        self.boton("cobrar:guardar")
        self.assertEqual(self.n.deudas_total(), 0)


class PersonalYNegocio(Base):
    def test_gasto_personal(self):
        self.boton("ir:personal")
        self.boton("personal:gasto")
        self.boton("personal:cat:comida")
        self.texto("3000")
        self.boton("personal:guardar")
        self.assertEqual(self.n.resumen_personal()["gastos"], 3000)

    def test_retiro_y_anulacion(self):
        self.n.registrar_venta(gramos=500, monto=10000, fecha=self.n.hoy())
        self.boton("ir:personal")
        self.boton("personal:retiro")
        self.texto("1000")
        r = self.boton("personal:guardar")
        self.assertIn("Retiraste", r["texto"])
        cb = [c for c, _ in r["botones"] if c.startswith("anular:transferencia:")][0]
        self.assertEqual(self.n.saldo_cuenta("bolsillo"), 1000)
        self.boton(cb)
        self.boton("anular:motivo:tipeo")
        self.assertEqual(self.n.saldo_cuenta("bolsillo"), 0)

    def test_ahorro(self):
        self.n.registrar_venta(gramos=500, monto=10000, fecha=self.n.hoy())
        self.boton("ir:personal")
        self.boton("personal:ahorro")
        self.texto("1000")
        r = self.boton("personal:guardar")
        self.assertIn("Ahorraste", r["texto"])
        self.assertEqual(self.n.saldo_cuenta("ahorro"), 1000)

    def test_pantallas_del_negocio(self):
        self.boton("ir:negocio")
        r = self.boton("negocio:mes")
        # El mes es el actual en la zona del negocio: no hardcodear el nombre.
        self.assertIn(mes_largo(self.n.hoy()[:7]).capitalize(), r["texto"])
        self.boton("negocio:detalle")
        r = self.boton("negocio:stock")
        self.assertIn("1.000 g", r["texto"])
        self.boton("negocio:plata")
        self.boton("negocio:clientes:1")
        self.boton("personal:resumen")


class AnularConMotivo(Base):
    """B3: el motivo lo elige el dueño, con botones o texto libre."""

    def _gasto_guardado(self):
        self.boton("a:gasto")
        self.boton("gasto:cat:transporte")
        self.texto("1000")
        r = self.boton("gasto:guardar")
        return [c for c, _ in r["botones"] if c.startswith("anular:gasto:")][0]

    def test_motivo_otro_escrito(self):
        cb = self._gasto_guardado()
        self.boton(cb)
        self.boton("anular:motivo:otro")
        r = self.texto("no era transporte, era packaging")
        self.assertIn("Anulado", r["texto"])
        self.assertEqual(self.n.movimiento("gasto", 1)["motivo_anulacion"],
                         "no era transporte, era packaging")
        self.assertEqual(self.n.ganancia()["gastos"], 0)

    def test_motivo_vacio_no_anula(self):
        cb = self._gasto_guardado()
        self.boton(cb)
        self.boton("anular:motivo:otro")
        r = self.texto("   ")
        self.assertIn("vacío", r["texto"])
        self.assertEqual(self.n.ganancia()["gastos"], 1000)

    def test_cancelar_no_anula(self):
        cb = self._gasto_guardado()
        self.boton(cb)
        self.boton("cancelar")
        self.assertEqual(self.n.ganancia()["gastos"], 1000)

    def test_anular_compra_desde_el_resultado(self):
        self.boton("a:stock")
        self.texto("500")
        self.texto("4000")
        self.boton("stock:prov:saltar")
        r = self.boton("stock:guardar")
        cb = [c for c, _ in r["botones"] if c.startswith("anular:compra:")][0]
        self.boton(cb)
        self.boton("anular:motivo:duplicada")
        self.assertEqual(self.n.stock()["gramos"], 1000)
        self.assertEqual(self.n.movimiento("compra", 2)["motivo_anulacion"], "duplicada")

    def test_anular_venta_anula_sus_pagos(self):
        self.boton("a:venta")
        self.texto("100")
        self.boton("venta:usar")
        self.boton("venta:anonimo")
        self.boton("venta:pago:efectivo")
        r = self.boton("venta:guardar")
        cb = [c for c, _ in r["botones"] if c.startswith("anular:venta:")][0]
        self.boton(cb)
        self.boton("anular:motivo:tipeo")
        self.assertEqual(self.n.caja()["entradas"], 0)


class Movimientos(Base):
    """A2: el historial permite anular lo de ayer, no solo lo de hace un minuto."""

    def test_lista_y_detalle(self):
        self.n.registrar_venta(gramos=100, monto=2000, fecha="2026-11-05")
        self.n.registrar_gasto("transporte", 1000, fecha="2026-11-06")
        self.boton("ir:negocio")
        r = self.boton("negocio:movimientos")
        self.assertIn("Últimos movimientos", r["texto"])
        cbs = [c for c, _ in r["botones"]]
        self.assertIn("mov:ver:venta:1", cbs)
        r = self.boton("mov:ver:gasto:1")
        self.assertIn("Gasto", r["texto"])
        self.assertIn("anular:gasto:1", [c for c, _ in r["botones"]])

    def test_anular_desde_el_historial(self):
        self.n.registrar_gasto("transporte", 1000, fecha="2026-11-06")
        self.boton("negocio:movimientos")
        self.boton("mov:ver:gasto:1")
        self.boton("anular:gasto:1")
        self.boton("anular:motivo:tipeo")
        self.assertEqual(self.n.ganancia()["gastos"], 0)

    def test_detalle_anulado_no_ofrece_anular(self):
        self.n.registrar_gasto("transporte", 1000, fecha="2026-11-06")
        self.n.anular_gasto(1, "ya estaba anulado")
        self.boton("negocio:movimientos")
        r = self.boton("mov:ver:gasto:1")
        self.assertIn("Anulado", r["texto"])
        self.assertIn("ya estaba anulado", r["texto"])
        self.assertNotIn("anular:gasto:1", [c for c, _ in r["botones"]])

    def test_paginacion(self):
        for i in range(8):
            self.n.registrar_gasto("otro", 100 + i, fecha="2026-11-06")
        r = self.boton("negocio:movimientos")
        self.assertIn("mov:pag:2", [c for c, _ in r["botones"]])
        r = self.boton("mov:pag:2")
        self.assertIn("Últimos movimientos: 9", r["texto"])


class Paginacion(Base):
    def test_clientes_pagina_2(self):
        for i in range(8):
            self.persona(f"Cliente {i}")
        r = self.boton("negocio:clientes:1")
        self.assertIn("negocio:clientes:pag:2", [c for c, _ in r["botones"]])
        r = self.boton("negocio:clientes:pag:2")
        self.assertIn("Clientes: 8", r["texto"])


if __name__ == "__main__":
    unittest.main()
