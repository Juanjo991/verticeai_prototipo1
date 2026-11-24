"""La capa de informes: convierte los números del núcleo en respuestas.

No sabe SQL. Llama al núcleo, formatea y devuelve textos listos para el bot.
El bot solo muestra y maneja botones; el agente podrá reutilizar los mismos datos.
"""
from __future__ import annotations

from datetime import datetime

MESES = ("enero", "febrero", "marzo", "abril", "mayo", "junio",
         "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre")


# ----------------------------------------------------------------------
# Formato
# ----------------------------------------------------------------------
def pesos(valor):
    valor = int(valor or 0)
    signo = "-" if valor < 0 else ""
    return f"{signo}${abs(valor):,}".replace(",", ".")


def gramos(valor):
    return f"{int(valor or 0):,} g".replace(",", ".")


def fecha(iso):
    """Convierte 2026-11-19 en 19/11/2026. La base guarda ISO; el bot habla así."""
    if not iso:
        return "—"
    partes = str(iso)[:10].split("-")
    if len(partes) != 3:
        return str(iso)
    anio, mes, dia = partes
    return f"{dia}/{mes}/{anio}"


def mes_largo(periodo):
    anio, mes = periodo.split("-")
    return f"{MESES[int(mes) - 1]} de {anio}"


def _cant(n, uno, varios):
    return f"{n} {uno if n == 1 else varios}"


def _hace(dias):
    if dias is None:
        return "sin compras"
    if dias <= 0:
        return "hoy"
    if dias == 1:
        return "ayer"
    return f"hace {dias} días"


# ----------------------------------------------------------------------
# Lectura de datos escritos por el usuario
# ----------------------------------------------------------------------
def parsear_fecha(texto):
    """Acepta 22/08/2026 o 22-08-2026 y devuelve ISO. Siempre día/mes/año."""
    if not texto:
        return None
    partes = str(texto).strip().replace("-", "/").split("/")
    if len(partes) != 3:
        return None
    dia, mes, anio = partes
    if not (dia.isdigit() and mes.isdigit() and anio.isdigit()):
        return None
    if len(anio) != 4:
        return None
    try:
        return datetime(int(anio), int(mes), int(dia)).date().isoformat()
    except ValueError:
        return None


def parsear_gramos(texto):
    """Acepta 300, 300 g, 300 gramos y 0,3 kg. Rechaza lo ambiguo."""
    if not texto:
        return None
    bajo = str(texto).strip().lower().replace(" ", "")
    if "kg" in bajo:
        base = bajo.replace("kg", "").replace(",", ".")
        try:
            valor = float(base) * 1000
        except ValueError:
            return None
        return int(round(valor)) if valor > 0 else None
    limpio = bajo.replace("gramos", "").replace("g", "")
    if not limpio.isdigit():
        return None
    valor = int(limpio)
    return valor if valor > 0 else None


def parsear_monto(texto):
    """Acepta 6000, 6.000 y 6k. Rechaza decimales sin k."""
    if texto is None:
        return None
    t = str(texto).strip().lower().replace("$", "").replace(" ", "")
    if not t:
        return None
    if t.endswith("k"):
        base = t[:-1].replace(".", "").replace(",", ".")
        try:
            return int(round(float(base) * 1000))
        except ValueError:
            return None
    limpio = t.replace(".", "")
    if not limpio.isdigit():
        return None
    return int(limpio)


# ----------------------------------------------------------------------
# Informes
# ----------------------------------------------------------------------
def menu(n):
    r = n.resumen_menu()
    nombre = (n.config("duenio_nombre", "") or "").strip()
    saludo = f"Hola {nombre}." if nombre else "Hola."
    texto = (
        f"{saludo}\n"
        f"Hoy hay {_cant(r['ventas_hoy'], 'venta', 'ventas')} y "
        f"{_cant(r['pedidos_hoy'], 'pedido', 'pedidos')}.\n"
        "¿Qué te gustaría hacer?"
    )
    return {"texto": texto, **r}


