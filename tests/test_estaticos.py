"""Pruebas de la entrega de la PWA y de las rutas de API desconocidas."""
import tempfile
import unittest
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from api.estaticos import montar_spa, resolver_estatico

RAIZ = Path(__file__).resolve().parent.parent


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.base = Path(self.tmp.name)
        (self.base / "index.html").write_text(
            "<!doctype html><title>PWA</title>", encoding="utf-8")
        (self.base / "assets").mkdir()
        (self.base / "assets" / "app.js").write_text(
            "console.log('ok')", encoding="utf-8")
        (self.base / "icono.svg").write_text("<svg/>", encoding="utf-8")
        (self.base / "nota.txt").write_text("hola", encoding="utf-8")
        # Archivos que existen dentro de dist pero no deben servirse.
        (self.base / ".env").write_text("SECRETO=no", encoding="utf-8")
        (self.base / "negocio.db").write_text("db", encoding="utf-8")

        self.app = FastAPI()
        self.montado = montar_spa(self.app, self.base)
        self.cliente = TestClient(self.app)

    def tearDown(self):
        self.cliente.close()
        self.tmp.cleanup()


class Montaje(Base):
    def test_monta_cuando_existe_index(self):
        self.assertTrue(self.montado)

    def test_sin_index_no_monta(self):
        with tempfile.TemporaryDirectory() as otro:
            app = FastAPI()
            self.assertFalse(montar_spa(app, otro))
            with TestClient(app) as cliente:
                self.assertEqual(cliente.get("/").status_code, 404)


class RutasLegitimas(Base):
    def test_sirve_index_y_rutas_spa(self):
        for ruta in ("/", "/vender", "/clientes/42"):
            with self.subTest(ruta=ruta):
                r = self.cliente.get(ruta)
                self.assertEqual(r.status_code, 200, r.text)
                self.assertIn("PWA", r.text)

    def test_sirve_assets_y_archivos_permitidos(self):
        for ruta in ("/assets/app.js", "/icono.svg", "/nota.txt"):
            with self.subTest(ruta=ruta):
                self.assertEqual(self.cliente.get(ruta).status_code, 200)


class RutasPeligrosas(Base):
    def test_ruta_absoluta_no_sale_de_dist(self):
        r = self.cliente.get("http://testserver//etc/passwd")
        self.assertEqual(r.status_code, 404, r.text)

    def test_dotfile_no_se_sirve(self):
        self.assertEqual(self.cliente.get("/.env").status_code, 404)

    def test_extension_no_permitida_no_se_sirve(self):
        self.assertEqual(self.cliente.get("/negocio.db").status_code, 404)

    def test_asset_inexistente_no_cae_en_la_spa(self):
        r = self.cliente.get("/assets/no-existe.js")
        self.assertEqual(r.status_code, 404)
        self.assertIn("application/json", r.headers.get("content-type", ""))

    def test_resolver_rechaza_absoluta_y_puntos(self):
        for ruta in ("/etc/passwd", "../../etc/passwd", ".env",
                     "negocio.db", "assets/no-existe.js"):
            with self.subTest(ruta=ruta):
                with self.assertRaises(HTTPException):
                    resolver_estatico(self.base, ruta)

    def test_resolver_permite_index_y_spa(self):
        self.assertEqual(resolver_estatico(self.base, "index.html"),
                         self.base.resolve() / "index.html")
        self.assertEqual(resolver_estatico(self.base, "vender"),
                         self.base.resolve() / "index.html")


class ApiDesconocida(Base):
    def test_ruta_api_desconocida_es_404_json(self):
        for ruta in ("/api", "/api/v1/no-existe", "/API/v1/no-existe"):
            with self.subTest(ruta=ruta):
                r = self.cliente.get(ruta)
                self.assertEqual(r.status_code, 404, r.text)
                self.assertIn("application/json",
                              r.headers.get("content-type", ""))


@unittest.skipUnless((RAIZ / "web" / "dist" / "index.html").is_file(),
                     "falta web/dist: corre npm run build")
class AppReal(unittest.TestCase):
    """La app de verdad: la PWA sigue arriba y la API desconocida es 404."""

    def setUp(self):
        from api.main import app
        self.cliente = TestClient(app)

    def tearDown(self):
        self.cliente.close()

    def test_pwa_y_api(self):
        self.assertEqual(self.cliente.get("/").status_code, 200)
        self.assertEqual(self.cliente.get("/vender").status_code, 200)
        self.assertEqual(
            self.cliente.get("/api/v1/no-existe").status_code, 404)
        self.assertEqual(
            self.cliente.get("http://testserver//etc/passwd").status_code, 404)


if __name__ == "__main__":
    unittest.main()
