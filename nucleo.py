"""El núcleo: la única puerta a la base del negocio.

Todo lo que lee o escribe pasa por acá. El bot de Telegram y, más adelante, el
agente, son clientes de estas funciones: ninguno escribe SQL por su cuenta.

Convención:
  - Las operaciones devuelven {"ok": True, ...} o {"ok": False, "error": "..."}.
  - Las consultas devuelven diccionarios o listas de diccionarios.
"""
from __future__ import annotations

import json
import logging
import os
import sqlite3
import unicodedata
from contextlib import contextmanager
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

AQUI = Path(__file__).resolve().parent
LOGGER = logging.getLogger("vertice.nucleo")

# Códigos estables de error. El texto puede cambiar; el código no.
VALIDACION = "validacion"
NO_ENCONTRADO = "no_encontrado"
CONFLICTO = "conflicto"
SALDO = "saldo"
ESTADO = "estado"
INTERNO = "interno"

ORIGENES = (None, "universidad", "amigo", "otro")
FORMAS_PAGO = ("efectivo", "transferencia", "fiado")
MEDIOS_PAGO = ("efectivo", "transferencia")
CATEGORIAS_GASTO = ("transporte", "packaging", "otro")
CATEGORIAS_PERSONAL = ("comida", "transporte", "ocio", "salud", "ropa", "otro")
TIPOS_INGRESO = ("trabajo", "regalo", "otro")
TIPOS_AJUSTE = ("faltante", "sobrante")
TIPOS_DISTRIBUCION = ("retiro", "ahorro")
CUENTAS = ("empresa", "bolsillo", "ahorro")

# Lo mínimo que la API necesita para operar. Si falta algo de esto, el
# healthcheck responde 503 en vez de dejar pasar una base incompleta.
TABLAS_REQUERIDAS = (
    "config", "_migraciones", "operaciones_idempotentes", "cuentas",
    "transferencias", "aperturas", "apertura_saldos", "apertura_stock",
    "personas", "ventas", "pagos", "compras", "gastos",
    "gastos_personales", "ingresos", "ajustes", "distribuciones",
)

VISTAS_REQUERIDAS = (
    "v_costo_promedio", "v_stock_actual", "v_stock_historico",
    "v_stock_promedio", "v_ventas_mensuales", "v_ganancia_mensual",
    "v_caja_mensual", "v_por_cobrar", "v_resumen_cliente",
    "v_movimientos_cuenta", "v_saldos_cuenta", "v_flujo_cuenta_mensual",
    "v_capital_aportado", "v_utilidad_retenida", "v_cuadre",
    "v_donde_esta_la_plata", "v_pedidos",
)
MOTIVOS_TRANSFERENCIA = {
    "empresa->bolsillo": ("retiro_ganancia", "devolucion_inversion", "otro_retiro"),
    "bolsillo->empresa": ("inversion",),
    "bolsillo->ahorro": ("ahorro",),
    "ahorro->bolsillo": ("desahorro",),
    "empresa->ahorro": ("ahorro",),
    "ahorro->empresa": ("inversion",),
}

# Tablas que se pueden anular. La lista es cerrada a propósito.
TABLAS_ANULABLES = (
    "compras", "gastos", "gastos_personales",
    "ingresos", "ajustes", "distribuciones", "pagos", "transferencias",
)


