"""Pruebas de la API: autenticación, lectura y contrato."""
import os
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from api.auth import hash_clave
from api.main import app
from nucleo import Nucleo

RAIZ = Path(__file__).resolve().parent.parent
CLAVE = "clave-de-prueba"


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        ruta = Path(self.tmp.name) / "negocio.db"
        con = sqlite3.connect(ruta)
        con.execute("PRAGMA foreign_keys = ON")
        con.executescript((RAIZ / "esquema.sql").read_text(encoding="utf-8"))
        con.executescript((RAIZ / "datos_iniciales.sql").read_text(encoding="utf-8"))
        con.commit()
        con.close()

        self.previos = {k: os.environ.get(k) for k in (
            "VERTICE_DATOS", "VERTICE_CLAVE_HASH",
            "VERTICE_SESION_SECRET", "VERTICE_COOKIE_SECURE")}
        os.environ["VERTICE_DATOS"] = self.tmp.name
        os.environ["VERTICE_CLAVE_HASH"] = hash_clave(CLAVE, n=2 ** 12)
        os.environ["VERTICE_SESION_SECRET"] = "secreto-de-prueba"
        os.environ["VERTICE_COOKIE_SECURE"] = "0"
        self.cliente = TestClient(app)

    def tearDown(self):
        self.cliente.close()
        self.tmp.cleanup()
        for k, v in self.previos.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v

    def entrar(self):
        r = self.cliente.post("/api/v1/sesion", json={"clave": CLAVE})
        self.assertEqual(r.status_code, 200, r.text)
        return r

    def cerrar_apertura_cero(self):
        r = self.cliente.post(
            "/api/v1/apertura",
            json={"bolsillo_clp": 0, "ahorro_clp": 0,
                  "stock_gramos": 0, "stock_costo_clp": 0,
                  "cerrar": True},
            headers={"Idempotency-Key": "apertura-cero"})
        self.assertEqual(r.status_code, 200, r.text)
        return r

    def _sql(self, sentencia):
        con = sqlite3.connect(Path(self.tmp.name) / "negocio.db")
        con.executescript(sentencia)
        con.commit()
        con.close()


class Salud(Base):
    def _db(self):
        return Path(self.tmp.name) / "negocio.db"

    def _sql(self, sentencia):
        con = sqlite3.connect(self._db())
        con.executescript(sentencia)
        con.commit()
        con.close()

    def test_salud_sin_sesion(self):
        r = self.cliente.get("/api/v1/salud")
        self.assertEqual(r.status_code, 200)
        datos = r.json()
        self.assertEqual(datos["estado"], "ok")
        self.assertEqual(datos["base"], "ok")
        self.assertEqual(datos["esquema"], "ok")
        self.assertIn(datos["pwa"], ("ok", "falta"))

    def test_salud_sin_base(self):
        self._db().unlink()
        r = self.cliente.get("/api/v1/salud")
        self.assertEqual(r.status_code, 503)
        self.assertNotIn(str(self.tmp.name), r.text)
        self.assertNotIn("negocio.db", r.text)

    def test_salud_sin_tabla(self):
        self._sql("DROP TABLE ventas;")
        r = self.cliente.get("/api/v1/salud")
        self.assertEqual(r.status_code, 503)
        self.assertNotIn("ventas", r.text)
        self.assertNotIn("no such", r.text)

    def test_salud_sin_vista(self):
        self._sql("DROP VIEW v_cuadre;")
        r = self.cliente.get("/api/v1/salud")
        self.assertEqual(r.status_code, 503)
        self.assertNotIn("v_cuadre", r.text)

    def test_salud_config_invalida(self):
        self._sql("DELETE FROM config WHERE clave = 'zona_horaria';")
        r = self.cliente.get("/api/v1/salud")
        self.assertEqual(r.status_code, 503)
        self.assertNotIn("zona_horaria", r.text)

    def test_salud_pwa_falta(self):
        with patch("api.main._WEB", Path(self.tmp.name)):
            r = self.cliente.get("/api/v1/salud")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["pwa"], "falta")

    def test_openapi(self):
        r = self.cliente.get("/api/openapi.json")
        self.assertEqual(r.status_code, 200)
        self.assertIn("/api/v1/panel", r.text)

    def test_cabeceras_de_seguridad(self):
        r = self.cliente.get("/api/v1/salud")
        self.assertEqual(r.headers.get("cache-control"), "no-store")
        self.assertEqual(r.headers.get("x-content-type-options"), "nosniff")
        self.assertEqual(r.headers.get("x-frame-options"), "DENY")
        self.assertEqual(r.headers.get("referrer-policy"), "no-referrer")


