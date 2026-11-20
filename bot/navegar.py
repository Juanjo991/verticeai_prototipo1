"""Navegación, listas y pantallas de resultados. No sabe de Telegram."""
from bot import estados, menu
from bot.flujos import anular, cobrar, pedidos, personal
import reportes as rep


def inicio(n):
    r = rep.menu(n)
    deuda = n.deudas_total()
    botones = [
        ("ir:anotar", "🧾 Anotar"),
        ("ir:pedidos", f"📦 Pedidos ({r['pedidos_hoy']})"),
        ("ir:negocio", "📊 El negocio"),
        ("ir:cobrar", f"💰 Cobrar {rep.pesos(deuda)}" if deuda else "💰 Cobrar"),
        ("ir:personal", "👤 Personal"),
    ]
    return estados.respuesta(r["texto"], botones, None)


def pantalla(n, nombre):
    if nombre == "anotar":
        return estados.respuesta(menu.PANTALLAS["anotar"].texto,
                                 menu.botones_de("anotar"), None)
    if nombre == "negocio":
        return estados.respuesta(menu.PANTALLAS["negocio"].texto,
                                 menu.botones_de("negocio"), None)
    if nombre == "personal":
        return estados.respuesta(menu.PANTALLAS["personal"].texto,
                                 menu.botones_de("personal"), None)
    if nombre == "pedidos":
        return _lista_pedidos(n, 1)
    if nombre == "cobrar":
        return _lista_deudas(n, 1)
    if nombre == "movimientos":
        return _lista_movimientos(n, 1)
    return inicio(n)


# ----------------------------------------------------------------------
# Listas
# ----------------------------------------------------------------------
def _paginacion(base, pagina, paginas, botones):
    if paginas > 1:
        if pagina > 1:
            botones.append((f"{base}:pag:{pagina - 1}", "← Atrás"))
        if pagina < paginas:
            botones.append((f"{base}:pag:{pagina + 1}", "Más →"))


def _lista_pedidos(n, pagina):
    r = rep.pedidos(n, pagina)
    botones = [(f"pedidos:ver:{p['id']}",
                f"{p['alias'] or 'Sin cliente'} · {rep.gramos(p['gramos'])}")
               for p in r["items"]]
    _paginacion("pedidos", pagina, r["paginas"], botones)
    botones.append(("volver", "↩️ Volver"))
    return estados.respuesta(r["texto"], botones, None)


def _lista_deudas(n, pagina):
    r = rep.deudas(n, pagina)
    botones = [(f"cobrar:ver:{d['venta_id']}",
                f"{d['alias'] or 'Sin cliente'} · {rep.pesos(d['saldo'])}")
               for d in r["items"]]
    _paginacion("cobrar", pagina, r["paginas"], botones)
    botones.append(("volver", "↩️ Volver"))
    return estados.respuesta(r["texto"], botones, None)


def _lista_clientes(n, pagina):
    r = rep.clientes(n, pagina)
    botones = [(f"negocio:cliente:{c['persona_id']}", c["alias"])
               for c in r["items"]]
    _paginacion("negocio:clientes", pagina, r["paginas"], botones)
    botones.append(("volver", "↩️ Volver"))
    return estados.respuesta(r["texto"], botones, None)


def _lista_movimientos(n, pagina):
    r = rep.movimientos(n, pagina)
    botones = []
    for m in r["items"]:
        valor = (rep.pesos(m["monto_clp"]) if m["monto_clp"] is not None
                 else rep.gramos(m["gramos"]))
        etiqueta = f"{rep.fecha(m['fecha'])[:5]} · {rep.nombre_movimiento(m)} · {valor}"
        if m["anulado"]:
            etiqueta += " ✗"
        botones.append((f"mov:ver:{m['tipo']}:{m['id']}", etiqueta))
    _paginacion("mov", pagina, r["paginas"], botones)
    botones.append(("volver", "↩️ Volver"))
    return estados.respuesta(r["texto"], botones, None)


