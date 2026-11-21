"""Pruebas de la API: autenticación, lectura y contrato."""
import os
import sqlite3
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from api.auth import hash_clave
from api.main import app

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


class Salud(Base):
    def test_salud_sin_sesion(self):
        r = self.cliente.get("/api/v1/salud")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["estado"], "ok")

    def test_openapi(self):
        r = self.cliente.get("/api/openapi.json")
        self.assertEqual(r.status_code, 200)
        self.assertIn("/api/v1/panel", r.text)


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


class Escritura(Base):
    def setUp(self):
        super().setUp()
        self.entrar()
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

    def test_venta_sin_clave(self):
        r = self.post("/ventas", {"gramos": 100, "monto_clp": 2000})
        self.assertEqual(r.status_code, 400)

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

    def test_cliente_patch(self):
        p = self.post("/clientes", {"alias": "Sofi"}, "cs")
        pid = p.json()["persona"]["id"]
        r = self.cliente.patch(f"/api/v1/clientes/{pid}",
                               json={"origen": "amigo", "contacto": "@sofi"},
                               headers={"Idempotency-Key": "cp"})
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["persona"]["origen"], "amigo")
        self.assertEqual(r.json()["persona"]["contacto"], "@sofi")


if __name__ == "__main__":
    unittest.main()