class Sesion(Base):
    def test_sin_sesion_no_lee(self):
        r = self.cliente.get("/api/v1/panel")
        self.assertEqual(r.status_code, 401)

    def test_clave_incorrecta(self):
        r = self.cliente.post("/api/v1/sesion", json={"clave": "mala"})
        self.assertEqual(r.status_code, 401)
        self.assertEqual(self.cliente.get("/api/v1/panel").status_code, 401)

    def test_login_y_lectura(self):
        self.entrar()
        r = self.cliente.get("/api/v1/panel")
        self.assertEqual(r.status_code, 200, r.text)
        datos = r.json()
        self.assertIn("saldos", datos)
        self.assertEqual(set(datos["saldos"]), {"empresa", "bolsillo", "ahorro"})

    def test_logout(self):
        self.entrar()
        self.assertEqual(self.cliente.delete("/api/v1/sesion").status_code, 200)
        self.assertEqual(self.cliente.get("/api/v1/panel").status_code, 401)


class Lectura(Base):
    def setUp(self):
        super().setUp()
        self.entrar()

    def test_cuentas(self):
        r = self.cliente.get("/api/v1/cuentas")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(r.json()["cuentas"]), 3)

    def test_cuadre(self):
        r = self.cliente.get("/api/v1/cuadre")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["diferencia"], 0)

    def test_movimientos_y_404(self):
        r = self.cliente.get("/api/v1/movimientos")
        self.assertEqual(r.status_code, 200)
        self.assertIn("items", r.json())
        r = self.cliente.get("/api/v1/movimientos/venta/9999")
        self.assertEqual(r.status_code, 404)

    def test_clientes_y_deudas(self):
        self.assertEqual(self.cliente.get("/api/v1/clientes").status_code, 200)
        self.assertEqual(self.cliente.get("/api/v1/deudas").status_code, 200)

    def test_resumen_y_stock(self):
        self.assertEqual(self.cliente.get("/api/v1/resumen").status_code, 200)
        self.assertEqual(self.cliente.get("/api/v1/stock").status_code, 200)

    def test_cliente_detalle_con_historial(self):
        r = self.cliente.post(
            "/api/v1/clientes", json={"alias": "Ficha"},
            headers={"Idempotency-Key": "cliente-ficha"})
        self.assertEqual(r.status_code, 201, r.text)
        persona_id = r.json()["persona"]["id"]
        detalle = self.cliente.get(
            f"/api/v1/clientes/{persona_id}").json()
        self.assertIn("historial", detalle)
        self.assertEqual(detalle["historial"], [])
        self.assertEqual(detalle["resumen"]["compras"], 0)


