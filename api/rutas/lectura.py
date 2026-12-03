"""Rutas de lectura de la API v1."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query

from api.deps import get_nucleo, require_sesion
from nucleo import Nucleo
from servicios import consultas

router = APIRouter(dependencies=[Depends(require_sesion)])


@router.get("/panel")
def panel(n: Nucleo = Depends(get_nucleo)):
    return consultas.panel(n)


@router.get("/config")
def config(n: Nucleo = Depends(get_nucleo)):
    return consultas.config(n)


@router.get("/categorias")
def categorias(n: Nucleo = Depends(get_nucleo)):
    return n.categorias()


@router.get("/apertura")
def apertura(n: Nucleo = Depends(get_nucleo)):
    datos = n.leer_apertura()
    if not datos:
        raise HTTPException(
            status_code=404,
            detail={"codigo": "no_encontrado",
                    "mensaje": "Apertura no encontrada"})
    return datos


@router.get("/cuentas")
def cuentas(n: Nucleo = Depends(get_nucleo)):
    return consultas.cuentas(n)


@router.get("/cuentas/{cuenta}")
def cuenta(cuenta: str, n: Nucleo = Depends(get_nucleo)):
    if cuenta not in ("empresa", "bolsillo", "ahorro"):
        raise HTTPException(
            status_code=404,
            detail={"codigo": "no_encontrado", "mensaje": "Cuenta desconocida"})
    return {"cuenta": cuenta, "saldo_clp": n.saldo_cuenta(cuenta)}


@router.get("/cuentas/{cuenta}/resumen")
def cuenta_resumen(cuenta: str, meses: int = Query(6, ge=1, le=24),
                   n: Nucleo = Depends(get_nucleo)):
    if cuenta not in ("empresa", "bolsillo", "ahorro"):
        raise HTTPException(
            status_code=404,
            detail={"codigo": "no_encontrado", "mensaje": "Cuenta desconocida"})
    datos = consultas.billetera(n, cuenta, meses)
    if not datos:
        raise HTTPException(
            status_code=404,
            detail={"codigo": "no_encontrado", "mensaje": "Cuenta desconocida"})
    return datos


@router.get("/movimientos")
def movimientos(pagina: int = Query(1, ge=1),
                n: Nucleo = Depends(get_nucleo)):
    return consultas.movimientos(n, pagina)


@router.get("/movimientos/{tipo}/{registro_id}")
def movimiento(tipo: str, registro_id: int,
               n: Nucleo = Depends(get_nucleo)):
    m = n.movimiento(tipo, registro_id)
    if not m:
        raise HTTPException(
            status_code=404,
            detail={"codigo": "no_encontrado",
                    "mensaje": "Movimiento no encontrado"})
    return m


@router.get("/clientes")
def clientes(pagina: int = Query(1, ge=1), q: str | None = None,
            n: Nucleo = Depends(get_nucleo)):
    return consultas.clientes(n, pagina, q)


@router.get("/clientes/{persona_id}")
def cliente(persona_id: int, n: Nucleo = Depends(get_nucleo)):
    r = consultas.cliente(n, persona_id)
    if not r:
        raise HTTPException(
            status_code=404,
            detail={"codigo": "no_encontrado",
                    "mensaje": "Cliente no encontrado"})
    return r


@router.get("/deudas")
def deudas(pagina: int = Query(1, ge=1),
           persona_id: int | None = Query(None, ge=1),
           n: Nucleo = Depends(get_nucleo)):
    return consultas.deudas(n, pagina, persona_id)


@router.get("/pedidos")
def pedidos(pagina: int = Query(1, ge=1),
            n: Nucleo = Depends(get_nucleo)):
    return consultas.pedidos(n, pagina)


@router.get("/pedidos/entregar")
def pedidos_entregar(n: Nucleo = Depends(get_nucleo)):
    return consultas.pedidos_entregar(n)


@router.get("/ventas/historial")
def ventas_historial(periodo: str = Query('mes', pattern='^(mes|6m)$'),
                     n: Nucleo = Depends(get_nucleo)):
    return consultas.ventas_historial(n, periodo)


@router.get("/ventas/{venta_id}")
def venta(venta_id: int, n: Nucleo = Depends(get_nucleo)):
    v = n.venta(venta_id)
    if not v:
        raise HTTPException(
            status_code=404,
            detail={"codigo": "no_encontrado",
                    "mensaje": "Venta no encontrada"})
    return v


@router.get("/ventas/{venta_id}/pagos")
def pagos_venta(venta_id: int, n: Nucleo = Depends(get_nucleo)):
    pagos = n.pagos_de_venta(venta_id)
    if pagos is None:
        raise HTTPException(
            status_code=404,
            detail={"codigo": "no_encontrado",
                    "mensaje": "Venta no encontrada"})
    return {"items": pagos}


@router.get("/stock")
def stock(n: Nucleo = Depends(get_nucleo)):
    return consultas.stock(n)


@router.get("/stock/serie")
def stock_serie(meses: int = Query(6, ge=1, le=24), n: Nucleo = Depends(get_nucleo)):
    return consultas.stock_serie(n, meses)


@router.get("/cuadre")
def cuadre(n: Nucleo = Depends(get_nucleo)):
    return n.cuadre()


@router.get("/resumen")
def resumen(periodo: str | None = None, n: Nucleo = Depends(get_nucleo)):
    return consultas.resumen(n, periodo)


@router.get("/personal")
def personal(periodo: str | None = None, n: Nucleo = Depends(get_nucleo)):
    return n.resumen_personal(periodo)


@router.get("/proveedores")
def proveedores(n: Nucleo = Depends(get_nucleo)):
    return {"proveedores": n.proveedores_recientes(10)}