def hoy(n):
    v = n.ventas_hoy()
    p = n.pagos_hoy()
    s = n.stock()
    deuda = n.deudas_total()
    texto = (
        f"Hoy, {fecha(n.hoy())}\n"
        f"{_cant(v['ventas'], 'venta', 'ventas')} · {gramos(v['gramos'])} · {pesos(v['monto'])}\n"
        f"Entraron {pesos(p['monto'])}\n"
        f"Stock {gramos(s['gramos'])} · Te deben {pesos(deuda)}"
    )
    return {"texto": texto, "ventas": v, "pagos": p, "stock": s, "deuda": deuda}


def mes(n, periodo=None):
    periodo = periodo or n.hoy()[:7]
    g = n.ganancia(periodo)
    c = n.caja(periodo)
    con = n.consumo_personal(periodo)
    lineas = [
        mes_largo(periodo).capitalize(),
        f"Ventas {pesos(g['monto'])} · Costo {pesos(g['costo'])}",
        f"Gastos {pesos(g['gastos'])} · Ganancia {pesos(g['ganancia'])}",
        f"Caja {pesos(c['caja'])}",
        f"Retiraste {pesos(c['retiros'])} · Ahorraste {pesos(c['ahorro'])}",
    ]
    if con["gramos"]:
        lineas.append(f"Consumo personal {gramos(con['gramos'])} · {pesos(con['costo'])}")
    return {"texto": "\n".join(lineas), "ganancia": g, "caja": c,
            "consumo": con}


def detalle_mes(n, periodo=None):
    periodo = periodo or n.hoy()[:7]
    c = n.caja(periodo)
    if c["entradas"] <= 0:
        return {"texto": f"No entró plata en {mes_largo(periodo)}."}

    def pct(valor):
        return round(100 * valor / c["entradas"])

    texto = (
        f"De cada $100 que entraron en {mes_largo(periodo)}:\n"
        f"Compras {pct(c['compras'])}%\n"
        f"Gastos {pct(c['gastos'])}%\n"
        f"Retiro {pct(c['retiros'])}%\n"
        f"Ahorro {pct(c['ahorro'])}%\n"
        f"Quedó en caja {pct(c['caja'])}%"
    )
    return {"texto": texto, "caja": c}


def stock(n):
    s = n.stock()
    lineas = [
        f"Tienes {gramos(s['gramos'])}.",
        f"Costo {pesos(s['costo_gramo_clp'])} por gramo · Capital {pesos(s['capital_clp'])}",
    ]
    aviso = n.alerta_stock()
    if aviso and aviso["bajo"]:
        lineas.append(f"Estás bajo el mínimo de {gramos(aviso['minimo'])}.")
    return {"texto": "\n".join(lineas), "stock": s}


def plata(n):
    d = n.donde_esta_la_plata()
    texto = (
        f"Negocio (caja) {pesos(d['empresa'])}\n"
        f"Bolsillo {pesos(d['bolsillo'])}\n"
        f"Ahorro {pesos(d['ahorro'])}\n"
        f"Stock {pesos(d['stock_historico'])}\n"
        f"Por cobrar {pesos(d['por_cobrar'])}\n"
        f"Total {pesos(d['total'])}\n\n"
        "La ganancia no es la caja: parte está en stock y parte te la deben."
    )
    return {"texto": texto, "plata": d}


def pedidos(n, pagina=1):
    r = n.pedidos(pagina)
    if r["total"] == 0:
        return {"texto": "No hay pedidos pendientes.", "items": [], **r}
    items = []
    for p in r["items"]:
        cuando = f"para el {fecha(p['fecha_entrega'])}" if p["fecha_entrega"] else "sin fecha"
        items.append({
            **p,
            "texto": (f"{p['alias'] or 'Sin cliente'} · {gramos(p['gramos'])} · "
                      f"{pesos(p['monto_clp'])} · {cuando}"),
        })
    texto = f"Pedidos pendientes: {r['total']}."
    return {**r, "texto": texto, "items": items}