class Billeteras(Base):
    def setUp(self):
        super().setUp()
        self.entrar()
        self.cerrar_apertura_cero()
        r = self.cliente.post(
            "/api/v1/compras", json={"gramos": 1000, "monto_clp": 8000},
            headers={"Idempotency-Key": "compra-w"})
        self.assertEqual(r.status_code, 201, r.text)
        r = self.cliente.post(
            "/api/v1/ventas",
            json={"gramos": 300, "monto_clp": 6000,
                  "forma_pago": "efectivo"},
            headers={"Idempotency-Key": "venta-w"})
        self.assertEqual(r.status_code, 201, r.text)

    def test_resumen_empresa(self):
        r = self.cliente.get("/api/v1/cuentas/empresa/resumen")
        self.assertEqual(r.status_code, 200, r.text)
        d = r.json()
        self.assertEqual(d["cuenta"], "empresa")
        self.assertEqual(d["nombre"], "Negocio")
        self.assertEqual(len(d["serie"]), 6)
        self.assertEqual(d["serie"][-1]["periodo"], d["mes"]["periodo"])
        self.assertEqual(d["mes"]["neto_clp"], -2000)
        self.assertEqual(d["empresa"]["stock_gramos"], 700)
        self.assertEqual(d["empresa"]["stock_venta_clp"], 700 * 2000)
        self.assertEqual(len(d["empresa"]["serie_negocio"]), 6)
        self.assertEqual(d["empresa"]["serie_negocio"][-1]["monto"], 6000)
        self.assertIn("gastos_categoria", d["empresa"])
        self.assertIn("pedidos_pendientes", d["empresa"])
        self.assertIn("pedidos_pendientes_clp", d["empresa"])
        self.assertIn("por_cobrar_pedidos_clp", d["empresa"])
        self.assertIn("clientes_con_deuda", d["empresa"])
        self.assertTrue(any(m["tipo"] == "pago" for m in d["movimientos"]))
        self.assertTrue(any(m["tipo"] == "compra" for m in d["movimientos"]))

    def test_resumen_bolsillo_no_trae_empresa(self):
        r = self.cliente.get("/api/v1/cuentas/bolsillo/resumen")
        self.assertEqual(r.status_code, 200, r.text)
        d = r.json()
        self.assertEqual(d["cuenta"], "bolsillo")
        self.assertNotIn("empresa", d)
        self.assertEqual(len(d["serie"]), 6)

    def test_cuenta_desconocida_es_404(self):
        r = self.cliente.get("/api/v1/cuentas/otra/resumen")
        self.assertEqual(r.status_code, 404, r.text)


