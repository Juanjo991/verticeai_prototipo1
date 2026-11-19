"""El núcleo: la única puerta a la base del negocio.

Todo lo que lee o escribe pasa por acá. El bot de Telegram y, más adelante, el
agente, son clientes de estas funciones: ninguno escribe SQL por su cuenta.

Convención:
  - Las operaciones devuelven {"ok": True, ...} o {"ok": False, "error": "..."}.
  - Las consultas devuelven diccionarios o listas de diccionarios.
"""
from __future__ import annotations

import os
import sqlite3
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

AQUI = Path(__file__).resolve().parent

ORIGENES = (None, "universidad", "amigo", "otro")
FORMAS_PAGO = ("efectivo", "transferencia", "fiado")
CATEGORIAS_GASTO = ("delivery", "packaging", "arriendo", "insumos",
                    "marketing", "inversion", "otro")
CATEGORIAS_PERSONAL = ("comida", "transporte", "ocio", "salud", "ropa", "otro")
TIPOS_INGRESO = ("trabajo", "regalo", "otro")
TIPOS_DISTRIBUCION = ("retiro", "ahorro")


class Nucleo:
    """Lee y escribe la base. Una sola instancia por proceso."""

    def __init__(self, ruta_db=None):
        if ruta_db is None:
            ruta_db = Path(os.environ.get("VERTICE_DATOS", AQUI)) / "negocio.db"
        self.ruta = Path(ruta_db)
        if not self.ruta.exists():
            raise FileNotFoundError(
                f"No existe la base {self.ruta}. Corre python3 crear_db.py primero."
            )
        self.c = sqlite3.connect(self.ruta, timeout=5)
        self.c.row_factory = sqlite3.Row
        self.c.execute("PRAGMA foreign_keys = ON")
        self.c.execute("PRAGMA busy_timeout = 5000")

    def cerrar(self):
        self.c.close()

    # ------------------------------------------------------------------
    # Ayudas internas
    # ------------------------------------------------------------------
    def _cfg(self, clave, defecto=None):
        fila = self.c.execute(
            "SELECT valor FROM config WHERE clave = ?", (clave,)
        ).fetchone()
        return fila["valor"] if fila else defecto

    def _persona_existe(self, persona_id):
        return self.c.execute(
            "SELECT 1 FROM personas WHERE id = ? AND eliminado_en IS NULL",
            (persona_id,),
        ).fetchone() is not None

    def _venta(self, venta_id):
        return self.c.execute(
            "SELECT * FROM ventas WHERE id = ?", (venta_id,)
        ).fetchone()

    @staticmethod
    def _error(texto):
        return {"ok": False, "error": texto}

    # ------------------------------------------------------------------
    # Tiempo y configuración
    # ------------------------------------------------------------------
    def hoy(self):
        """La fecha de hoy en la zona horaria del negocio, no la del servidor."""
        tz = self._cfg("zona_horaria", "America/Santiago")
        return datetime.now(ZoneInfo(tz)).date().isoformat()

    def alerta_stock(self):
        """Devuelve el aviso de stock bajo, o None si no aplica."""
        if self._cfg("alerta_stock", "1") != "1":
            return None
        minimo = int(self._cfg("stock_minimo_g", "0") or 0)
        if minimo <= 0:
            return None
        gramos = self.stock()["gramos"]
        return {"bajo": gramos <= minimo, "gramos": gramos, "minimo": minimo}

    # ------------------------------------------------------------------
    # Personas
    # ------------------------------------------------------------------
    def buscar_persona(self, texto):
        if not texto or not str(texto).strip():
            return []
        patron = f"%{str(texto).strip().lower()}%"
        filas = self.c.execute(
            "SELECT id, alias, origen, contacto FROM personas "
            "WHERE eliminado_en IS NULL "
            "  AND (lower(alias) LIKE ? OR lower(COALESCE(contacto, '')) LIKE ?) "
            "ORDER BY alias LIMIT 10",
            (patron, patron),
        ).fetchall()
        return [dict(f) for f in filas]

    def crear_persona(self, alias, origen=None, contacto=None):
        alias = (alias or "").strip()
        if not alias:
            return self._error("El alias no puede estar vacío")
        if origen not in ORIGENES:
            return self._error(f"Origen desconocido: {origen}")

        existente = self.c.execute(
            "SELECT id, alias, origen, contacto FROM personas "
            "WHERE lower(alias) = lower(?) AND eliminado_en IS NULL",
            (alias,),
        ).fetchone()
        if existente:
            return {"ok": True, "creada": False, "persona": dict(existente)}

        try:
            cur = self.c.execute(
                "INSERT INTO personas (alias, origen, contacto) VALUES (?,?,?)",
                (alias, origen, (contacto or "").strip() or None),
            )
            self.c.commit()
        except sqlite3.IntegrityError:
            # Otro proceso la creó entre la búsqueda y el insert.
            self.c.rollback()
            existente = self.c.execute(
                "SELECT id, alias, origen, contacto FROM personas "
                "WHERE lower(alias) = lower(?) AND eliminado_en IS NULL",
                (alias,),
            ).fetchone()
            if existente:
                return {"ok": True, "creada": False, "persona": dict(existente)}
            return self._error("No se pudo crear la persona")

        return {"ok": True, "creada": True,
                "persona": {"id": cur.lastrowid, "alias": alias,
                            "origen": origen, "contacto": contacto}}

    # ------------------------------------------------------------------
    # Ventas
    # ------------------------------------------------------------------
    def calcular_venta(self, gramos, monto=None):
        """Calcula una venta sin escribir nada.

        Es la misma cuenta que usa el guardado, para que la confirmación del
        bot y lo que se escribe no puedan diferir.
        """
        try:
            gramos = int(gramos)
        except (TypeError, ValueError):
            return self._error("Los gramos tienen que ser un número entero")
        if gramos <= 0:
            return self._error("Los gramos tienen que ser mayores que cero")

        if monto is None:
            referencia = int(self._cfg("precio_referencia_gramo", "0") or 0)
            monto = gramos * referencia
        try:
            monto = int(monto)
        except (TypeError, ValueError):
            return self._error("El monto tiene que ser un número entero")
        if monto < 0:
            return self._error("El monto no puede ser negativo")

        costo_gramo = self.costo_promedio()
        costo_total = gramos * costo_gramo
        return {
            "ok": True,
            "gramos": gramos,
            "monto_clp": monto,
            "costo_gramo_clp": costo_gramo,
            "costo_total_clp": costo_total,
            "margen_clp": monto - costo_total,
        }

    def registrar_venta(self, persona_id=None, gramos=None, monto=None,
                        fecha=None, forma_pago="efectivo",
                        estado="confirmada"):
        if estado not in ("borrador", "confirmada"):
            return self._error("Estado inválido para una venta nueva")
        if forma_pago is not None and forma_pago not in FORMAS_PAGO:
            return self._error(f"Forma de pago desconocida: {forma_pago}")
        if persona_id is not None and not self._persona_existe(persona_id):
            return self._error("No existe esa persona")

        calc = self.calcular_venta(gramos, monto)
        if not calc["ok"]:
            return calc

        fecha = fecha or self.hoy()
        try:
            cur = self.c.execute(
                "INSERT INTO ventas (persona_id, fecha, gramos, monto_clp, "
                "costo_total_clp, forma_pago, estado) VALUES (?,?,?,?,?,?,?)",
                (persona_id, fecha, calc["gramos"], calc["monto_clp"],
                 calc["costo_total_clp"],
                 forma_pago if estado == "confirmada" else None, estado),
            )
            venta_id = cur.lastrowid
            # Una venta confirmada que no es fiada ya tiene su pago.
            if estado == "confirmada" and forma_pago != "fiado" and calc["monto_clp"] > 0:
                self.c.execute(
                    "INSERT INTO pagos (venta_id, fecha, monto_clp, medio) "
                    "VALUES (?,?,?,?)",
                    (venta_id, fecha, calc["monto_clp"], forma_pago),
                )
            self.c.commit()
        except sqlite3.IntegrityError as ex:
            self.c.rollback()
            return self._error(str(ex))

        return {"ok": True, "venta_id": venta_id, **calc}

    def crear_pedido(self, persona_id=None, gramos=None, monto=None, fecha=None):
        return self.registrar_venta(persona_id=persona_id, gramos=gramos,
                                    monto=monto, fecha=fecha,
                                    estado="borrador")

    def editar_pedido(self, venta_id, gramos=None, monto=None,
                      persona_id=None, fecha=None):
        v = self._venta(venta_id)
        if not v:
            return self._error("No existe esa venta")
        if v["estado"] != "borrador":
            return self._error("Solo se edita un pedido en borrador")
        if persona_id is not None and not self._persona_existe(persona_id):
            return self._error("No existe esa persona")

        nuevos_gramos = v["gramos"] if gramos is None else gramos
        nuevo_monto = v["monto_clp"] if monto is None else monto
        calc = self.calcular_venta(nuevos_gramos, nuevo_monto)
        if not calc["ok"]:
            return calc

        try:
            self.c.execute(
                "UPDATE ventas SET persona_id = ?, fecha = ?, gramos = ?, "
                "monto_clp = ?, costo_total_clp = ?, actualizada_en = ? "
                "WHERE id = ?",
                (v["persona_id"] if persona_id is None else persona_id,
                 fecha or v["fecha"], calc["gramos"], calc["monto_clp"],
                 calc["costo_total_clp"], datetime.now().isoformat(timespec="seconds"),
                 venta_id),
            )
            self.c.commit()
        except sqlite3.IntegrityError as ex:
            self.c.rollback()
            return self._error(str(ex))

        return {"ok": True, "venta_id": venta_id, **calc}

    def confirmar_pedido(self, venta_id, forma_pago="efectivo"):
        v = self._venta(venta_id)
        if not v:
            return self._error("No existe esa venta")
        if v["estado"] != "borrador":
            return self._error("Solo se confirma un pedido en borrador")
        if forma_pago not in FORMAS_PAGO:
            return self._error(f"Forma de pago desconocida: {forma_pago}")

        # El costo se congela al confirmar, no al anotar el pedido.
        calc = self.calcular_venta(v["gramos"], v["monto_clp"])
        if not calc["ok"]:
            return calc

        try:
            self.c.execute(
                "UPDATE ventas SET estado = 'confirmada', costo_total_clp = ?, "
                "forma_pago = ?, actualizada_en = ? WHERE id = ?",
                (calc["costo_total_clp"], forma_pago,
                 datetime.now().isoformat(timespec="seconds"), venta_id),
            )
            if forma_pago != "fiado" and v["monto_clp"] > 0:
                self.c.execute(
                    "INSERT INTO pagos (venta_id, fecha, monto_clp, medio) "
                    "VALUES (?,?,?,?)",
                    (venta_id, self.hoy(), v["monto_clp"], forma_pago),
                )
            self.c.commit()
        except sqlite3.IntegrityError as ex:
            self.c.rollback()
            return self._error(str(ex))

        return {"ok": True, "venta_id": venta_id, **calc}

    def anular_venta(self, venta_id, motivo=None):
        v = self._venta(venta_id)
        if not v:
            return self._error("No existe esa venta")
        if v["estado"] == "anulada":
            return self._error("Esa venta ya está anulada")
        try:
            self.c.execute(
                "UPDATE ventas SET estado = 'anulada', motivo_anulacion = ?, "
                "actualizada_en = ? WHERE id = ?",
                (motivo, datetime.now().isoformat(timespec="seconds"), venta_id),
            )
            self.c.commit()
        except sqlite3.IntegrityError as ex:
            self.c.rollback()
            return self._error(str(ex))
        return {"ok": True, "venta_id": venta_id}

    # ------------------------------------------------------------------
    # Pagos
    # ------------------------------------------------------------------
    def registrar_pago(self, venta_id, monto, fecha=None, medio=None):
        v = self._venta(venta_id)
        if not v:
            return self._error("No existe esa venta")
        if v["estado"] != "confirmada":
            return self._error("Solo se abona a una venta confirmada")
        try:
            monto = int(monto)
        except (TypeError, ValueError):
            return self._error("El monto tiene que ser un número entero")
        if monto <= 0:
            return self._error("El pago tiene que ser mayor que cero")

        pagado = self.c.execute(
            "SELECT COALESCE(SUM(monto_clp), 0) FROM pagos WHERE venta_id = ?",
            (venta_id,),
        ).fetchone()[0]
        saldo = v["monto_clp"] - pagado
        if monto > saldo:
            return self._error(f"El pago supera el saldo (${saldo:,.0f})".replace(",", "."))

        try:
            self.c.execute(
                "INSERT INTO pagos (venta_id, fecha, monto_clp, medio) "
                "VALUES (?,?,?,?)",
                (venta_id, fecha or self.hoy(), monto,
                 medio or v["forma_pago"] or "efectivo"),
            )
            self.c.commit()
        except sqlite3.IntegrityError as ex:
            self.c.rollback()
            return self._error(str(ex))

        return {"ok": True, "venta_id": venta_id, "saldo": saldo - monto}

    def por_cobrar(self):
        filas = self.c.execute(
            "SELECT * FROM v_por_cobrar ORDER BY fecha"
        ).fetchall()
        return [dict(f) for f in filas]

    # ------------------------------------------------------------------
    # Compras, gastos, ingresos, ajustes, distribuciones
    # ------------------------------------------------------------------
    def registrar_compra(self, gramos, monto, fecha=None, proveedor=None, nota=None):
        try:
            gramos, monto = int(gramos), int(monto)
        except (TypeError, ValueError):
            return self._error("Gramos y monto tienen que ser números enteros")
        if gramos <= 0:
            return self._error("Los gramos tienen que ser mayores que cero")
        if monto <= 0:
            return self._error("El monto tiene que ser mayor que cero")
        cur = self.c.execute(
            "INSERT INTO compras (fecha, gramos, monto_clp, proveedor, nota) "
            "VALUES (?,?,?,?,?)",
            (fecha or self.hoy(), gramos, monto, proveedor, nota),
        )
        self.c.commit()
        return {"ok": True, "compra_id": cur.lastrowid}

    def registrar_gasto(self, categoria, monto, fecha=None, nota=None):
        if categoria not in CATEGORIAS_GASTO:
            return self._error(f"Categoría desconocida: {categoria}")
        return self._registrar_salida("gastos", categoria, monto, fecha, nota)

    def registrar_gasto_personal(self, categoria, monto, fecha=None, nota=None):
        if categoria not in CATEGORIAS_PERSONAL:
            return self._error(f"Categoría desconocida: {categoria}")
        return self._registrar_salida("gastos_personales", categoria, monto, fecha, nota)

    def _registrar_salida(self, tabla, categoria, monto, fecha, nota):
        try:
            monto = int(monto)
        except (TypeError, ValueError):
            return self._error("El monto tiene que ser un número entero")
        if monto <= 0:
            return self._error("El monto tiene que ser mayor que cero")
        cur = self.c.execute(
            f"INSERT INTO {tabla} (fecha, categoria, monto_clp, nota) "
            "VALUES (?,?,?,?)",
            (fecha or self.hoy(), categoria, monto, nota),
        )
        self.c.commit()
        return {"ok": True, "id": cur.lastrowid}

    def registrar_ingreso(self, tipo, monto, fecha=None, nota=None):
        if tipo not in TIPOS_INGRESO:
            return self._error(f"Tipo desconocido: {tipo}")
        try:
            monto = int(monto)
        except (TypeError, ValueError):
            return self._error("El monto tiene que ser un número entero")
        if monto <= 0:
            return self._error("El monto tiene que ser mayor que cero")
        cur = self.c.execute(
            "INSERT INTO ingresos (fecha, tipo, monto_clp, nota) VALUES (?,?,?,?)",
            (fecha or self.hoy(), tipo, monto, nota),
        )
        self.c.commit()
        return {"ok": True, "id": cur.lastrowid}

    def registrar_ajuste(self, tipo, gramos, motivo=None, fecha=None):
        if tipo not in ("faltante", "sobrante"):
            return self._error(f"Tipo de ajuste desconocido: {tipo}")
        try:
            gramos = int(gramos)
        except (TypeError, ValueError):
            return self._error("Los gramos tienen que ser un número entero")
        if gramos <= 0:
            return self._error("Los gramos tienen que ser mayores que cero")
        cur = self.c.execute(
            "INSERT INTO ajustes (fecha, tipo, gramos, motivo) VALUES (?,?,?,?)",
            (fecha or self.hoy(), tipo, gramos, motivo),
        )
        self.c.commit()
        return {"ok": True, "id": cur.lastrowid}

    def distribuir(self, tipo, monto, fecha=None, nota=None):
        if tipo not in TIPOS_DISTRIBUCION:
            return self._error(f"Tipo desconocido: {tipo}")
        try:
            monto = int(monto)
        except (TypeError, ValueError):
            return self._error("El monto tiene que ser un número entero")
        if monto <= 0:
            return self._error("El monto tiene que ser mayor que cero")
        cur = self.c.execute(
            "INSERT INTO distribuciones (fecha, tipo, monto_clp, nota) "
            "VALUES (?,?,?,?)",
            (fecha or self.hoy(), tipo, monto, nota),
        )
        self.c.commit()
        return {"ok": True, "id": cur.lastrowid}

    # ------------------------------------------------------------------
    # Consultas
    # ------------------------------------------------------------------
    def costo_promedio(self):
        return int(self.c.execute(
            "SELECT costo_gramo_clp FROM v_costo_promedio"
        ).fetchone()[0])

    def stock(self):
        gramos = int(self.c.execute("SELECT gramos FROM v_stock_actual").fetchone()[0])
        costo = self.costo_promedio()
        return {"gramos": gramos, "costo_gramo_clp": costo,
                "capital_clp": gramos * costo}

    def caja(self, periodo=None):
        periodo = periodo or self.hoy()[:7]
        fila = self.c.execute(
            "SELECT * FROM v_caja_mensual WHERE periodo = ?", (periodo,)
        ).fetchone()
        if fila:
            return dict(fila)
        return {"periodo": periodo, "entradas": 0, "compras": 0, "gastos": 0,
                "retiros": 0, "ahorro": 0, "caja": 0}

    def ganancia(self, periodo=None):
        periodo = periodo or self.hoy()[:7]
        fila = self.c.execute(
            "SELECT * FROM v_ganancia_mensual WHERE periodo = ?", (periodo,)
        ).fetchone()
        if fila:
            return dict(fila)
        return {"periodo": periodo, "ventas": 0, "gramos": 0, "monto": 0,
                "costo": 0, "gastos": 0, "ganancia": 0}

    def donde_esta_la_plata(self):
        return dict(self.c.execute(
            "SELECT * FROM v_donde_esta_la_plata"
        ).fetchone())

    def resumen_cliente(self, persona_id):
        fila = self.c.execute(
            "SELECT * FROM v_resumen_cliente WHERE persona_id = ?", (persona_id,)
        ).fetchone()
        return dict(fila) if fila else None

    def ventas_pendientes(self):
        filas = self.c.execute(
            "SELECT v.*, p.alias FROM ventas v "
            "LEFT JOIN personas p ON p.id = v.persona_id "
            "WHERE v.estado = 'borrador' ORDER BY v.fecha"
        ).fetchall()
        return [dict(f) for f in filas]

    def venta(self, venta_id):
        fila = self.c.execute(
            "SELECT v.*, p.alias, "
            "  (SELECT COALESCE(SUM(monto_clp), 0) FROM pagos WHERE venta_id = v.id) AS pagado "
            "FROM ventas v LEFT JOIN personas p ON p.id = v.persona_id "
            "WHERE v.id = ?",
            (venta_id,),
        ).fetchone()
        if not fila:
            return None
        datos = dict(fila)
        datos["saldo"] = datos["monto_clp"] - datos["pagado"]
        return datos