# ----------------------------------------------------------------------
# Detalles
# ----------------------------------------------------------------------
def _detalle_pedido(n, venta_id):
    v = n.venta(venta_id)
    if not v or v["estado"] != "borrador":
        return estados.respuesta("Ese pedido ya no está pendiente.",
                                 [("volver", "↩️ Volver")], None)
    cuando = (f"para el {rep.fecha(v['fecha_entrega'])}"
              if v["fecha_entrega"] else "sin fecha")
    texto = (
        f"Pedido {cuando}.\n"
        f"{v['alias'] or 'Sin cliente'} · {rep.gramos(v['gramos'])} · "
        f"{rep.pesos(v['monto_clp'])}.\n"
        f"Anotado el {rep.fecha(v['creada_en'][:10])}."
    )
    botones = [
        (f"pedidos:editar:gramos:{venta_id}", "⚖️ Gramos"),
        (f"pedidos:editar:monto:{venta_id}", "💵 Monto"),
        (f"pedidos:editar:fecha:{venta_id}", "📅 Fecha"),
        (f"pedidos:concretar:{venta_id}", "✅ Concretar venta"),
        (f"anular:venta:{venta_id}", "🗑️ Anular"),
        ("volver", "↩️ Volver"),
    ]
    return estados.respuesta(texto, botones, None)


def _detalle_deuda(n, venta_id):
    v = n.venta(venta_id)
    if not v or v["saldo"] <= 0:
        return estados.respuesta("Esa venta no tiene deuda.",
                                 [("volver", "↩️ Volver")], None)
    texto = (
        f"{v['alias'] or 'Sin cliente'} debe {rep.pesos(v['saldo'])}.\n"
        f"Venta del {rep.fecha(v['fecha'])}: {rep.gramos(v['gramos'])} por "
        f"{rep.pesos(v['monto_clp'])}.\n"
        f"Ya pagó {rep.pesos(v['pagado'])}."
    )
    return estados.respuesta(
        texto,
        [(f"cobrar:pagar:{venta_id}", f"💰 Cobrar {rep.pesos(v['saldo'])}"),
         ("volver", "↩️ Volver")],
        None,
    )


# ----------------------------------------------------------------------
# Detalle de un movimiento del historial
# ----------------------------------------------------------------------
def _detalle_movimiento(n, tipo, registro_id):
    m = n.movimiento(tipo, registro_id)
    if not m:
        return estados.respuesta("No encontré ese movimiento.",
                                 [("volver", "↩️ Volver")], None)
    nombre = rep.nombre_movimiento({"tipo": tipo, "detalle": m.get("detalle") or m.get("tipo")})
    lineas = [f"{nombre} del {rep.fecha(m['fecha'])}."]
    if tipo == "venta":
        lineas.append(f"{m['alias'] or 'Anónimo'} · {rep.gramos(m['gramos'])} · "
                      f"{rep.pesos(m['monto_clp'])}.")
        lineas.append(f"Pago: {m['forma_pago'] or '—'} · Estado: {m['estado']}.")
        if m["estado"] == "confirmada":
            lineas.append(f"Pagado {rep.pesos(m['pagado'])} · Saldo {rep.pesos(m['saldo'])}.")
        anulado = m["estado"] == "anulada"
        motivo = m["motivo_anulacion"]
    else:
        if m.get("gramos"):
            lineas.append(rep.gramos(m["gramos"]))
        if m.get("monto_clp") is not None:
            lineas.append(rep.pesos(m["monto_clp"]))
        detalle = (m.get("categoria") or m.get("proveedor"))
        if tipo == "ajuste":
            detalle = f"{m['tipo']}: {m.get('motivo') or '—'}"
        elif tipo == "transferencia":
            detalle = f"{m['desde']} → {m['hacia']} · {m['motivo']}"
        elif tipo == "distribucion":
            detalle = m.get("tipo")
        elif tipo == "ingreso":
            detalle = m.get("tipo")
        if detalle:
            lineas.append(str(detalle))
        if m.get("nota"):
            lineas.append(f"Nota: {m['nota']}")
        anulado = m.get("anulada_en") is not None
        motivo = m.get("motivo_anulacion")
    if anulado:
        lineas.append(f"Anulado. Motivo: {motivo or '—'}")
    botones = []
    if not anulado:
        botones.append((f"anular:{tipo}:{registro_id}", "🗑️ Anular"))
    botones += [("volver", "↩️ Volver"), ("menu", "🏠 Menú")]
    return estados.respuesta("\n".join(lineas), botones, None)


