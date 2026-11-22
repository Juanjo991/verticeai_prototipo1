"""Prueba grande: recorre el bot como si se apretaran los botones de Telegram.

Usa la base real del repo. Agrega unos pocos datos del día y recorre todas las
pantallas. No borra los datos históricos.
"""
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from bot.sesion import Sesion
from nucleo import Nucleo
import reportes as rep


def paso(s, callback=None, texto=None):
    r = s.callback(callback) if callback else s.texto(texto)
    assert "texto" in r and r["texto"], f"respuesta vacía para {callback or texto}"
    print("\n" + r["texto"])
    return r


def preparar_apertura(n):
    """La prueba grande agrega ventas; si la apertura está pendiente, la cierra
    en cero para no bloquear el flujo."""
    a = n.leer_apertura()
    if a and not a["puede_vender"]:
        r = n.guardar_apertura(
            bolsillo_clp=a["bolsillo_clp"],
            ahorro_clp=a["ahorro_clp"],
            stock_gramos=0,
            stock_costo_clp=0,
            cerrar=True,
        )
        if not r["ok"]:
            raise SystemExit(f"No pude preparar la apertura: {r['error']}")


def main():
    n = Nucleo()
    preparar_apertura(n)
    s = Sesion(n)

    print("=== MENÚ ===")
    print(s.inicio()["texto"])

    print("\n=== EL NEGOCIO ===")
    paso(s, "ir:negocio")
    paso(s, "negocio:hoy")
    paso(s, "negocio:mes")
    paso(s, "negocio:detalle")
    paso(s, "negocio:stock")
    paso(s, "negocio:plata")
    paso(s, "negocio:clientes:1")
    cliente_id = n.listar_personas()["items"][0]["persona_id"]
    paso(s, f"negocio:cliente:{cliente_id}")

    print("\n=== PEDIDOS ===")
    paso(s, "ir:pedidos")
    pedidos = n.pedidos()["items"]
    if pedidos:
        paso(s, f"pedidos:ver:{pedidos[0]['id']}")

    print("\n=== COBRAR ===")
    paso(s, "ir:cobrar")
    deudas = n.listar_deudas()["items"]
    if deudas:
        vid = deudas[0]["venta_id"]
        antes = n.deudas_total()
        paso(s, f"cobrar:ver:{vid}")
        paso(s, f"cobrar:pagar:{vid}")
        paso(s, "cobrar:otro")
        paso(s, None, "1000")
        paso(s, "cobrar:medio:efectivo")
        paso(s, "cobrar:guardar")
        assert n.deudas_total() == antes - 1000

    print("\n=== PERSONAL ===")
    paso(s, "ir:personal")
    paso(s, "personal:resumen")
    gastos_antes = n.resumen_personal()["gastos"]
    paso(s, "personal:gasto")
    paso(s, "personal:cat:comida")
    paso(s, None, "2000")
    paso(s, "personal:guardar")
    assert n.resumen_personal()["gastos"] == gastos_antes + 2000

    print("\n=== VENTA NUEVA ===")
    ventas_antes = n.ventas_hoy()["ventas"]
    paso(s, "a:venta")
    paso(s, None, "100")
    paso(s, "venta:usar")
    paso(s, "venta:nuevo")
    paso(s, None, "Prueba")
    paso(s, "venta:pago:efectivo")
    paso(s, "venta:guardar")
    assert n.ventas_hoy()["ventas"] == ventas_antes + 1

    print("\n=== PEDIDO NUEVO ===")
    pedidos_antes = n.pedidos()["total"]
    paso(s, "a:pedido")
    paso(s, None, "50")
    paso(s, "pedido:usar")
    paso(s, "pedido:nuevo")
    paso(s, None, "Prueba")
    paso(s, "pedido:fecha:hoy")
    paso(s, "pedido:guardar")
    assert n.pedidos()["total"] == pedidos_antes + 1

    print("\n=== CONSUMO ===")
    consumo_antes = n.consumo_personal()["gramos"]
    paso(s, "a:consumo")
    paso(s, "consumo:g:2")
    paso(s, "consumo:guardar")
    assert n.consumo_personal()["gramos"] == consumo_antes + 2

    print("\n=== GASTO Y ANULACIÓN ===")
    gastos_antes = n.ganancia()["gastos"]
    paso(s, "a:gasto")
    paso(s, "gasto:cat:transporte")
    paso(s, None, "1000")
    r = paso(s, "gasto:guardar")
    assert n.ganancia()["gastos"] == gastos_antes + 1000
    boton_anular = [cb for cb, _ in r["botones"] if cb.startswith("anular:gasto:")][0]
    paso(s, boton_anular)
    paso(s, "anular:motivo:tipeo")
    assert n.ganancia()["gastos"] == gastos_antes

    print("\n=== MOVIMIENTOS ===")
    paso(s, "ir:negocio")
    r = paso(s, "negocio:movimientos")
    primero = [cb for cb, _ in r["botones"] if cb.startswith("mov:ver:")][0]
    paso(s, primero)

    print("\n=== FIN ===")
    print(rep.menu(n)["texto"])
    print(rep.plata(n)["texto"])
    print(f"Ventas totales: {n.c.execute('SELECT COUNT(*) FROM ventas').fetchone()[0]}. "
          f"Pedidos: {n.pedidos()['total']}. "
          f"Deudas: {rep.pesos(n.deudas_total())}.")
    n.cerrar()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
