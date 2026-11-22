"""Llena la base real con dos meses de datos de prueba del negocio de Nico.

Uso:
    python3 scripts/datos_prueba.py

Se niega a correr si ya hay ventas, para no duplicar. La base queda con los datos;
no los borra. El bot de Telegram lee esa misma base.
"""
import sys
from datetime import datetime
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nucleo import Nucleo
import reportes as rep


def preparar_apertura(n):
    """Los datos de prueba necesitan poder vender.

    Si la base nació con la apertura pendiente, se cierra en cero: el stock
    inicial de la prueba son las compras que vienen abajo.
    """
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
    if n.c.execute("SELECT COUNT(*) FROM ventas").fetchone()[0] > 0:
        print("La base ya tiene ventas. No agrego nada para no duplicar.")
        n.cerrar()
        return 0

    preparar_apertura(n)

    personas = {}
    for alias, origen, contacto in [
        ("Cami", "universidad", "@cami"),
        ("Nico", "amigo", "Nico WhatsApp"),
        ("Sofi", "universidad", "@sofi"),
        ("Álvaro", "amigo", None),
        ("Josefa", "otro", None),
        ("Mati", "universidad", None),
        ("Fer", "amigo", None),
    ]:
        personas[alias] = n.crear_persona(alias, origen, contacto)["persona"]["id"]

    # Compras: 15 kg en total, costo promedio $9/g.
    n.registrar_compra(5000, 40000, fecha="2026-09-01", proveedor="Nico")
    n.registrar_compra(5000, 45000, fecha="2026-10-02", proveedor="Nico")
    n.registrar_compra(5000, 50000, fecha="2026-11-03", proveedor="Distribuidora Sur")

    # Ventas de septiembre.
    sept = [
        ("2026-09-03", 300, "Cami"), ("2026-09-05", 250, "Nico"),
        ("2026-09-08", 400, "Sofi"), ("2026-09-10", 200, None),
        ("2026-09-12", 350, "Álvaro"), ("2026-09-15", 500, "Josefa"),
        ("2026-09-18", 300, "Cami"), ("2026-09-20", 450, "Mati"),
        ("2026-09-22", 250, None), ("2026-09-25", 400, "Fer"),
        ("2026-09-27", 200, "Sofi"), ("2026-09-29", 300, "Cami"),
    ]
    for fecha, gramos, alias in sept:
        n.registrar_venta(persona_id=personas.get(alias), gramos=gramos,
                          monto=gramos * 2000, fecha=fecha,
                          forma_pago="efectivo" if gramos % 2 == 0 else "transferencia")

    # Ventas de octubre, con un par de fiados.
    octu = [
        ("2026-10-01", 300, "Nico"), ("2026-10-04", 400, "Cami"),
        ("2026-10-06", 250, None), ("2026-10-08", 500, "Sofi"),
        ("2026-10-10", 350, "Álvaro"), ("2026-10-13", 300, "Josefa"),
        ("2026-10-15", 450, "Cami"), ("2026-10-17", 200, "Mati"),
        ("2026-10-19", 400, "Fer"), ("2026-10-22", 300, None),
        ("2026-10-24", 250, "Sofi"), ("2026-10-26", 500, "Cami"),
        ("2026-10-28", 350, "Nico"), ("2026-10-30", 300, "Álvaro"),
    ]
    fiados = []
    for fecha, gramos, alias in octu:
        pago = "fiado" if alias in ("Cami", "Sofi") and gramos >= 400 else "efectivo"
        r = n.registrar_venta(persona_id=personas.get(alias), gramos=gramos,
                              monto=gramos * 2000, fecha=fecha, forma_pago=pago)
        if pago == "fiado":
            fiados.append((r["venta_id"], gramos * 2000))

    # Algunos fiados se pagan parcialmente.
    if fiados:
        n.registrar_pago(fiados[0][0], fiados[0][1] // 2, fecha="2026-11-05",
                         medio="transferencia")
    if len(fiados) > 1:
        n.registrar_pago(fiados[1][0], fiados[1][1] // 3, fecha="2026-11-10",
                         medio="efectivo")

    # Noviembre hasta ayer y hoy.
    nov = [
        ("2026-11-02", 300, "Cami"), ("2026-11-04", 250, "Nico"),
        ("2026-11-06", 400, "Sofi"), ("2026-11-08", 350, "Cami"),
        ("2026-11-10", 200, None), ("2026-11-12", 300, "Álvaro"),
        ("2026-11-14", 450, "Josefa"), ("2026-11-15", 250, "Mati"),
        ("2026-11-17", 300, "Cami"), ("2026-11-18", 200, "Fer"),
    ]
    for fecha, gramos, alias in nov:
        n.registrar_venta(persona_id=personas.get(alias), gramos=gramos,
                          monto=gramos * 2000, fecha=fecha,
                          forma_pago="transferencia" if alias else "efectivo")

    hoy = n.hoy()
    n.registrar_venta(persona_id=personas["Cami"], gramos=300, monto=600000,
                      fecha=hoy, forma_pago="efectivo")
    n.registrar_venta(persona_id=personas["Nico"], gramos=250, monto=500000,
                      fecha=hoy, forma_pago="transferencia")

    # Pedidos: uno atrasado, uno para hoy y uno para mañana.
    n.crear_pedido(personas["Sofi"], 300, 600000, fecha_entrega="2026-11-18",
                   fecha="2026-11-17")
    n.crear_pedido(personas["Cami"], 200, 400000, fecha_entrega=hoy,
                   fecha="2026-11-18")
    n.crear_pedido(personas["Álvaro"], 500, 1000000, fecha_entrega="2026-11-20",
                   fecha=hoy)

    # Gastos del negocio.
    for fecha, categoria, monto in [
        ("2026-09-10", "transporte", 3000), ("2026-09-20", "packaging", 2000),
        ("2026-10-11", "transporte", 4000), ("2026-10-21", "packaging", 2500),
        ("2026-11-12", "transporte", 3500), ("2026-11-16", "packaging", 3000),
    ]:
        n.registrar_gasto(categoria, monto, fecha=fecha)

    # Consumo personal: casi todos los días, pocos gramos.
    for fecha, gramos in [
        ("2026-09-02", 2), ("2026-09-09", 2), ("2026-09-16", 3),
        ("2026-09-23", 2), ("2026-09-30", 2), ("2026-10-07", 3),
        ("2026-10-14", 2), ("2026-10-21", 2), ("2026-10-29", 3),
        ("2026-11-05", 2), ("2026-11-12", 2), ("2026-11-18", 3),
    ]:
        n.registrar_ajuste("faltante", gramos, "consumo personal", fecha)
    n.registrar_ajuste("faltante", 100, "regalé", "2026-10-18")
    n.registrar_ajuste("faltante", 50, "se perdió", "2026-11-08")

    # Plata personal.
    for fecha, tipo, monto in [
        ("2026-09-15", "trabajo", 50000), ("2026-10-15", "trabajo", 30000),
        ("2026-11-15", "trabajo", 20000),
    ]:
        n.registrar_ingreso(tipo, monto, fecha=fecha)
    for fecha, categoria, monto in [
        ("2026-09-20", "comida", 15000), ("2026-10-20", "ocio", 20000),
        ("2026-11-16", "comida", 12000),
    ]:
        n.registrar_gasto_personal(categoria, monto, fecha=fecha)
    for fecha, tipo, monto in [
        ("2026-09-28", "retiro", 30000), ("2026-09-28", "ahorro", 10000),
        ("2026-10-28", "retiro", 40000), ("2026-10-28", "ahorro", 15000),
        ("2026-11-18", "retiro", 25000), ("2026-11-18", "ahorro", 8000),
    ]:
        n.distribuir(tipo, monto, fecha=fecha)

    print(rep.menu(n)["texto"])
    print()
    print(rep.mes(n, "2026-09")["texto"])
    print()
    print(rep.mes(n, "2026-10")["texto"])
    print()
    print(rep.mes(n, "2026-11")["texto"])
    print()
    print(rep.stock(n)["texto"])
    print()
    print(rep.plata(n)["texto"])
    print()
    print(f"Ventas: {n.c.execute('SELECT COUNT(*) FROM ventas').fetchone()[0]}. "
          f"Pedidos: {n.pedidos()['total']}. "
          f"Deudas: {rep.pesos(n.deudas_total())}.")
    n.cerrar()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
