"""Armado de respuestas JSON para la API. No tiene SQL ni texto de Telegram."""
from __future__ import annotations

NOMBRES_CUENTA = {
    "empresa": "Empresa",
    "bolsillo": "Bolsillo",
    "ahorro": "Ahorro",
}


def panel(n):
    r = n.resumen_menu()
    plata = n.donde_esta_la_plata()
    return {
        "duenio_nombre": n.config("duenio_nombre", ""),
        "hoy": r["hoy"],
        "ventas_hoy": n.ventas_hoy(),
        "pagos_hoy": n.pagos_hoy(),
        "pedidos_hoy": r["pedidos_hoy"],
        "pedidos_pendientes": r["pedidos_pendientes"],
        "stock": n.stock(),
        "deuda_total_clp": n.deudas_total(),
        "saldos": n.saldos(),
        "plata": plata,
        "cuadre": n.cuadre(),
        "capital_neto_clp": n.capital_neto(),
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
    return {"persona": datos, "resumen": n.resumen_cliente(persona_id)}


def deudas(n, pagina=1):
    r = n.listar_deudas(pagina, por_pagina=20)
    r["total_deuda_clp"] = n.deudas_total()
    return r


def pedidos(n, pagina=1):
    return n.pedidos(pagina, por_pagina=20)


def stock(n):
    return {"stock": n.stock(), "alerta": n.alerta_stock()}