def deudas(n, pagina=1):
    r = n.listar_deudas(pagina)
    total = n.deudas_total()
    if r["total"] == 0:
        return {"texto": "No te deben nada.", "items": [], **r}
    items = []
    for d in r["items"]:
        items.append({
            **d,
            "texto": (f"{d['alias'] or 'Sin cliente'} · {pesos(d['saldo'])} · "
                      f"venta del {fecha(d['fecha'])}"),
        })
    texto = f"Te deben {pesos(total)} en {_cant(r['total'], 'venta', 'ventas')}."
    return {**r, "texto": texto, "items": items, "total_deuda": total}


def clientes(n, pagina=1, filtro=None):
    r = n.listar_personas(pagina, filtro=filtro)
    if r["total"] == 0:
        return {"texto": "Todavía no hay clientes.", "items": [], **r}
    items = []
    for c in r["items"]:
        items.append({
            **c,
            "texto": (f"{c['alias']} · {_cant(c['compras'], 'compra', 'compras')} · "
                      f"{pesos(c['total_clp'])} · {_hace(c['dias_sin_comprar'])}"),
        })
    texto = f"Clientes: {r['total']}."
    return {**r, "texto": texto, "items": items}


def cliente(n, persona_id):
    c = n.resumen_cliente(persona_id)
    if not c:
        return {"texto": "No encontré a ese cliente."}
    origen = {"universidad": "Universidad", "amigo": "Amigo",
              "otro": "Otro", None: "—"}.get(c["origen"], "—")
    contacto = c["contacto"] or "—"
    if c["compras"] == 0:
        compras = "Sin compras todavía."
    else:
        compras = (f"{_cant(c['compras'], 'compra', 'compras')} · {pesos(c['total_clp'])}\n"
                   f"Primera: {fecha(c['primera_compra'])} · Última: {fecha(c['ultima_compra'])}\n"
                   f"Ticket promedio: {pesos(c['ticket_promedio'])}")
    texto = (
        f"{c['alias']}\n"
        f"Origen: {origen} · Contacto: {contacto}\n"
        f"{compras}\n"
        f"Debe: {pesos(c['deuda_clp'])}"
    )
    return {"texto": texto, "cliente": c}


def personal(n, periodo=None):
    periodo = periodo or n.hoy()[:7]
    r = n.resumen_personal(periodo)
    texto = (
        f"Personal de {mes_largo(periodo)}\n"
        f"Ingresos extra {pesos(r['ingresos'])}\n"
        f"Retiros {pesos(r['retiros'])}\n"
        f"Gastos personales {pesos(r['gastos'])}\n"
        f"Ahorro {pesos(r['ahorro'])}\n"
        f"Te queda en el bolsillo {pesos(r['bolsillo_clp'])}\n"
        f"Bolsillo acumulado {pesos(r['bolsillo_saldo_clp'])}"
    )
    return {"texto": texto, "personal": r}


NOMBRES_MOVIMIENTO = {
    "venta": "Venta", "compra": "Compra", "gasto": "Gasto",
    "gasto_personal": "Gasto personal", "ingreso": "Ingreso",
    "ajuste": "Ajuste", "distribucion": "Distribución",
    "transferencia": "Transferencia",
}


def nombre_movimiento(m):
    if m["tipo"] == "distribucion":
        return (m["detalle"] or "Distribución").capitalize()
    return NOMBRES_MOVIMIENTO.get(m["tipo"], m["tipo"])


def movimientos(n, pagina=1):
    r = n.ultimos_movimientos(pagina)
    if r["total"] == 0:
        return {"texto": "No hay movimientos todavía.", "items": [], **r}
    items = []
    for m in r["items"]:
        partes = [fecha(m["fecha"]), nombre_movimiento(m)]
        if m["gramos"]:
            partes.append(gramos(m["gramos"]))
        if m["monto_clp"] is not None:
            partes.append(pesos(m["monto_clp"]))
        if m["detalle"] and m["tipo"] != "distribucion":
            partes.append(m["detalle"])
        texto = " · ".join(partes)
        if m["anulado"]:
            texto += " (anulado)"
        items.append({**m, "texto": texto})
    return {**r, "texto": f"Últimos movimientos: {r['total']}.", "items": items}