class Escritura(Base):
    def setUp(self):
        super().setUp()
        self.entrar()
        self.cerrar_apertura_cero()
        r = self.post("/compras", {"gramos": 1000, "monto_clp": 8000},
                      "compra-1")
        self.assertEqual(r.status_code, 201, r.text)

    def post(self, ruta, cuerpo, clave=None):
        headers = {"Idempotency-Key": clave} if clave else {}
        return self.cliente.post(f"/api/v1{ruta}", json=cuerpo, headers=headers)

    def test_venta_idempotente(self):
        cuerpo = {"gramos": 300, "monto_clp": 6000, "forma_pago": "efectivo"}
        a = self.post("/ventas", cuerpo, "venta-1")
        b = self.post("/ventas", cuerpo, "venta-1")
        self.assertEqual(a.status_code, 201, a.text)
        self.assertEqual(b.status_code, 201, b.text)
        self.assertEqual(a.json()["venta_id"], b.json()["venta_id"])
        panel = self.cliente.get("/api/v1/panel").json()
        self.assertEqual(panel["ventas_hoy"]["ventas"], 1)

    def test_venta_devuelve_stock_despues(self):
        antes = self.cliente.get("/api/v1/stock").json()["stock"]["gramos"]
        r = self.post("/ventas", {"gramos": 100, "monto_clp": 2000},
                      "stock-1")
        self.assertEqual(r.status_code, 201, r.text)
        self.assertEqual(r.json()["stock_despues_gramos"], antes - 100)
        despues = self.cliente.get("/api/v1/stock").json()["stock"]["gramos"]
        self.assertEqual(despues, antes - 100)

    def test_venta_sin_clave(self):
        r = self.post("/ventas", {"gramos": 100, "monto_clp": 2000})
        self.assertEqual(r.status_code, 400)

    def test_venta_de_cero_es_422(self):
        r = self.post("/ventas", {"gramos": 100, "monto_clp": 0}, "cero")
        self.assertEqual(r.status_code, 422, r.text)
        self.assertEqual(r.json()["detail"]["codigo"], "validacion")

    def test_venta_anulada_saldo_cero(self):
        r = self.post("/ventas", {"gramos": 10, "monto_clp": 200}, "va")
        vid = r.json()["venta_id"]
        self.post(f"/movimientos/venta/{vid}/anular",
                  {"motivo": "error"}, "aa")
        v = self.cliente.get(f"/api/v1/ventas/{vid}").json()
        self.assertEqual(v["estado"], "anulada")
        self.assertEqual(v["saldo"], 0)

    def test_gasto_personal(self):
        r = self.post("/personal/gastos",
                      {"categoria": "comida", "monto_clp": 1000}, "gp")
        self.assertEqual(r.status_code, 201, r.text)
        p = self.cliente.get("/api/v1/personal").json()
        self.assertEqual(p["gastos"], 1000)
        self.assertEqual(p["bolsillo_saldo_clp"], -1000)

    def test_ingreso_personal(self):
        r = self.post("/personal/ingresos",
                      {"tipo": "trabajo", "monto_clp": 5000}, "pi")
        self.assertEqual(r.status_code, 201, r.text)
        p = self.cliente.get("/api/v1/personal").json()
        self.assertEqual(p["ingresos"], 5000)
        self.assertEqual(p["bolsillo_saldo_clp"], 5000)

    def test_misma_clave_otro_cuerpo(self):
        self.post("/ventas", {"gramos": 100, "monto_clp": 2000}, "k")
        r = self.post("/ventas", {"gramos": 200, "monto_clp": 4000}, "k")
        self.assertEqual(r.status_code, 409)

    def test_transferencia(self):
        self.post("/ventas", {"gramos": 500, "monto_clp": 10000}, "v")
        r = self.post("/transferencias", {
            "desde": "empresa", "hacia": "bolsillo",
            "motivo": "retiro_ganancia", "monto_clp": 1000}, "t")
        self.assertEqual(r.status_code, 201, r.text)
        cuentas = self.cliente.get("/api/v1/cuentas").json()["cuentas"]
        bolsillo = next(c for c in cuentas if c["codigo"] == "bolsillo")
        self.assertEqual(bolsillo["saldo_clp"], 1000)

    def test_anular_venta_con_motivo(self):
        r = self.post("/ventas", {"gramos": 300, "monto_clp": 6000}, "v")
        vid = r.json()["venta_id"]
        a = self.post(f"/movimientos/venta/{vid}/anular",
                      {"motivo": "error de tipeo"}, "a")
        self.assertEqual(a.status_code, 200, a.text)
        v = self.cliente.get(f"/api/v1/ventas/{vid}").json()
        self.assertEqual(v["estado"], "anulada")
        self.assertEqual(v["motivo_anulacion"], "error de tipeo")

    def test_anular_sin_motivo_es_422(self):
        r = self.post("/ventas", {"gramos": 300, "monto_clp": 6000}, "v")
        vid = r.json()["venta_id"]
        a = self.post(f"/movimientos/venta/{vid}/anular", {}, "a")
        self.assertEqual(a.status_code, 422)

    def test_pedido_y_confirmacion(self):
        p = self.post("/clientes", {"alias": "Cami"}, "c")
        self.assertEqual(p.status_code, 201, p.text)
        pid = p.json()["persona"]["id"]
        r = self.post("/pedidos", {
            "persona_id": pid, "gramos": 100, "monto_clp": 2000,
            "fecha_entrega": "2026-12-05"}, "p")
        self.assertEqual(r.status_code, 201, r.text)
        venta_id = r.json()["venta_id"]
        e = self.cliente.patch(f"/api/v1/pedidos/{venta_id}",
                               json={"gramos": 200},
                               headers={"Idempotency-Key": "e"})
        self.assertEqual(e.status_code, 200, e.text)
        c = self.post(f"/pedidos/{venta_id}/confirmar",
                      {"forma_pago": "efectivo", "fecha": "2026-12-05"}, "c2")
        self.assertEqual(c.status_code, 200, c.text)
        v = self.cliente.get(f"/api/v1/ventas/{venta_id}").json()
        self.assertEqual(v["estado"], "confirmada")
        self.assertEqual(v["numero_mes"], 1)

    def test_gasto_y_anulacion(self):
        g = self.post("/gastos", {"categoria": "transporte",
                                  "monto_clp": 1000}, "g")
        self.assertEqual(g.status_code, 201, g.text)
        gid = g.json()["id"]
        a = self.post(f"/movimientos/gasto/{gid}/anular",
                      {"motivo": "no era"}, "ga")
        self.assertEqual(a.status_code, 200, a.text)

    def test_ajuste_y_anulacion(self):
        a = self.post("/ajustes", {
            "tipo": "faltante", "gramos": 10, "motivo": "prueba"}, "aj")
        self.assertEqual(a.status_code, 201, a.text)
        ajuste_id = a.json()["id"]
        detalle = self.cliente.get(f"/api/v1/movimientos/ajuste/{ajuste_id}")
        self.assertEqual(detalle.status_code, 200, detalle.text)
        self.assertEqual(detalle.json()["motivo"], "prueba")

        anulada = self.post(
            f"/movimientos/ajuste/{ajuste_id}/anular",
            {"motivo": "no era"}, "aj-a")
        self.assertEqual(anulada.status_code, 200, anulada.text)
        detalle = self.cliente.get(f"/api/v1/movimientos/ajuste/{ajuste_id}")
        self.assertIsNotNone(detalle.json()["anulada_en"])

    def test_proveedores(self):
        r = self.cliente.get("/api/v1/proveedores")
        self.assertEqual(r.status_code, 200, r.text)
        self.assertIn("proveedores", r.json())

    def test_lista_de_pedidos(self):
        p = self.post("/clientes", {"alias": "Cami"}, "pc")
        pid = p.json()["persona"]["id"]
        r = self.post("/pedidos", {
            "persona_id": pid, "gramos": 100, "monto_clp": 2000,
            "fecha_entrega": "2026-12-05"}, "pp")
        self.assertEqual(r.status_code, 201, r.text)
        lista = self.cliente.get("/api/v1/pedidos")
        self.assertEqual(lista.status_code, 200, lista.text)
        self.assertEqual(lista.json()["total"], 1)
        self.assertEqual(lista.json()["items"][0]["alias"], "Cami")

    def test_anular_pago_devuelve_la_deuda(self):
        p = self.post("/clientes", {"alias": "Cami"}, "cpa")
        pid = p.json()["persona"]["id"]
        v = self.post("/ventas", {
            "gramos": 100, "monto_clp": 2000,
            "persona_id": pid, "forma_pago": "fiado"}, "vfpa")
        vid = v.json()["venta_id"]
        pago = self.post(f"/ventas/{vid}/pagos", {
            "monto_clp": 500, "medio": "efectivo"}, "pago-pa")
        self.assertEqual(pago.status_code, 201, pago.text)
        pago_id = pago.json()["pago_id"]

        pagos = self.cliente.get(f"/api/v1/ventas/{vid}/pagos")
        self.assertEqual(pagos.status_code, 200, pagos.text)
        self.assertEqual(pagos.json()["items"][0]["id"], pago_id)

        self.assertEqual(
            self.cliente.get("/api/v1/deudas").json()["total_deuda_clp"],
            1500)

        a = self.post(f"/movimientos/pago/{pago_id}/anular",
                      {"motivo": "error de cobro"}, "anular-pa")
        self.assertEqual(a.status_code, 200, a.text)
        self.assertEqual(
            self.cliente.get("/api/v1/deudas").json()["total_deuda_clp"],
            2000)

    def test_cobrar_venta_fiada(self):
        p = self.post("/clientes", {"alias": "Cami"}, "cl")
        pid = p.json()["persona"]["id"]
        v = self.post("/ventas", {
            "gramos": 100, "monto_clp": 2000,
            "persona_id": pid, "forma_pago": "fiado"}, "vf")
        vid = v.json()["venta_id"]

        deudas = self.cliente.get("/api/v1/deudas").json()
        self.assertEqual(deudas["items"][0]["saldo"], 2000)

        pago = self.post(f"/ventas/{vid}/pagos", {
            "monto_clp": 500, "medio": "efectivo"}, "pago-vf")
        self.assertEqual(pago.status_code, 201, pago.text)

        deudas = self.cliente.get("/api/v1/deudas").json()
        self.assertEqual(deudas["items"][0]["saldo"], 1500)
        self.assertEqual(deudas["total_deuda_clp"], 1500)

    def test_cliente_patch(self):
        p = self.post("/clientes", {"alias": "Sofi"}, "cs")
        pid = p.json()["persona"]["id"]
        r = self.cliente.patch(f"/api/v1/clientes/{pid}",
                               json={"origen": "amigo", "contacto": "@sofi"},
                               headers={"Idempotency-Key": "cp"})
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["persona"]["origen"], "amigo")
        self.assertEqual(r.json()["persona"]["contacto"], "@sofi")


