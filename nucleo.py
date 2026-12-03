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
from datetime import date, datetime, timedelta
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
# El transporte y el combustible van como gasto del negocio, aunque el viaje
# sea personal: el vehículo está al servicio del negocio.
CATEGORIAS_PERSONAL = ("comida", "ocio", "salud", "ropa", "otro")
MAX_CATEGORIA_GASTO = 40
AMBITOS_CATEGORIA = ("negocio", "personal")
# Los dibujos que la PWA sabe pintar (web/src/components/Icono.tsx).
ICONOS_CATEGORIA = (
    "transporte", "bolsa", "herramientas", "luz", "casa", "megafono",
    "comida", "ocio", "salud", "ropa", "telefono", "regalo", "hoja",
    "etiqueta",
)
TIPOS_INGRESO = ("trabajo", "regalo", "otro")
TIPOS_AJUSTE = ("faltante", "sobrante")
TIPOS_DISTRIBUCION = ("retiro", "ahorro")
CUENTAS = ("empresa", "bolsillo", "ahorro")

# Configuración que el dueño puede editar desde Ajustes. La lista es cerrada:
# el resto de las claves se cambia con la base o con una migración.
CLAVES_CONFIG_EDITABLES = {
    "precio_referencia_gramo": (1, 10_000_000),
    "stock_minimo_g": (0, 1_000_000),
}

# Lo mínimo que la API necesita para operar. Si falta algo de esto, el
# healthcheck responde 503 en vez de dejar pasar una base incompleta.
TABLAS_REQUERIDAS = (
    "config", "_migraciones", "operaciones_idempotentes", "cuentas",
    "transferencias", "aperturas", "apertura_saldos", "apertura_stock",
    "personas", "ventas", "pagos", "compras", "gastos",
    "gastos_personales", "ingresos", "ajustes", "lotes", "consumos_lote",
    "distribuciones", "categorias",
)