def normalizar_alias(texto):
    """Minúsculas, sin tildes y con espacios simples.

    Se usa para comparar y buscar: 'María' y 'maria' son la misma persona.
    """
    base = unicodedata.normalize("NFKD", texto or "")
    base = base.encode("ascii", "ignore").decode("ascii")
    return " ".join(base.lower().split())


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
        # Cada conexión vive dentro de un pedido. FastAPI puede ejecutar la
        # dependencia y el endpoint en hilos distintos, así que SQLite no debe
        # atarse al hilo que abrió la conexión. No se comparte entre pedidos.
        self.c = sqlite3.connect(self.ruta, timeout=5,
                                 check_same_thread=False)
        self.c.row_factory = sqlite3.Row
        self._en_transaccion = False
        self.c.execute("PRAGMA foreign_keys = ON")
        self.c.execute("PRAGMA busy_timeout = 5000")
        self._validar_config()

    def cerrar(self):
        self.c.close()

    # ------------------------------------------------------------------
    # Configuración y ayudas internas
    # ------------------------------------------------------------------
    def config(self, clave, defecto=None):
        """Lectura pública de la configuración, para la capa de informes."""
        return self._cfg(clave, defecto)

    def _cfg(self, clave, defecto=None):
        fila = self.c.execute(
            "SELECT valor FROM config WHERE clave = ?", (clave,)
        ).fetchone()
        return fila["valor"] if fila else defecto

    def _cfg_int(self, clave, defecto=0):
        valor = self._cfg(clave, str(defecto))
        try:
            return int(valor)
        except (TypeError, ValueError) as ex:
            raise ValueError(f"config.{clave} no es un número: {valor}") from ex

    def _validar_config(self):
        tz = self._cfg("zona_horaria")
        if not tz:
            raise ValueError("Falta config.zona_horaria")
        try:
            ZoneInfo(tz)
        except Exception as ex:
            raise ValueError(f"zona_horaria inválida: {tz}") from ex
        for clave in ("precio_referencia_gramo", "stock_minimo_g"):
            if self._cfg(clave) is None:
                raise ValueError(f"Falta config.{clave}")
            self._cfg_int(clave)

    def salud(self):
        """Comprueba que la base y el esquema estén listos para operar.

        Es una foto barata y de solo lectura: no revisa la exactitud de los
        datos ni ejecuta `integrity_check`. El detalle queda para el log; la
        API solo publica si está ok o no.
        """
        try:
            self._validar_config()
        except ValueError:
            return {"ok": False, "motivo": "configuracion"}
        except sqlite3.Error:
            return {"ok": False, "motivo": "base"}

        try:
            tablas = {
                fila["name"] for fila in self.c.execute(
                    "SELECT name FROM sqlite_master WHERE type = 'table'")
            }
            vistas = {
                fila["name"] for fila in self.c.execute(
                    "SELECT name FROM sqlite_master WHERE type = 'view'")
            }
        except sqlite3.Error:
            return {"ok": False, "motivo": "base"}

        faltan_tablas = [t for t in TABLAS_REQUERIDAS if t not in tablas]
        faltan_vistas = [v for v in VISTAS_REQUERIDAS if v not in vistas]
        if faltan_tablas or faltan_vistas:
            return {
                "ok": False,
                "motivo": "esquema",
                "faltan_tablas": faltan_tablas,
                "faltan_vistas": faltan_vistas,
            }

        try:
            self.c.execute("SELECT 1 FROM v_cuadre LIMIT 1").fetchone()
        except sqlite3.Error:
            return {"ok": False, "motivo": "base"}

        return {"ok": True, "tablas": len(tablas), "vistas": len(vistas)}

    @staticmethod
    def _error(texto, codigo=CONFLICTO):
        return {"ok": False, "error": texto, "codigo": codigo}

    @staticmethod
    def _error_sql(ex, codigo=CONFLICTO,
                   mensaje="No se pudo guardar por un conflicto con otra operación"):
        """Registra el error real y devuelve un mensaje seguro para el cliente."""
        LOGGER.warning("Error de base: %s", ex)
        return {"ok": False, "error": mensaje, "codigo": codigo}

    @staticmethod
    def _advertencias_saldo(antes, despues, cuentas):
        """Avisa cuando una operación dejó una cuenta en negativo.

        Solo avisa si la cuenta empeoró: una anulación que mejora una cuenta
        que ya estaba negativa no es la causa del problema.
        """
        avisos = []
        for cuenta in cuentas:
            saldo = despues.get(cuenta, 0)
            if saldo < 0 and saldo < antes.get(cuenta, 0):
                avisos.append({"cuenta": cuenta, "saldo_clp": saldo})
        return avisos

    @staticmethod
    def _con_advertencias(resultado, advertencias):
        if advertencias:
            resultado["advertencias"] = advertencias
        return resultado

    @contextmanager
    def _transaccion(self):
        """Todo o nada, con lock de escritura desde el inicio.

        `BEGIN IMMEDIATE` toma el lock antes de leer. Así dos escritores no
        pueden leer el mismo `MAX(numero_mes)` ni reservar la misma clave de
        idempotencia. Si ya hay una transacción abierta (por ejemplo, la API
        que abarca acción e idempotencia), esta solo se suma a ella.
        """
        if self._en_transaccion:
            yield
            return

        self.c.execute("BEGIN IMMEDIATE")
        self._en_transaccion = True
        try:
            yield
            self.c.commit()
        except Exception:
            self.c.rollback()
            raise
        finally:
            self._en_transaccion = False

    @contextmanager
    def transaccion_escritura(self):
        """Transacción de escritura para envolver varias operaciones.

        La usa la API para que buscar la clave, ejecutar la acción y guardar
        la respuesta sean una sola operación atómica.
        """
        with self._transaccion():
            yield

    # ------------------------------------------------------------------
    # Apertura
    # ------------------------------------------------------------------
    CAMPOS_APERTURA = (
        ("bolsillo_clp", "bolsillo"),
        ("ahorro_clp", "ahorro"),
        ("stock_gramos", "stock"),
        ("stock_costo_clp", "costo del stock"),
    )

    def leer_apertura(self):
        fila = self.c.execute(
            "SELECT * FROM aperturas WHERE id = 1").fetchone()
        if not fila:
            return None

        saldos = {
            f["cuenta"]: int(f["saldo_clp"])
            for f in self.c.execute(
                "SELECT cuenta, saldo_clp FROM apertura_saldos")
        }
        stock = self.c.execute(
            "SELECT gramos, costo_total_clp FROM apertura_stock WHERE id = 1"
        ).fetchone()
        try:
            faltantes = json.loads(fila["datos_faltantes"] or "[]")
        except (TypeError, ValueError):
            faltantes = []

        return {
            "estado": fila["estado"],
            "fecha": fila["fecha"],
            "bolsillo_clp": saldos.get("bolsillo", 0),
            "ahorro_clp": saldos.get("ahorro", 0),
            "stock_gramos": int(stock["gramos"]) if stock else 0,
            "stock_costo_clp": (int(stock["costo_total_clp"])
                                if stock else 0),
            "faltantes": faltantes,
            "puede_cerrar": not faltantes,
            "puede_vender": not (set(faltantes)
                                & {"stock_gramos", "stock_costo_clp"}),
            "bloqueada": self.hay_movimientos(),
        }

    def guardar_apertura(self, bolsillo_clp=None, ahorro_clp=None,
                         stock_gramos=None, stock_costo_clp=None,
                         cerrar=False):
        actual = self.leer_apertura()
        if not actual:
            return self._error("No existe la apertura", NO_ENCONTRADO)
        if actual["estado"] == "confirmada":
            return self._error("La apertura ya está cerrada", ESTADO)

        faltantes_actuales = set(actual["faltantes"])
        bloqueada = self.hay_movimientos()
        valores = {
            "bolsillo_clp": bolsillo_clp,
            "ahorro_clp": ahorro_clp,
            "stock_gramos": stock_gramos,
            "stock_costo_clp": stock_costo_clp,
        }
        faltantes = set(faltantes_actuales)

        for campo, etiqueta in self.CAMPOS_APERTURA:
            valor = valores[campo]
            conocido = campo not in faltantes_actuales

            if valor is None:
                if conocido and bloqueada:
                    return self._error(
                        f"La apertura ya tiene movimientos: no puedes cambiar "
                        f"{etiqueta}. Solo puedes completar lo que falta.",
                        ESTADO)
                if conocido:
                    faltantes.add(campo)
                continue

            try:
                valor = int(valor)
            except (TypeError, ValueError):
                return self._error(f"{etiqueta} tiene que ser un número entero",
                                   VALIDACION)
            if valor < 0:
                return self._error(f"{etiqueta} no puede ser negativo",
                                   VALIDACION)
            if conocido and bloqueada and valor != actual[campo]:
                return self._error(
                    f"La apertura ya tiene movimientos: no puedes cambiar "
                    f"{etiqueta}. Solo puedes completar lo que falta.",
                    ESTADO)
            valores[campo] = valor
            faltantes.discard(campo)

        # El stock y su costo son un solo dato: o están los dos, o no está
        # ninguno. Así el stock nunca queda aplicado con costo cero.
        falta_gramos = "stock_gramos" in faltantes
        falta_costo = "stock_costo_clp" in faltantes
        if falta_gramos != falta_costo:
            return self._error(
                "El stock y su costo van juntos: carga ambos o deja ambos "
                "pendientes.", VALIDACION)
        if not falta_gramos:
            gramos = valores["stock_gramos"]
            costo = valores["stock_costo_clp"]
            if gramos == 0 and costo != 0:
                return self._error(
                    "Si no hay gramos de stock, el costo tiene que ser 0.",
                    VALIDACION)
            if gramos > 0 and costo == 0:
                return self._error(
                    "El costo del stock tiene que ser mayor que cero. Si no "
                    "lo sabes, deja el stock pendiente.", VALIDACION)

        if cerrar and faltantes:
            etiquetas_faltantes = [
                etiqueta for campo, etiqueta in self.CAMPOS_APERTURA
                if campo in faltantes
            ]
            return self._error(
                "Faltan datos: " + ", ".join(etiquetas_faltantes), VALIDACION)

        estado = "confirmada" if cerrar else "pendiente"
        faltantes_json = None if cerrar else json.dumps(
            [campo for campo, _ in self.CAMPOS_APERTURA if campo in faltantes])
        confirmada_en = self.ahora() if cerrar else None
        bolsillo = (0 if "bolsillo_clp" in faltantes
                    else valores["bolsillo_clp"])
        ahorro = (0 if "ahorro_clp" in faltantes
                  else valores["ahorro_clp"])
        gramos = (0 if falta_gramos else valores["stock_gramos"])
        costo = (0 if falta_costo else valores["stock_costo_clp"])

        try:
            with self._transaccion():
                self.c.execute(
                    "INSERT OR REPLACE INTO apertura_saldos "
                    "(cuenta, saldo_clp) VALUES (?, ?)",
                    ("empresa", 0))
                self.c.execute(
                    "INSERT OR REPLACE INTO apertura_saldos "
                    "(cuenta, saldo_clp) VALUES (?, ?)",
                    ("bolsillo", bolsillo))
                self.c.execute(
                    "INSERT OR REPLACE INTO apertura_saldos "
                    "(cuenta, saldo_clp) VALUES (?, ?)",
                    ("ahorro", ahorro))
                self.c.execute(
                    "INSERT OR REPLACE INTO apertura_stock "
                    "(id, gramos, costo_total_clp) VALUES (1, ?, ?)",
                    (gramos, costo))
                self.c.execute(
                    "INSERT INTO aperturas "
                    "(id, fecha, estado, capital_aportado_clp, notas, "
                    "datos_faltantes, creada_en, confirmada_en) "
                    "VALUES (1, ?, ?, 0, NULL, ?, ?, ?) "
                    "ON CONFLICT(id) DO UPDATE SET "
                    "fecha = CASE WHEN excluded.estado = 'confirmada' "
                    "             THEN excluded.fecha ELSE aperturas.fecha END, "
                    "estado = excluded.estado, "
                    "datos_faltantes = excluded.datos_faltantes, "
                    "confirmada_en = excluded.confirmada_en",
                    (self.hoy(), estado, faltantes_json, self.ahora(),
                     confirmada_en))
        except sqlite3.IntegrityError as ex:
            return self._error_sql(ex)

        return {"ok": True, **self.leer_apertura()}

    def reabrir_apertura(self):
        actual = self.leer_apertura()
        if not actual:
            return self._error("No existe la apertura", NO_ENCONTRADO)
        if actual["estado"] != "confirmada":
            return self._error("La apertura no está cerrada", ESTADO)
        if self.hay_movimientos():
            return self._error(
                "Hay movimientos: no se puede reabrir la apertura", ESTADO)

        try:
            with self._transaccion():
                self.c.execute(
                    "UPDATE aperturas SET estado = 'pendiente', "
                    "confirmada_en = NULL WHERE id = 1")
        except sqlite3.IntegrityError as ex:
            return self._error_sql(ex)

        return {"ok": True, **self.leer_apertura()}

    def hay_movimientos(self):
        """Si ya pasó algo que movió stock o plata.

        Un pedido en borrador no cuenta: todavía no movió nada. Una venta
        confirmada o anulada sí cuenta, igual que cualquier movimiento de
        plata o de stock.
        """
        if self.c.execute(
                "SELECT 1 FROM ventas "
                "WHERE estado = 'confirmada' "
                "   OR (estado = 'anulada' AND numero_mes IS NOT NULL) "
                "LIMIT 1"
        ).fetchone():
            return True
        for tabla in ("pagos", "compras", "gastos",
                      "gastos_personales", "ingresos", "ajustes",
                      "transferencias", "distribuciones"):
            if self.c.execute(
                    f"SELECT 1 FROM {tabla} LIMIT 1").fetchone():
                return True
        return False

    def _apertura_para_vender(self):
        """Una venta necesita el par stock/costo, aunque la apertura siga
        pendiente. `0 g + $0` es válido: significa que no hay stock."""
        actual = self.leer_apertura()
        if not actual:
            return self._error("No existe la apertura", NO_ENCONTRADO)
        faltan = set(actual["faltantes"])
        if faltan & {"stock_gramos", "stock_costo_clp"}:
            return self._error(
                "Antes de vender, completa el stock y su costo en Apertura.",
                ESTADO)
        return None

    # ------------------------------------------------------------------
    # Idempotencia de la API
    # ------------------------------------------------------------------
    def idempotencia_buscar(self, clave):
        fila = self.c.execute(
            "SELECT * FROM operaciones_idempotentes WHERE clave = ? "
            "AND (expira_en IS NULL OR expira_en > ?)",
            (clave, self.ahora()),
        ).fetchone()
        return dict(fila) if fila else None

    def idempotencia_guardar(self, clave, endpoint, huella, estado_http,
                             respuesta_json):
        expira = (datetime.fromisoformat(self.ahora())
                  + timedelta(days=7)).isoformat(timespec="seconds")
        with self._transaccion():
            # Una clave vencida se trata como nueva. Si la fila vieja se
            # quedara, el INSERT chocaría con la clave primaria y devolvería
            # un 409 aunque hayan pasado los siete días.
            self.c.execute(
                "DELETE FROM operaciones_idempotentes "
                "WHERE expira_en IS NOT NULL AND expira_en <= ?",
                (self.ahora(),))
            self.c.execute(
                "INSERT INTO operaciones_idempotentes "
                "(clave, endpoint, huella, estado_http, respuesta_json, "
                "creada_en, expira_en) VALUES (?,?,?,?,?,?,?)",
                (clave, endpoint, huella, estado_http, respuesta_json,
                 self.ahora(), expira),
            )
        return True

    @staticmethod
    def _fecha_valida(fecha):
        if not isinstance(fecha, str) or len(fecha) != 10:
            return False
        try:
            datetime.strptime(fecha, "%Y-%m-%d")
            return True
        except ValueError:
            return False

    def _dias_desde(self, fecha):
        if not fecha:
            return None
        return (datetime.fromisoformat(self.hoy())
                - datetime.fromisoformat(fecha)).days

    def _persona_existe(self, persona_id):
        return self.c.execute(
            "SELECT 1 FROM personas WHERE id = ? AND eliminado_en IS NULL",
            (persona_id,),
        ).fetchone() is not None

    def _venta(self, venta_id):
        return self.c.execute(
            "SELECT * FROM ventas WHERE id = ?", (venta_id,)
        ).fetchone()

    def _anular(self, tabla, registro_id, motivo):
        if tabla not in TABLAS_ANULABLES:
            return self._error(f"Tabla no anulable: {tabla}", INTERNO)
        motivo = (motivo or "").strip()
        if not motivo:
            return self._error("El motivo de anulación no puede estar vacío",
                               VALIDACION)

        if tabla == "transferencias":
            fila = self.c.execute(
                "SELECT anulada_en, desde, hacia FROM transferencias WHERE id = ?",
                (registro_id,),
            ).fetchone()
            cuentas = (fila["desde"], fila["hacia"]) if fila else ()
        else:
            fila = self.c.execute(
                f"SELECT anulada_en FROM {tabla} WHERE id = ?",
                (registro_id,),
            ).fetchone()
            cuentas = {
                "pagos": ("empresa",),
                "ingresos": ("bolsillo",),
                "gastos_personales": ("bolsillo",),
                "gastos": ("empresa",),
                "compras": ("empresa",),
            }.get(tabla, ())

        if not fila:
            return self._error("No existe ese movimiento", NO_ENCONTRADO)
        if fila["anulada_en"] is not None:
            return self._error("Ese movimiento ya está anulado", ESTADO)

        antes = self.saldos()
        try:
            with self._transaccion():
                cur = self.c.execute(
                    f"UPDATE {tabla} SET anulada_en = ?, motivo_anulacion = ? "
                    "WHERE id = ? AND anulada_en IS NULL",
                    (self.ahora(), motivo, registro_id),
                )
                if cur.rowcount == 0:
                    raise ValueError("cambió mientras se anulaba")
        except ValueError:
            return self._error("El movimiento cambió mientras se anulaba",
                               CONFLICTO)
        except sqlite3.IntegrityError as ex:
            return self._error_sql(ex)

        despues = self.saldos()
        return self._con_advertencias(
            {"ok": True, "id": registro_id},
            self._advertencias_saldo(antes, despues, cuentas))

    # ------------------------------------------------------------------
    # Tiempo
    # ------------------------------------------------------------------
    def hoy(self):
        """La fecha de hoy en la zona horaria del negocio, no la del servidor."""
        tz = self._cfg("zona_horaria", "America/Santiago")
        return datetime.now(ZoneInfo(tz)).date().isoformat()

    def ahora(self):
        """Sello de tiempo en la zona del negocio, igual que hoy().

        Todos los creada_en / actualizada_en / anulada_en pasan por acá:
        nunca la hora del servidor, que puede estar en otra zona.
        """
        tz = self._cfg("zona_horaria", "America/Santiago")
        return datetime.now(ZoneInfo(tz)).isoformat(timespec="seconds")

    def alerta_stock(self):
        if self._cfg("alerta_stock", "1") != "1":
            return None
        minimo = self._cfg_int("stock_minimo_g")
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
        patron = f"%{normalizar_alias(str(texto))}%"
        filas = self.c.execute(
            "SELECT id, alias, origen, contacto FROM personas "
            "WHERE eliminado_en IS NULL "
            "  AND (alias_normalizado LIKE ? OR lower(COALESCE(contacto, '')) LIKE ?) "
            "ORDER BY alias_normalizado LIMIT 10",
            (patron, patron.lower()),
        ).fetchall()
        return [dict(f) for f in filas]

    def listar_personas(self, pagina=1, por_pagina=6, filtro=None):
        pagina = max(1, int(pagina))
        where = "p.eliminado_en IS NULL"
        params = []
        if filtro:
            patron = f"%{normalizar_alias(str(filtro))}%"
            where += " AND (p.alias_normalizado LIKE ? OR lower(COALESCE(p.contacto, '')) LIKE ?)"
            params += [patron, patron.lower()]

        total = self.c.execute(
            f"SELECT COUNT(*) FROM personas p WHERE {where}", params
        ).fetchone()[0]
        filas = self.c.execute(
            "SELECT r.* FROM v_resumen_cliente r "
            "JOIN personas p ON p.id = r.persona_id "
            f"WHERE {where} "
            "ORDER BY p.alias_normalizado LIMIT ? OFFSET ?",
            params + [por_pagina, (pagina - 1) * por_pagina],
        ).fetchall()

        items = []
        for fila in filas:
            d = dict(fila)
            d["dias_sin_comprar"] = self._dias_desde(d["ultima_compra"])
            d["ticket_promedio"] = (
                round(d["total_clp"] / d["compras"]) if d["compras"] else 0
            )
            items.append(d)

        return {
            "items": items,
            "total": total,
            "pagina": pagina,
            "paginas": max(1, (total + por_pagina - 1) // por_pagina),
        }

    def persona(self, persona_id):
        fila = self.c.execute(
            "SELECT id, alias, origen, contacto, notas, creada_en "
            "FROM personas WHERE id = ? AND eliminado_en IS NULL",
            (persona_id,),
        ).fetchone()
        return dict(fila) if fila else None

    def actualizar_persona(self, persona_id, origen=None, contacto=None,
                           notas=None):
        if not self._persona_existe(persona_id):
            return self._error("No existe esa persona", NO_ENCONTRADO)
        if origen is not None and origen not in ORIGENES:
            return self._error(f"Origen desconocido: {origen}", VALIDACION)
        campos, params = [], []
        if origen is not None:
            campos.append("origen = ?"); params.append(origen)
        if contacto is not None:
            campos.append("contacto = ?"); params.append(contacto.strip() or None)
        if notas is not None:
            campos.append("notas = ?"); params.append(notas.strip() or None)
        if not campos:
            return {"ok": True, "persona": self.persona(persona_id)}
        params.append(persona_id)
        try:
            with self._transaccion():
                self.c.execute(
                    f"UPDATE personas SET {', '.join(campos)} WHERE id = ?",
                    params,
                )
        except sqlite3.IntegrityError as ex:
            return self._error_sql(ex)
        return {"ok": True, "persona": self.persona(persona_id)}

    def crear_persona(self, alias, origen=None, contacto=None):
        alias = (alias or "").strip()
        if not alias:
            return self._error("El alias no puede estar vacío", VALIDACION)
        if origen not in ORIGENES:
            return self._error(f"Origen desconocido: {origen}", VALIDACION)
        normalizado = normalizar_alias(alias)
        if not normalizado:
            return self._error("El alias necesita al menos una letra o número",
                               VALIDACION)

        existente = self.c.execute(
            "SELECT id, alias, origen, contacto FROM personas "
            "WHERE alias_normalizado = ? AND eliminado_en IS NULL",
            (normalizado,),
        ).fetchone()
        if existente:
            return {"ok": True, "creada": False, "persona": dict(existente)}

        try:
            with self._transaccion():
                cur = self.c.execute(
                    "INSERT INTO personas (alias, alias_normalizado, origen, contacto, creada_en) "
                    "VALUES (?,?,?,?,?)",
                    (alias, normalizado, origen, (contacto or "").strip() or None,
                     self.ahora()),
                )
        except sqlite3.IntegrityError:
            existente = self.c.execute(
                "SELECT id, alias, origen, contacto FROM personas "
                "WHERE alias_normalizado = ? AND eliminado_en IS NULL",
                (normalizado,),
            ).fetchone()
            if existente:
                return {"ok": True, "creada": False, "persona": dict(existente)}
            return self._error("No se pudo crear la persona", CONFLICTO)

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
            return self._error("Los gramos tienen que ser un número entero",
                                   VALIDACION)
        if gramos <= 0:
            return self._error("Los gramos tienen que ser mayores que cero",
                                   VALIDACION)

        referencia = self._cfg_int("precio_referencia_gramo")
        if monto is None:
            monto = gramos * referencia
        try:
            monto = int(monto)
        except (TypeError, ValueError):
            return self._error("El monto tiene que ser un número entero",
                                   VALIDACION)
        if monto < 0:
            return self._error("El monto no puede ser negativo", VALIDACION)

        costo_gramo = self.costo_promedio()
        costo_total = gramos * costo_gramo
        stock = self.stock()["gramos"]
        return {
            "ok": True,
            "gramos": gramos,
            "monto_clp": monto,
            "precio_referencia_gramo": referencia,
            "costo_gramo_clp": costo_gramo,
            "costo_total_clp": costo_total,
            "margen_clp": monto - costo_total,
            "stock_gramos": stock,
            "stock_despues_gramos": stock - gramos,
            "excede_stock": gramos > stock,
            "hay_costo": costo_gramo > 0,
        }

    def registrar_venta(self, persona_id=None, gramos=None, monto=None,
                        fecha=None, forma_pago="efectivo",
                        estado="confirmada"):
        if estado not in ("borrador", "confirmada"):
            return self._error("Estado inválido para una venta nueva", VALIDACION)
        if forma_pago is not None and forma_pago not in FORMAS_PAGO:
            return self._error(f"Forma de pago desconocida: {forma_pago}",
                               VALIDACION)
        if estado == "confirmada" and forma_pago is None:
            forma_pago = "efectivo"
        if estado == "confirmada" and forma_pago == "fiado" and persona_id is None:
            return self._error("Para fiar necesito saber a quién", VALIDACION)
        if persona_id is not None and not self._persona_existe(persona_id):
            return self._error("No existe esa persona", NO_ENCONTRADO)

        fecha = fecha or self.hoy()
        if not self._fecha_valida(fecha):
            return self._error(f"Fecha inválida: {fecha}", VALIDACION)

        if estado == "confirmada":
            bloqueo = self._apertura_para_vender()
            if bloqueo:
                return bloqueo

        calc = self.calcular_venta(gramos, monto)
        if not calc["ok"]:
            return calc

        try:
            with self._transaccion():
                numero = (self._siguiente_numero_mes(fecha)
                          if estado == "confirmada" else None)
                cur = self.c.execute(
                    "INSERT INTO ventas (persona_id, fecha, fecha_entrega, gramos, "
                    "monto_clp, costo_total_clp, forma_pago, estado, numero_mes, "
                    "creada_en) VALUES (?,?,?,?,?,?,?,?,?,?)",
                    (persona_id, fecha, None, calc["gramos"], calc["monto_clp"],
                     calc["costo_total_clp"],
                     forma_pago if estado == "confirmada" else None, estado,
                     numero, self.ahora()),
                )
                venta_id = cur.lastrowid
                if estado == "confirmada" and forma_pago != "fiado" and calc["monto_clp"] > 0:
                    self.c.execute(
                        "INSERT INTO pagos (venta_id, fecha, monto_clp, medio, creado_en) "
                        "VALUES (?,?,?,?,?)",
                        (venta_id, fecha, calc["monto_clp"], forma_pago, self.ahora()),
                    )
        except sqlite3.IntegrityError as ex:
            return self._error_sql(ex)

        return {"ok": True, "venta_id": venta_id,
                "numero_mes": numero, **calc}

    def _siguiente_numero_mes(self, fecha):
        """Siguiente número del mes, dentro de la transacción."""
        fila = self.c.execute(
            "SELECT COALESCE(MAX(numero_mes), 0) FROM ventas "
            "WHERE substr(fecha, 1, 7) = ?",
            (fecha[:7],),
        ).fetchone()
        return int(fila[0]) + 1

    def numero_mes(self, venta_id):
        v = self._venta(venta_id)
        if not v or v["estado"] != "confirmada":
            return None
        return v["numero_mes"]

    def crear_pedido(self, persona_id=None, gramos=None, monto=None,
                     fecha_entrega=None, fecha=None):
        if persona_id is None:
            return self._error("El pedido necesita un cliente", VALIDACION)
        if not self._persona_existe(persona_id):
            return self._error("No existe esa persona", NO_ENCONTRADO)
        if fecha_entrega is not None and not self._fecha_valida(fecha_entrega):
            return self._error(f"Fecha de entrega inválida: {fecha_entrega}",
                               VALIDACION)

        fecha = fecha or self.hoy()
        if not self._fecha_valida(fecha):
            return self._error(f"Fecha inválida: {fecha}", VALIDACION)

        calc = self.calcular_venta(gramos, monto)
        if not calc["ok"]:
            return calc

        try:
            with self._transaccion():
                cur = self.c.execute(
                    "INSERT INTO ventas (persona_id, fecha, fecha_entrega, gramos, "
                    "monto_clp, costo_total_clp, forma_pago, estado, creada_en) "
                    "VALUES (?,?,?,?,?,?,NULL,'borrador',?)",
                    (persona_id, fecha, fecha_entrega, calc["gramos"],
                     calc["monto_clp"], calc["costo_total_clp"], self.ahora()),
                )
        except sqlite3.IntegrityError as ex:
            return self._error_sql(ex)

        return {"ok": True, "venta_id": cur.lastrowid, **calc}

    def editar_pedido(self, venta_id, gramos=None, monto=None,
                      persona_id=None, fecha_entrega=None, fecha=None,
                      sin_fecha=False):
        """Edita un borrador. None = no tocar ese campo; sin_fecha = borrar la fecha."""
        v = self._venta(venta_id)
        if not v:
            return self._error("No existe esa venta", NO_ENCONTRADO)
        if v["estado"] != "borrador":
            return self._error("Solo se edita un pedido en borrador", ESTADO)
        if persona_id is not None and not self._persona_existe(persona_id):
            return self._error("No existe esa persona", NO_ENCONTRADO)
        if fecha_entrega is not None and not self._fecha_valida(fecha_entrega):
            return self._error(f"Fecha de entrega inválida: {fecha_entrega}",
                               VALIDACION)
        if fecha is not None and not self._fecha_valida(fecha):
            return self._error(f"Fecha inválida: {fecha}", VALIDACION)

        nuevos_gramos = v["gramos"] if gramos is None else gramos
        nuevo_monto = v["monto_clp"] if monto is None else monto
        calc = self.calcular_venta(nuevos_gramos, nuevo_monto)
        if not calc["ok"]:
            return calc

        if sin_fecha:
            nueva_entrega = None
        elif fecha_entrega is None:
            nueva_entrega = v["fecha_entrega"]
        else:
            nueva_entrega = fecha_entrega

        try:
            with self._transaccion():
                self.c.execute(
                    "UPDATE ventas SET persona_id = ?, fecha = ?, fecha_entrega = ?, "
                    "gramos = ?, monto_clp = ?, costo_total_clp = ?, actualizada_en = ? "
                    "WHERE id = ?",
                    (v["persona_id"] if persona_id is None else persona_id,
                     fecha or v["fecha"],
                     nueva_entrega,
                     calc["gramos"], calc["monto_clp"], calc["costo_total_clp"],
                     self.ahora(), venta_id),
                )
        except sqlite3.IntegrityError as ex:
            return self._error_sql(ex)

        return {"ok": True, "venta_id": venta_id, **calc}

    def confirmar_pedido(self, venta_id, forma_pago="efectivo", fecha_venta=None):
        v = self._venta(venta_id)
        if not v:
            return self._error("No existe esa venta", NO_ENCONTRADO)
        if v["estado"] != "borrador":
            return self._error("Solo se confirma un pedido en borrador", ESTADO)
        if forma_pago not in FORMAS_PAGO:
            return self._error(f"Forma de pago desconocida: {forma_pago}",
                               VALIDACION)

        bloqueo = self._apertura_para_vender()
        if bloqueo:
            return bloqueo

        fecha = fecha_venta or self.hoy()
        if not self._fecha_valida(fecha):
            return self._error(f"Fecha inválida: {fecha}", VALIDACION)

        # El costo se congela al confirmar, no al anotar el pedido.
        calc = self.calcular_venta(v["gramos"], v["monto_clp"])
        if not calc["ok"]:
            return calc

        try:
            with self._transaccion():
                numero = self._siguiente_numero_mes(fecha)
                self.c.execute(
                    "UPDATE ventas SET fecha = ?, estado = 'confirmada', "
                    "costo_total_clp = ?, forma_pago = ?, numero_mes = ?, "
                    "actualizada_en = ? WHERE id = ?",
                    (fecha, calc["costo_total_clp"], forma_pago, numero,
                     self.ahora(), venta_id),
                )
                if forma_pago != "fiado" and v["monto_clp"] > 0:
                    self.c.execute(
                        "INSERT INTO pagos (venta_id, fecha, monto_clp, medio, creado_en) "
                        "VALUES (?,?,?,?,?)",
                        (venta_id, fecha, v["monto_clp"], forma_pago, self.ahora()),
                    )
        except sqlite3.IntegrityError as ex:
            return self._error_sql(ex)

        return {"ok": True, "venta_id": venta_id,
                "numero_mes": numero, **calc}

    def anular_venta(self, venta_id, motivo=None):
        v = self._venta(venta_id)
        if not v:
            return self._error("No existe esa venta", NO_ENCONTRADO)
        if v["estado"] == "anulada":
            return self._error("Esa venta ya está anulada", ESTADO)
        motivo = (motivo or "").strip()
        if not motivo:
            return self._error("El motivo de anulación no puede estar vacío",
                               VALIDACION)
        antes = self.saldos()
        try:
            with self._transaccion():
                self.c.execute(
                    "UPDATE ventas SET estado = 'anulada', motivo_anulacion = ?, "
                    "actualizada_en = ? WHERE id = ?",
                    (motivo, self.ahora(), venta_id),
                )
        except sqlite3.IntegrityError as ex:
            return self._error_sql(ex)

        despues = self.saldos()
        return self._con_advertencias(
            {"ok": True, "venta_id": venta_id},
            self._advertencias_saldo(antes, despues, ("empresa",)))

    def venta(self, venta_id):
        fila = self.c.execute(
            "SELECT v.*, p.alias, "
            "  (SELECT COALESCE(SUM(monto_clp), 0) FROM pagos "
            "   WHERE venta_id = v.id AND anulada_en IS NULL) AS pagado "
            "FROM ventas v LEFT JOIN personas p ON p.id = v.persona_id "
            "WHERE v.id = ?",
            (venta_id,),
        ).fetchone()
        if not fila:
            return None
        datos = dict(fila)
        datos["saldo"] = datos["monto_clp"] - datos["pagado"]
        return datos

    def pedidos(self, pagina=1, por_pagina=6):
        pagina = max(1, int(pagina))
        total = self.c.execute(
            "SELECT COUNT(*) FROM ventas WHERE estado = 'borrador'"
        ).fetchone()[0]
        filas = self.c.execute(
            "SELECT * FROM v_pedidos "
            "ORDER BY fecha_entrega IS NULL, fecha_entrega, id "
            "LIMIT ? OFFSET ?",
            (por_pagina, (pagina - 1) * por_pagina),
        ).fetchall()
        hoy = self.hoy()
        items = []
        for fila in filas:
            d = dict(fila)
            d["dias_para_entrega"] = self._dias_desde(d["fecha_entrega"])
            d["atrasado"] = bool(d["fecha_entrega"] and d["fecha_entrega"] < hoy)
            items.append(d)
        return {
            "items": items,
            "total": total,
            "pagina": pagina,
            "paginas": max(1, (total + por_pagina - 1) // por_pagina),
        }

    def pedidos_del_dia(self):
        hoy = self.hoy()
        filas = self.c.execute(
            "SELECT * FROM v_pedidos "
            "WHERE fecha_entrega IS NOT NULL AND fecha_entrega <= ? "
            "ORDER BY fecha_entrega, id",
            (hoy,),
        ).fetchall()
        return [dict(f) for f in filas]

    def ventas_hoy(self):
        hoy = self.hoy()
        fila = self.c.execute(
            "SELECT COUNT(*) AS ventas, COALESCE(SUM(gramos), 0) AS gramos, "
            "       COALESCE(SUM(monto_clp), 0) AS monto "
            "FROM ventas WHERE estado = 'confirmada' AND fecha = ?",
            (hoy,),
        ).fetchone()
        return dict(fila)

    def pagos_hoy(self):
        hoy = self.hoy()
        fila = self.c.execute(
            "SELECT COUNT(*) AS pagos, COALESCE(SUM(monto_clp), 0) AS monto "
            "FROM pagos WHERE anulada_en IS NULL AND fecha = ?",
            (hoy,),
        ).fetchone()
        return dict(fila)

    # ------------------------------------------------------------------
    # Pagos
    # ------------------------------------------------------------------
    def registrar_pago(self, venta_id, monto, fecha=None, medio=None):
        v = self._venta(venta_id)
        if not v:
            return self._error("No existe esa venta", NO_ENCONTRADO)
        if v["estado"] != "confirmada":
            return self._error("Solo se abona a una venta confirmada", ESTADO)
        try:
            monto = int(monto)
        except (TypeError, ValueError):
            return self._error("El monto tiene que ser un número entero",
                                   VALIDACION)
        if monto <= 0:
            return self._error("El pago tiene que ser mayor que cero", VALIDACION)

        fecha = fecha or self.hoy()
        if not self._fecha_valida(fecha):
            return self._error(f"Fecha inválida: {fecha}", VALIDACION)
        medio = medio or ("transferencia" if v["forma_pago"] == "transferencia" else "efectivo")
        if medio not in MEDIOS_PAGO:
            return self._error(f"Medio de pago desconocido: {medio}", VALIDACION)

        pagado = self.c.execute(
            "SELECT COALESCE(SUM(monto_clp), 0) FROM pagos "
            "WHERE venta_id = ? AND anulada_en IS NULL",
            (venta_id,),
        ).fetchone()[0]
        saldo = v["monto_clp"] - pagado
        if monto > saldo:
            return self._error(f"El pago supera el saldo (${saldo})", SALDO)

        try:
            with self._transaccion():
                cur = self.c.execute(
                    "INSERT INTO pagos (venta_id, fecha, monto_clp, medio, creado_en) "
                    "VALUES (?,?,?,?,?)",
                    (venta_id, fecha, monto, medio, self.ahora()),
                )
        except sqlite3.IntegrityError as ex:
            return self._error_sql(ex)

        return {"ok": True, "venta_id": venta_id, "pago_id": cur.lastrowid,
                "saldo": saldo - monto}

    def anular_pago(self, pago_id, motivo=None):
        return self._anular("pagos", pago_id, motivo)

    def pagos_de_venta(self, venta_id):
        if not self._venta(venta_id):
            return None
        filas = self.c.execute(
            "SELECT id, venta_id, fecha, monto_clp, medio, anulada_en, "
            "       motivo_anulacion, creado_en "
            "FROM pagos WHERE venta_id = ? ORDER BY fecha, id",
            (venta_id,),
        ).fetchall()
        return [dict(fila) for fila in filas]

    def listar_deudas(self, pagina=1, por_pagina=6):
        pagina = max(1, int(pagina))
        total = self.c.execute(
            "SELECT COUNT(*) FROM v_por_cobrar"
        ).fetchone()[0]
        filas = self.c.execute(
            "SELECT * FROM v_por_cobrar ORDER BY fecha LIMIT ? OFFSET ?",
            (por_pagina, (pagina - 1) * por_pagina),
        ).fetchall()
        return {
            "items": [dict(f) for f in filas],
            "total": total,
            "pagina": pagina,
            "paginas": max(1, (total + por_pagina - 1) // por_pagina),
        }

    def deudas_total(self):
        return self.c.execute(
            "SELECT COALESCE(SUM(saldo), 0) FROM v_por_cobrar"
        ).fetchone()[0]

    # ------------------------------------------------------------------
    # Movimientos: el historial unificado para poder anular lo de ayer
    # ------------------------------------------------------------------
    # Los pagos no aparecen sueltos: viven dentro de su venta, y anular
    # la venta los anula en cascada. Los borradores tampoco: son pedidos.
    _UNION_MOVIMIENTOS = """
      SELECT 'venta' AS tipo, v.id, v.fecha, v.creada_en AS creado,
             v.monto_clp, v.gramos,
             CASE WHEN v.estado = 'anulada' THEN 1 ELSE 0 END AS anulado,
             COALESCE(p.alias, 'Anónimo') AS detalle
      FROM ventas v LEFT JOIN personas p ON p.id = v.persona_id
      WHERE v.estado = 'confirmada'
         OR (v.estado = 'anulada' AND v.numero_mes IS NOT NULL)
      UNION ALL
      SELECT 'compra', id, fecha, creado_en, monto_clp, gramos,
             CASE WHEN anulada_en IS NULL THEN 0 ELSE 1 END,
             COALESCE(proveedor, '')
      FROM compras
      UNION ALL
      SELECT 'gasto', id, fecha, creado_en, monto_clp, NULL,
             CASE WHEN anulada_en IS NULL THEN 0 ELSE 1 END, categoria
      FROM gastos
      UNION ALL
      SELECT 'gasto_personal', id, fecha, creado_en, monto_clp, NULL,
             CASE WHEN anulada_en IS NULL THEN 0 ELSE 1 END, categoria
      FROM gastos_personales
      UNION ALL
      SELECT 'ingreso', id, fecha, creado_en, monto_clp, NULL,
             CASE WHEN anulada_en IS NULL THEN 0 ELSE 1 END, tipo
      FROM ingresos
      UNION ALL
      SELECT 'ajuste', id, fecha, creado_en, NULL, gramos,
             CASE WHEN anulada_en IS NULL THEN 0 ELSE 1 END,
             tipo || ': ' || COALESCE(motivo, '')
      FROM ajustes
      UNION ALL
      SELECT 'transferencia', id, fecha, creado_en, monto_clp, NULL,
             CASE WHEN anulada_en IS NULL THEN 0 ELSE 1 END,
             desde || ' → ' || hacia || ' · ' || motivo
      FROM transferencias
    """

    def ultimos_movimientos(self, pagina=1, por_pagina=6):
        pagina = max(1, int(pagina))
        total = self.c.execute(
            f"SELECT COUNT(*) FROM ({self._UNION_MOVIMIENTOS})"
        ).fetchone()[0]
        filas = self.c.execute(
            f"SELECT * FROM ({self._UNION_MOVIMIENTOS}) "
            "ORDER BY creado DESC, tipo, id DESC LIMIT ? OFFSET ?",
            (por_pagina, (pagina - 1) * por_pagina),
        ).fetchall()
        return {
            "items": [dict(f) for f in filas],
            "total": total,
            "pagina": pagina,
            "paginas": max(1, (total + por_pagina - 1) // por_pagina),
        }

    def movimiento(self, tipo, registro_id):
        """El detalle de un movimiento del historial, sea del tipo que sea."""
        if tipo == "venta":
            return self.venta(registro_id)
        tablas = {
            "compra": "compras", "gasto": "gastos",
            "gasto_personal": "gastos_personales", "ingreso": "ingresos",
            "ajuste": "ajustes", "distribucion": "distribuciones",
            "transferencia": "transferencias",
        }
        tabla = tablas.get(tipo)
        if not tabla:
            return None
        fila = self.c.execute(
            f"SELECT * FROM {tabla} WHERE id = ?", (registro_id,)
        ).fetchone()
        return dict(fila) if fila else None

    # ------------------------------------------------------------------
    # Compras, gastos, ingresos, ajustes, distribuciones
    # ------------------------------------------------------------------
    def registrar_compra(self, gramos, monto, fecha=None, proveedor=None, nota=None):
        try:
            gramos, monto = int(gramos), int(monto)
        except (TypeError, ValueError):
            return self._error("Gramos y monto tienen que ser números enteros",
                               VALIDACION)
        if gramos <= 0:
            return self._error("Los gramos tienen que ser mayores que cero",
                                   VALIDACION)
        if monto <= 0:
            return self._error("El monto tiene que ser mayor que cero",
                                   VALIDACION)
        fecha = fecha or self.hoy()
        if not self._fecha_valida(fecha):
            return self._error(f"Fecha inválida: {fecha}", VALIDACION)

        antes = self.saldos()
        try:
            with self._transaccion():
                cur = self.c.execute(
                    "INSERT INTO compras (fecha, gramos, monto_clp, proveedor, nota, creado_en) "
                    "VALUES (?,?,?,?,?,?)",
                    (fecha, gramos, monto, (proveedor or "").strip() or None, nota,
                     self.ahora()),
                )
        except sqlite3.IntegrityError as ex:
            return self._error_sql(ex)

        despues = self.saldos()
        return self._con_advertencias(
            {"ok": True, "compra_id": cur.lastrowid},
            self._advertencias_saldo(antes, despues, ("empresa",)))

    def anular_compra(self, compra_id, motivo=None):
        return self._anular("compras", compra_id, motivo)

    def proveedores_recientes(self, limite=2):
        filas = self.c.execute(
            "SELECT proveedor, MAX(fecha) AS ultima FROM compras "
            "WHERE anulada_en IS NULL AND proveedor IS NOT NULL AND proveedor <> '' "
            "GROUP BY proveedor ORDER BY ultima DESC LIMIT ?",
            (limite,),
        ).fetchall()
        return [f["proveedor"] for f in filas]

    def registrar_gasto(self, categoria, monto, fecha=None, nota=None):
        if categoria not in CATEGORIAS_GASTO:
            return self._error(f"Categoría desconocida: {categoria}", VALIDACION)
        return self._registrar_salida("gastos", categoria, monto, fecha, nota)

    def anular_gasto(self, gasto_id, motivo=None):
        return self._anular("gastos", gasto_id, motivo)

    def registrar_gasto_personal(self, categoria, monto, fecha=None, nota=None):
        if categoria not in CATEGORIAS_PERSONAL:
            return self._error(f"Categoría desconocida: {categoria}", VALIDACION)
        return self._registrar_salida("gastos_personales", categoria, monto, fecha, nota)

    def anular_gasto_personal(self, gasto_id, motivo=None):
        return self._anular("gastos_personales", gasto_id, motivo)

    def _registrar_salida(self, tabla, categoria, monto, fecha, nota):
        # La tabla viene de una lista cerrada; no se interpola entrada de usuario.
        if tabla not in ("gastos", "gastos_personales"):
            return self._error("Tabla no permitida", INTERNO)
        try:
            monto = int(monto)
        except (TypeError, ValueError):
            return self._error("El monto tiene que ser un número entero",
                                   VALIDACION)
        if monto <= 0:
            return self._error("El monto tiene que ser mayor que cero",
                                   VALIDACION)
        fecha = fecha or self.hoy()
        if not self._fecha_valida(fecha):
            return self._error(f"Fecha inválida: {fecha}", VALIDACION)

        cuenta = "empresa" if tabla == "gastos" else "bolsillo"
        antes = self.saldos()
        try:
            with self._transaccion():
                cur = self.c.execute(
                    f"INSERT INTO {tabla} (fecha, categoria, monto_clp, nota, creado_en) "
                    "VALUES (?,?,?,?,?)",
                    (fecha, categoria, monto, nota, self.ahora()),
                )
        except sqlite3.IntegrityError as ex:
            return self._error_sql(ex)

        despues = self.saldos()
        return self._con_advertencias(
            {"ok": True, "id": cur.lastrowid},
            self._advertencias_saldo(antes, despues, (cuenta,)))

    def registrar_ingreso(self, tipo, monto, fecha=None, nota=None):
        if tipo not in TIPOS_INGRESO:
            return self._error(f"Tipo desconocido: {tipo}", VALIDACION)
        try:
            monto = int(monto)
        except (TypeError, ValueError):
            return self._error("El monto tiene que ser un número entero",
                                   VALIDACION)
        if monto <= 0:
            return self._error("El monto tiene que ser mayor que cero",
                                   VALIDACION)
        fecha = fecha or self.hoy()
        if not self._fecha_valida(fecha):
            return self._error(f"Fecha inválida: {fecha}", VALIDACION)

        try:
            with self._transaccion():
                cur = self.c.execute(
                    "INSERT INTO ingresos (fecha, tipo, monto_clp, nota, creado_en) "
                    "VALUES (?,?,?,?,?)",
                    (fecha, tipo, monto, nota, self.ahora()),
                )
        except sqlite3.IntegrityError as ex:
            return self._error_sql(ex)
        return {"ok": True, "id": cur.lastrowid}

    def anular_ingreso(self, ingreso_id, motivo=None):
        return self._anular("ingresos", ingreso_id, motivo)

    def registrar_ajuste(self, tipo, gramos, motivo=None, fecha=None):
        if tipo not in TIPOS_AJUSTE:
            return self._error(f"Tipo de ajuste desconocido: {tipo}", VALIDACION)
        try:
            gramos = int(gramos)
        except (TypeError, ValueError):
            return self._error("Los gramos tienen que ser un número entero",
                                   VALIDACION)
        if gramos <= 0:
            return self._error("Los gramos tienen que ser mayores que cero",
                                   VALIDACION)
        fecha = fecha or self.hoy()
        if not self._fecha_valida(fecha):
            return self._error(f"Fecha inválida: {fecha}", VALIDACION)

        costo_total = gramos * self.costo_promedio()
        try:
            with self._transaccion():
                cur = self.c.execute(
                    "INSERT INTO ajustes (fecha, tipo, gramos, costo_total_clp, motivo, creado_en) "
                    "VALUES (?,?,?,?,?,?)",
                    (fecha, tipo, gramos, costo_total, motivo, self.ahora()),
                )
        except sqlite3.IntegrityError as ex:
            return self._error_sql(ex)
        return {"ok": True, "id": cur.lastrowid, "costo_total_clp": costo_total}

    def anular_ajuste(self, ajuste_id, motivo=None):
        return self._anular("ajustes", ajuste_id, motivo)

    def distribuir(self, tipo, monto, fecha=None, nota=None):
        """Compatibilidad con el bot: retiro y ahorro son transferencias."""
        if tipo not in TIPOS_DISTRIBUCION:
            return self._error(f"Tipo desconocido: {tipo}", VALIDACION)
        if tipo == "retiro":
            return self.transferir("empresa", "bolsillo", "retiro_ganancia",
                                   monto, fecha=fecha, nota=nota)
        return self.transferir("empresa", "ahorro", "ahorro",
                               monto, fecha=fecha, nota=nota)

    def anular_distribucion(self, distribucion_id, motivo=None):
        """Solo para filas históricas; lo nuevo se anula como transferencia."""
        return self._anular("distribuciones", distribucion_id, motivo)

    # ------------------------------------------------------------------
    # Cuentas y transferencias
    # ------------------------------------------------------------------
    def saldos(self):
        filas = self.c.execute(
            "SELECT cuenta, saldo_clp FROM v_saldos_cuenta").fetchall()
        return {f["cuenta"]: int(f["saldo_clp"]) for f in filas}

    def saldo_cuenta(self, cuenta):
        fila = self.c.execute(
            "SELECT saldo_clp FROM v_saldos_cuenta WHERE cuenta = ?",
            (cuenta,),
        ).fetchone()
        return int(fila[0]) if fila else 0

    def transferir(self, desde, hacia, motivo, monto, fecha=None, nota=None):
        if desde not in CUENTAS or hacia not in CUENTAS:
            return self._error("Cuenta desconocida", VALIDACION)
        if desde == hacia:
            return self._error("No se puede transferir a la misma cuenta",
                               VALIDACION)
        motivo = (motivo or "").strip()
        permitidos = MOTIVOS_TRANSFERENCIA.get(f"{desde}->{hacia}")
        if not permitidos or motivo not in permitidos:
            return self._error("Ese motivo no corresponde a esa transferencia",
                               VALIDACION)
        try:
            monto = int(monto)
        except (TypeError, ValueError):
            return self._error("El monto tiene que ser un número entero",
                                   VALIDACION)
        if monto <= 0:
            return self._error("El monto tiene que ser mayor que cero",
                                   VALIDACION)
        fecha = fecha or self.hoy()
        if not self._fecha_valida(fecha):
            return self._error(f"Fecha inválida: {fecha}", VALIDACION)

        saldo_antes = self.saldo_cuenta(desde)
        if monto > saldo_antes:
            return self._error(
                f"En {desde} hay ${saldo_antes}; no puedes mover ${monto}",
                SALDO)
        try:
            with self._transaccion():
                cur = self.c.execute(
                    "INSERT INTO transferencias (fecha, desde, hacia, monto_clp, "
                    "motivo, nota, creado_en) VALUES (?,?,?,?,?,?,?)",
                    (fecha, desde, hacia, monto, motivo, nota, self.ahora()),
                )
        except sqlite3.IntegrityError as ex:
            return self._error_sql(
                ex, SALDO, "No hay saldo suficiente en la cuenta de origen")
        return {"ok": True, "id": cur.lastrowid, "saldos": self.saldos(),
                "saldo_antes": saldo_antes, "saldo_despues": saldo_antes - monto,
                "caja_antes": saldo_antes, "excede_caja": False}

    def anular_transferencia(self, transferencia_id, motivo=None):
        return self._anular("transferencias", transferencia_id, motivo)

    # ------------------------------------------------------------------
    # Consultas
    # ------------------------------------------------------------------
    def costo_promedio(self):
        return int(self.c.execute(
            "SELECT costo_gramo_clp FROM v_costo_promedio"
        ).fetchone()[0])

    def costo_promedio_con(self, gramos, monto):
        """Costo promedio que quedaría después de una compra, sin escribir nada."""
        aper = self.c.execute(
            "SELECT gramos, costo_total_clp FROM apertura_stock WHERE id = 1"
        ).fetchone()
        total = self.c.execute(
            "SELECT COALESCE(SUM(gramos), 0) AS g, "
            "       COALESCE(SUM(monto_clp), 0) AS m "
            "FROM compras WHERE anulada_en IS NULL"
        ).fetchone()
        g = (aper["gramos"] if aper else 0) + total["g"] + int(gramos)
        m = (aper["costo_total_clp"] if aper else 0) + total["m"] + int(monto)
        return int(round(m / g)) if g > 0 else 0

    def stock(self):
        gramos = int(self.c.execute("SELECT gramos FROM v_stock_actual").fetchone()[0])
        costo = self.costo_promedio()
        return {"gramos": gramos, "costo_gramo_clp": costo,
                "capital_clp": gramos * costo}

    def stock_historico(self):
        return int(self.c.execute(
            "SELECT costo_clp FROM v_stock_historico").fetchone()[0])

    def caja(self, periodo=None):
        periodo = periodo or self.hoy()[:7]
        fila = self.c.execute(
            "SELECT * FROM v_caja_mensual WHERE periodo = ?", (periodo,)
        ).fetchone()
        if fila:
            return dict(fila)
        return {"periodo": periodo, "entradas": 0, "compras": 0, "gastos": 0,
                "retiros": 0, "ahorro": 0, "inversiones": 0, "caja": 0}

    def ganancia(self, periodo=None):
        periodo = periodo or self.hoy()[:7]
        fila = self.c.execute(
            "SELECT * FROM v_ganancia_mensual WHERE periodo = ?", (periodo,)
        ).fetchone()
        if fila:
            return dict(fila)
        return {"periodo": periodo, "ventas": 0, "gramos": 0, "monto": 0,
                "costo": 0, "gastos": 0, "merma": 0, "ganancia": 0}

    def consumo_personal(self, periodo=None):
        """Gramos y costo de lo que salió sin venta (consumo, regalo, pérdida)."""
        periodo = periodo or self.hoy()[:7]
        fila = self.c.execute(
            "SELECT "
            " COALESCE(SUM(CASE WHEN tipo = 'faltante' THEN gramos ELSE -gramos END), 0) AS gramos, "
            " COALESCE(SUM(CASE WHEN tipo = 'faltante' THEN costo_total_clp "
            "                   ELSE -costo_total_clp END), 0) AS costo "
            "FROM ajustes WHERE anulada_en IS NULL AND substr(fecha, 1, 7) = ?",
            (periodo,),
        ).fetchone()
        return dict(fila)

    def donde_esta_la_plata(self):
        return dict(self.c.execute(
            "SELECT * FROM v_donde_esta_la_plata"
        ).fetchone())

    def resumen_cliente(self, persona_id):
        fila = self.c.execute(
            "SELECT * FROM v_resumen_cliente WHERE persona_id = ?", (persona_id,)
        ).fetchone()
        if not fila:
            return None
        d = dict(fila)
        d["dias_sin_comprar"] = self._dias_desde(d["ultima_compra"])
        d["ticket_promedio"] = (
            round(d["total_clp"] / d["compras"]) if d["compras"] else 0
        )
        return d

    def resumen_personal(self, periodo=None):
        periodo = periodo or self.hoy()[:7]
        fila = self.c.execute(
            "SELECT "
            " (SELECT COALESCE(SUM(monto_clp), 0) FROM ingresos "
            "  WHERE anulada_en IS NULL AND substr(fecha, 1, 7) = ?) AS ingresos, "
            " (SELECT COALESCE(SUM(monto_clp), 0) FROM transferencias "
            "  WHERE anulada_en IS NULL AND desde = 'empresa' AND hacia = 'bolsillo' "
            "    AND substr(fecha, 1, 7) = ?) AS retiros, "
            " (SELECT COALESCE(SUM(monto_clp), 0) FROM transferencias "
            "  WHERE anulada_en IS NULL AND hacia = 'ahorro' "
            "    AND substr(fecha, 1, 7) = ?) AS ahorro, "
            " (SELECT COALESCE(SUM(monto_clp), 0) FROM gastos_personales "
            "  WHERE anulada_en IS NULL AND substr(fecha, 1, 7) = ?) AS gastos",
            (periodo, periodo, periodo, periodo),
        ).fetchone()
        d = dict(fila)
        d["periodo"] = periodo
        flujo = self.c.execute(
            "SELECT COALESCE(neto_clp, 0) FROM v_flujo_cuenta_mensual "
            "WHERE cuenta = 'bolsillo' AND periodo = ?", (periodo,)
        ).fetchone()
        d["bolsillo_clp"] = int(flujo[0]) if flujo else 0
        d["bolsillo_saldo_clp"] = self.saldo_cuenta("bolsillo")
        return d

    def cuadre(self):
        return dict(self.c.execute("SELECT * FROM v_cuadre").fetchone())

    def capital_neto(self):
        return int(self.c.execute(
            "SELECT capital_clp FROM v_capital_aportado").fetchone()[0])

    def resumen_menu(self):
        hoy = self.hoy()
        ventas = self.c.execute(
            "SELECT COUNT(*) FROM ventas WHERE estado = 'confirmada' AND fecha = ?",
            (hoy,),
        ).fetchone()[0]
        pedidos_hoy = self.c.execute(
            "SELECT COUNT(*) FROM ventas WHERE estado = 'borrador' "
            "AND fecha_entrega IS NOT NULL AND fecha_entrega <= ?",
            (hoy,),
        ).fetchone()[0]
        pendientes = self.c.execute(
            "SELECT COUNT(*) FROM ventas WHERE estado = 'borrador'"
        ).fetchone()[0]
        return {"hoy": hoy, "ventas_hoy": ventas,
                "pedidos_hoy": pedidos_hoy, "pedidos_pendientes": pendientes}