class Topes(Base):
    def test_numero_absurdo_da_422_y_no_500(self):
        self.entrar()
        for ruta, cuerpo in (
                ("/api/v1/compras", {"gramos": 10**30, "monto_clp": 1000}),
                ("/api/v1/gastos", {"categoria": "otro", "monto_clp": 10**30}),
        ):
            r = self.cliente.post(ruta, json=cuerpo,
                                 headers={"Idempotency-Key": ruta})
            self.assertEqual(r.status_code, 422, ruta)


class Errores(Base):
    def setUp(self):
        super().setUp()
        self.entrar()
        self.cerrar_apertura_cero()

    def post(self, ruta, cuerpo, clave=None):
        headers = {"Idempotency-Key": clave} if clave else {}
        return self.cliente.post(f"/api/v1{ruta}", json=cuerpo, headers=headers)

    def test_validacion_del_nucleo_es_422(self):
        r = self.post("/ventas", {"gramos": 0, "monto_clp": 1000}, "e1")
        self.assertEqual(r.status_code, 422, r.text)
        self.assertEqual(r.json()["detail"]["codigo"], "validacion")

    def test_persona_inexistente_es_404(self):
        r = self.post("/ventas", {
            "gramos": 100, "monto_clp": 2000, "persona_id": 99999,
            "forma_pago": "fiado"}, "e2")
        self.assertEqual(r.status_code, 404, r.text)
        self.assertEqual(r.json()["detail"]["codigo"], "no_encontrado")

    def test_estado_anulado_es_409(self):
        v = self.post("/ventas", {"gramos": 100, "monto_clp": 2000}, "e3")
        vid = v.json()["venta_id"]
        self.assertEqual(self.post(f"/movimientos/venta/{vid}/anular",
                                   {"motivo": "prueba"}, "e4").status_code, 200)
        r = self.post(f"/movimientos/venta/{vid}/anular",
                      {"motivo": "otra vez"}, "e5")
        self.assertEqual(r.status_code, 409, r.text)
        self.assertEqual(r.json()["detail"]["codigo"], "estado")

    def test_saldo_insuficiente_es_409(self):
        r = self.post("/transferencias", {
            "desde": "empresa", "hacia": "bolsillo",
            "motivo": "retiro_ganancia", "monto_clp": 1000}, "e6")
        self.assertEqual(r.status_code, 409, r.text)
        self.assertEqual(r.json()["detail"]["codigo"], "saldo")

    def test_compra_sin_caja_devuelve_advertencia(self):
        r = self.post("/compras", {"gramos": 1000, "monto_clp": 8000}, "w1")
        self.assertEqual(r.status_code, 201, r.text)
        self.assertEqual(r.json()["advertencias"][0]["cuenta"], "empresa")
        self.assertLess(r.json()["advertencias"][0]["saldo_clp"], 0)

    def test_falta_clave_es_400_con_codigo(self):
        r = self.post("/ventas", {"gramos": 100, "monto_clp": 2000})
        self.assertEqual(r.status_code, 400, r.text)
        self.assertEqual(r.json()["detail"]["codigo"], "idempotencia")

    def test_clave_repetida_otro_cuerpo_es_409(self):
        self.post("/ventas", {"gramos": 100, "monto_clp": 2000}, "e7")
        r = self.post("/ventas", {"gramos": 200, "monto_clp": 4000}, "e7")
        self.assertEqual(r.status_code, 409, r.text)
        self.assertEqual(r.json()["detail"]["codigo"], "idempotencia")

    def test_pydantic_es_422(self):
        r = self.post("/ventas", {"gramos": "muchos", "monto_clp": 2000},
                      "e8")
        self.assertEqual(r.status_code, 422, r.text)
        self.assertIsInstance(r.json()["detail"], list)

    def test_error_de_sqlite_no_filtra_detalle(self):
        self._sql("DROP TABLE operaciones_idempotentes;")
        r = self.post("/ventas", {"gramos": 100, "monto_clp": 2000}, "e9")
        self.assertEqual(r.status_code, 503, r.text)
        self.assertEqual(r.json()["detail"]["codigo"], "base")
        self.assertNotIn("no such table", r.text)
        self.assertNotIn("operaciones_idempotentes", r.text)

    def test_si_falla_idempotencia_no_queda_venta(self):
        with patch.object(
            Nucleo, "idempotencia_guardar",
            side_effect=sqlite3.OperationalError("disco lleno"),
        ):
            r = self.post("/ventas", {"gramos": 100, "monto_clp": 2000},
                          "e10")
        self.assertEqual(r.status_code, 503, r.text)

        con = sqlite3.connect(Path(self.tmp.name) / "negocio.db")
        ventas = con.execute("SELECT COUNT(*) FROM ventas").fetchone()[0]
        claves = con.execute(
            "SELECT COUNT(*) FROM operaciones_idempotentes "
            "WHERE clave = 'e10'").fetchone()[0]
        con.close()
        self.assertEqual(ventas, 0)
        self.assertEqual(claves, 0)

    def test_clave_vencida_no_bloquea(self):
        self._sql(
            "INSERT INTO operaciones_idempotentes "
            "(clave, endpoint, huella, estado_http, respuesta_json, "
            "creada_en, expira_en) VALUES "
            "('vencida', 'POST /ventas', 'huella', 201, '{}', "
            "'2020-01-01T00:00:00', '2020-01-02T00:00:00');")
        r = self.post("/ventas", {"gramos": 100, "monto_clp": 2000},
                      "vencida")
        self.assertEqual(r.status_code, 201, r.text)