VISTAS_REQUERIDAS = (
    "v_lotes_restantes", "v_costo_promedio", "v_stock_actual",
    "v_stock_historico", "v_stock_promedio", "v_ventas_mensuales",
    "v_ganancia_mensual", "v_caja_mensual", "v_por_cobrar",
    "v_resumen_cliente", "v_movimientos_cuenta", "v_saldos_cuenta",
    "v_flujo_cuenta_mensual", "v_capital_aportado", "v_utilidad_retenida",
    "v_cuadre", "v_donde_esta_la_plata", "v_pedidos",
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
        # WAL: lectores y escritores no se bloquean entre sí. La API abre una
        # conexión por pedido; con WAL + busy_timeout la contención es corta.
        self.c.execute("PRAGMA journal_mode = WAL")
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

    def actualizar_config(self, valores):
        """Cambia solo las claves editables y devuelve los valores guardados.

        No reescribe ventas ni movimientos: el precio nuevo vale para las
        próximas ventas y para valorizar el stock actual.
        """
        if not isinstance(valores, dict) or not valores:
            return self._error("No hay cambios para guardar", VALIDACION)

        limpios = {}
        for clave, valor in valores.items():
            if clave == "nombre_negocio":
                if not isinstance(valor, str) or len(valor.strip()) > 40:
                    return self._error(
                        "El nombre del negocio admite hasta 40 caracteres",
                        VALIDACION)
                limpios[clave] = valor.strip()
                continue
            if clave not in CLAVES_CONFIG_EDITABLES:
                return self._error(
                    f"Configuración no editable: {clave}", VALIDACION)
            if isinstance(valor, bool) or not isinstance(valor, int):
                return self._error(
                    f"config.{clave} tiene que ser un número entero",
                    VALIDACION)
            minimo, maximo = CLAVES_CONFIG_EDITABLES[clave]
            if not minimo <= valor <= maximo:
                return self._error(
                    f"config.{clave} tiene que estar entre {minimo} y {maximo}",
                    VALIDACION)
            if self._cfg(clave) is None:
                return self._error(f"Falta config.{clave}", INTERNO)
            limpios[clave] = valor

        with self._transaccion():
            for clave, valor in limpios.items():
                self.c.execute(
                    "UPDATE config SET valor = ? WHERE clave = ?",
                    (str(valor), clave),
                )
        return {"ok": True, "config": limpios}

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
                self._sincronizar_lote_apertura(gramos, costo)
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
    # Lotes: el costo de una venta sale de los gramos que consume
    # ------------------------------------------------------------------
    def _lotes_disponibles(self):
        return self.c.execute(
            "SELECT id, fecha, prioridad, gramos_restantes, costo_restante_clp "
            "FROM v_lotes_restantes WHERE gramos_restantes > 0 "
            "ORDER BY fecha, prioridad, id"
        ).fetchall()

    def _costo_fifo(self, gramos):
        """Costo de `gramos` consumiendo lotes del más antiguo al más nuevo.

        Devuelve (costo_total, detalle). El detalle trae un diccionario por
        lote con lote_id, gramos y costo. Si la venta supera el stock, el
        excedente se cuelga del último lote con stock (o del último lote)
        para que el stock quede negativo y no se invente un costo.
        """
        restante = int(gramos)
        detalle = []
        costo_total = 0
        lotes = self._lotes_disponibles()
        ultimo = None
        for lote in lotes:
            if restante <= 0:
                break
            disponible = int(lote["gramos_restantes"])
            if disponible <= 0:
                continue
            toma = min(disponible, restante)
            if toma == disponible:
                costo = int(lote["costo_restante_clp"])
            else:
                costo = round(int(lote["costo_restante_clp"])
                              * toma / disponible)
            detalle.append({"lote_id": int(lote["id"]),
                            "gramos": toma, "costo": costo})
            costo_total += costo
            restante -= toma
            ultimo = lote

        if restante > 0:
            if ultimo is not None:
                base = ultimo
                costo_unitario = round(
                    int(ultimo["costo_restante_clp"])
                    / int(ultimo["gramos_restantes"]))
            else:
                base = self.c.execute(
                    "SELECT id FROM lotes "
                    "ORDER BY fecha DESC, prioridad DESC, id DESC LIMIT 1"
                ).fetchone()
                costo_unitario = self.costo_promedio()
            costo = restante * costo_unitario
            if base is not None:
                detalle.append({"lote_id": int(base["id"]),
                                "gramos": restante, "costo": costo})
            costo_total += costo

        return costo_total, detalle

    def _costo_reposicion(self):
        """Costo por gramo para valorar un sobrante.

        Usa el costo del lote más antiguo con stock (el próximo que se
        vendería). Si no hay stock, el costo del último lote conocido.
        """
        fila = self.c.execute(
            "SELECT gramos_restantes, costo_restante_clp "
            "FROM v_lotes_restantes WHERE gramos_restantes > 0 "
            "ORDER BY fecha, prioridad, id LIMIT 1"
        ).fetchone()
        if fila:
            return round(int(fila["costo_restante_clp"])
                         / int(fila["gramos_restantes"]))
        fila = self.c.execute(
            "SELECT gramos, costo_total_clp FROM lotes "
            "ORDER BY fecha DESC, prioridad DESC, id DESC LIMIT 1"
        ).fetchone()
        if fila and int(fila["gramos"]) > 0:
            return round(int(fila["costo_total_clp"]) / int(fila["gramos"]))
        return 0

    def _insertar_consumos(self, detalle, venta_id=None, ajuste_id=None):
        for parte in detalle:
            self.c.execute(
                "INSERT INTO consumos_lote "
                "(lote_id, venta_id, ajuste_id, gramos, costo_clp, creado_en) "
                "VALUES (?,?,?,?,?,?)",
                (parte["lote_id"], venta_id, ajuste_id, parte["gramos"],
                 parte["costo"], self.ahora()))

    def _consumos_activos_de_lote(self, origen, origen_id):
        return self.c.execute(
            "SELECT 1 FROM consumos_lote c JOIN lotes l ON l.id = c.lote_id "
            "WHERE l.origen = ? AND l.origen_id = ? AND ("
            "  (c.venta_id IS NOT NULL AND EXISTS ("
            "     SELECT 1 FROM ventas v WHERE v.id = c.venta_id "
            "     AND v.estado = 'confirmada'))"
            "  OR (c.ajuste_id IS NOT NULL AND EXISTS ("
            "     SELECT 1 FROM ajustes a WHERE a.id = c.ajuste_id "
            "     AND a.anulada_en IS NULL))"
            ") LIMIT 1",
            (origen, origen_id),
        ).fetchone() is not None

    def _sincronizar_lote_apertura(self, gramos, costo):
        fecha = self.c.execute(
            "SELECT fecha FROM aperturas WHERE id = 1").fetchone()
        if not fecha:
            return
        self.c.execute(
            "INSERT INTO lotes "
            "(origen, origen_id, fecha, prioridad, gramos, costo_total_clp, creado_en) "
            "VALUES ('apertura', 1, ?, 0, ?, ?, ?) "
            "ON CONFLICT(origen, origen_id) DO UPDATE SET "
            "fecha = excluded.fecha, gramos = excluded.gramos, "
            "costo_total_clp = excluded.costo_total_clp",
            (fecha["fecha"], gramos, costo, self.ahora()))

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

    def _anular(self, tabla, registro_id, motivo, compensacion=None):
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
                if compensacion is not None:
                    compensacion()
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
    def _calcular_venta(self, gramos, monto=None):
        """La cuenta interna de una venta, con el detalle de lotes."""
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

        costo_total, detalle = self._costo_fifo(gramos)
        costo_gramo = round(costo_total / gramos) if gramos else 0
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
            "hay_costo": costo_total > 0,
            "detalle": detalle,
        }

    def calcular_venta(self, gramos, monto=None):
        """Calcula una venta sin escribir nada, sin el detalle interno."""
        resultado = self._calcular_venta(gramos, monto)
        if resultado.get("ok"):
            resultado.pop("detalle", None)
        return resultado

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
        if estado == "confirmada" and calc["monto_clp"] <= 0:
            return self._error(
                "Una venta de $0 no existe: usa Ajuste para un regalo o "
                "consumo propio.", VALIDACION)

        try:
            with self._transaccion():
                # Se recalcula dentro del lock: el costo se congela con los
                # lotes que realmente se consumen en este instante.
                calc = self._calcular_venta(gramos, monto)
                if not calc["ok"]:
                    return calc
                detalle = calc.pop("detalle", [])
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
                if estado == "confirmada":
                    self._insertar_consumos(detalle, venta_id=venta_id)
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

        if v["monto_clp"] <= 0:
            return self._error(
                "Una venta de $0 no existe: usa Ajuste para un regalo o "
                "consumo propio.", VALIDACION)

        # El costo se congela al confirmar, no al anotar el pedido.
        calc = self.calcular_venta(v["gramos"], v["monto_clp"])
        if not calc["ok"]:
            return calc

        try:
            with self._transaccion():
                calc = self._calcular_venta(v["gramos"], v["monto_clp"])
                if not calc["ok"]:
                    return calc
                detalle = calc.pop("detalle", [])
                numero = self._siguiente_numero_mes(fecha)
                self.c.execute(
                    "UPDATE ventas SET fecha = ?, estado = 'confirmada', "
                    "costo_total_clp = ?, forma_pago = ?, numero_mes = ?, "
                    "actualizada_en = ? WHERE id = ?",
                    (fecha, calc["costo_total_clp"], forma_pago, numero,
                     self.ahora(), venta_id),
                )
                self._insertar_consumos(detalle, venta_id=venta_id)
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
                # Una venta anterior a la migración no tiene consumos de lote:
                # se devuelve su stock con un lote de compensación.
                if v["estado"] == "confirmada" and not self.c.execute(
                        "SELECT 1 FROM consumos_lote WHERE venta_id = ?",
                        (venta_id,)).fetchone():
                    self.c.execute(
                        "INSERT INTO lotes "
                        "(origen, origen_id, fecha, prioridad, gramos, "
                        " costo_total_clp, creado_en) "
                        "VALUES ('anulacion_venta', ?, ?, 0, ?, ?, ?)",
                        (venta_id, self.hoy(), int(v["gramos"]),
                         int(v["costo_total_clp"]), self.ahora()))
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
        datos["saldo"] = (
            datos["monto_clp"] - datos["pagado"]
            if datos["estado"] == "confirmada" else 0)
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

    def listar_deudas(self, pagina=1, por_pagina=6, persona_id=None):
        pagina = max(1, int(pagina))
        filtro = ""
        params = []
        if persona_id is not None:
            filtro = " WHERE persona_id = ?"
            params.append(int(persona_id))
        total = self.c.execute(
            f"SELECT COUNT(*) FROM v_por_cobrar{filtro}", params
        ).fetchone()[0]
        total_clp = int(self.c.execute(
            f"SELECT COALESCE(SUM(saldo), 0) FROM v_por_cobrar{filtro}",
            params,
        ).fetchone()[0])
        filas = self.c.execute(
            f"SELECT * FROM v_por_cobrar{filtro} ORDER BY fecha LIMIT ? OFFSET ?",
            params + [por_pagina, (pagina - 1) * por_pagina],
        ).fetchall()
        return {
            "items": [dict(f) for f in filas],
            "total": total,
            "total_deuda_clp": total_clp,
            "pagina": pagina,
            "paginas": max(1, (total + por_pagina - 1) // por_pagina),
        }

    def deudas_total(self):
        return self.c.execute(
            "SELECT COALESCE(SUM(saldo), 0) FROM v_por_cobrar"
        ).fetchone()[0]

    # ------------------------------------------------------------------
    # Billeteras: el resumen de una cuenta para su página
    # ------------------------------------------------------------------
    def flujo_mes(self, periodo=None):
        periodo = periodo or self.hoy()[:7]
        base = {"empresa": 0, "bolsillo": 0, "ahorro": 0}
        for fila in self.c.execute(
                "SELECT cuenta, COALESCE(neto_clp, 0) AS neto "
                "FROM v_flujo_cuenta_mensual WHERE periodo = ?",
                (periodo,)):
            if fila["cuenta"] in base:
                base[fila["cuenta"]] = int(fila["neto"])
        return base

    def _ultimos_periodos(self, meses=6):
        hoy = self.hoy()
        anio, mes = int(hoy[:4]), int(hoy[5:7])
        periodos = []
        for i in range(meses - 1, -1, -1):
            m = mes - i
            a = anio
            while m <= 0:
                m += 12
                a -= 1
            periodos.append(f"{a:04d}-{m:02d}")
        return periodos

    def serie_negocio(self, meses=6):
        """Ventas, costo, gastos y ganancia de los últimos meses."""
        meses = max(1, min(int(meses), 24))
        periodos = self._ultimos_periodos(meses)
        filas = {
            fila["periodo"]: fila for fila in self.c.execute(
                "SELECT periodo, ventas, gramos, monto, costo, gastos, "
                "merma, ganancia FROM v_ganancia_mensual")
        }
        serie = []
        for periodo in periodos:
            fila = filas.get(periodo)
            monto = int(fila["monto"]) if fila else 0
            ganancia = int(fila["ganancia"]) if fila else 0
            serie.append({
                "periodo": periodo,
                "ventas": int(fila["ventas"]) if fila else 0,
                "gramos": int(fila["gramos"]) if fila else 0,
                "monto": monto,
                "costo": int(fila["costo"]) if fila else 0,
                "gastos": int(fila["gastos"]) if fila else 0,
                "merma": int(fila["merma"]) if fila else 0,
                "ganancia": ganancia,
                "margen_pct": round(100 * ganancia / monto, 1) if monto else 0,
            })
        return serie

    def stock_serie(self, meses=6):
        """Serie histórica de stock: gramos, costo y precio de referencia por mes.
        
        Como no tenemos snapshots mensuales del stock, mostramos el stock actual
        solo en el mes actual y 0 en los anteriores. En el futuro se podría
        calcular reconstruyendo desde los lotes.
        """
        meses = max(1, min(int(meses), 24))
        periodos = self._ultimos_periodos(meses)
        # Obtener el precio de referencia actual
        referencia = self._cfg_int("precio_referencia_gramo")
        stock_actual = self.stock()
        hoy = self.hoy()[:7]
        serie = []
        for periodo in periodos:
            if periodo == hoy:
                serie.append({
                    "periodo": periodo,
                    "gramos": stock_actual["gramos"],
                    "costo_clp": stock_actual["capital_clp"],
                    "precio_referencia_gramo": referencia,
                })
            else:
                serie.append({
                    "periodo": periodo,
                    "gramos": 0,
                    "costo_clp": 0,
                    "precio_referencia_gramo": referencia,
                })
        return serie

    def gastos_categoria(self, periodo=None):
        periodo = periodo or self.hoy()[:7]
        return [
            {"categoria": fila["categoria"],
             "monto_clp": int(fila["monto_clp"])}
            for fila in self.c.execute(
                "SELECT COALESCE(NULLIF(TRIM(categoria_detalle), ''), categoria) "
                "  AS categoria, SUM(monto_clp) AS monto_clp FROM gastos "
                "WHERE anulada_en IS NULL AND substr(fecha, 1, 7) = ? "
                "GROUP BY 1 ORDER BY monto_clp DESC",
                (periodo,))
        ]

    def pedidos_pendientes(self):
        return int(self.c.execute(
            "SELECT COUNT(*) FROM ventas WHERE estado = 'borrador'"
        ).fetchone()[0])

    def pedidos_pendientes_clp(self):
        return int(self.c.execute(
            "SELECT COALESCE(SUM(monto_clp), 0) FROM ventas "
            "WHERE estado = 'borrador'"
        ).fetchone()[0])

    def por_cobrar_pedidos_clp(self):
        """Parte de la deuda que viene de un pedido confirmado."""
        return int(self.c.execute(
            "SELECT COALESCE(SUM(d.saldo), 0) FROM v_por_cobrar d "
            "JOIN ventas v ON v.id = d.venta_id "
            "WHERE v.fecha_entrega IS NOT NULL"
        ).fetchone()[0])

    def deudores(self, limite=3):
        """Quién debe más, sumando sus ventas impagas; para el Inicio."""
        return [dict(f) for f in self.c.execute(
            "SELECT persona_id, alias, SUM(saldo) AS deuda_clp, "
            "       COUNT(*) AS ventas, MIN(fecha) AS desde "
            "FROM v_por_cobrar WHERE persona_id IS NOT NULL "
            "GROUP BY persona_id ORDER BY deuda_clp DESC, desde LIMIT ?",
            (limite,))]

    def clientes_con_deuda(self):
        return int(self.c.execute(
            "SELECT COUNT(DISTINCT persona_id) FROM v_por_cobrar"
        ).fetchone()[0])

    def personal_categorias(self, periodo=None):
        """Gastos e ingresos personales del mes agrupados por categoría."""
        periodo = periodo or self.hoy()[:7]
        gastos = [
            {"categoria": fila["categoria"],
             "monto_clp": int(fila["monto_clp"])}
            for fila in self.c.execute(
                "SELECT COALESCE(NULLIF(TRIM(categoria_detalle), ''), categoria) "
                "  AS categoria, SUM(monto_clp) AS monto_clp "
                "FROM gastos_personales WHERE anulada_en IS NULL "
                "  AND substr(fecha, 1, 7) = ? GROUP BY 1 "
                "ORDER BY monto_clp DESC",
                (periodo,))
        ]
        ingresos = [
            {"categoria": fila["categoria"],
             "monto_clp": int(fila["monto_clp"])}
            for fila in self.c.execute(
                "SELECT COALESCE(NULLIF(TRIM(categoria_detalle), ''), tipo) "
                "  AS categoria, SUM(monto_clp) AS monto_clp "
                "FROM ingresos WHERE anulada_en IS NULL "
                "  AND substr(fecha, 1, 7) = ? GROUP BY 1 "
                "ORDER BY monto_clp DESC",
                (periodo,))
        ]
        return {"gastos": gastos, "ingresos": ingresos}

    def historial_cliente(self, persona_id, limite=6):
        """Últimas ventas y pedidos de un cliente, para su ficha."""
        limite = max(1, min(int(limite), 20))
        return [
            dict(fila) for fila in self.c.execute(
                "SELECT v.id, v.fecha, v.fecha_entrega, v.gramos, v.monto_clp, "
                "       v.estado, v.forma_pago, "
                "       COALESCE(SUM(p.monto_clp), 0) AS pagado, "
                "       v.monto_clp - COALESCE(SUM(p.monto_clp), 0) AS saldo "
                "FROM ventas v "
                "LEFT JOIN pagos p ON p.venta_id = v.id AND p.anulada_en IS NULL "
                "WHERE v.persona_id = ? AND v.estado IN ('borrador', 'confirmada') "
                "GROUP BY v.id "
                "ORDER BY v.fecha DESC, v.id DESC LIMIT ?",
                (persona_id, limite),
            )
        ]

    def ventas_historial(self, periodo=None, meses=0):
        """
        Historial de ventas confirmadas para la pantalla de Ventas.
        - periodo: 'mes' (mes actual) o '6m' (últimos 6 meses)
        - meses: para compatibilidad, si se usa en lugar de periodo
        """
        hoy = self.hoy()
        if periodo == '6m' or (periodo is None and meses == 6):
            # Últimos 6 meses
            anio, mes = int(hoy[:4]), int(hoy[5:7])
            periodos = []
            for i in range(5, -1, -1):
                m = mes - i
                a = anio
                while m <= 0:
                    m += 12
                    a -= 1
                periodos.append(f"{a:04d}-{m:02d}")
            filtro = "WHERE v.estado = 'confirmada' AND substr(v.fecha, 1, 7) IN (" + ",".join("?" for _ in periodos) + ")"
            params = periodos
        else:
            # Mes actual por defecto
            mes_actual = hoy[:7]
            filtro = "WHERE v.estado = 'confirmada' AND substr(v.fecha, 1, 7) = ?"
            params = [mes_actual]

        filas = self.c.execute(
            f"SELECT v.id, v.fecha, v.gramos, v.monto_clp, v.costo_total_clp, "
            f"       v.forma_pago, v.numero_mes, p.alias, "
            f"       COALESCE(SUM(pa.monto_clp), 0) AS pagado, "
            f"       v.monto_clp - COALESCE(SUM(pa.monto_clp), 0) AS saldo "
            f"FROM ventas v "
            f"LEFT JOIN personas p ON p.id = v.persona_id "
            f"LEFT JOIN pagos pa ON pa.venta_id = v.id AND pa.anulada_en IS NULL "
            f"{filtro} "
            f"GROUP BY v.id "
            f"ORDER BY v.fecha DESC, v.id DESC",
            params,
        ).fetchall()
        return [dict(f) for f in filas]

    def billetera_resumen(self, cuenta, meses=6):
        if cuenta not in CUENTAS:
            return None
        meses = max(1, min(int(meses), 24))
        periodos = self._ultimos_periodos(meses)
        filas = {
            fila["periodo"]: fila for fila in self.c.execute(
                "SELECT periodo, entradas_clp, salidas_clp, neto_clp "
                "FROM v_flujo_cuenta_mensual WHERE cuenta = ?", (cuenta,))
        }
        serie = []
        for periodo in periodos:
            fila = filas.get(periodo)
            serie.append({
                "periodo": periodo,
                "entradas_clp": int(fila["entradas_clp"]) if fila else 0,
                "salidas_clp": int(fila["salidas_clp"]) if fila else 0,
                "neto_clp": int(fila["neto_clp"]) if fila else 0,
            })

        movimientos = []
        for fila in self.c.execute(
                "SELECT signo, monto_clp, fecha, tipo, origen_id "
                "FROM v_movimientos_cuenta WHERE cuenta = ? "
                "ORDER BY fecha DESC, origen_id DESC LIMIT 8", (cuenta,)):
            movimientos.append({
                "fecha": fila["fecha"],
                "tipo": fila["tipo"],
                "signo": int(fila["signo"]),
                "monto_clp": int(fila["monto_clp"]),
                "detalle": self._detalle_movimiento_cuenta(fila),
                "origen_id": int(fila["origen_id"]),
            })

        resultado = {
            "cuenta": cuenta,
            "saldo_clp": self.saldo_cuenta(cuenta),
            "mes": serie[-1],
            "serie": serie,
            "movimientos": movimientos,
        }
        if cuenta == "bolsillo":
            resultado["personal_categorias"] = self.personal_categorias()
        if cuenta == "empresa":
            stock = self.stock()
            referencia = self._cfg_int("precio_referencia_gramo")
            resultado["empresa"] = {
                "por_cobrar_clp": self.deudas_total(),
                "stock_gramos": stock["gramos"],
                "stock_costo_clp": stock["capital_clp"],
                "precio_referencia_gramo": referencia,
                "stock_venta_clp": stock["gramos"] * referencia,
                "ganancia": self.ganancia(),
                "caja": self.caja(),
                "serie_negocio": self.serie_negocio(meses),
                "gastos_categoria": self.gastos_categoria(),
                "pedidos_pendientes": self.pedidos_pendientes(),
                "pedidos_pendientes_clp": self.pedidos_pendientes_clp(),
                "pedidos_hoy": self.resumen_menu()["pedidos_hoy"],
                "por_cobrar_pedidos_clp": self.por_cobrar_pedidos_clp(),
                "clientes_con_deuda": self.clientes_con_deuda(),
                "dias_stock": self.dias_stock(),
                "stock_minimo_g": self._cfg_int("stock_minimo_g"),
                "alerta_stock": self.alerta_stock(),
            }
        return resultado

    def _detalle_movimiento_cuenta(self, fila):
        tipo = fila["tipo"]
        oid = fila["origen_id"]
        if tipo == "pago":
            r = self.c.execute(
                "SELECT p.alias FROM pagos pa "
                "LEFT JOIN ventas v ON v.id = pa.venta_id "
                "LEFT JOIN personas p ON p.id = v.persona_id "
                "WHERE pa.id = ?", (oid,)).fetchone()
            return f"Pago · {r['alias']}" if r and r["alias"] else "Pago"
        if tipo == "compra":
            r = self.c.execute(
                "SELECT proveedor FROM compras WHERE id = ?", (oid,)).fetchone()
            return f"Compra · {r['proveedor']}" if r and r["proveedor"] else "Compra"
        if tipo == "gasto":
            r = self.c.execute(
                "SELECT categoria, categoria_detalle FROM gastos WHERE id = ?",
                (oid,)).fetchone()
            return (f"Costo · {r['categoria_detalle'] or r['categoria']}"
                    if r else "Costo")
        if tipo == "gasto_personal":
            r = self.c.execute(
                "SELECT categoria, categoria_detalle FROM gastos_personales "
                "WHERE id = ?", (oid,)).fetchone()
            return (f"Gasto personal · {r['categoria_detalle'] or r['categoria']}"
                    if r
                    else "Gasto personal")
        if tipo == "ingreso":
            r = self.c.execute(
                "SELECT tipo FROM ingresos WHERE id = ?", (oid,)).fetchone()
            return f"Ingreso · {r['tipo']}" if r else "Ingreso"
        if tipo == "transferencia":
            r = self.c.execute(
                "SELECT desde, hacia, motivo FROM transferencias WHERE id = ?",
                (oid,)).fetchone()
            if not r:
                return "Transferencia"
            etiquetas = {
                "retiro_ganancia": "Retiro a bolsillo",
                "devolucion_inversion": "Devolución de inversión",
                "otro_retiro": "Otro retiro",
                "inversion": "Inversión a empresa",
                "ahorro": "Ahorro",
                "desahorro": "Desahorro",
            }
            return etiquetas.get(r["motivo"], r["motivo"])
        return tipo

    # ------------------------------------------------------------------
    # Movimientos: el historial unificado para poder anular lo de ayer
    # ------------------------------------------------------------------
    # Los pagos no aparecen sueltos: viven dentro de su venta, y anular
    # la venta los anula en cascada. Los borradores tampoco: son pedidos.
    _UNION_MOVIMIENTOS = """
      SELECT 'venta' AS tipo, v.id, v.fecha, v.creada_en AS creado,
             v.monto_clp, v.gramos,
             CASE WHEN v.estado = 'anulada' THEN 1 ELSE 0 END AS anulado,
             COALESCE(p.alias, 'Anónimo') AS detalle,
             'empresa' AS cuenta
      FROM ventas v LEFT JOIN personas p ON p.id = v.persona_id
      WHERE v.estado = 'confirmada'
         OR (v.estado = 'anulada' AND v.numero_mes IS NOT NULL)
      UNION ALL
      SELECT 'compra', id, fecha, creado_en, monto_clp, gramos,
             CASE WHEN anulada_en IS NULL THEN 0 ELSE 1 END,
             COALESCE(proveedor, ''), 'empresa'
      FROM compras
      UNION ALL
      SELECT 'gasto', id, fecha, creado_en, monto_clp, NULL,
             CASE WHEN anulada_en IS NULL THEN 0 ELSE 1 END,
             COALESCE(NULLIF(TRIM(categoria_detalle), ''), categoria),
             'empresa'
      FROM gastos
      UNION ALL
      SELECT 'gasto_personal', id, fecha, creado_en, monto_clp, NULL,
             CASE WHEN anulada_en IS NULL THEN 0 ELSE 1 END,
             COALESCE(NULLIF(TRIM(categoria_detalle), ''), categoria),
             'bolsillo'
      FROM gastos_personales
      UNION ALL
      SELECT 'ingreso', id, fecha, creado_en, monto_clp, NULL,
             CASE WHEN anulada_en IS NULL THEN 0 ELSE 1 END,
             COALESCE(NULLIF(TRIM(categoria_detalle), ''), tipo),
             'bolsillo'
      FROM ingresos
      UNION ALL
      SELECT 'ajuste', id, fecha, creado_en, NULL, gramos,
             CASE WHEN anulada_en IS NULL THEN 0 ELSE 1 END,
             CASE WHEN tipo = 'faltante' THEN 'salida'
                  WHEN tipo = 'sobrante' THEN 'entrada'
                  ELSE tipo END || ': ' || COALESCE(motivo, ''),
             'stock'
      FROM ajustes
      UNION ALL
      SELECT 'transferencia', id, fecha, creado_en, monto_clp, NULL,
             CASE WHEN anulada_en IS NULL THEN 0 ELSE 1 END,
             desde || ' → ' || hacia || ' · ' || motivo,
             desde || ' → ' || hacia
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
                self.c.execute(
                    "INSERT INTO lotes "
                    "(origen, origen_id, fecha, prioridad, gramos, "
                    "costo_total_clp, creado_en) "
                    "VALUES ('compra', ?, ?, 1, ?, ?, ?)",
                    (cur.lastrowid, fecha, gramos, monto, self.ahora()),
                )
        except sqlite3.IntegrityError as ex:
            return self._error_sql(ex)

        despues = self.saldos()
        return self._con_advertencias(
            {"ok": True, "compra_id": cur.lastrowid},
            self._advertencias_saldo(antes, despues, ("empresa",)))

    def anular_compra(self, compra_id, motivo=None):
        if self._consumos_activos_de_lote("compra", compra_id):
            return self._error(
                "Esa compra ya surtió ventas o ajustes: anula primero esos "
                "movimientos", ESTADO)
        tiene_lote = self.c.execute(
            "SELECT 1 FROM lotes WHERE origen = 'compra' AND origen_id = ?",
            (compra_id,)).fetchone()
        compensacion = None
        if not tiene_lote:
            fila = self.c.execute(
                "SELECT gramos, monto_clp FROM compras WHERE id = ?",
                (compra_id,)).fetchone()
            if fila:
                gramos = int(fila["gramos"])
                monto = int(fila["monto_clp"])

                def compensacion():
                    self.c.execute(
                        "INSERT INTO lotes "
                        "(origen, origen_id, fecha, prioridad, gramos, "
                        " costo_total_clp, creado_en) "
                        "VALUES ('anulacion_compra', ?, ?, 0, ?, ?, ?)",
                        (compra_id, self.hoy(), -gramos, -monto,
                         self.ahora()))
        return self._anular("compras", compra_id, motivo, compensacion)

    def proveedores_recientes(self, limite=2):
        filas = self.c.execute(
            "SELECT proveedor, MAX(fecha) AS ultima FROM compras "
            "WHERE anulada_en IS NULL AND proveedor IS NOT NULL AND proveedor <> '' "
            "GROUP BY proveedor ORDER BY ultima DESC LIMIT ?",
            (limite,),
        ).fetchall()
        return [f["proveedor"] for f in filas]

    def _detalle_categoria(self, detalle):
        """Valida el nombre libre de la categoría 'Otro'."""
        if not detalle:
            return None, None
        if not isinstance(detalle, str):
            return None, self._error(
                "El nombre de la categoría tiene que ser texto", VALIDACION)
        limpio = detalle.strip()
        if not limpio:
            return None, None
        if len(limpio) > MAX_CATEGORIA_GASTO:
            return None, self._error(
                f"El nombre no puede pasar de {MAX_CATEGORIA_GASTO} caracteres",
                VALIDACION)
        if any(ord(caracter) < 32 for caracter in limpio):
            return None, self._error(
                "El nombre tiene caracteres inválidos", VALIDACION)
        return limpio, None

    def registrar_gasto(self, categoria, monto, fecha=None, nota=None,
                        categoria_detalle=None):
        if categoria not in CATEGORIAS_GASTO:
            return self._error(f"Categoría desconocida: {categoria}", VALIDACION)
        detalle = None
        if categoria == "otro":
            detalle, error = self._detalle_categoria(categoria_detalle)
            if error:
                return error
        return self._registrar_salida(
            "gastos", categoria, monto, fecha, nota, detalle)

    def anular_gasto(self, gasto_id, motivo=None):
        return self._anular("gastos", gasto_id, motivo)

    def registrar_gasto_personal(self, categoria, monto, fecha=None, nota=None,
                                 categoria_detalle=None):
        if categoria not in CATEGORIAS_PERSONAL:
            return self._error(f"Categoría desconocida: {categoria}", VALIDACION)
        detalle = None
        if categoria == "otro":
            detalle, error = self._detalle_categoria(categoria_detalle)
            if error:
                return error
        return self._registrar_salida(
            "gastos_personales", categoria, monto, fecha, nota, detalle)

    def anular_gasto_personal(self, gasto_id, motivo=None):
        return self._anular("gastos_personales", gasto_id, motivo)

    def categorias(self):
        filas = self.c.execute(
            "SELECT id, ambito, codigo, nombre, icono FROM categorias "
            "WHERE archivada = 0 ORDER BY ambito, orden, id").fetchall()
        return [dict(f) for f in filas]

    def crear_categoria(self, ambito, nombre, icono):
        """Agrega una categoría propia; si estaba archivada, vuelve."""
        if ambito not in AMBITOS_CATEGORIA:
            return self._error(f"Ámbito desconocido: {ambito}", VALIDACION)
        if icono not in ICONOS_CATEGORIA:
            return self._error(f"Dibujo desconocido: {icono}", VALIDACION)
        limpio, error = self._detalle_categoria(nombre)
        if error:
            return error
        if not limpio or limpio.lower() == "otro":
            return self._error("Escribe el nombre de la categoría", VALIDACION)
        with self._transaccion():
            previa = self.c.execute(
                "SELECT id, archivada FROM categorias "
                "WHERE ambito = ? AND nombre = ? COLLATE NOCASE",
                (ambito, limpio)).fetchone()
            if previa and not previa["archivada"]:
                return self._error("Esa categoría ya existe", CONFLICTO)
            if previa:
                self.c.execute(
                    "UPDATE categorias SET archivada = 0, icono = ? "
                    "WHERE id = ?", (icono, previa["id"]))
                nuevo = previa["id"]
            else:
                nuevo = self.c.execute(
                    "INSERT INTO categorias (ambito, nombre, icono) "
                    "VALUES (?,?,?)", (ambito, limpio, icono)).lastrowid
        return {"ok": True, "id": nuevo, "nombre": limpio}

    def archivar_categoria(self, categoria_id):
        """La quita de las opciones; los gastos ya anotados no cambian."""
        with self._transaccion():
            cur = self.c.execute(
                "UPDATE categorias SET archivada = 1 "
                "WHERE id = ? AND archivada = 0", (categoria_id,))
        if not cur.rowcount:
            return self._error("No existe esa categoría", NO_ENCONTRADO)
        return {"ok": True, "id": categoria_id}

    def _registrar_salida(self, tabla, categoria, monto, fecha, nota,
                          categoria_detalle=None):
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
                    f"INSERT INTO {tabla} "
                    "(fecha, categoria, categoria_detalle, monto_clp, nota, creado_en) "
                    "VALUES (?,?,?,?,?,?)",
                    (fecha, categoria, categoria_detalle, monto, nota,
                     self.ahora()),
                )
        except sqlite3.IntegrityError as ex:
            return self._error_sql(ex)

        despues = self.saldos()
        return self._con_advertencias(
            {"ok": True, "id": cur.lastrowid},
            self._advertencias_saldo(antes, despues, (cuenta,)))

    def registrar_ingreso(self, tipo, monto, fecha=None, nota=None,
                          categoria_detalle=None):
        if tipo not in TIPOS_INGRESO:
            return self._error(f"Tipo desconocido: {tipo}", VALIDACION)
        detalle = None
        if tipo == "otro":
            detalle, error = self._detalle_categoria(categoria_detalle)
            if error:
                return error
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
                    "INSERT INTO ingresos "
                    "(fecha, tipo, categoria_detalle, monto_clp, nota, creado_en) "
                    "VALUES (?,?,?,?,?,?)",
                    (fecha, tipo, detalle, monto, nota, self.ahora()),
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

        try:
            with self._transaccion():
                if tipo == "faltante":
                    costo_total, detalle = self._costo_fifo(gramos)
                else:
                    costo_total = gramos * self._costo_reposicion()
                    detalle = []
                cur = self.c.execute(
                    "INSERT INTO ajustes (fecha, tipo, gramos, costo_total_clp, motivo, creado_en) "
                    "VALUES (?,?,?,?,?,?)",
                    (fecha, tipo, gramos, costo_total, motivo, self.ahora()),
                )
                ajuste_id = cur.lastrowid
                if tipo == "faltante":
                    self._insertar_consumos(detalle, ajuste_id=ajuste_id)
                else:
                    self.c.execute(
                        "INSERT INTO lotes "
                        "(origen, origen_id, fecha, prioridad, gramos, "
                        "costo_total_clp, creado_en) "
                        "VALUES ('sobrante', ?, ?, 2, ?, ?, ?)",
                        (ajuste_id, fecha, gramos, costo_total, self.ahora()),
                    )
        except sqlite3.IntegrityError as ex:
            return self._error_sql(ex)
        return {"ok": True, "id": cur.lastrowid, "costo_total_clp": costo_total}

    def anular_ajuste(self, ajuste_id, motivo=None):
        fila = self.c.execute(
            "SELECT tipo, gramos, costo_total_clp FROM ajustes WHERE id = ?",
            (ajuste_id,)).fetchone()
        if not fila:
            return self._anular("ajustes", ajuste_id, motivo)
        tipo = fila["tipo"]
        gramos = int(fila["gramos"])
        costo = int(fila["costo_total_clp"])
        compensacion = None

        if tipo == "sobrante":
            if self._consumos_activos_de_lote("sobrante", ajuste_id):
                return self._error(
                    "Ese sobrante ya surtió ventas: anula primero la venta",
                    ESTADO)
            tiene_lote = self.c.execute(
                "SELECT 1 FROM lotes WHERE origen = 'sobrante' "
                "AND origen_id = ?", (ajuste_id,)).fetchone()
            if not tiene_lote:
                def compensacion():
                    self.c.execute(
                        "INSERT INTO lotes "
                        "(origen, origen_id, fecha, prioridad, gramos, "
                        " costo_total_clp, creado_en) "
                        "VALUES ('anulacion_sobrante', ?, ?, 0, ?, ?, ?)",
                        (ajuste_id, self.hoy(), -gramos, -costo,
                         self.ahora()))
        else:
            tiene_consumos = self.c.execute(
                "SELECT 1 FROM consumos_lote WHERE ajuste_id = ?",
                (ajuste_id,)).fetchone()
            if not tiene_consumos:
                def compensacion():
                    self.c.execute(
                        "INSERT INTO lotes "
                        "(origen, origen_id, fecha, prioridad, gramos, "
                        " costo_total_clp, creado_en) "
                        "VALUES ('anulacion_faltante', ?, ?, 0, ?, ?, ?)",
                        (ajuste_id, self.hoy(), gramos, costo, self.ahora()))

        return self._anular("ajustes", ajuste_id, motivo, compensacion)

    def distribuir(self, tipo, monto, fecha=None, nota=None):
        """Compatibilidad con el bot: retiro y ahorro son transferencias."""
        if tipo not in TIPOS_DISTRIBUCION:
            return self._error(f"Tipo desconocido: {tipo}", VALIDACION)
        if tipo == "retiro":
            return self.transferir("empresa", "bolsillo", "retiro_ganancia",
                                   monto, fecha=fecha, nota=nota)
        return self.transferir("empresa", "ahorro", "ahorro",
                               monto, fecha=fecha, nota=nota)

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

    def stock(self):
        gramos = int(self.c.execute(
            "SELECT gramos FROM v_stock_actual").fetchone()[0])
        costo = self.costo_promedio()
        return {"gramos": gramos, "costo_gramo_clp": costo,
                "capital_clp": self.stock_historico()}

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

    def consumo_propio(self, periodo=None):
        """Gramos del mes que salieron por consumo propio.

        El motivo es texto libre y la PWA y el bot lo escriben distinto
        ("Consumo personal" / "consumo personal"), así que se compara
        normalizado. Si mañana se agrega una categoría al ajuste, esta consulta
        se reemplaza por la categoría.
        """
        periodo = periodo or self.hoy()[:7]
        fila = self.c.execute(
            "SELECT COALESCE(SUM(gramos), 0) AS gramos FROM ajustes "
            "WHERE tipo = 'faltante' AND anulada_en IS NULL "
            "  AND substr(fecha, 1, 7) = ? "
            "  AND lower(trim(motivo)) IN ('consumo personal', 'consumo propio')",
            (periodo,),
        ).fetchone()
        return int(fila["gramos"])

    def dias_stock(self, ventana=30):
        """Días estimados de stock al ritmo de venta de la ventana.

        Usa los gramos confirmados de los últimos `ventana` días, incluido hoy,
        divididos por la misma cantidad de días. Devuelve None si no hubo
        ventas en la ventana; 0 si el stock ya no alcanza.
        """
        ventana = max(1, int(ventana))
        hoy = date.fromisoformat(self.hoy())
        desde = (hoy - timedelta(days=ventana - 1)).isoformat()
        fila = self.c.execute(
            "SELECT COALESCE(SUM(gramos), 0) AS gramos FROM ventas "
            "WHERE estado = 'confirmada' AND fecha BETWEEN ? AND ?",
            (desde, hoy.isoformat()),
        ).fetchone()
        vendidos = int(fila["gramos"])
        if vendidos <= 0:
            return None
        stock = self.stock()["gramos"]
        if stock <= 0:
            return 0
        promedio_diario = vendidos / ventana
        return int(stock // promedio_diario)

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
