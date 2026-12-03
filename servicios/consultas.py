"""Armado de respuestas JSON para la API. No tiene SQL ni texto de Telegram."""
from __future__ import annotations

NOMBRES_CUENTA = {
    "empresa": "Negocio",
    "bolsillo": "Bolsillo",
    "ahorro": "Ahorro",
}


def panel(n):
    r = n.resumen_menu()
    plata = n.donde_esta_la_plata()
    stock = n.stock()
    referencia = int(n.config("precio_referencia_gramo", "0") or 0)
    return {
        "duenio_nombre": n.config("duenio_nombre", ""),
        "nombre_negocio": n.config("nombre_negocio", ""),
        "hoy": r["hoy"],
        "ventas_hoy": n.ventas_hoy(),
        "pagos_hoy": n.pagos_hoy(),
        "pedidos_hoy": r["pedidos_hoy"],
        "pedidos_pendientes": r["pedidos_pendientes"],
        "pedidos_pendientes_clp": n.pedidos_pendientes_clp(),
        "por_cobrar_pedidos_clp": n.por_cobrar_pedidos_clp(),
        "clientes_con_deuda": n.clientes_con_deuda(),
        "deudores": n.deudores(),
        "stock": stock,
        "stock_venta_clp": stock["gramos"] * referencia,
        "deuda_total_clp": n.deudas_total(),
        "saldos": n.saldos(),
        "flujo_mes": n.flujo_mes(),
        "plata": plata,
        "apertura": n.leer_apertura(),
        "precio_referencia_gramo": referencia,
        "stock_minimo_g": int(n.config("stock_minimo_g", "0") or 0),
        "alerta_stock": n.alerta_stock(),
        "consumo_propio_mes": n.consumo_propio(),
        "dias_stock": n.dias_stock(),
    }


def config(n):
    return {
        "precio_referencia_gramo": int(
            n.config("precio_referencia_gramo", "0") or 0),
        "stock_minimo_g": int(n.config("stock_minimo_g", "0") or 0),
        "nombre_negocio": n.config("nombre_negocio", ""),
    }


def cuentas(n):
    saldos = n.saldos()
    orden = ("empresa", "bolsillo", "ahorro")
    return {
        "cuentas": [
            {"codigo": codigo, "nombre": NOMBRES_CUENTA[codigo],
             "saldo_clp": saldos[codigo]}
            for codigo in orden
        ],
        "total_clp": sum(saldos.values()),
    }


def billetera(n, cuenta, meses=6):
    datos = n.billetera_resumen(cuenta, meses)
    if not datos:
        return None
    datos["nombre"] = NOMBRES_CUENTA[cuenta]
    return datos


def resumen(n, periodo=None):
    periodo = periodo or n.hoy()[:7]
    return {
        "periodo": periodo,
        "ganancia": n.ganancia(periodo),
        "caja": n.caja(periodo),
        "consumo_personal": n.consumo_personal(periodo),
        "personal": n.resumen_personal(periodo),
    }


def movimientos(n, pagina=1):
    r = n.ultimos_movimientos(pagina)
    return {
        "items": r["items"],
        "total": r["total"],
        "pagina": r["pagina"],
        "paginas": r["paginas"],
    }


def clientes(n, pagina=1, q=None):
    return n.listar_personas(pagina, por_pagina=20, filtro=q)


def cliente(n, persona_id):
    datos = n.persona(persona_id)
    if not datos:
        return None
    return {
        "persona": datos,
        "resumen": n.resumen_cliente(persona_id),
        "historial": n.historial_cliente(persona_id),
    }


def deudas(n, pagina=1, persona_id=None):
    return n.listar_deudas(pagina, por_pagina=20, persona_id=persona_id)


def pedidos(n, pagina=1):
    return n.pedidos(pagina, por_pagina=20)


def pedidos_entregar(n):
    """Pedidos con fecha_entrega <= hoy para concretar o descartar."""
    return {"items": n.pedidos_del_dia()}


def stock(n):
    return {"stock": n.stock(), "alerta": n.alerta_stock()}


def stock_serie(n, meses=6):
    """Serie histórica de stock: gramos, costo y precio de referencia por mes."""
    meses = max(1, min(int(meses), 24))
    return {"items": n.stock_serie(meses)}


def ventas_historial(n, periodo='mes'):
    """Historial de ventas confirmadas con filtro mes/6m."""
    return {"items": n.ventas_historial(periodo=periodo)}