class AperturaApi(Base):
    def setUp(self):
        super().setUp()
        self.entrar()

    def post(self, ruta, cuerpo, clave):
        return self.cliente.post(
            f"/api/v1{ruta}", json=cuerpo,
            headers={"Idempotency-Key": clave})

    def cerrar_apertura(self):
        return self.post("/apertura", {
            "bolsillo_clp": 50000,
            "ahorro_clp": 33000,
            "stock_gramos": 2000,
            "stock_costo_clp": 18000,
            "cerrar": True,
        }, "apertura-1")

    def test_apertura_inicial_pendiente(self):
        r = self.cliente.get("/api/v1/apertura")
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["estado"], "pendiente")
        self.assertFalse(r.json()["puede_cerrar"])
        self.assertFalse(r.json()["puede_vender"])

    def test_venta_bloqueada_hasta_cargar_stock_y_costo(self):
        r = self.post("/ventas", {"gramos": 100, "monto_clp": 2000}, "v1")
        self.assertEqual(r.status_code, 409, r.text)
        self.assertEqual(r.json()["detail"]["codigo"], "estado")

        c = self.post("/apertura", {
            "bolsillo_clp": 0, "ahorro_clp": 0,
            "stock_gramos": 0, "stock_costo_clp": 0,
            "cerrar": True,
        }, "apertura-cero")
        self.assertEqual(c.status_code, 200, c.text)

        r = self.post("/ventas", {"gramos": 100, "monto_clp": 2000}, "v2")
        self.assertEqual(r.status_code, 201, r.text)

    def test_par_de_stock_incompleto_es_422(self):
        r = self.post("/apertura", {"stock_gramos": 100}, "par-1")
        self.assertEqual(r.status_code, 422, r.text)
        self.assertEqual(r.json()["detail"]["codigo"], "validacion")

    def test_guardar_parcial_y_cerrar(self):
        p = self.post("/apertura", {"bolsillo_clp": 10000,
                                    "cerrar": False}, "apertura-p")
        self.assertEqual(p.status_code, 200, p.text)
        self.assertEqual(p.json()["estado"], "pendiente")
        c = self.cerrar_apertura()
        self.assertEqual(c.status_code, 200, c.text)
        self.assertEqual(c.json()["estado"], "confirmada")
        self.assertFalse(c.json()["faltantes"])

    def test_no_se_edita_una_apertura_cerrada(self):
        self.assertEqual(self.cerrar_apertura().status_code, 200)
        r = self.post("/apertura", {"bolsillo_clp": 1}, "apertura-2")
        self.assertEqual(r.status_code, 409, r.text)
        self.assertEqual(r.json()["detail"]["codigo"], "estado")

    def test_reabrir_exige_frase_y_clave(self):
        self.assertEqual(self.cerrar_apertura().status_code, 200)
        mala_frase = self.post("/apertura/reabrir", {
            "frase": "abrir", "clave": CLAVE}, "reabrir-1")
        self.assertEqual(mala_frase.status_code, 422, mala_frase.text)

        mala_clave = self.post("/apertura/reabrir", {
            "frase": "REABRIR CONTABILIDAD", "clave": "mala"},
            "reabrir-2")
        self.assertEqual(mala_clave.status_code, 401, mala_clave.text)

        ok = self.post("/apertura/reabrir", {
            "frase": "REABRIR CONTABILIDAD", "clave": CLAVE},
            "reabrir-3")
        self.assertEqual(ok.status_code, 200, ok.text)
        self.assertEqual(ok.json()["estado"], "pendiente")