# ----------------------------------------------------------------------
# Router
# ----------------------------------------------------------------------
def callback(n, cb):
    if cb in ("menu", "volver"):
        return inicio(n)

    if cb.startswith("ir:"):
        return pantalla(n, cb[3:])

    if cb.startswith("pedidos:"):
        partes = cb.split(":")
        if partes[1] == "pag":
            return _lista_pedidos(n, int(partes[2]))
        if partes[1] == "ver":
            return _detalle_pedido(n, int(partes[2]))
        if partes[1] == "editar":
            return pedidos.iniciar_edicion(n, int(partes[3]), partes[2])
        if partes[1] == "concretar":
            return pedidos.iniciar_concretar(n, int(partes[2]))

    if cb.startswith("mov:"):
        partes = cb.split(":")
        if partes[1] == "pag":
            return _lista_movimientos(n, int(partes[2]))
        if partes[1] == "ver":
            return _detalle_movimiento(n, partes[2], int(partes[3]))

    if cb.startswith("cobrar:"):
        partes = cb.split(":")
        if partes[1] == "pag":
            return _lista_deudas(n, int(partes[2]))
        if partes[1] == "ver":
            return _detalle_deuda(n, int(partes[2]))
        if partes[1] == "pagar":
            return cobrar.iniciar(n, int(partes[2]))

    if cb.startswith("negocio:"):
        partes = cb.split(":")
        if partes[1] == "hoy":
            r = rep.hoy(n)
            return estados.respuesta(r["texto"],
                                     [("negocio:mes", "🗓️ Ver mes"), ("menu", "🏠 Menú")],
                                     None)
        if partes[1] == "mes":
            r = rep.mes(n)
            return estados.respuesta(r["texto"],
                                     [("negocio:detalle", "📊 Ver detalle"), ("menu", "🏠 Menú")],
                                     None)
        if partes[1] == "detalle":
            r = rep.detalle_mes(n)
            return estados.respuesta(r["texto"],
                                     [("negocio:mes", "🗓️ Volver al mes"), ("menu", "🏠 Menú")],
                                     None)
        if partes[1] == "stock":
            r = rep.stock(n)
            return estados.respuesta(r["texto"],
                                     [("a:stock", "📥 Comprar stock"), ("menu", "🏠 Menú")],
                                     None)
        if partes[1] == "plata":
            r = rep.plata(n)
            return estados.respuesta(r["texto"], [("menu", "🏠 Menú")], None)
        if partes[1] == "clientes":
            if len(partes) > 3 and partes[2] == "pag":
                return _lista_clientes(n, int(partes[3]))
            return _lista_clientes(n, int(partes[2]))
        if partes[1] == "cliente":
            r = rep.cliente(n, int(partes[2]))
            return estados.respuesta(r["texto"],
                                     [("negocio:clientes:1", "👥 Volver"), ("menu", "🏠 Menú")],
                                     None)
        if partes[1] == "movimientos":
            return _lista_movimientos(n, 1)

    if cb.startswith("personal:"):
        partes = cb.split(":")
        if partes[1] == "resumen":
            r = rep.personal(n)
            return estados.respuesta(r["texto"], [("menu", "🏠 Menú")], None)
        if partes[1] in ("gasto", "ingreso", "retiro", "ahorro"):
            return personal.iniciar(partes[1])

    if cb.startswith("anular:"):
        return anular.iniciar(n, cb)

    return estados.respuesta("Usa los botones o escribe /menu.",
                             [("volver", "↩️ Volver")], None)


def texto(n, entrada):
    return estados.respuesta("Usa los botones o escribe /menu.",
                             [("volver", "↩️ Volver")], None)
