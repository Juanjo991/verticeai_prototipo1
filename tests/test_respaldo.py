"""Pruebas de respaldos: copia local, rotación, credenciales y rutas."""
import json
import os
import sqlite3
import tempfile
import time
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from api.auth import hash_clave
from api.main import app
from servicios import google_drive, respaldo

RAIZ = Path(__file__).resolve().parent.parent
CLAVE = "clave-de-prueba"


def _crear_db(ruta: Path) -> None:
    con = sqlite3.connect(ruta)
    con.execute("PRAGMA foreign_keys = ON")
    con.executescript((RAIZ / "esquema.sql").read_text(encoding="utf-8"))
    con.executescript((RAIZ / "datos_iniciales.sql").read_text(encoding="utf-8"))
    con.commit()
    con.close()


class RespaldoLocal(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.base = Path(self.tmp.name)
        self.db = self.base / "negocio.db"
        self.destino = self.base / "respaldos"
        _crear_db(self.db)

    def tearDown(self):
        self.tmp.cleanup()

    def test_copia_consistente_y_verificada(self):
        resultado = respaldo.crear_respaldo(self.db, self.destino)
        self.assertTrue(resultado["ok"], resultado)
        self.assertEqual(resultado["integridad"], "ok")
        self.assertTrue(resultado["nombre"].startswith("negocio-"))
        copia = Path(resultado["ruta"])
        self.assertTrue(copia.is_file())
        self.assertEqual(copia.stat().st_mode & 0o777, 0o600)

        con = sqlite3.connect(copia)
        try:
            cuentas = con.execute("SELECT COUNT(*) FROM cuentas").fetchone()[0]
        finally:
            con.close()
        con = sqlite3.connect(self.db)
        try:
            originales = con.execute("SELECT COUNT(*) FROM cuentas").fetchone()[0]
        finally:
            con.close()
        self.assertEqual(cuentas, originales)

    def test_base_inexistente_no_rompe(self):
        resultado = respaldo.crear_respaldo(self.base / "no-existe.db", self.destino)
        self.assertFalse(resultado["ok"])
        self.assertIn("No existe", resultado["error"])

    def test_podar_conserva_los_nuevos_y_el_minimo(self):
        ahora = datetime.now(timezone.utc)
        viejos = []
        for i in range(12):
            momento = ahora - timedelta(days=30, seconds=i)
            nombre = f"negocio-{momento:%Y-%m-%d_%H%M%S}.db"
            ruta = self.destino / nombre
            self.destino.mkdir(parents=True, exist_ok=True)
            ruta.write_bytes(b"x")
            sello = (ahora - timedelta(days=30) + timedelta(seconds=i)).timestamp()
            os.utime(ruta, (sello, sello))
            viejos.append(ruta)
        reciente = self.destino / f"negocio-{ahora:%Y-%m-%d_%H%M%S}.db"
        reciente.write_bytes(b"x")
        os.utime(reciente, (ahora.timestamp(), ahora.timestamp()))

        resultado = respaldo.podar(self.destino, dias=7, conservar=8,
                                   ahora=ahora.timestamp())

        self.assertEqual(len(resultado["borrados"]), 5)
        self.assertEqual(len(respaldo.listar(self.destino)), 8)
        self.assertIn(reciente.name, [a["nombre"] for a in respaldo.listar(self.destino)])

    def test_podar_no_toca_archivos_ajenos(self):
        self.destino.mkdir(parents=True, exist_ok=True)
        ajeno = self.destino / "negocio.db.antes-migracion-3"
        ajeno.write_bytes(b"x")
        os.utime(ajeno, (time.time() - 999 * 86400,) * 2)
        respaldo.podar(self.destino, dias=1, conservar=1)
        self.assertTrue(ajeno.is_file())

    def test_listar_y_validar_nombre(self):
        resultado = respaldo.crear_respaldo(self.db, self.destino)
        items = respaldo.listar(self.destino)
        self.assertEqual(len(items), 1)
        ruta = respaldo.validar_nombre(items[0]["nombre"], self.destino)
        self.assertEqual(ruta.name, resultado["nombre"])
        with self.assertRaises(ValueError):
            respaldo.validar_nombre("../negocio.db", self.destino)
        with self.assertRaises(ValueError):
            respaldo.validar_nombre("otro.db", self.destino)


class Credenciales(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.anterior = os.environ.get("VERTICE_GOOGLE_CRED")
        os.environ["VERTICE_GOOGLE_CRED"] = str(
            Path(self.tmp.name) / "google.json")

    def tearDown(self):
        if self.anterior is None:
            os.environ.pop("VERTICE_GOOGLE_CRED", None)
        else:
            os.environ["VERTICE_GOOGLE_CRED"] = self.anterior
        self.tmp.cleanup()

    def test_guardar_leer_y_borrar(self):
        google_drive.guardar_cliente("id-123", "secreto-abc")
        ruta = Path(os.environ["VERTICE_GOOGLE_CRED"])
        self.assertEqual(ruta.stat().st_mode & 0o777, 0o600)

        datos = google_drive.leer()
        self.assertEqual(datos["client_id"], "id-123")
        self.assertEqual(datos["client_secret"], "secreto-abc")

        estado = google_drive.estado()
        self.assertTrue(estado["cliente_configurado"])
        self.assertFalse(estado["conectado"])
        self.assertNotIn("client_secret", estado)

        self.assertTrue(google_drive.borrar())
        self.assertEqual(google_drive.leer(), {})

    def test_cambiar_cliente_descarta_token_previo(self):
        google_drive.guardar_cliente("id-1", "secreto-1")
        datos = google_drive.leer()
        datos.update({"refresh_token": "token-viejo"})
        google_drive._guardar(datos)

        google_drive.guardar_cliente("id-2", "secreto-2")
        datos = google_drive.leer()
        self.assertEqual(datos["client_id"], "id-2")
        self.assertNotIn("refresh_token", datos)


class FlujoGoogle(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.anterior = os.environ.get("VERTICE_GOOGLE_CRED")
        os.environ["VERTICE_GOOGLE_CRED"] = str(
            Path(self.tmp.name) / "google.json")
        google_drive._pendientes.clear()
        google_drive.guardar_cliente("id-cliente", "secreto-cliente")

    def tearDown(self):
        google_drive._pendientes.clear()
        if self.anterior is None:
            os.environ.pop("VERTICE_GOOGLE_CRED", None)
        else:
            os.environ["VERTICE_GOOGLE_CRED"] = self.anterior
        self.tmp.cleanup()

    def test_iniciar_dispositivo(self):
        def falso(metodo, url, **kwargs):
            self.assertEqual(url, google_drive.DISPOSITIVO_URL)
            return {
                "device_code": "dc-1",
                "user_code": "ABCD-EFGH",
                "verification_url": "https://www.google.com/device",
                "expires_in": 600,
                "interval": 5,
            }

        with patch.object(google_drive, "_pedir", falso):
            inicio = google_drive.iniciar_dispositivo()

        self.assertEqual(inicio["codigo"], "ABCD-EFGH")
        self.assertEqual(inicio["intervalo"], 5)
        self.assertIn(inicio["id"], google_drive._pendientes)

    def test_iniciar_sin_cliente(self):
        google_drive.borrar()
        with self.assertRaises(google_drive.ErrorGoogle) as ctx:
            google_drive.iniciar_dispositivo()
        self.assertEqual(ctx.exception.codigo, "sin_cliente")

    def test_pendiente_luego_conectado(self):
        llamadas = {"token": 0}

        def falso(metodo, url, **kwargs):
            if url == google_drive.DISPOSITIVO_URL:
                return {
                    "device_code": "dc-1", "user_code": "ABCD",
                    "verification_url": "https://google.com/device",
                    "expires_in": 600, "interval": 5,
                }
            if url == google_drive.TOKEN_URL:
                llamadas["token"] += 1
                if llamadas["token"] == 1:
                    raise google_drive.ErrorGoogle(
                        "pending", codigo="authorization_pending")
                return {
                    "access_token": "access-1",
                    "refresh_token": "refresh-1",
                    "expires_in": 3600,
                }
            if url == google_drive.INFO_URL:
                return {"email": "dueno@example.com"}
            raise AssertionError(url)

        with patch.object(google_drive, "_pedir", falso):
            inicio = google_drive.iniciar_dispositivo()
            self.assertEqual(
                google_drive.verificar_dispositivo(inicio["id"]),
                {"estado": "pendiente"})
            final = google_drive.verificar_dispositivo(inicio["id"])

        self.assertEqual(final, {"estado": "conectado",
                                 "cuenta": "dueno@example.com"})
        datos = google_drive.leer()
        self.assertEqual(datos["refresh_token"], "refresh-1")
        self.assertEqual(datos["cuenta"], "dueno@example.com")
        self.assertNotIn(inicio["id"], google_drive._pendientes)

    def test_sin_refresh_token_avisa(self):
        def falso(metodo, url, **kwargs):
            if url == google_drive.DISPOSITIVO_URL:
                return {
                    "device_code": "dc-1", "user_code": "ABCD",
                    "verification_url": "https://google.com/device",
                    "expires_in": 600, "interval": 5,
                }
            return {"access_token": "a", "expires_in": 3600}

        with patch.object(google_drive, "_pedir", falso):
            inicio = google_drive.iniciar_dispositivo()
            with self.assertRaises(google_drive.ErrorGoogle) as ctx:
                google_drive.verificar_dispositivo(inicio["id"])
        self.assertEqual(ctx.exception.codigo, "sin_refresh")

    def test_codigo_rechazado(self):
        def falso(metodo, url, **kwargs):
            if url == google_drive.DISPOSITIVO_URL:
                return {
                    "device_code": "dc-1", "user_code": "ABCD",
                    "verification_url": "https://google.com/device",
                    "expires_in": 600, "interval": 5,
                }
            raise google_drive.ErrorGoogle("denied", codigo="access_denied")

        with patch.object(google_drive, "_pedir", falso):
            inicio = google_drive.iniciar_dispositivo()
            resultado = google_drive.verificar_dispositivo(inicio["id"])
        self.assertEqual(resultado["estado"], "rechazado")

    def test_subir_usa_multipart_y_guarda_fecha(self):
        datos = google_drive.leer()
        datos.update({"refresh_token": "refresh-1", "access_token": "access-1",
                      "access_expira": time.time() + 3600})
        google_drive._guardar(datos)

        archivo = Path(self.tmp.name) / "negocio-2026-12-01_060000.db"
        archivo.write_bytes(b"contenido-de-prueba")
        capturado = {}

        def falso(metodo, url, **kwargs):
            capturado.update(kwargs)
            self.assertIn("uploadType=multipart", url)
            return {"id": "file-1", "name": archivo.name,
                    "size": len(b"contenido-de-prueba"),
                    "webViewLink": "https://drive.google.com/x"}

        with patch.object(google_drive, "_pedir", falso):
            resultado = google_drive.subir(archivo)

        self.assertEqual(resultado["id"], "file-1")
        self.assertIn(b"contenido-de-prueba", capturado["content"])
        self.assertIn(b'"name": "negocio-2026-12-01_060000.db"',
                      capturado["content"])
        self.assertTrue(capturado["headers"]["Content-Type"].startswith(
            "multipart/related; boundary="))
        self.assertTrue(
            google_drive.leer()["ultima_subida"])


class ApiRespaldo(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.base = Path(self.tmp.name)
        self.db = self.base / "negocio.db"
        _crear_db(self.db)

        self.previos = {k: os.environ.get(k) for k in (
            "VERTICE_DATOS", "VERTICE_CLAVE_HASH", "VERTICE_SESION_SECRET",
            "VERTICE_COOKIE_SECURE", "VERTICE_RESPALDOS",
            "VERTICE_GOOGLE_CRED")}
        os.environ["VERTICE_DATOS"] = str(self.base)
        os.environ["VERTICE_CLAVE_HASH"] = hash_clave(CLAVE, n=2 ** 12)
        os.environ["VERTICE_SESION_SECRET"] = "secreto-de-prueba"
        os.environ["VERTICE_COOKIE_SECURE"] = "0"
        os.environ["VERTICE_RESPALDOS"] = str(self.base / "respaldos")
        os.environ["VERTICE_GOOGLE_CRED"] = str(self.base / "google.json")
        google_drive._pendientes.clear()
        self.cliente = TestClient(app)
        r = self.cliente.post("/api/v1/sesion", json={"clave": CLAVE})
        self.assertEqual(r.status_code, 200, r.text)

    def tearDown(self):
        self.cliente.close()
        google_drive._pendientes.clear()
        self.tmp.cleanup()
        for k, v in self.previos.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v

    def test_estado_inicial(self):
        r = self.cliente.get("/api/v1/respaldo")
        self.assertEqual(r.status_code, 200, r.text)
        datos = r.json()
        self.assertFalse(datos["google"]["cliente_configurado"])
        self.assertFalse(datos["google"]["conectado"])
        self.assertEqual(datos["local"]["disponibles"], 0)

    def test_sin_sesion_no_se_puede(self):
        anonimo = TestClient(app)
        try:
            self.assertEqual(anonimo.get("/api/v1/respaldo").status_code, 401)
        finally:
            anonimo.close()

    def test_guardar_credenciales_no_devuelve_secreto(self):
        r = self.cliente.put(
            "/api/v1/respaldo/google/credenciales",
            json={"client_id": "id-123", "client_secret": "secreto-abc"})
        self.assertEqual(r.status_code, 200, r.text)
        self.assertNotIn("secreto-abc", r.text)

        estado = self.cliente.get("/api/v1/respaldo").json()["google"]
        self.assertTrue(estado["cliente_configurado"])
        self.assertTrue(estado["hay_secreto"])
        self.assertEqual(estado["cliente_id"], "id-123")
        self.assertNotIn("client_secret", estado)

    def test_credenciales_vacias_son_422(self):
        r = self.cliente.put(
            "/api/v1/respaldo/google/credenciales",
            json={"client_id": "", "client_secret": ""})
        self.assertEqual(r.status_code, 422)

    def test_iniciar_sin_credenciales_es_409(self):
        r = self.cliente.post("/api/v1/respaldo/google/iniciar")
        self.assertEqual(r.status_code, 409, r.text)
        self.assertEqual(r.json()["detail"]["codigo"], "sin_cliente")

    def test_respaldar_ahora_sin_google(self):
        r = self.cliente.post("/api/v1/respaldo/ahora")
        self.assertEqual(r.status_code, 200, r.text)
        datos = r.json()
        self.assertTrue(datos["respaldo"]["ok"])
        self.assertIsNone(datos["subida"])
        self.assertTrue(Path(datos["respaldo"]["ruta"]).is_file())

        lista = self.cliente.get("/api/v1/respaldo/lista").json()["respaldos"]
        self.assertEqual(len(lista), 1)

        descarga = self.cliente.get(
            f"/api/v1/respaldo/descargar/{lista[0]['nombre']}")
        self.assertEqual(descarga.status_code, 200)
        self.assertEqual(descarga.content, Path(lista[0]["ruta"]).read_bytes())

    def test_descarga_nombre_invalido_es_404(self):
        self.assertEqual(
            self.cliente.get("/api/v1/respaldo/descargar/malo.db").status_code,
            404)

    def test_desconectar_borra_credenciales(self):
        self.cliente.put(
            "/api/v1/respaldo/google/credenciales",
            json={"client_id": "id-123", "client_secret": "secreto-abc"})
        r = self.cliente.delete("/api/v1/respaldo/google")
        self.assertEqual(r.status_code, 200, r.text)
        self.assertFalse(Path(os.environ["VERTICE_GOOGLE_CRED"]).is_file())
        self.assertFalse(
            self.cliente.get("/api/v1/respaldo").json()["google"][
                "cliente_configurado"])

    def test_flujo_iniciar_y_verificar_con_google_simulado(self):
        self.cliente.put(
            "/api/v1/respaldo/google/credenciales",
            json={"client_id": "id-123", "client_secret": "secreto-abc"})

        def falso(metodo, url, **kwargs):
            if url == google_drive.DISPOSITIVO_URL:
                return {"device_code": "dc", "user_code": "WXYZ",
                        "verification_url": "https://google.com/device",
                        "expires_in": 600, "interval": 5}
            if url == google_drive.TOKEN_URL:
                return {"access_token": "a", "refresh_token": "r",
                        "expires_in": 3600}
            if url == google_drive.INFO_URL:
                return {"email": "dueno@example.com"}
            raise AssertionError(url)

        with patch.object(google_drive, "_pedir", falso):
            inicio = self.cliente.post("/api/v1/respaldo/google/iniciar")
            self.assertEqual(inicio.status_code, 200, inicio.text)
            identificador = inicio.json()["id"]
            fin = self.cliente.post(
                "/api/v1/respaldo/google/verificar", json={"id": identificador})

        self.assertEqual(fin.status_code, 200, fin.text)
        self.assertEqual(fin.json()["estado"], "conectado")
        self.assertEqual(
            self.cliente.get("/api/v1/respaldo").json()["google"]["cuenta"],
            "dueno@example.com")


if __name__ == "__main__":
    unittest.main()