class GastosApi(Base):
    def setUp(self):
        super().setUp()
        self.entrar()
        self.cerrar_apertura_cero()

    def test_gasto_con_categoria_detalle(self):
        r = self.cliente.post(
            "/api/v1/gastos",
            json={"categoria": "otro", "categoria_detalle": "Pesas",
                  "monto_clp": 1000},
            headers={"Idempotency-Key": "gasto-pesas"})
        self.assertEqual(r.status_code, 201, r.text)
        detalle = self.cliente.get(
            f"/api/v1/movimientos/gasto/{r.json()['id']}").json()
        self.assertEqual(detalle["categoria_detalle"], "Pesas")
        self.assertEqual(detalle["categoria"], "otro")

    def test_gasto_personal_con_categoria_detalle(self):
        r = self.cliente.post(
            "/api/v1/personal/gastos",
            json={"categoria": "otro", "categoria_detalle": "Once",
                  "monto_clp": 1000},
            headers={"Idempotency-Key": "personal-once"})
        self.assertEqual(r.status_code, 201, r.text)
        detalle = self.cliente.get(
            f"/api/v1/movimientos/gasto_personal/{r.json()['id']}").json()
        self.assertEqual(detalle["categoria_detalle"], "Once")


class ConfiguracionApi(Base):
    def setUp(self):
        super().setUp()
        self.entrar()
        self.cerrar_apertura_cero()

    def test_lee_config_y_panel(self):
        r = self.cliente.get("/api/v1/config")
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["precio_referencia_gramo"], 2000)
        self.assertEqual(r.json()["stock_minimo_g"], 0)

        panel = self.cliente.get("/api/v1/panel").json()
        self.assertEqual(panel["precio_referencia_gramo"], 2000)
        self.assertEqual(panel["stock_minimo_g"], 0)
        self.assertIn("alerta_stock", panel)
        self.assertIn("consumo_propio_mes", panel)
        self.assertIn("dias_stock", panel)
        self.assertIn("pedidos_pendientes_clp", panel)
        self.assertIn("por_cobrar_pedidos_clp", panel)

    def test_patch_config_e_idempotencia(self):
        cuerpo = {"precio_referencia_gramo": 2500, "stock_minimo_g": 100}
        headers = {"Idempotency-Key": "config-1"}
        r = self.cliente.patch("/api/v1/config", json=cuerpo, headers=headers)
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["config"]["precio_referencia_gramo"], 2500)

        repetido = self.cliente.patch(
            "/api/v1/config", json=cuerpo, headers=headers)
        self.assertEqual(repetido.status_code, 200, repetido.text)

        leido = self.cliente.get("/api/v1/config").json()
        self.assertEqual(leido["precio_referencia_gramo"], 2500)
        self.assertEqual(leido["stock_minimo_g"], 100)

    def test_patch_config_validacion(self):
        sin_cambios = self.cliente.patch(
            "/api/v1/config", json={},
            headers={"Idempotency-Key": "config-vacio"})
        self.assertEqual(sin_cambios.status_code, 422, sin_cambios.text)

        sin_clave = self.cliente.patch(
            "/api/v1/config", json={"precio_referencia_gramo": 2100})
        self.assertEqual(sin_clave.status_code, 400, sin_clave.text)

        fuera_de_rango = self.cliente.patch(
            "/api/v1/config", json={"precio_referencia_gramo": 0},
            headers={"Idempotency-Key": "config-malo"})
        self.assertEqual(fuera_de_rango.status_code, 422, fuera_de_rango.text)


class HistorialVentas(Base):
    def test_historial_no_lo_captura_venta_por_id(self):
        """La ruta literal debe ganarle a /ventas/{venta_id}."""
        self.entrar()
        r = self.cliente.get("/api/v1/ventas/historial?periodo=mes")
        self.assertEqual(r.status_code, 200, r.text)
        self.assertIn("items", r.json())


if __name__ == "__main__":
    unittest.main()