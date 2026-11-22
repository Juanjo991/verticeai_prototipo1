"""Prueba de integración con Uvicorn real: lecturas y escrituras concurrentes.

`TestClient` ejecuta todo en un solo hilo y no reproduce el threadpool de
FastAPI. Esta prueba levanta un servidor de verdad, abre una base temporal y
manda peticiones simultáneas para verificar que la conexión SQLite no falla
por haber sido creada en otro hilo.
"""
import concurrent.futures
import os
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

import httpx

from api.auth import hash_clave
from nucleo import Nucleo

RAIZ = Path(__file__).resolve().parent.parent
CLAVE = "clave-concurrencia"


def _puerto_libre():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class Concurrencia(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.datos = Path(self.tmp.name)
        self.ruta_db = self.datos / "negocio.db"
        con = sqlite3.connect(self.ruta_db)
        con.execute("PRAGMA foreign_keys = ON")
        con.executescript((RAIZ / "esquema.sql").read_text(encoding="utf-8"))
        con.executescript((RAIZ / "datos_iniciales.sql").read_text(encoding="utf-8"))
        con.commit()
        con.close()

        n = Nucleo(self.ruta_db)
        self.assertTrue(n.guardar_apertura(
            bolsillo_clp=0, ahorro_clp=0, stock_gramos=0,
            stock_costo_clp=0, cerrar=True)["ok"])
        n.cerrar()

        self.puerto = _puerto_libre()
        self.base = f"http://127.0.0.1:{self.puerto}"
        entorno = {
            **os.environ,
            "VERTICE_DATOS": str(self.datos),
            "VERTICE_CLAVE_HASH": hash_clave(CLAVE, n=2 ** 12),
            "VERTICE_SESION_SECRET": "secreto-concurrencia",
            "VERTICE_COOKIE_SECURE": "0",
            "PYTHONUNBUFFERED": "1",
        }
        self.proceso = subprocess.Popen(
            [sys.executable, "-m", "uvicorn", "api.main:app",
             "--host", "127.0.0.1", "--port", str(self.puerto),
             "--log-level", "warning"],
            cwd=str(RAIZ), env=entorno,
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
        )
        self._esperar_servidor()

        with httpx.Client(base_url=self.base, timeout=10) as cliente:
            r = cliente.post("/api/v1/sesion", json={"clave": CLAVE})
            self.assertEqual(r.status_code, 200, r.text)
            self.cookies = dict(cliente.cookies)

    def tearDown(self):
        if self.proceso.poll() is None:
            self.proceso.terminate()
            try:
                self.proceso.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.proceso.kill()
                self.proceso.wait(timeout=5)
        if self.proceso.stdout:
            self.proceso.stdout.close()
        self.tmp.cleanup()

    def _esperar_servidor(self):
        limite = time.time() + 15
        while time.time() < limite:
            if self.proceso.poll() is not None:
                salida = self.proceso.stdout.read() if self.proceso.stdout else ""
                self.fail(f"Uvicorn terminó antes de arrancar:\n{salida}")
            try:
                r = httpx.get(f"{self.base}/api/v1/salud", timeout=0.5)
                if r.status_code == 200:
                    return
            except httpx.HTTPError:
                pass
            time.sleep(0.1)
        self.fail("Uvicorn no respondió en 15 segundos")

    def _cliente(self):
        return httpx.Client(base_url=self.base, cookies=self.cookies,
                            timeout=15)

    def _venta(self, clave, gramos):
        with self._cliente() as cliente:
            r = cliente.post(
                "/api/v1/ventas",
                headers={"Idempotency-Key": clave},
                json={"gramos": gramos, "monto_clp": 1000,
                      "forma_pago": "efectivo"},
            )
            return r.status_code, r.json()

    def test_misma_clave_concurrente_crea_una_venta(self):
        def enviar(_):
            return self._venta("misma-clave", 10)

        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            resultados = list(pool.map(enviar, range(8)))

        self.assertTrue(all(c == 201 for c, _ in resultados), resultados)
        ids = {datos["venta_id"] for _, datos in resultados}
        self.assertEqual(len(ids), 1, ids)

        con = sqlite3.connect(self.ruta_db)
        total = con.execute("SELECT COUNT(*) FROM ventas").fetchone()[0]
        con.close()
        self.assertEqual(total, 1)

    def test_ventas_concurrentes_numeros_unicos(self):
        def enviar(i):
            return self._venta(f"venta-{i}", 10 + i)

        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            resultados = list(pool.map(enviar, range(10)))

        self.assertTrue(all(c == 201 for c, _ in resultados), resultados)
        numeros = sorted(datos["numero_mes"] for _, datos in resultados)
        self.assertEqual(numeros, list(range(1, 11)), numeros)

        con = sqlite3.connect(self.ruta_db)
        total = con.execute("SELECT COUNT(*) FROM ventas").fetchone()[0]
        con.close()
        self.assertEqual(total, 10)

    def test_lecturas_y_escrituras_concurrentes(self):
        def leer(_):
            with self._cliente() as cliente:
                r = cliente.get("/api/v1/panel")
                return r.status_code, r.text[:300]

        def escribir(i):
            with self._cliente() as cliente:
                r = cliente.post(
                    "/api/v1/gastos",
                    headers={"Idempotency-Key": f"concurrencia-{i}"},
                    json={"categoria": "otro", "monto_clp": 100,
                          "nota": "prueba de concurrencia"},
                )
                return r.status_code, r.text[:300]

        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            lecturas = list(pool.map(leer, range(20)))
            escrituras = list(pool.map(escribir, range(12)))

        malas_lecturas = [r for r in lecturas if r[0] != 200]
        malas_escrituras = [r for r in escrituras if r[0] != 201]
        self.assertFalse(malas_lecturas, malas_lecturas[:3])
        self.assertFalse(malas_escrituras, malas_escrituras[:3])

        con = sqlite3.connect(self.ruta_db)
        total = con.execute(
            "SELECT COUNT(*) FROM gastos WHERE monto_clp = 100"
        ).fetchone()[0]
        con.close()
        self.assertEqual(total, 12, "se esperaban 12 gastos de la prueba")


if __name__ == "__main__":
    unittest.main()
